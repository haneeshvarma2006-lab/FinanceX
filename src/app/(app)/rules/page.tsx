import type { Metadata } from 'next';
import { ChevronDown } from 'lucide-react';
import { requireUser } from '@/lib/auth/current-user';
import { cn } from '@/lib/cn';
import { dayIn, shortDay } from '@/lib/dates';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/states';
import { PageHeader } from '@/components/ui/money';
import { Sheet } from '@/components/ui/sheet';
import { todayFor } from '@/modules/dashboard/service';
import * as repo from '@/modules/rules/repository';
import { TRIGGERS, isTriggerType } from '@/modules/rules/triggers';
import { ACTIONS, isActionType } from '@/modules/rules/actions';
import { AddRuleForm, PruneButton, RuleRow } from './views';
import { brand } from '@/lib/brand';
import { formatMoney, parseAmount, type Currency } from '@nestedflow/domain/money';

export const metadata: Metadata = { title: 'Rules' };

const STATUS_LABEL = {
  fired: 'Fired',
  not_matched: 'No match',
  suppressed: 'Already handled',
  error: 'Error',
} as const;

/** Human summary of a stored rule, built from the catalogue. */
function describe(
  rule: { triggerType: string; triggerConfig: Record<string, unknown> },
  money: (amount: string) => string,
) {
  if (!isTriggerType(rule.triggerType)) return 'Unknown condition';

  const entry = TRIGGERS[rule.triggerType];
  const parsed = entry.config.safeParse(rule.triggerConfig);
  if (!parsed.success) return entry.label;

  const config = 'amount' in parsed.data ? { amount: money(parsed.data.amount) } : parsed.data;
  return entry.describe(config as never);
}

/** What the rule does, naming the task it would create. */
function describeAction(rule: { actionType: string; actionConfig: Record<string, unknown> }) {
  if (!isActionType(rule.actionType)) return 'unknown action';
  const label = ACTIONS[rule.actionType].label.toLowerCase();
  const { title } = rule.actionConfig;
  return rule.actionType === 'create_task' && typeof title === 'string'
    ? `${label}: “${title}”`
    : label;
}

export default async function RulesPage() {
  const user = await requireUser();

  const [rules, runs] = await Promise.all([
    repo.listRules(user.id),
    repo.listRuns(user.id, { limit: 40 }),
  ]);

  const ruleName = new Map(rules.map((r) => [r.id, r.name]));
  // The latest check per rule, not every check: the same five lines
  // repeated once per visit buried the one that mattered.
  const latest = runs.filter((run, i) => runs.findIndex((r) => r.ruleId === run.ruleId) === i);
  const locale = user.locale || 'en-IN';
  const currency = user.baseCurrency as Currency;
  const money = (amount: string) => {
    try {
      return formatMoney(parseAmount(amount, currency), currency, { locale });
    } catch {
      // Not checked when the rule was saved, so show what was typed.
      return amount;
    }
  };
  const today = todayFor(user.timezone);
  const clock = new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: user.timezone,
  });
  const when = (at: Date) => `${shortDay(dayIn(at, user.timezone), today)}, ${clock.format(at)}`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Rules"
        description={`What ${brand.name} watches for, and what it does about it.`}
        action={
          <Sheet
            label="New rule"
            description="When something happens, do one thing about it."
            className="w-full sm:w-auto"
          >
            <AddRuleForm
              triggers={Object.entries(TRIGGERS).map(([value, t]) => ({
                value,
                label: t.label,
                // Which extra input the condition needs, if any.
                needs:
                  'count' in t.config.shape
                    ? 'count'
                    : 'amount' in t.config.shape
                      ? 'amount'
                      : null,
              }))}
              actions={Object.entries(ACTIONS).map(([value, a]) => ({ value, label: a.label }))}
            />
          </Sheet>
        }
      />

      <Card>
        <CardHeader
          title="Your rules"
          action={
            <p className="numeric text-xs text-text-muted">
              {`${rules.filter((r) => r.enabled).length} active of ${rules.length}`}
            </p>
          }
        />
        {rules.length === 0 ? (
          <EmptyState
            title="No rules yet"
            description="A rule watches one condition in your own records and does one thing when it matches."
          />
        ) : (
          <ul className="divide-y divide-border-subtle border-t border-border-subtle">
            {rules.map((rule) => (
              <RuleRow
                key={rule.id}
                rule={{
                  id: rule.id,
                  name: rule.name,
                  enabled: rule.enabled,
                  condition: describe(rule, money),
                  action: describeAction(rule),
                  lastFiredAt: rule.lastFiredAt ? when(rule.lastFiredAt) : null,
                }}
              />
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardHeader
          title="Recent activity"
          description="The last check of each rule, and why it did or didn't act."
          action={runs.length > 0 ? <PruneButton /> : undefined}
        />
        {runs.length === 0 ? (
          <EmptyState
            title="Nothing evaluated yet"
            description="Rules are checked when you open your dashboard."
          />
        ) : (
          <ul className="divide-y divide-border-subtle border-t border-border-subtle">
            {latest.map((run) => (
              <li
                key={run.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-0.5 px-5 py-3 text-sm md:grid-cols-12"
              >
                <p className="font-medium wrap-anywhere text-text-primary md:col-span-3">
                  {ruleName.get(run.ruleId) ?? 'Deleted rule'}
                </p>
                <p
                  className={cn(
                    'text-right md:col-span-2 md:text-left',
                    run.status === 'error'
                      ? 'text-negative'
                      : run.status === 'fired'
                        ? 'font-medium text-text-primary'
                        : 'text-text-muted',
                  )}
                >
                  {STATUS_LABEL[run.status as keyof typeof STATUS_LABEL] ?? run.status}
                </p>
                <p className="text-pretty text-text-secondary first-letter:uppercase max-md:col-span-2 md:col-span-5">
                  {run.reason}
                </p>
                <p className="numeric text-xs text-text-muted max-md:col-span-2 md:col-span-2 md:text-right">
                  {when(run.firedAt)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <details className="group ui-card rounded-[var(--radius-card)] text-sm">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 text-base font-semibold tracking-tight text-text-primary [&::-webkit-details-marker]:hidden">
          How rules work
          <ChevronDown
            aria-hidden
            className="size-4 text-text-muted transition-transform group-open:rotate-180"
          />
        </summary>
        <ul className="grid gap-x-10 gap-y-3 px-5 pb-5 leading-6 text-pretty text-text-secondary md:grid-cols-2">
          <li>
            Each rule is one condition and one action, picked from a list: data, not code. Nothing
            you type is ever run.
          </li>
          <li>Rules check your own records when you open Today. Nothing outside your account.</li>
          <li>A rule acts once a day at most, so you are never spammed.</li>
          <li>The five you started with are yours to change, pause or delete.</li>
        </ul>
      </details>
    </div>
  );
}

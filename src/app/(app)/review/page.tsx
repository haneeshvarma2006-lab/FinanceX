import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import { requireUser } from '@/lib/auth/current-user';
import { cn } from '@/lib/cn';
import { Card } from '@/components/ui/card';
import { Money, PageHeader } from '@/components/ui/money';
import { todayFor } from '@/modules/dashboard/service';
import { TASK_CATEGORY_LABELS, type TaskCategory } from '@/modules/productivity/validators';
import { shiftWeek, weekContaining, type Finding } from '@/modules/review/analysis';
import { reviewWeek } from '@/modules/review/service';
import { formatMoney, ratioToPercent } from '@nestedflow/domain/money';
import { AdoptRule } from './adopt-rule';

export const metadata: Metadata = { title: 'Weekly review' };

const AREA: Record<Finding['area'], string> = {
  trading: 'Trading',
  money: 'Money',
  tasks: 'Tasks',
};

/** The week links: quiet secondary buttons. */
const WEEK_LINK =
  'inline-flex h-10 items-center gap-1 rounded-[var(--radius-control)] border border-border-subtle bg-surface-raised px-2.5 sm:gap-1.5 sm:px-3 text-sm whitespace-nowrap text-text-secondary transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:bg-surface-overlay hover:text-text-primary';

/**
 * One line of the week's statement: what it is about on the left, the record
 * on the right. Every line shares the same four columns, so figures line up
 * down the page.
 */
function Line({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="grid gap-x-6 gap-y-3 px-5 py-5 sm:px-6 lg:grid-cols-4">
      <div>
        <h2 className="text-base leading-6 font-semibold tracking-tight text-text-primary">
          {title}
        </h2>
        {note && <p className="mt-0.5 text-xs text-pretty text-text-muted">{note}</p>}
      </div>
      <div className="lg:col-span-3">{children}</div>
    </section>
  );
}

function Figures({ children }: { children: ReactNode }) {
  return <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-3">{children}</dl>;
}

/** Phone: label left, figure right. Wider: the figure under its label. */
function Figure({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: ReactNode;
  detail?: string;
  tone?: 'positive' | 'negative' | false;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 sm:block">
      <dt className="text-sm text-text-muted sm:text-xs">{label}</dt>
      <dd className="text-right sm:mt-1 sm:text-left">
        <span
          className={cn(
            'numeric text-base font-semibold tracking-tight whitespace-nowrap sm:text-lg lg:text-xl',
            tone
              ? { positive: 'text-positive', negative: 'text-negative' }[tone]
              : 'text-text-primary',
          )}
        >
          {value}
        </span>
        {detail && <span className="numeric block text-xs text-text-muted">{detail}</span>}
      </dd>
    </div>
  );
}

function rangeLabel(start: string, end: string, locale: string): string {
  const fmt = (iso: string, withMonth: boolean) =>
    new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: withMonth ? 'short' : undefined,
      timeZone: 'UTC',
    }).format(new Date(`${iso}T12:00:00Z`));
  return start.slice(5, 7) === end.slice(5, 7)
    ? `${fmt(start, false)}–${fmt(end, true)}`
    : `${fmt(start, true)} – ${fmt(end, true)}`;
}

export default async function ReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string | string[] }>;
}) {
  const user = await requireUser();
  const today = todayFor(user.timezone);
  const thisWeek = weekContaining(today);

  const { week: raw } = await searchParams;
  const asked = Array.isArray(raw) ? raw[0] : raw;
  // Only real past or current weeks; anything else falls back to this one.
  const week =
    asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) && !Number.isNaN(Date.parse(asked)) && asked <= today
      ? weekContaining(asked)
      : thisWeek;
  const isCurrent = week.start === thisWeek.start;
  const previous = shiftWeek(week, -1);
  const next = shiftWeek(week, 1);

  const { facts, review, elapsed } = await reviewWeek(user, week, today);
  const locale = user.locale || 'en-IN';
  const { tasks, money, trading } = facts;
  const mistake = review.mistake;
  const categories = Object.entries(tasks.byCategory)
    .filter(([key]) => key in TASK_CATEGORY_LABELS)
    .map(([key, n]) => `${TASK_CATEGORY_LABELS[key as TaskCategory]} ${n}`)
    .join(' · ');

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={
          <>
            Week of <em>{rangeLabel(week.start, week.end, locale)}</em>
          </>
        }
        description={
          isCurrent ? `So far: ${elapsed} of 7 days.` : 'How the week went, from your own records.'
        }
        action={
          <nav aria-label="Weeks" className="flex flex-wrap items-center gap-2">
            <Link href={`/review?week=${previous.start}`} className={WEEK_LINK}>
              <ArrowLeft aria-hidden className="size-3.5" />
              Previous week
            </Link>
            {!isCurrent && (
              <>
                <Link href="/review" className={WEEK_LINK}>
                  This week
                </Link>
                <Link
                  href={next.start === thisWeek.start ? '/review' : `/review?week=${next.start}`}
                  className={WEEK_LINK}
                >
                  Next week
                  <ArrowRight aria-hidden className="size-3.5" />
                </Link>
              </>
            )}
          </nav>
        }
      />

      {/* -------------------------------------------------- the one thing */}
      {mistake && (
        <section className="flex flex-col gap-6 rounded-[var(--radius-card)] bg-slab p-5 text-slab-ink sm:p-7 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <h2 className="text-base leading-6 font-semibold tracking-tight">
              The one thing to fix
            </h2>
            <p className="text-sm">
              {AREA[mistake.area]} · the costliest pattern in {isCurrent ? 'this' : 'that'}{' '}
              week&apos;s records
            </p>
            <p className="mt-5 max-w-3xl font-display text-3xl leading-none font-bold tracking-display text-pretty sm:text-4xl">
              {mistake.title}
            </p>
            <p className="mt-3 max-w-prose text-sm leading-6 text-pretty">{mistake.detail}</p>
          </div>
          {mistake.suggestion.kind === 'rule' ? (
            <AdoptRule template={mistake.suggestion.template} label={mistake.suggestion.label} />
          ) : mistake.suggestion.kind === 'covered' ? (
            <p className="flex max-w-xs items-start gap-2 text-sm">
              <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
              {mistake.suggestion.label}
            </p>
          ) : (
            <Link
              href={mistake.suggestion.href}
              className="inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-[var(--radius-control)] bg-slab-ink px-4.5 text-sm font-semibold text-slab transition-colors duration-[var(--duration-fast)] hover:bg-slab-ink/90 focus-visible:outline-slab-ink lg:self-end"
            >
              {mistake.suggestion.label}
              <ArrowRight aria-hidden className="size-3.5" />
            </Link>
          )}
        </section>
      )}

      {/* ------------------------------------------------- the statement */}
      <Card as="div" className="divide-y divide-border-subtle">
        {!mistake && (
          <Line title="Nothing costly stood out">
            <p className="max-w-prose text-sm leading-6 text-pretty text-text-secondary">
              Checked for losing streaks, feelings that cost money, spending above income or well up
              on last week, plans left undone and overdue work. None of them showed up.
            </p>
          </Line>
        )}

        {review.wins.length > 0 && (
          <Line title="What went well">
            <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-3">
              {review.wins.map((win) => (
                <li
                  key={win.text}
                  className="text-sm leading-6 font-medium text-pretty text-text-primary"
                >
                  {win.text}
                </li>
              ))}
            </ul>
          </Line>
        )}

        <Line title="Tasks" note={categories || undefined}>
          <Figures>
            <Figure label="Done" value={tasks.completed} />
            <Figure
              label="Planned and done"
              value={tasks.planned > 0 ? `${tasks.plannedDone} of ${tasks.planned}` : '—'}
            />
            <Figure
              label="Overdue now"
              value={tasks.overdueOpen}
              tone={tasks.overdueOpen > 0 && 'negative'}
            />
          </Figures>
        </Line>

        <Line
          title="Money"
          note={
            money && (
              <>
                {money.topCategory && (
                  <>
                    Biggest spend: {money.topCategory.name}{' '}
                    <Money
                      minor={money.topCategory.spentMinor}
                      currency={money.currency}
                      locale={locale}
                      className="whitespace-nowrap"
                    />
                    <br />
                  </>
                )}
                In {money.currency}, transfers excluded
              </>
            )
          }
        >
          {!money ? (
            <p className="text-sm text-text-secondary">
              No transactions {isCurrent ? 'this' : 'that'} week.
            </p>
          ) : (
            <Figures>
              <Figure
                label="In"
                tone={money.incomeMinor > 0n && 'positive'}
                value={
                  <Money minor={money.incomeMinor} currency={money.currency} locale={locale} />
                }
              />
              <Figure
                label="Out"
                tone={money.expenseMinor > 0n && 'negative'}
                value={
                  <Money minor={money.expenseMinor} currency={money.currency} locale={locale} />
                }
                detail={
                  money.previousExpenseMinor > 0n
                    ? `${money.expenseMinor > money.previousExpenseMinor ? 'up' : 'down'} from ${formatMoney(money.previousExpenseMinor, money.currency, { locale })} the week before`
                    : undefined
                }
              />
              <Figure
                label="Kept"
                value={
                  money.incomeMinor > 0n
                    ? `${ratioToPercent(money.incomeMinor - money.expenseMinor, money.incomeMinor)}%`
                    : '—'
                }
              />
            </Figures>
          )}
        </Line>

        <Line
          title="Trading"
          note={
            trading?.biggestLoss && (
              <>
                Biggest loss: {trading.biggestLoss.symbol}{' '}
                <Money
                  minor={trading.biggestLoss.pnlMinor}
                  currency={trading.currency}
                  locale={locale}
                  signed
                  className="whitespace-nowrap"
                />
              </>
            )
          }
        >
          {!trading || trading.closed === 0 ? (
            <p className="text-sm text-text-secondary">
              No trades closed {isCurrent ? 'this' : 'that'} week.
            </p>
          ) : (
            <Figures>
              <Figure label="Closed" value={trading.closed} />
              <Figure
                label="Win rate"
                value={`${Math.round((trading.wins / trading.closed) * 100)}%`}
              />
              <Figure
                label="Net"
                value={
                  <Money
                    minor={trading.netPnlMinor}
                    currency={trading.currency}
                    locale={locale}
                    signed
                  />
                }
              />
            </Figures>
          )}
        </Line>

        <Line title="Journal">
          <Figures>
            <Figure label="Diary entries" value={facts.notesWritten} />
            <Figure label="Decisions logged" value={facts.decisions.made} />
            <Figure
              label="Reviewed and right"
              value={
                facts.decisions.reviewed > 0
                  ? `${facts.decisions.right} of ${facts.decisions.reviewed}`
                  : '—'
              }
            />
          </Figures>
        </Line>
      </Card>
    </div>
  );
}

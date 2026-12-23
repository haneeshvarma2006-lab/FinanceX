import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { after } from 'next/server';
import { Check, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import { dayIn, shortDay } from '@/lib/dates';
import { requireUser } from '@/lib/auth/current-user';
import { Card, CardAction, CardBody, CardHeader } from '@/components/ui/card';
import { Badge, Money, PageHeader, Progress } from '@/components/ui/money';
import { buildTodaySnapshot, runAutomationRules } from '@/modules/dashboard/service';
import * as decisionsRepo from '@/modules/decisions/repository';
import * as financeRepo from '@/modules/finance/repository';
import { remindDueBills } from '@/modules/finance/service';
import { daysUntil, dueLabel } from '@/modules/finance/recurring';
import { formatMoney, type Currency } from '@nestedflow/domain/money';
import { buildWealth } from '@/modules/dashboard/wealth';
import { WealthPanel } from './wealth-panel';
import { brand } from '@/lib/brand';
import { hidePushNudge, hideSetupGuide } from './actions';
import * as push from '@/modules/push/service';
import * as marketsRepo from '@/modules/markets/repository';

export const metadata: Metadata = { title: 'Today' };

/**
 * The dashboard.
 *
 * Every number here is read from the user's own records. A widget with nothing
 * behind it says so and offers the one action that would give it something —
 * it never shows a plausible-looking placeholder, because a fabricated balance
 * or win rate is worse than an honest blank.
 */
export default async function TodayPage() {
  const user = await requireUser();

  const snapshot = await buildTodaySnapshot(user.id, user.timezone, user.baseCurrency);

  // The snapshot reports the instant it was built, so the page renders
  // time-relative state without reading a clock during render.
  const { renderedAt } = snapshot;

  // The user's own rules, evaluated against the same read the page renders,
  // so what they are told always matches what they can see.
  await runAutomationRules(user.id, snapshot);
  // The notification is raised now; the email goes after the page is sent.
  await remindDueBills(user.id, snapshot.today, after);
  const [dueDecisions, wealth, recurring, accounts, budgets, jar, devices, alerts] =
    await Promise.all([
      decisionsRepo.listDueDecisions(user.id, snapshot.today),
      buildWealth(user, snapshot.today),
      financeRepo.listSubscriptions(user.id),
      financeRepo.listAccounts(user.id),
      financeRepo.listBudgets(user.id),
      cookies(),
      push.devices(user.id),
      marketsRepo.countActiveAlerts(user.id),
    ]);
  const setup = {
    account: accounts.length > 0,
    budget: budgets.length > 0,
    bill: recurring.length > 0,
  };
  const showGuide =
    !(setup.account && setup.budget && setup.bill) &&
    !jar.has(`nf-setup-hidden-${user.id.slice(0, 8)}`);
  // Worth suggesting only when there is something to be reminded of, push can
  // be sent, and no device has it on yet.
  const showPushNudge =
    push.pushConfigured() &&
    devices.length === 0 &&
    (recurring.some((b) => b.status === 'active') || alerts > 0) &&
    !jar.has(`nf-push-nudge-hidden-${user.id.slice(0, 8)}`);
  // Bills due within three days, or already late.
  const dueBills = recurring.filter(
    (b) => b.status === 'active' && daysUntil(b.nextDueOn, snapshot.today) <= 3,
  );

  const nothingYet =
    !snapshot.tasks.hasData &&
    !snapshot.goals.hasData &&
    !snapshot.finance.hasData &&
    !snapshot.trading.hasData;

  const { tasks, goals, finance, trading } = snapshot;

  // Most pressing first: what is late, then what costs money, then what to review.
  const attention: React.ComponentProps<typeof Attention>[] = [];
  if (tasks.overdue > 0) {
    attention.push({
      href: '/tasks',
      title: `${tasks.overdue} overdue task${tasks.overdue === 1 ? '' : 's'}`,
      detail: 'Past the due time and still open.',
    });
  }
  for (const bill of dueBills) {
    attention.push({
      href: '/finance',
      title: `${bill.name}: ${dueLabel(bill.nextDueOn, snapshot.today).toLowerCase()}`,
      detail: `${formatMoney(bill.amountMinor, bill.currency as Currency)}. Tap Paid on Finance once it is done.`,
    });
  }
  if (finance.overBudget.length > 0) {
    attention.push({
      href: '/finance',
      title: `${finance.overBudget.length} budget${finance.overBudget.length === 1 ? '' : 's'} exceeded`,
      detail: 'Spending has passed the limit you set this month.',
    });
  }
  if (trading.consecutiveLosses >= 3) {
    attention.push({
      href: '/trading',
      title: `${trading.consecutiveLosses} losing trades in a row`,
      detail: 'Worth reviewing what they had in common before the next one.',
    });
  }
  for (const goal of goals.offTrack) {
    attention.push({
      href: '/tasks/goals',
      title: `${goal.title} is behind pace`,
      detail: `${goal.percent}% done, less than the time that has gone.`,
    });
  }
  if (dueDecisions.length > 0) {
    attention.push({
      href: '/notes/decisions',
      title:
        dueDecisions.length === 1
          ? `Review your decision: ${dueDecisions[0]!.title}`
          : `${dueDecisions.length} decisions ready to review`,
      detail:
        dueDecisions.length === 1
          ? 'Its review day has come. Was it the right call?'
          : 'Their review day has come. Was each the right call?',
    });
  }
  const calm = attention.length === 0;

  // Late first, then by day, then whatever has no day.
  const work = tasks.next
    .map((task) => ({
      ...task,
      overdue: task.dueAt !== null && new Date(task.dueAt).getTime() < renderedAt,
      day:
        task.scheduledFor ??
        (task.dueAt === null ? null : dayIn(new Date(task.dueAt), user.timezone)),
    }))
    .sort(
      (a, b) =>
        Number(b.overdue) - Number(a.overdue) || (a.day ?? '9999').localeCompare(b.day ?? '9999'),
    );

  const guide = showGuide && <SetupGuide done={setup} fresh={nothingYet} />;

  // The setup guide already offers a goal, so a new account is not asked twice.
  const goalsCard = !(showGuide && nothingYet) && (
    <Card className={cn('lg:col-span-2', !calm && 'md:col-span-full')}>
      <CardHeader
        title="Your goals"
        action={goals.hasData && <CardAction href="/tasks/goals">All goals</CardAction>}
      />
      {!goals.hasData ? (
        <Blank
          title="Start with a goal"
          body="An emergency fund, a prop challenge, a business. Tasks, money and trades can all point at it."
          href="/tasks/goals?new=goal"
          cta="Set your first goal"
        />
      ) : (
        <CardBody className="flex flex-col gap-5">
          {goals.items.map((goal) => (
            <div key={goal.id} className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-3 text-sm text-text-primary">
                <span className="flex min-w-0 items-center gap-2 font-medium">
                  <span className="truncate">{goal.title}</span>
                  {goal.offTrack && <Badge tone="warning">Behind pace</Badge>}
                </span>
                <span className="numeric shrink-0 font-semibold">{goal.percent}%</span>
              </div>
              <Progress
                value={goal.percent}
                label={`${goal.title} progress`}
                tone={goal.offTrack ? 'warning' : 'accent'}
              />
              <p className="numeric text-xs text-text-muted">
                {/* A yes-or-no goal has no amount to count towards. */}
                {goal.targetLabel === 'Done'
                  ? goal.currentLabel
                  : `${goal.currentLabel} of ${goal.targetLabel}`}
                {goal.daysRemaining !== null && goal.daysRemaining >= 0
                  ? ` · ${goal.daysRemaining} day${goal.daysRemaining === 1 ? '' : 's'} left`
                  : ''}
              </p>
            </div>
          ))}
        </CardBody>
      )}
    </Card>
  );

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <PageHeader
        eyebrow={longDate(snapshot.today)}
        title={
          <>
            {greeting(renderedAt, user.timezone)}, <em>{firstName(user.displayName)}</em>
          </>
        }
        description={calm && !nothingYet ? 'Nothing needs your attention right now.' : undefined}
      />

      {/* In the order a person asks: what needs me, what do I do today, how is
          my money. Then the areas in detail. One column on a phone. */}
      <div className="cascade-grid grid grid-cols-1 gap-4 md:grid-cols-6 lg:gap-5">
        {calm && guide}

        {!calm && (
          <Card labelledBy="attention" className="md:col-span-full lg:col-span-4">
            <CardHeader
              id="attention"
              title="Worth your attention"
              description={`${attention.length} thing${attention.length === 1 ? '' : 's'} waiting on you`}
            />
            <ul className="divide-y divide-border-subtle border-t border-border-subtle">
              {attention.map((item) => (
                <Attention key={`${item.href} ${item.title}`} {...item} />
              ))}
            </ul>
          </Card>
        )}

        <Card
          className={
            nothingYet && showGuide
              ? 'md:col-span-2'
              : cn('md:col-span-full', calm ? 'lg:col-span-4' : 'lg:col-span-2')
          }
        >
          <CardHeader
            title="Today's work"
            description={
              tasks.hasData ? `${tasks.completedToday} done · ${tasks.openTotal} open` : undefined
            }
            action={tasks.hasData && <CardAction href="/tasks">All tasks</CardAction>}
          />
          {!tasks.hasData ? (
            <Blank
              title="No tasks yet"
              body="Add the one thing you most want to finish today."
              href="/tasks"
              cta="Add your first task"
              primary={!showGuide}
            />
          ) : work.length === 0 ? (
            <Blank
              title="Nothing open"
              body={`You have completed ${tasks.completedToday} today and nothing is outstanding.`}
              href="/tasks"
              cta="Add a task"
            />
          ) : (
            <ul className="divide-y divide-border-subtle border-t border-border-subtle">
              {work.map((task) => (
                <li
                  key={task.id}
                  className="flex min-h-12 items-center justify-between gap-3 px-5 py-3"
                >
                  <span className="line-clamp-2 min-w-0 text-sm wrap-anywhere text-text-primary">
                    {task.title}
                  </span>
                  {task.overdue ? (
                    <Badge tone="negative">Overdue</Badge>
                  ) : task.day ? (
                    <span
                      className={cn(
                        'shrink-0 text-xs',
                        task.day === snapshot.today
                          ? 'font-medium text-text-primary'
                          : 'text-text-muted',
                      )}
                    >
                      {daysUntil(task.day, snapshot.today) === 1
                        ? 'Tomorrow'
                        : shortDay(task.day, snapshot.today)}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* With nothing waiting, goals take the place beside today's work. */}
        {calm && goalsCard}

        {!nothingYet && (
          <div className="md:col-span-full">
            <WealthPanel wealth={wealth} locale={user.locale || 'en-IN'} />
          </div>
        )}

        {!calm && guide}
        {!calm && goalsCard}

        <Card className={cn('flex flex-col', areaSpan(calm, nothingYet && showGuide))}>
          <CardHeader
            title="Money this month"
            action={finance.hasData && <CardAction href="/finance">Finance</CardAction>}
          />
          {!finance.hasData ? (
            <Blank
              title="No accounts yet"
              body="Add an account, then record what you actually spent."
              href="/finance?new=account"
              cta="Add an account"
            />
          ) : (
            <Lines>
              <Line label="In">
                <Money
                  minor={finance.incomeMinor}
                  currency={finance.currency}
                  className={finance.incomeMinor > 0n ? 'text-positive' : undefined}
                />
              </Line>
              <Line label="Out">
                <Money
                  minor={finance.expenseMinor}
                  currency={finance.currency}
                  className={finance.expenseMinor > 0n ? 'text-negative' : undefined}
                />
              </Line>
              <Line label="Balance now">
                <Money minor={finance.balanceMinor} currency={finance.currency} />
              </Line>
            </Lines>
          )}
        </Card>

        <Card className={cn('flex flex-col', areaSpan(calm, nothingYet && showGuide))}>
          <CardHeader
            title="Trading"
            action={trading.hasData && <CardAction href="/trading">Journal</CardAction>}
          />
          {!trading.hasData ? (
            <Blank
              title="No trading account yet"
              body={`Journal trades you placed elsewhere. ${brand.name} places no orders.`}
              href="/trading?new=account"
              cta="Set up the journal"
            />
          ) : trading.closedTrades === 0 ? (
            <CardBody>
              <p className="text-sm text-pretty text-text-secondary">
                {trading.openTrades > 0
                  ? `${trading.openTrades} open position${trading.openTrades === 1 ? '' : 's'}. Statistics appear once a trade is closed.`
                  : 'No trades recorded yet. Log one to start building a history.'}
              </p>
            </CardBody>
          ) : (
            <Lines>
              <Line label="Realised, all time">
                <Money minor={trading.netPnlMinor} currency={trading.currency} signed />
              </Line>
              <Line label="Win rate">{trading.winRatePercent}%</Line>
              <Line label="Trades closed">{trading.closedTrades}</Line>
            </Lines>
          )}
        </Card>

        {/* A suggestion, not a task: it waits at the end of the page. */}
        {showPushNudge && (
          <Card labelledBy="push-nudge" className="md:col-span-full">
            <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h2
                  id="push-nudge"
                  className="text-base font-semibold tracking-tight text-text-primary"
                >
                  Get reminders on your lock screen
                </h2>
                <p className="mt-0.5 text-sm text-pretty text-text-secondary">
                  {`Bill reminders and price alerts, on your phone even when ${brand.name} is closed.`}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link href="/settings/notifications" className={cn(PILL, SECONDARY)}>
                  Set up
                </Link>
                <form action={hidePushNudge}>
                  <button type="submit" className={cn(PILL, GHOST)}>
                    Not now
                  </button>
                </form>
              </div>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

/** Three to a row beside another card (goals, or the empty tasks card), two to a row alone. */
const areaSpan = (calm: boolean, empty: boolean) =>
  empty ? 'md:col-span-2' : cn('md:col-span-3', !calm && 'lg:col-span-2');

/**
 * Figures as lines on a statement: the name on the left, the amount on the
 * right. The lines share the height of the card when a taller one sits beside it.
 */
function Lines({ children }: { children: React.ReactNode }) {
  return (
    <dl className="grid flex-1 auto-rows-fr divide-y divide-border-subtle border-t border-border-subtle">
      {children}
    </dl>
  );
}

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 px-5 py-3">
      <dt className="text-sm text-text-secondary">{label}</dt>
      <dd className="numeric text-base font-semibold whitespace-nowrap text-text-primary">
        {children}
      </dd>
    </div>
  );
}

function Attention({
  href,
  title,
  detail,
}: {
  href: '/tasks' | '/tasks/goals' | '/finance' | '/trading' | '/notes/decisions';
  title: string;
  detail: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className={cn(
          'group flex items-center gap-4 px-5 py-3',
          'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
          'hover:bg-surface-overlay',
        )}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-pretty wrap-anywhere text-text-primary">
            {title}
          </span>
          <span className="mt-0.5 block text-xs text-pretty text-text-muted">{detail}</span>
        </span>
        <ChevronRight
          aria-hidden
          className={cn(
            'size-4 shrink-0 text-text-muted',
            'transition-transform duration-[var(--duration-fast)] ease-(--ease-out-soft)',
            'group-hover:translate-x-0.5',
          )}
        />
      </Link>
    </li>
  );
}

/**
 * Action pills, matching the shared Button styles (see docs/DESIGN.md) for
 * the links and small forms that cannot use <Button> itself.
 */
const PILL = cn(
  'inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[var(--radius-control)] px-4 text-sm whitespace-nowrap',
  'transition-[background-color,border-color,color,box-shadow] duration-[var(--duration-fast)] ease-(--ease-out-soft)',
);
/** Solid cobalt: only ever the single most important action on the screen. */
const PRIMARY = 'bg-accent font-semibold text-accent-contrast hover:brightness-110';
const SECONDARY = cn(
  'border border-border-strong bg-surface-raised font-medium text-text-primary',
  'hover:bg-surface-overlay',
);
/** Everything else you can do: cobalt words, no box, still a full tap target. */
const QUIET = '-ml-4 font-medium text-accent hover:underline';
const GHOST = 'text-text-secondary hover:bg-surface-overlay/70 hover:text-text-primary';

/** An honest blank: what is missing, and the action that fixes it. */
function Blank({
  title,
  body,
  href,
  cta,
  primary = false,
}: {
  title: string;
  body: string;
  href: '/tasks' | '/tasks/goals?new=goal' | '/finance?new=account' | '/trading?new=account';
  cta: string;
  /** Wear the solid cobalt of the screen's primary action. */
  primary?: boolean;
}) {
  return (
    <div className={cn('px-5', primary ? 'pb-5' : 'pb-3')}>
      <p className="text-sm font-medium text-text-primary">{title}</p>
      <p className="mt-0.5 max-w-prose text-sm text-pretty text-text-secondary">{body}</p>
      <Link href={href} className={cn(PILL, primary ? cn('mt-4', PRIMARY) : cn('mt-1', QUIET))}>
        {cta}
      </Link>
    </div>
  );
}

const SETUP_STEPS = [
  {
    key: 'account',
    href: '/finance?new=account',
    title: 'Add your bank account',
    body: 'The account or card your money moves through. Just a name and a balance, no bank login.',
    cta: 'Add account',
  },
  {
    key: 'budget',
    href: '/finance?new=budget',
    title: 'Set a monthly budget',
    body: 'A limit for one category, like Food or Fuel. It fills up as you spend and warns you at 80%.',
    cta: 'Set a budget',
  },
  {
    key: 'bill',
    href: '/finance?new=bill',
    title: 'Add a bill that repeats',
    body: 'Rent, Netflix, an EMI or your phone. You get a reminder three days before it is due.',
    cta: 'Add a bill',
  },
] as const;

/**
 * The setup guide: three steps that make Finance useful from day one, each a
 * tap away and ticked off as it is done. It stays until all three are done
 * or the person hides it.
 */
function SetupGuide({
  done,
  fresh,
}: {
  done: Record<(typeof SETUP_STEPS)[number]['key'], boolean>;
  fresh: boolean;
}) {
  const count = SETUP_STEPS.filter((s) => done[s.key]).length;
  const next = SETUP_STEPS.find((s) => !done[s.key])?.key;
  return (
    <Card className="md:col-span-full" labelledBy="setup-guide">
      {/* Wide screens: the promise and the progress on the left, the steps
          on the right. A phone reads it top to bottom. */}
      <div className="grid grid-cols-1 gap-x-12 gap-y-5 p-5 sm:p-7 lg:grid-cols-12 lg:grid-rows-[auto_1fr]">
        <div className="flex flex-col gap-5 lg:col-span-5">
          <div>
            <h2
              id="setup-guide"
              className={cn(
                'font-display leading-none font-bold tracking-display text-balance text-text-primary',
                fresh ? 'text-3xl sm:text-4xl' : 'text-2xl',
              )}
            >
              Set up your money in 3 steps
            </h2>
            <p className="mt-3 max-w-md text-sm text-pretty text-text-secondary">
              Each takes under a minute. {count} of 3 done.
              {fresh &&
                ` ${brand.name} never invents a balance, streak or win rate: every number here comes from you.`}
            </p>
          </div>
          {/* An empty track reads as a stray line, so the bar arrives with the first step. */}
          {count > 0 && (
            <Progress
              value={count}
              max={3}
              label={`Setup: ${count} of 3 steps done`}
              tone="accent"
            />
          )}
        </div>

        <ol className="flex flex-col divide-y divide-border-subtle border-y border-border-subtle lg:col-span-7 lg:row-span-2 lg:border-y-0">
          {SETUP_STEPS.map((step, i) => {
            const finished = done[step.key];
            const current = step.key === next;
            return (
              <li
                key={step.key}
                className={cn(
                  'flex flex-col gap-x-5 py-4 sm:flex-row sm:items-center lg:first:pt-0 lg:last:pb-0',
                  current && 'gap-y-4',
                )}
              >
                <div className="flex min-w-0 flex-1 items-start gap-4">
                  <span
                    aria-hidden
                    className={cn(
                      'numeric flex h-6 w-4 shrink-0 items-center justify-center text-base font-semibold',
                      finished || current ? 'text-accent' : 'text-text-muted',
                    )}
                  >
                    {finished ? <Check className="size-4" /> : i + 1}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={cn(
                        'text-sm leading-6 font-semibold',
                        finished ? 'text-text-muted' : 'text-text-primary',
                      )}
                    >
                      <span className="sr-only">Step {i + 1}: </span>
                      {step.title}
                      {finished && <span className="sr-only"> (done)</span>}
                    </p>
                    {!finished && (
                      <p className="mt-0.5 text-sm text-pretty text-text-secondary">{step.body}</p>
                    )}
                    {step.key === 'account' && !finished && (
                      <Link
                        href="/finance/import"
                        className="inline-flex min-h-10 items-center py-2 text-sm font-medium text-accent hover:underline"
                      >
                        Have a bank statement PDF? Import it instead
                      </Link>
                    )}
                  </div>
                </div>
                {!finished && (
                  <Link
                    href={step.href}
                    className={cn(
                      PILL,
                      current ? PRIMARY : cn(QUIET, 'ml-4 self-start sm:-mr-4 sm:self-center'),
                    )}
                  >
                    {step.cta}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>

        <div className="flex flex-wrap items-center gap-x-4 text-sm lg:col-span-5 lg:col-start-1 lg:row-start-2 lg:self-start">
          {fresh && (
            <Link href="/tasks/goals?new=goal" className={cn(PILL, QUIET)}>
              Start with a goal instead
            </Link>
          )}
          <form action={hideSetupGuide}>
            <button type="submit" className={cn(PILL, GHOST, '-ml-4')}>
              Hide this guide
            </button>
          </form>
        </div>
      </div>
    </Card>
  );
}

/** Morning, afternoon or evening where the user is, not where the server is. */
function greeting(at: number, timeZone: string): string {
  let hour = 12;
  try {
    hour = Number(
      new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(
        new Date(at),
      ),
    );
  } catch {
    // An unknown zone keeps the neutral midday greeting.
  }
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** "Haneesh Varma" → "Haneesh". A single name is used whole. */
function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

/** `2026-09-27` → `Sunday, 27 September`. The ISO day is already the user's own. */
function longDate(isoDay: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${isoDay}T00:00:00Z`));
}

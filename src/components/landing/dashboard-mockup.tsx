import type { ReactNode } from 'react';
import { LogoMark } from '@/components/ui/logo-mark';
import { Sparkline } from '@/components/ui/sparkline';
import { Wordmark } from '@/components/ui/wordmark';
import { cn } from '@/lib/cn';
import {
  equityCurve,
  EXAMPLE_NOTE,
  goals,
  goalsAverage,
  netWorth,
  netWorthSeries,
  savingsRate,
  tasksWeek,
  tradeStats,
} from './data';
import { Panel, Rows, Rupees, TaskRow } from './screen';

/**
 * The hero picture: the Today screen as it is, on a good morning.
 *
 * Real markup built from the app's own parts, so it is sharp at any size,
 * readable by assistive tech, and honest about what you get. It says
 * "Example data" in its own top bar.
 */

const NAV = ['Today', 'Tasks', 'Notes', 'Finance', 'Trading', 'Rules'];

const VALUE = 'font-display text-base font-bold tracking-display @xs:text-lg @xl:text-2xl';

function Tile({ label, detail, children }: { label: string; detail: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 bg-surface-raised p-4 sm:p-5">
      <dt className="text-sm text-text-secondary">{label}</dt>
      <dd className="flex min-w-0 flex-col gap-2 text-text-primary">{children}</dd>
      <dd className="text-xs text-pretty text-text-muted">{detail}</dd>
    </div>
  );
}

function Wealth() {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-border-subtle bg-border-subtle lg:grid-cols-4">
      <div className="col-span-2 flex flex-col justify-center gap-2 bg-slab p-4 text-slab-ink sm:p-7 lg:row-span-2">
        <dt className="text-sm opacity-85">Net worth in INR</dt>
        <dd>
          <Rupees
            amount={netWorth}
            className="font-display text-2xl leading-none font-bold tracking-display @xs:text-3xl @xl:text-5xl"
          />
          <Sparkline
            accent="slab"
            values={netWorthSeries.map(BigInt)}
            label="Net worth over twelve months, rising with two small dips"
            className="mt-5 h-12 sm:h-16"
          />
        </dd>
        <dd className="text-xs opacity-75">Oct to now</dd>
      </div>
      <Tile label="Savings rate" detail="kept of this month’s income">
        <span className={cn('numeric', VALUE)}>{savingsRate}%</span>
      </Tile>
      <Tile
        label="Goals"
        detail={`average of ${Object.keys(goals).length} · ${Object.values(goals).filter((g) => !g.behind).length} on pace`}
      >
        <span className={cn('numeric', VALUE)}>{goalsAverage}%</span>
      </Tile>
      <Tile
        label="Trading · 30 days"
        detail={`${tradeStats.closed} closed · ${tradeStats.winRate}% won`}
      >
        <Rupees amount={tradeStats.net} signed className={VALUE} />
        <Sparkline
          accent="trading"
          values={equityCurve.map(BigInt)}
          label="Cumulative result of the last twelve trades, ending higher despite a losing streak"
        />
      </Tile>
      <Tile
        label="Tasks · this week"
        detail={`planned and done · ${tasksWeek.completed} finished in all`}
      >
        <span className={cn('numeric', VALUE)}>
          {tasksWeek.plannedDone}/{tasksWeek.planned}
        </span>
      </Tile>
    </dl>
  );
}

function Notice({ title, detail }: { title: string; detail: string }) {
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <p className="text-sm font-medium text-text-primary">{title}</p>
      <p className="mt-0.5 text-xs text-pretty text-text-muted">{detail}</p>
    </li>
  );
}

export function DashboardMockup() {
  return (
    <figure
      aria-label="The Today screen, shown with example data"
      className="@container overflow-hidden rounded-[var(--radius-card)] border border-border-subtle bg-surface-sunken shadow-(--shadow-overlay)"
    >
      <div className="flex h-13 items-center gap-5 border-b border-border-subtle bg-surface-raised px-4 sm:px-6">
        <span aria-hidden className="flex items-center gap-2">
          <LogoMark className="size-6" />
          <Wordmark className="text-sm text-text-primary" />
        </span>
        <span aria-hidden className="hidden h-full gap-5 text-sm text-text-secondary md:flex">
          {NAV.map((item, i) => (
            <span
              key={item}
              className={cn(
                'flex items-center border-b-2',
                i === 0 ? 'border-accent font-semibold text-text-primary' : 'border-transparent',
              )}
            >
              {item}
            </span>
          ))}
        </span>
        <span className="ml-auto rounded-[var(--radius-control)] border border-border-subtle bg-surface-inset px-2 py-0.5 text-xs text-text-secondary">
          {EXAMPLE_NOTE.replace(' for illustration', '')}
        </span>
      </div>

      <div className="flex flex-col gap-4 p-3 pt-5 sm:gap-5 sm:p-6">
        <div className="px-1 sm:px-0">
          <p className="text-sm text-text-muted">Thursday</p>
          <p className="font-display text-2xl leading-tight font-bold tracking-display text-text-primary sm:text-3xl">
            Good morning
          </p>
        </div>
        <Wealth />
        {/* The phone picture stops at the figures: enough to know the screen. */}
        <div className="hidden gap-5 sm:grid sm:grid-cols-2">
          <Panel title="Worth your attention" className="border-warning/50">
            <Rows>
              <Notice
                title="1 budget exceeded"
                detail="Spending has passed the limit you set this month."
              />
              <Notice
                title="House deposit is behind pace"
                detail="At 30%, with less time left than that."
              />
            </Rows>
          </Panel>
          <Panel title="Today's work">
            <Rows>
              <TaskRow title="Review the last three losing trades" when="Today" />
              <TaskRow title="Pay the credit card bill" when="Tomorrow" />
            </Rows>
          </Panel>
        </div>
      </div>
    </figure>
  );
}

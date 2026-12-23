import type { ReactNode } from 'react';
import { Badge, Money, Progress } from '@/components/ui/money';
import { cn } from '@/lib/cn';
import { EXAMPLE_NOTE, goalPercent, type Budget, type Goal } from './data';

/**
 * The pieces the product pictures are built from.
 *
 * They use the app's own components and colours wherever one exists, so a
 * change to the product changes the picture of it. Nothing in a picture can
 * be clicked, and its titles are not headings: the page's outline is the
 * page's own.
 */

/** A crop of the app: its grey page with white cards on it, and the label. */
export function Screen({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <figure aria-label={label} className="flex min-w-0 flex-col">
      <div
        className={cn(
          'grid flex-1 gap-3 rounded-[var(--radius-card)] border border-border-subtle bg-surface-sunken p-3 sm:gap-4 sm:p-4',
          className,
        )}
      >
        {children}
      </div>
      <figcaption className="mt-3 text-xs text-brand-ink-subtle">{EXAMPLE_NOTE}</figcaption>
    </figure>
  );
}

/** One white card in a picture, with an optional title line. */
export function Panel({
  title,
  aside,
  className,
  children,
}: {
  title?: ReactNode;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col gap-3 rounded-[var(--radius-card)] border border-border-subtle bg-surface-raised p-4 sm:p-5',
        className,
      )}
    >
      {title && (
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-base font-semibold tracking-tight text-text-primary">{title}</p>
          {aside && <p className="shrink-0 text-xs text-text-muted">{aside}</p>}
        </div>
      )}
      {children}
    </div>
  );
}

/** Whole rupees, written the way the app writes money. Never wraps. */
export function Rupees({
  amount,
  signed,
  className,
}: {
  amount: number;
  signed?: boolean;
  className?: string;
}) {
  return (
    <Money
      minor={BigInt(amount) * 100n}
      currency="INR"
      signed={signed}
      className={cn('whitespace-nowrap', className)}
    />
  );
}

/** Rows inside a panel, separated by hairlines. */
export function Rows({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <ul className={cn('flex flex-col divide-y divide-border-subtle/70', className)}>{children}</ul>
  );
}

const ROW = 'py-3 first:pt-0 last:pb-0';

export function BudgetRow({ budget }: { budget: Budget }) {
  const left = budget.limit - budget.spent;
  const used = Math.round((budget.spent / budget.limit) * 100);
  return (
    <li className={cn('flex flex-col gap-2.5', ROW)}>
      <div>
        <p className="flex items-center gap-2 text-sm font-medium text-text-primary">
          {budget.name}
          {left < 0 ? (
            <Badge tone="negative">Over</Badge>
          ) : used >= 80 ? (
            <Badge tone="warning">{used}% used</Badge>
          ) : null}
        </p>
        <p className="mt-0.5 text-xs text-text-muted">
          <Rupees amount={budget.spent} /> of <Rupees amount={budget.limit} />
          {' · '}
          {left < 0 ? (
            <span className="whitespace-nowrap text-negative">
              <Rupees amount={-left} /> over
            </span>
          ) : (
            <span className="whitespace-nowrap">
              <Rupees amount={left} /> left
            </span>
          )}
        </p>
      </div>
      <Progress
        value={used}
        label={`${budget.name} budget used`}
        tone={left < 0 ? 'negative' : used >= 80 ? 'warning' : 'positive'}
      />
    </li>
  );
}

export function GoalRow({ goal }: { goal: Goal }) {
  return (
    <li className="flex flex-col gap-2.5">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-text-primary">
            {goal.name}
            {goal.behind && <Badge tone="warning">Behind pace</Badge>}
          </p>
          <p className="mt-0.5 text-xs text-text-muted">
            <Rupees amount={goal.saved} /> of <Rupees amount={goal.target} />
          </p>
        </div>
        <p className="numeric text-sm font-semibold text-text-primary">{goalPercent(goal)}%</p>
      </div>
      <Progress
        value={goalPercent(goal)}
        label={`${goal.name} progress`}
        tone={goal.behind ? 'warning' : 'positive'}
      />
    </li>
  );
}

/** An open task: the ring you tap to finish it, the title, and when. */
export function TaskRow({
  title,
  when,
  badge,
}: {
  title: string;
  when: string;
  badge?: ReactNode;
}) {
  return (
    <li className={cn('flex items-start gap-3', ROW)}>
      <span
        aria-hidden
        className="mt-0.5 size-4 shrink-0 rounded-full border border-border-strong"
      />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-text-primary">
          {title}
          {badge}
        </p>
        <p className="mt-0.5 text-xs text-text-muted">{when}</p>
      </div>
    </li>
  );
}

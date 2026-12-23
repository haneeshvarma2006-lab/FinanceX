import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * The card: a white sheet on the page, a hairline border, nothing else. No
 * shadow, glow or coloured edge, so the figures inside are what stands out.
 */

/** Which domain a card belongs to. Colour is never the only signal. */
export type Accent = 'tasks' | 'goals' | 'habits' | 'finance' | 'trading' | 'accent';

export const ACCENT_CHIP: Record<Accent, string> = {
  tasks: 'bg-tasks/12 text-tasks ring-tasks/25',
  goals: 'bg-tasks/12 text-tasks ring-tasks/25',
  habits: 'bg-habits/12 text-habits ring-habits/25',
  finance: 'bg-finance/12 text-finance ring-finance/25',
  trading: 'bg-trading/12 text-trading ring-trading/25',
  accent: 'bg-surface-overlay text-text-secondary ring-border-subtle',
};

export function Card({
  children,
  className,
  as: Tag = 'section',
  tone,
  labelledBy,
}: {
  children: ReactNode;
  className?: string;
  as?: 'section' | 'div' | 'article';
  /** The id of the card's heading, so the card is a named region. */
  labelledBy?: string;
  /** Tints the border only. The card surface never changes colour. */
  tone?: 'warning' | 'negative' | 'accent';
}) {
  return (
    <Tag
      aria-labelledby={labelledBy}
      className={cn(
        // min-w-0: as a grid item it takes the width it is given, so nothing
        // inside a card can push a phone page wider than the screen.
        'relative isolate min-w-0 overflow-clip rounded-[var(--radius-card)] border bg-surface-raised',
        tone
          ? {
              warning: 'border-warning/50',
              negative: 'border-negative/50',
              accent: 'border-accent/50',
            }[tone]
          : 'border-border-subtle',
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export function CardHeader({
  title,
  description,
  action,
  icon,
  id,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
  id?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-5 pt-5 pb-3">
      {/* The title wraps between words first; only then does the action drop below. */}
      <div className="flex max-w-full flex-1 items-center gap-3">
        {icon && (
          <span aria-hidden className="shrink-0 text-text-muted [&>svg]:size-4.5">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h2
            id={id}
            className="text-base leading-6 font-semibold tracking-tight break-words text-text-primary"
          >
            {title}
          </h2>
          {description && <p className="mt-0.5 text-xs text-text-muted">{description}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/**
 * The link out of a card to the section it summarises.
 *
 * A chevron rather than an underline: the card is a summary, and the arrow
 * says "there is more of this over here" without competing with the figures
 * it sits beside.
 */
export function CardAction({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href as '/tasks'}
      className={cn(
        // Padding a thumb can hit, taken back by the margin so nothing moves.
        'group -my-2.5 inline-flex items-center gap-0.5 py-2.5 text-sm font-medium text-accent',
        'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
        'hover:underline',
      )}
    >
      {children}
      <ChevronRight
        aria-hidden
        className={cn(
          'size-3.5',
          'transition-transform duration-[var(--duration-fast)] ease-(--ease-out-soft)',
          'group-hover:translate-x-0.5',
        )}
      />
    </Link>
  );
}

export function CardBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('px-5 pt-2 pb-5', className)}>{children}</div>;
}

/**
 * A row of figures.
 *
 * Hairline rules between the columns rather than whitespace alone: a set of
 * numbers that is visibly one object reads as a summary, where three floating
 * numbers read as three unrelated facts. The rules disappear in a narrow card,
 * where the figures sit two to a row.
 *
 * It measures its own card, not the screen, and a figure that does not fit
 * beside its neighbour takes the next line whole.
 */
export function StatGrid({ children, columns = 3 }: { children: ReactNode; columns?: 2 | 3 | 4 }) {
  return (
    <div className="@container">
      <dl
        className={cn(
          'flex flex-wrap gap-x-4 gap-y-5 *:grow *:basis-2/5',
          // Three in a narrow card: the first is the headline, a balance or a
          // total, so it takes the full width, set larger, above the others.
          columns === 3 &&
            '@max-lg:[&>*:first-child]:basis-full @max-lg:[&>*:first-child_dd]:text-3xl @max-lg:[&>*:first-child_dd:has([data-long])]:text-2xl',
          columns !== 2 && '@lg:*:basis-0',
          '@lg:gap-x-0 @lg:divide-x @lg:divide-border-subtle',
          // Pulls the first column flush with the card padding while the
          // dividers still sit centred in the gutter.
          '@lg:[&>*]:px-5 @lg:[&>*:first-child]:pl-0 @lg:[&>*:last-child]:pr-0',
        )}
      >
        {children}
      </dl>
    </div>
  );
}

/**
 * A single figure with its label.
 *
 * Extracted because a KPI rendered slightly differently on each page is the
 * clearest sign of a template rather than a product.
 */
export function Stat({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  tone?: 'positive' | 'negative' | 'muted';
}) {
  const valueTone = {
    positive: 'text-positive',
    negative: 'text-negative',
    muted: 'text-text-secondary',
  }[tone ?? 'muted'];

  return (
    <div>
      <dt className="text-xs font-medium text-text-muted">{label}</dt>
      <dd
        className={cn(
          // Never truncated and never broken inside the number: StatGrid gives
          // a wide figure its own line. Clipped upwards only, for the roll-in.
          'numeric mt-2 overflow-y-clip text-xl leading-tight font-semibold tracking-tight whitespace-nowrap',
          'sm:text-2xl sm:has-data-long:text-xl',
          tone ? valueTone : 'text-text-primary',
        )}
      >
        <span className="stat-roll">{value}</span>
      </dd>
      {detail && <p className="numeric mt-1 text-xs text-text-muted">{detail}</p>}
    </div>
  );
}

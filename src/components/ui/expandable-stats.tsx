'use client';

import { useId, useState, type ReactNode } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';

export type ExpandableStat = {
  key: string;
  label: string;
  value: ReactNode;
  tone?: 'positive' | 'negative';
  /** What opens under the row: the history behind the figure. */
  detail: ReactNode;
  /** Names the button, e.g. "Show what you spent this month". */
  action: string;
};

/**
 * A row of headline figures, each with a chevron that opens the history
 * behind it — the accounts behind a balance, the payments behind an income,
 * the categories and purchases behind a month's spending. One opens at a
 * time, underneath, inside the same box.
 *
 * This is the whole panel, so it needs no Card around it. The first figure is
 * the page's slab: the one solid block of cobalt on the screen, so the number
 * that matters is found before anything is read.
 */
export function ExpandableStats({ stats }: { stats: readonly ExpandableStat[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const baseId = useId();
  const current = stats.find((s) => s.key === open);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-w-0 flex-col overflow-hidden rounded-[var(--radius-card)] border border-border-subtle bg-surface-raised">
        {/* Two to a row, until a figure needs the whole width. The one-pixel gap
          shows the rule between them, whichever way they fall. */}
        <div className="flex grow flex-wrap gap-px bg-border-subtle">
          {stats.map((stat, i) => {
            const expanded = open === stat.key;
            return (
              // Label and figure share one parent, so the pair reads (and is
              // found) as one unit; the chevron sits in its top corner.
              <div
                key={stat.key}
                className={cn(
                  'relative px-4 sm:px-5',
                  i === 0
                    ? 'w-full bg-slab pt-5 pb-6 text-slab-ink'
                    : 'grow basis-2/5 bg-surface-raised py-4',
                )}
              >
                <p
                  className={cn(
                    'pr-8 text-sm',
                    i === 0 ? 'opacity-85' : 'text-text-muted max-sm:text-xs',
                  )}
                >
                  {stat.label}
                </p>
                <p
                  className={cn(
                    'numeric mt-1 overflow-y-clip font-display leading-tight font-bold tracking-display',
                    i === 0 ? '@container' : 'text-lg whitespace-nowrap sm:text-2xl',
                    stat.tone === 'positive' && 'text-positive',
                    stat.tone === 'negative' && 'text-negative',
                  )}
                >
                  <span
                    className={cn(
                      'stat-roll',
                      // As large as the slab allows, a step smaller once the
                      // amount runs to lakhs and crores.
                      i === 0 &&
                        'text-2xl leading-tight @3xs:text-3xl @3xs:leading-tight @xs:text-display @xs:leading-tight @md:text-6xl @md:leading-tight has-data-long:text-2xl @xs:has-data-long:text-3xl @lg:has-data-long:text-5xl',
                    )}
                  >
                    {stat.value}
                  </span>
                </p>
                <button
                  type="button"
                  onClick={() => setOpen(expanded ? null : stat.key)}
                  aria-expanded={expanded}
                  aria-controls={`${baseId}-panel`}
                  aria-label={stat.action}
                  title={stat.action}
                  className={cn(
                    'absolute right-1.5 inline-flex size-10 items-center justify-center rounded-[var(--radius-control)]',
                    'transition-colors duration-[var(--duration-fast)]',
                    // Inset, or the box would clip the ring.
                    'focus-visible:-outline-offset-4!',
                    i === 0
                      ? 'top-2.5 hover:bg-slab-ink/15 focus-visible:outline-slab-ink!'
                      : 'top-1.5 text-text-muted hover:bg-surface-overlay hover:text-text-primary',
                  )}
                >
                  <ChevronDown
                    aria-hidden
                    className={cn(
                      'size-4 transition-transform duration-[var(--duration-base)] ease-(--ease-out-soft)',
                      expanded && 'rotate-180',
                    )}
                  />
                </button>
              </div>
            );
          })}
        </div>

        <div id={`${baseId}-panel`} aria-live="polite">
          <AnimatePresence initial={false} mode="wait">
            {current && (
              <motion.div
                key={current.key}
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="border-t border-border-subtle px-5 py-5">{current.detail}</div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}

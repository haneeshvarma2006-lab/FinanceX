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
 * time, in a panel that grows under the row.
 *
 * The first figure is the page's slab: the one solid block of cobalt on the
 * screen, so the number that matters is found before anything is read.
 */
export function ExpandableStats({ stats }: { stats: readonly ExpandableStat[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const baseId = useId();
  const current = stats.find((s) => s.key === open);

  return (
    <MotionConfig reducedMotion="user">
      <div className="grid grid-cols-2 gap-3">
        {stats.map((stat, i) => {
          const expanded = open === stat.key;
          return (
            // Label and figure share one parent, so the pair reads (and is
            // found) as one unit; the chevron sits in its top corner.
            <div
              key={stat.key}
              className={cn(
                'relative min-w-0 rounded-[var(--radius-control)] p-4',
                i === 0 ? 'col-span-2 bg-slab pt-5 pb-6 text-slab-ink sm:px-5' : 'bg-surface-inset',
              )}
            >
              <p className={cn('pr-9 text-sm', i === 0 ? 'opacity-85' : 'text-text-muted')}>
                {stat.label}
              </p>
              <p
                className={cn(
                  'numeric mt-1 overflow-hidden font-display font-bold tracking-display break-words',
                  i === 0 ? 'text-5xl leading-tight sm:text-6xl' : 'text-2xl',
                  stat.tone === 'positive' && 'text-positive',
                  stat.tone === 'negative' && 'text-negative',
                )}
              >
                <span className="stat-roll max-w-full">{stat.value}</span>
              </p>
              <button
                type="button"
                onClick={() => setOpen(expanded ? null : stat.key)}
                aria-expanded={expanded}
                aria-controls={`${baseId}-panel`}
                aria-label={stat.action}
                title={stat.action}
                className={cn(
                  'absolute top-3 right-3 inline-flex size-8 items-center justify-center rounded-[var(--radius-control)]',
                  'transition-colors duration-[var(--duration-fast)]',
                  i === 0
                    ? 'hover:bg-slab-ink/15'
                    : 'text-text-muted hover:bg-surface-overlay hover:text-text-primary',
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
              <div className="mt-5 border-t border-border-subtle pt-5">{current.detail}</div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

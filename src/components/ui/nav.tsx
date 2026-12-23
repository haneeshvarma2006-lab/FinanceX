'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Ellipsis, X } from 'lucide-react';
import { cn } from '@/lib/cn';

export type NavItem = {
  href: string;
  label: string;
  icon: ReactNode;
  /** Kept in the phone tab bar; everything else lives behind "More". */
  primary?: boolean;
};

const TAB = cn(
  'relative flex h-14 flex-col items-center justify-center gap-0.5 text-2xs whitespace-nowrap',
  'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) lg:text-sm',
);
const TAB_ACTIVE = 'font-semibold text-accent lg:text-text-primary';
const TAB_IDLE = 'text-text-muted hover:text-text-primary';

/** Sits on the bar's own border, and glides to the next section. */
function ActiveBar() {
  return (
    <motion.span
      layoutId="main-nav-bar"
      aria-hidden
      className="absolute inset-x-3 -top-px h-0.5 bg-accent lg:inset-x-0 lg:top-auto lg:-bottom-px"
      transition={{ type: 'spring', stiffness: 520, damping: 40 }}
    />
  );
}

/**
 * Primary navigation.
 *
 * One set of links, positioned by CSS rather than rendered twice: in the top
 * bar on a desktop, and a tab bar across the bottom of a phone or tablet
 * where a thumb can reach it. The tab bar keeps only the primary sections,
 * and a "More" button opens a sheet with the rest.
 *
 * The active item is marked by weight, a bar AND aria-current, never by
 * colour alone.
 */
export function MainNav({ items }: { items: readonly NavItem[] }) {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const activeIndex = items.findIndex((item) => isActive(item.href));
  const activeIsSecondary = activeIndex >= 0 && !items[activeIndex]!.primary;
  const [sheet, setSheet] = useState(false);

  // Navigating closes the sheet: adjusted during render, not in an effect.
  const [seenPath, setSeenPath] = useState(pathname);
  if (pathname !== seenPath) {
    setSeenPath(pathname);
    setSheet(false);
  }

  useEffect(() => {
    if (!sheet) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSheet(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [sheet]);

  return (
    <MotionConfig reducedMotion="user">
      <nav
        aria-label="Main"
        data-vt-anchor="dock"
        className={cn(
          'fixed inset-x-0 bottom-0 z-40 border-t border-border-subtle bg-surface-raised pb-[env(safe-area-inset-bottom)]',
          'lg:static lg:self-stretch lg:border-0 lg:pb-0',
        )}
      >
        <ul className="mx-auto flex max-w-lg items-stretch lg:h-full lg:max-w-none lg:gap-6">
          {items.map((item, index) => {
            const active = index === activeIndex;

            return (
              <li
                key={item.href}
                className={cn('min-w-0 flex-1 lg:flex-none', !item.primary && 'max-lg:hidden')}
              >
                <Link
                  href={item.href as '/today'}
                  aria-current={active ? 'page' : undefined}
                  // The screen slides the way the tab row reads: a tab to the
                  // right arrives from the right, one to the left from the left.
                  transitionTypes={[index < activeIndex ? 'nav-back' : 'nav-forward']}
                  className={cn(TAB, active ? TAB_ACTIVE : TAB_IDLE)}
                >
                  {active && <ActiveBar />}
                  {/* The label carries the meaning; the icon only helps a thumb. */}
                  <span aria-hidden className="lg:hidden [&>svg]:size-5">
                    {item.icon}
                  </span>
                  {item.label}
                </Link>
              </li>
            );
          })}
          <li className="min-w-0 flex-1 lg:hidden">
            <button
              type="button"
              aria-expanded={sheet}
              onClick={() => setSheet(true)}
              className={cn(TAB, 'w-full', activeIsSecondary || sheet ? TAB_ACTIVE : TAB_IDLE)}
            >
              {activeIsSecondary && <ActiveBar />}
              <Ellipsis aria-hidden className="size-5" />
              {activeIsSecondary ? items[activeIndex]!.label : 'More'}
            </button>
          </li>
        </ul>
      </nav>

      <AnimatePresence>
        {sheet && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.button
              type="button"
              aria-label="Close menu"
              onClick={() => setSheet(false)}
              className="absolute inset-0 bg-black/55 backdrop-blur-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="All sections"
              className="absolute inset-x-0 bottom-0 rounded-t-[var(--radius-sheet)] border-t border-border-subtle bg-surface-raised p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-(--shadow-sheet)"
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 36 }}
            >
              <div className="mb-3 flex items-center justify-between">
                <p className="font-display text-xl text-text-primary">All sections</p>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setSheet(false)}
                  className="inline-flex size-8 items-center justify-center rounded-full text-text-secondary hover:bg-surface-overlay"
                >
                  <X aria-hidden className="size-4" />
                </button>
              </div>
              <ul className="grid grid-cols-3 gap-2">
                {items.map((item, index) => (
                  <li key={item.href}>
                    <Link
                      href={item.href as '/today'}
                      aria-current={index === activeIndex ? 'page' : undefined}
                      className={cn(
                        'flex flex-col items-center gap-2 rounded-[var(--radius-card)] border px-2 py-3 text-xs font-medium',
                        index === activeIndex
                          ? 'border-border-strong bg-surface-overlay text-text-primary'
                          : 'border-border-subtle/70 text-text-secondary',
                      )}
                    >
                      <span aria-hidden className="[&>svg]:size-5">
                        {item.icon}
                      </span>
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}

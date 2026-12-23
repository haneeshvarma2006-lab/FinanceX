'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MotionConfig, motion } from 'framer-motion';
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
  'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) max-md:-outline-offset-2! md:text-sm',
);
const TAB_ACTIVE = 'font-semibold text-accent md:text-text-primary';
const TAB_IDLE = 'text-text-muted hover:text-text-primary';

const openModal = (dialog: HTMLDialogElement | null) => dialog?.showModal();

/** Sits on the bar's own border, and glides to the next section. */
function ActiveBar() {
  return (
    <motion.span
      layoutId="main-nav-bar"
      aria-hidden
      className="absolute inset-x-3 -top-px h-0.5 bg-accent md:inset-x-0 md:top-auto md:-bottom-px"
      transition={{ type: 'spring', stiffness: 520, damping: 40 }}
    />
  );
}

/**
 * Primary navigation.
 *
 * One set of links, positioned by CSS rather than rendered twice: in the top
 * bar on a tablet or desktop, and a tab bar across the bottom of a phone,
 * where a thumb can reach it. The tab bar keeps only the primary sections, and
 * a "More" button opens a sheet with the rest.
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

  return (
    <MotionConfig reducedMotion="user">
      <nav
        aria-label="Main"
        data-vt-anchor="dock"
        className={cn(
          'fixed inset-x-0 bottom-0 z-40 border-t border-border-subtle bg-surface-raised pb-[env(safe-area-inset-bottom)]',
          'md:static md:self-stretch md:border-0 md:pb-0',
        )}
      >
        <ul className="mx-auto flex max-w-lg items-stretch md:h-full md:max-w-none md:gap-5 lg:gap-6">
          {items.map((item, index) => {
            const active = index === activeIndex;

            return (
              <li
                key={item.href}
                className={cn('min-w-0 flex-1 md:flex-none', !item.primary && 'max-md:hidden')}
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
                  <span aria-hidden className="md:hidden [&>svg]:size-5">
                    {item.icon}
                  </span>
                  {item.label}
                </Link>
              </li>
            );
          })}
          <li className="min-w-0 flex-1 md:hidden">
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={sheet}
              onClick={() => setSheet(true)}
              className={cn(TAB, 'w-full', activeIsSecondary || sheet ? TAB_ACTIVE : TAB_IDLE)}
            >
              {activeIsSecondary && <ActiveBar />}
              <Ellipsis aria-hidden className="size-5" />
              More
            </button>
          </li>
        </ul>
      </nav>

      {/* A native dialog, like every other sheet: focus is held inside it,
          Escape closes it, and unmounting it takes it off the screen. */}
      {sheet && (
        <dialog
          ref={openModal}
          aria-label="More sections"
          onClose={() => setSheet(false)}
          onClick={(event) => {
            // A tap on the backdrop lands on the dialog itself; one on a link
            // closes the sheet even when it is the section already open.
            const target = event.target as Element;
            if (target === event.currentTarget || target.closest('a')) event.currentTarget.close();
          }}
          className="nf-sheet"
        >
          <div aria-hidden className="nf-sheet-handle" />
          <div className="flex items-center justify-between py-2 pr-3 pl-5">
            <h2 className="font-display text-xl font-bold text-text-primary">More</h2>
            <button
              type="button"
              aria-label="Close"
              onClick={(event) => event.currentTarget.closest('dialog')?.close()}
              className="inline-flex size-10 items-center justify-center rounded-full text-text-secondary hover:bg-surface-overlay hover:text-text-primary"
            >
              <X aria-hidden className="size-4.5" />
            </button>
          </div>
          <ul className="divide-y divide-border-subtle border-t border-border-subtle">
            {items.map(
              (item, index) =>
                !item.primary && (
                  <li key={item.href}>
                    <Link
                      href={item.href as '/today'}
                      aria-current={index === activeIndex ? 'page' : undefined}
                      className={cn(
                        'flex h-14 items-center gap-4 px-5 text-base -outline-offset-2! active:bg-surface-overlay',
                        index === activeIndex ? 'font-semibold text-accent' : 'text-text-primary',
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn('[&>svg]:size-5', index !== activeIndex && 'text-text-muted')}
                      >
                        {item.icon}
                      </span>
                      {item.label}
                    </Link>
                  </li>
                ),
            )}
          </ul>
        </dialog>
      )}
    </MotionConfig>
  );
}

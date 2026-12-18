'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Mail, ShieldCheck, UserRound, Database } from 'lucide-react';
import { cn } from '@/lib/cn';

const TABS = [
  { href: '/settings', label: 'Profile', icon: UserRound },
  { href: '/settings/email', label: 'Email', icon: Mail },
  { href: '/settings/security', label: 'Security', icon: ShieldCheck },
  { href: '/settings/privacy', label: 'Privacy & data', icon: Database },
] as const;

/**
 * The settings sections. One list that changes shape: a pill row that
 * scrolls sideways on a phone, and a quiet side list from `lg`, where the
 * section you are on carries the lime bar the main navigation uses.
 */
export function SettingsTabs() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Settings sections"
      className={cn(
        '-mx-4 shrink-0 overflow-x-auto px-4 sm:mx-0 sm:px-0',
        '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        'lg:sticky lg:top-8 lg:w-56 lg:overflow-visible',
      )}
    >
      <ul
        className={cn(
          'inline-flex gap-1 rounded-full border border-border-subtle bg-surface-raised/80 p-1 shadow-(--shadow-edge)',
          'lg:flex lg:w-full lg:flex-col lg:gap-0.5 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none',
        )}
      >
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'group relative inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm whitespace-nowrap',
                  'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
                  'lg:flex lg:h-10 lg:w-full lg:gap-3 lg:rounded-xl lg:px-3',
                  active
                    ? cn(
                        'bg-text-primary font-medium text-surface-sunken',
                        'lg:bg-surface-raised lg:text-text-primary lg:shadow-[var(--shadow-raised),var(--shadow-edge)] lg:ring-1 lg:ring-border-subtle',
                      )
                    : 'text-text-secondary hover:text-text-primary lg:hover:bg-surface-overlay/40',
                )}
              >
                {active && (
                  <span
                    aria-hidden
                    className="absolute inset-y-2.5 -left-px hidden w-0.5 rounded-full bg-accent lg:block"
                  />
                )}
                <Icon
                  aria-hidden
                  className={cn(
                    'hidden size-4 shrink-0 lg:block',
                    active
                      ? 'text-current lg:text-accent'
                      : 'text-text-muted group-hover:text-text-secondary',
                  )}
                />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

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
 * section you are on carries the cobalt bar the main navigation uses.
 */
export function SettingsTabs() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Settings sections"
      className={cn(
        '-mx-4 shrink-0 overflow-x-auto px-4 sm:mx-0 sm:px-0',
        '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        'lg:sticky lg:top-20 lg:w-56 lg:overflow-visible',
      )}
    >
      <ul
        className={cn(
          'flex gap-6 border-b border-border-subtle',
          'lg:flex-col lg:gap-0.5 lg:border-0',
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
                  'group relative inline-flex h-10 items-center gap-2 text-sm whitespace-nowrap',
                  'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
                  'lg:flex lg:w-full lg:gap-3 lg:rounded-[var(--radius-control)] lg:px-3',
                  active
                    ? 'font-semibold text-text-primary lg:bg-surface-overlay'
                    : 'text-text-secondary hover:text-text-primary lg:hover:bg-surface-overlay/40',
                )}
              >
                {active && (
                  <span
                    aria-hidden
                    className="absolute inset-x-0 -bottom-px h-0.5 bg-accent lg:hidden"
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

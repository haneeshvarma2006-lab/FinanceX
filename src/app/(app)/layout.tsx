import type { Viewport } from 'next';
import Link from 'next/link';
import {
  CheckSquare,
  LayoutGrid,
  LineChart,
  LogOut,
  NotebookPen,
  Wallet,
  Workflow,
} from 'lucide-react';
import { requireUser } from '@/lib/auth/current-user';
import { countUnreadNotifications } from '@/modules/productivity/repository';
import { listActiveAlerts } from '@/modules/markets/repository';
import { AlertWatcher } from './alert-watcher';
import { ServiceWorker } from '@/components/pwa/service-worker';
import { SignOutForm } from '@/components/pwa/sign-out-form';
import { NotificationBell } from '@/components/ui/notification-bell';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { MainNav, type NavItem } from '@/components/ui/nav';
import { signOutAction } from '../(auth)/actions';
import { Wordmark } from '@/components/ui/wordmark';
import { LogoMark } from '@/components/ui/logo-mark';
import { AccountMenu } from '@/components/ui/account-menu';

const ICON = 'size-4';

const NAV: readonly NavItem[] = [
  {
    href: '/today',
    label: 'Today',
    icon: <LayoutGrid className={ICON} />,
    primary: true,
  },
  {
    href: '/tasks',
    label: 'Tasks',
    icon: <CheckSquare className={ICON} />,
    primary: true,
  },
  { href: '/notes', label: 'Notes', icon: <NotebookPen className={ICON} /> },
  {
    href: '/finance',
    label: 'Finance',
    icon: <Wallet className={ICON} />,
    primary: true,
  },
  {
    href: '/trading',
    label: 'Trading',
    icon: <LineChart className={ICON} />,
    primary: true,
  },
  { href: '/rules', label: 'Rules', icon: <Workflow className={ICON} /> },
] as const;

/** Without this the safe-area insets the frame pads by are always zero. */
export const viewport: Viewport = { viewportFit: 'cover' };

/**
 * Every route inside this group is authenticated by this one call. A page that
 * forgets to check is still protected, because the layout runs first.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [unread, alerts] = await Promise.all([
    countUnreadNotifications(user.id),
    listActiveAlerts(user.id),
  ]);

  return (
    <div className="relative isolate min-h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-[var(--radius-control)] focus:bg-surface-overlay focus:px-3 focus:py-2 focus:text-sm focus:shadow-(--shadow-overlay)"
      >
        Skip to content
      </a>

      {/* One bar: name, sections, account. On a phone the sections inside it
          fix themselves to the bottom of the screen instead. */}
      <header
        data-vt-anchor="header"
        className="sticky top-0 z-40 border-b border-border-subtle bg-surface-raised pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]"
      >
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 sm:px-6 lg:gap-8">
          <Link
            href="/today"
            className="inline-flex shrink-0 items-center gap-2 rounded-[var(--radius-control)] text-text-primary"
          >
            <LogoMark />
            <Wordmark className="text-base" />
          </Link>

          <MainNav items={NAV} />

          <div className="-mr-1 ml-auto flex shrink-0 items-center">
            <ThemeToggle />
            <NotificationBell count={unread} />
            <AccountMenu
              name={user.displayName}
              email={user.email}
              signOut={
                <SignOutForm action={signOutAction}>
                  <button
                    type="submit"
                    role="menuitem"
                    className="flex w-full items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-sm text-text-secondary -outline-offset-2! transition-colors hover:bg-surface-overlay hover:text-text-primary"
                  >
                    <LogOut aria-hidden className="size-4 text-text-muted" />
                    Sign out
                  </button>
                </SignOutForm>
              }
            />
          </div>
        </div>
      </header>

      <ServiceWorker />
      <AlertWatcher
        alerts={alerts.map((a) => ({
          id: a.id,
          instrumentId: a.instrumentId,
          direction: a.direction,
          target: a.target,
        }))}
      />

      <div className="pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
        <main
          id="main"
          className="cascade mx-auto w-full max-w-6xl px-4 pt-6 pb-28 sm:px-6 sm:pt-8 md:pb-16"
        >
          {children}
        </main>
      </div>
    </div>
  );
}

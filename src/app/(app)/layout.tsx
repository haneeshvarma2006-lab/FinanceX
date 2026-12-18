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
    accent: 'accent',
    icon: <LayoutGrid className={ICON} />,
    primary: true,
  },
  {
    href: '/tasks',
    label: 'Tasks',
    accent: 'tasks',
    icon: <CheckSquare className={ICON} />,
    primary: true,
  },
  { href: '/notes', label: 'Notes', accent: 'accent', icon: <NotebookPen className={ICON} /> },
  {
    href: '/finance',
    label: 'Finance',
    accent: 'finance',
    icon: <Wallet className={ICON} />,
    primary: true,
  },
  {
    href: '/trading',
    label: 'Trading',
    accent: 'trading',
    icon: <LineChart className={ICON} />,
    primary: true,
  },
  { href: '/rules', label: 'Rules', accent: 'accent', icon: <Workflow className={ICON} /> },
] as const;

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
      {/* The canvas: a faint dot grid and one low lime light at the top of
          every screen, fading before the reading area. Static — nothing on a
          screen used all day should move on its own. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-144">
        <div className="nf-canvas-glow absolute inset-0" />
        <div className="nf-canvas absolute inset-0" />
      </div>

      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-[var(--radius-control)] focus:bg-surface-overlay focus:px-3 focus:py-2 focus:text-sm focus:shadow-(--shadow-overlay)"
      >
        Skip to content
      </a>

      {/* The desktop sidebar's panel: the wordmark above the navigation,
          which positions itself into this column, and who is signed in. */}
      <div className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border-subtle bg-surface-base/70 lg:flex">
        <div className="flex h-24 items-center px-7">
          <Link
            href="/today"
            className="inline-flex items-center gap-2.5 rounded-[var(--radius-control)] text-text-primary"
          >
            <LogoMark />
            <Wordmark className="text-base" />
          </Link>
        </div>
        <div className="mt-auto px-4 pb-5">
          <div className="rounded-2xl border border-border-subtle bg-surface-raised/70 p-4 shadow-(--shadow-edge)">
            <p className="text-2xs font-semibold tracking-eyebrow text-text-muted uppercase">
              Signed in
            </p>
            <p className="mt-1.5 truncate text-sm font-medium text-text-primary">
              {user.displayName}
            </p>
            <p className="truncate text-xs text-text-muted">{user.email}</p>
          </div>
        </div>
      </div>

      <MainNav items={NAV} />

      <div className="flex min-h-dvh flex-col lg:pl-64">
        <header
          data-vt-anchor="header"
          className="chrome sticky top-0 z-40 lg:static lg:shadow-none"
        >
          {/* Phone and tablet glass. The blur sits on this separate layer
              rather than on the header, so the header never becomes the
              containing block of anything fixed inside it. */}
          <div
            aria-hidden
            className="absolute inset-0 -z-10 border-b border-border-subtle/70 bg-surface-sunken/75 backdrop-blur-xl backdrop-saturate-150 lg:hidden"
          />
          <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6 lg:h-20 lg:px-10">
            <Link
              href="/today"
              className="shrink-0 rounded-[var(--radius-control)] text-text-primary lg:hidden"
            >
              <span className="inline-flex items-center gap-2">
                <LogoMark />
                <Wordmark className="text-sm" />
              </span>
            </Link>

            <div className="ml-auto flex shrink-0 items-center gap-1 rounded-full lg:border lg:border-border-subtle lg:bg-surface-raised/70 lg:p-1 lg:shadow-(--shadow-edge)">
              <ThemeToggle />
              <NotificationBell count={unread} />

              <span aria-hidden className="mx-1 hidden h-4 w-px bg-border-subtle sm:block" />

              <AccountMenu
                name={user.displayName}
                email={user.email}
                signOut={
                  <SignOutForm action={signOutAction}>
                    <button
                      type="submit"
                      role="menuitem"
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-text-secondary transition-colors hover:bg-negative-soft hover:text-negative"
                    >
                      <LogOut aria-hidden className="size-4" />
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

        <main
          id="main"
          className="cascade mx-auto w-full max-w-6xl flex-1 px-4 pt-8 pb-36 sm:px-6 sm:pt-10 lg:px-10 lg:pt-4 lg:pb-20"
        >
          {children}
        </main>
      </div>
    </div>
  );
}

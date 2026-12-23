'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, ChevronDown, Settings, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * The account menu: the avatar in the top bar, opening onto the person's
 * name, their settings and signing out.
 *
 * It replaces a row of loose header links (Settings · name · Sign out) that
 * competed with the main navigation for the same strip of space. Closing on
 * Escape, on a click outside and on navigation are all handled here.
 */
export function AccountMenu({
  name,
  email,
  signOut,
}: {
  name: string;
  email: string;
  /** The sign-out form, rendered on the server so it can carry the action. */
  signOut: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  // A navigation closes the menu: adjusted during render, not in an effect.
  const [seenPath, setSeenPath] = useState(pathname);
  if (pathname !== seenPath) {
    setSeenPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const items = [...root.current!.querySelectorAll<HTMLElement>('[role=menuitem]')];
        const at = items.indexOf(document.activeElement as HTMLElement);
        const next = event.key === 'ArrowDown' ? (at + 1) % items.length : Math.max(at, 0) - 1;
        items.at(next)?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-label="Account"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'inline-flex h-10 items-center gap-2 rounded-full p-1 text-sm text-text-secondary lg:rounded-[var(--radius-control)] lg:pr-2.5',
          'transition-colors duration-[var(--duration-fast)] hover:bg-surface-overlay hover:text-text-primary',
          open && 'bg-surface-overlay text-text-primary',
        )}
      >
        <Avatar name={name} />
        <span className="hidden max-w-28 truncate lg:inline">{firstName(name)}</span>
        <ChevronDown
          aria-hidden
          className={cn(
            'hidden size-3.5 transition-transform duration-[var(--duration-fast)] lg:block',
            open && 'rotate-180',
          )}
        />
      </button>

      {open && (
        <div
          role="menu"
          className={cn(
            'absolute top-full right-1 z-50 mt-2 w-72 overflow-hidden rounded-[var(--radius-card)] p-1.5',
            'border border-border-subtle bg-surface-raised shadow-(--shadow-overlay)',
            'origin-top-right animate-[nestedflow-enter_160ms_var(--ease-out-soft)]',
          )}
        >
          <div className="px-3 pt-2 pb-3 wrap-anywhere">
            <p className="text-sm font-semibold text-text-primary">{name}</p>
            <p className="mt-0.5 text-xs text-text-muted">{email}</p>
          </div>
          <div className="my-1 h-px bg-border-subtle" />
          <MenuLink href="/settings" icon={<Settings className="size-4" />}>
            Settings
          </MenuLink>
          <MenuLink href="/settings/security" icon={<ShieldCheck className="size-4" />}>
            Security &amp; sessions
          </MenuLink>
          <MenuLink href="/settings/notifications" icon={<Bell className="size-4" />}>
            Notification settings
          </MenuLink>
          <div className="my-1 h-px bg-border-subtle" />
          {signOut}
        </div>
      )}
    </div>
  );
}

function MenuLink({
  href,
  icon,
  children,
}: {
  href: '/settings' | '/settings/security' | '/settings/notifications';
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      role="menuitem"
      className="flex items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-sm text-text-secondary -outline-offset-2! transition-colors hover:bg-surface-overlay hover:text-text-primary"
    >
      <span aria-hidden className="text-text-muted">
        {icon}
      </span>
      {children}
    </Link>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden
      className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent"
    >
      {(name.trim()[0] ?? '?').toUpperCase()}
    </span>
  );
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

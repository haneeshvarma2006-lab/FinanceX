import type { ReactNode } from 'react';
import Link from 'next/link';
import {
  Activity,
  Bell,
  CalendarDays,
  Flag,
  ListChecks,
  Sprout,
  Target,
  TrendingDown,
  Trophy,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import type { Tone } from './charts';

/** Icons referenced by name from data.ts, so the data stays serialisable. */
export const ICONS = {
  activity: Activity,
  bell: Bell,
  calendar: CalendarDays,
  flag: Flag,
  listChecks: ListChecks,
  sprout: Sprout,
  target: Target,
  trendingDown: TrendingDown,
  trophy: Trophy,
  wallet: Wallet,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;

export const TONE_DOT: Record<Tone, string> = {
  tasks: 'bg-brand-tasks',
  finance: 'bg-brand-finance',
  trading: 'bg-brand-trading',
};

export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('mx-auto w-full max-w-6xl px-4 sm:px-6', className)}>{children}</div>;
}

/** A section's opening: a wide display title and one line under it. */
export function SectionHeader({ title, body }: { title: ReactNode; body: ReactNode }) {
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <h2 className="lp-ink font-display text-4xl leading-[1.05] font-bold tracking-display text-balance sm:text-5xl">
        {title}
      </h2>
      <p className="max-w-2xl text-base text-pretty text-brand-ink-muted sm:text-lg">{body}</p>
    </div>
  );
}

const BUTTON = {
  primary: 'bg-slab text-slab-ink hover:brightness-110',
  secondary: 'border border-brand-line bg-brand-card text-brand-ink hover:bg-brand-ink/5',
  onSlab: 'bg-slab-ink text-slab hover:bg-slab-ink/90',
} as const;

/** Link-buttons. `onSlab` is the one that sits on solid cobalt. */
export function ButtonLink({
  href,
  children,
  variant = 'primary',
  className,
}: {
  href: string;
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'onSlab';
  className?: string;
}) {
  return (
    <Link
      href={href as '/'}
      className={cn(
        'inline-flex h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] px-5 text-sm font-semibold',
        'transition-[background-color,border-color,color] duration-[var(--duration-fast)]',
        'ease-(--ease-out-soft) focus-visible:outline-offset-4',
        BUTTON[variant],
        className,
      )}
    >
      {children}
    </Link>
  );
}

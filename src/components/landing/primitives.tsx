import type { ReactNode } from 'react';
import Link from 'next/link';
import {
  Activity,
  Bell,
  CalendarDays,
  CandlestickChart,
  Flag,
  GraduationCap,
  ListChecks,
  PieChart,
  Rocket,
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
  candlestick: CandlestickChart,
  flag: Flag,
  graduationCap: GraduationCap,
  listChecks: ListChecks,
  pieChart: PieChart,
  rocket: Rocket,
  sprout: Sprout,
  target: Target,
  trendingDown: TrendingDown,
  trophy: Trophy,
  wallet: Wallet,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;

export const TONE_TEXT: Record<Tone, string> = {
  tasks: 'text-brand-tasks',
  finance: 'text-brand-finance',
  trading: 'text-brand-trading',
};

export const TONE_SOFT: Record<Tone, string> = {
  tasks: 'bg-brand-tasks/10 text-brand-tasks ring-brand-tasks/20',
  finance: 'bg-brand-finance/10 text-brand-finance ring-brand-finance/20',
  trading: 'bg-brand-trading/10 text-brand-trading ring-brand-trading/20',
};

export const TONE_DOT: Record<Tone, string> = {
  tasks: 'bg-brand-tasks',
  finance: 'bg-brand-finance',
  trading: 'bg-brand-trading',
};

export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('mx-auto w-full max-w-7xl px-5 sm:px-8', className)}>{children}</div>;
}

/** A tinted square holding an icon, in its domain's colour. */
export function ToneChip({
  tone,
  icon,
  size = 'md',
}: {
  tone: Tone;
  icon: IconName;
  size?: 'sm' | 'md';
}) {
  const Icon = ICONS[icon];
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-xl ring-1 ring-inset',
        size === 'md' ? 'size-9' : 'size-7',
        TONE_SOFT[tone],
      )}
    >
      <Icon className={size === 'md' ? 'size-4' : 'size-3.5'} strokeWidth={1.75} />
    </span>
  );
}

/** A quiet chip above a headline, set as an eyebrow. */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p
      className={cn(
        'inline-flex items-center gap-2 rounded-full border border-brand-line bg-brand-card/70 px-3 py-1',
        'text-2xs font-semibold tracking-eyebrow text-brand-ink-muted uppercase',
        className,
      )}
    >
      {children}
    </p>
  );
}

/**
 * A section's opening: an eyebrow, a serif display title and a line of body.
 * Centred, or — for an editorial split — the title on the left and the body
 * set against its baseline on the right.
 */
export function SectionHeader({
  eyebrow,
  title,
  body,
  align = 'center',
}: {
  eyebrow: string;
  title: ReactNode;
  body?: ReactNode;
  align?: 'center' | 'left';
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-6',
        align === 'center'
          ? 'items-center text-center'
          : 'lg:grid lg:grid-cols-12 lg:items-end lg:gap-x-10',
      )}
    >
      <div
        className={cn(
          'flex flex-col gap-6',
          align === 'center' ? 'items-center' : 'items-start lg:col-span-7',
        )}
      >
        <Eyebrow>{eyebrow}</Eyebrow>
        {/* An <em> in the title turns italic and quieter: a two-tone
            headline, the second half softer than the first. */}
        <h2 className="lp-ink max-w-4xl font-serif text-5xl leading-[1.04] font-normal tracking-display text-balance sm:text-6xl lg:text-7xl">
          {title}
        </h2>
      </div>
      {body && (
        <p
          className={cn(
            'max-w-2xl text-base text-pretty text-brand-ink-muted sm:text-lg',
            align === 'left' && 'lg:col-span-5 lg:pb-2',
          )}
        >
          {body}
        </p>
      )}
    </div>
  );
}

/**
 * Link-buttons for the marketing page, pills like the app's. Primary is
 * Signal lime — the one thing on a screen to act on — and secondary is a
 * quiet surface with a hairline border.
 */
export function ButtonLink({
  href,
  children,
  variant = 'primary',
  className,
}: {
  href: string;
  children: ReactNode;
  variant?: 'primary' | 'secondary';
  className?: string;
}) {
  return (
    <Link
      href={href as '/'}
      className={cn(
        'inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold',
        'transition-[background-color,border-color,color] duration-[var(--duration-fast)]',
        'ease-(--ease-out-soft) focus-visible:outline-offset-4',
        variant === 'primary'
          ? 'bg-brand-signal text-accent-contrast shadow-[var(--shadow-raised)] hover:bg-brand-signal/90'
          : 'border border-brand-line bg-brand-card text-brand-ink hover:border-brand-ink-subtle/60 hover:bg-brand-canvas',
        className,
      )}
    >
      {children}
    </Link>
  );
}

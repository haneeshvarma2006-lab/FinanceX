import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/current-user';
import { brand } from '@/lib/brand';
import { cn } from '@/lib/cn';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { Wordmark } from '@/components/ui/wordmark';
import { LogoMark } from '@/components/ui/logo-mark';

/** Three ledger lines for the brand panel: one per area of the product. */
const LEDGER = [
  { dot: 'bg-tasks', lead: 'w-28', tail: 'w-10' },
  { dot: 'bg-finance', lead: 'w-36', tail: 'w-14' },
  { dot: 'bg-trading', lead: 'w-24', tail: 'w-12' },
] as const;

/**
 * The account screens: a quiet brand panel on one side and the form on the
 * other, on the same dot-grid canvas as the app. On a phone the panel steps
 * aside and the form is the whole page.
 */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  // Someone already signed in has no business on the sign-in form.
  if (await getCurrentUser()) redirect('/today');

  return (
    <main className="relative isolate grid min-h-dvh lg:grid-cols-2">
      {/* The wordmark and theme switch sit above both halves, so the one link
          home serves the phone column and the desktop panel alike. */}
      <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-4 px-4 py-5 sm:px-8 lg:px-12 lg:py-10">
        <Link href="/" className="flex items-center gap-3 rounded-2xl">
          <LogoMark className="size-10" />
          <span className="flex flex-col gap-1">
            <Wordmark className="text-lg leading-none text-text-primary" />
            <span className="inline-flex items-center gap-1.5 text-2xs text-text-muted">
              <span aria-hidden className="flex gap-0.5">
                <span className="size-1 rounded-full bg-tasks" />
                <span className="size-1 rounded-full bg-finance" />
                <span className="size-1 rounded-full bg-trading" />
              </span>
              {brand.category}
            </span>
          </span>
        </Link>

        <ThemeToggle />
      </div>

      {/* ------------------------------------------------ brand panel */}
      <div className="relative hidden border-r border-border-subtle bg-surface-base lg:block">
        <div aria-hidden className="nf-canvas pointer-events-none absolute inset-0" />

        <div className="sticky top-0 flex h-dvh flex-col justify-end gap-12 px-12 pt-32 pb-12 xl:px-16 xl:pb-16">
          <div className="max-w-lg">
            <span aria-hidden className="mb-8 block h-0.5 w-12 rounded-full bg-accent" />
            <p className="ui-ink font-serif text-5xl leading-[1.05] font-normal tracking-display text-balance xl:text-6xl">
              {brand.motto.lead} <em>{brand.motto.soft}</em>
            </p>
            <p className="mt-6 max-w-sm text-sm text-pretty text-text-secondary">{brand.tagline}</p>
          </div>

          {/* A ledger page in outline: a line for each area and one lime
              curve rising across them. Decoration only, so it is hidden. */}
          <div
            aria-hidden
            className="ui-card relative max-w-md overflow-hidden rounded-[var(--radius-card)] shadow-[var(--shadow-raised),var(--shadow-edge)]"
          >
            <div className="flex items-center justify-between px-5 pt-5">
              <span className="h-2 w-20 rounded-full bg-surface-overlay" />
              <span className="h-2 w-8 rounded-full bg-surface-overlay" />
            </div>
            <div className="px-5 pt-3">
              <svg
                viewBox="0 0 320 72"
                fill="none"
                preserveAspectRatio="none"
                className="h-16 w-full"
              >
                <path
                  d="M0 72 L0 60 C 40 58, 60 44, 96 46 S 150 30, 186 34 S 250 12, 320 8 L 320 72 Z"
                  className="fill-accent/8"
                />
                <path
                  d="M0 60 C 40 58, 60 44, 96 46 S 150 30, 186 34 S 250 12, 320 8"
                  className="stroke-accent"
                  strokeWidth="2"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </div>
            <div className="divide-y divide-border-subtle/70 border-t border-border-subtle/70">
              {LEDGER.map((row) => (
                <div key={row.dot} className="flex items-center gap-3 px-5 py-3.5">
                  <span className={cn('size-1.5 rounded-full', row.dot)} />
                  <span className={cn('h-2 rounded-full bg-surface-overlay', row.lead)} />
                  <span className={cn('ml-auto h-2 rounded-full bg-text-muted/25', row.tail)} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------ form column */}
      <div className="relative flex min-w-0 flex-col items-center justify-center px-4 pt-28 pb-12 sm:px-8 lg:px-12 lg:py-28">
        {/* On a phone the canvas texture sits behind the top of the column. */}
        <div
          aria-hidden
          className="nf-canvas pointer-events-none absolute inset-x-0 top-0 -z-10 h-96 lg:hidden"
        />

        <div className="enter w-full max-w-104">
          <div className="sm:ui-card sm:rounded-[var(--radius-card)] sm:p-8 sm:shadow-[var(--shadow-raised),var(--shadow-edge)]">
            {children}
          </div>
        </div>
      </div>
    </main>
  );
}

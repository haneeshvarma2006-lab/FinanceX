import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/current-user';
import { brand } from '@/lib/brand';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { Wordmark } from '@/components/ui/wordmark';
import { LogoMark } from '@/components/ui/logo-mark';

/**
 * The account screens: the cobalt slab with one line on it, and the form. On a
 * phone the slab steps aside and the form is the whole page.
 */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  // Someone already signed in has no business on the sign-in form.
  if (await getCurrentUser()) redirect('/today');

  return (
    <main className="relative isolate grid min-h-dvh lg:grid-cols-2">
      {/* The wordmark and theme switch sit above both halves, so the one link
          home serves the phone column and the desktop panel alike. */}
      <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-4 px-4 py-5 sm:px-8 lg:px-12 lg:py-8">
        <Link
          href="/"
          className="flex min-h-10 items-center gap-2 rounded-[var(--radius-control)] text-text-primary lg:text-slab-ink"
        >
          <LogoMark className="size-8" />
          <Wordmark className="text-lg" />
        </Link>

        <ThemeToggle className="size-10" />
      </div>

      {/* ------------------------------------------------ brand panel */}
      <div className="hidden bg-slab text-slab-ink lg:block">
        <div className="sticky top-0 flex h-dvh flex-col justify-end p-12">
          <p className="max-w-lg font-display text-6xl leading-none font-bold tracking-display text-balance xl:text-7xl">
            {brand.motto.lead} {brand.motto.soft}
          </p>
          <p className="mt-6 text-lg opacity-90">{brand.tagline}</p>
        </div>
      </div>

      {/* ------------------------------------------------ form column */}
      {/* From the top on a phone, so the button clears the keyboard. */}
      <div className="relative flex min-w-0 flex-col items-center px-4 pt-20 pb-12 sm:px-8 sm:pt-28 lg:justify-center lg:px-12 lg:py-28">
        <div className="enter w-full max-w-104">{children}</div>
      </div>
    </main>
  );
}

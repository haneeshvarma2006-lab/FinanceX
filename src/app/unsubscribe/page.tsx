import type { Metadata } from 'next';
import Link from 'next/link';
import { EMAIL_CATEGORIES, isEmailCategory } from '@/modules/email/categories';
import { unsubscribeByToken } from '@/modules/email/service';
import { brand } from '@/lib/brand';
import { Wordmark } from '@/components/ui/wordmark';
import { LogoMark } from '@/components/ui/logo-mark';

export const metadata: Metadata = { title: 'Unsubscribe', robots: { index: false } };

/**
 * One-click unsubscribe landing page.
 *
 * The token identifies the account and the category, so unsubscribing never
 * requires signing in — an unsubscribe link that demands a login is one most
 * people cannot use, which is the point of RFC 8058.
 */
export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const result = token ? await unsubscribeByToken(token) : undefined;

  const label =
    result && isEmailCategory(result.category) ? EMAIL_CATEGORIES[result.category].label : null;

  return (
    <main className="relative isolate flex min-h-dvh flex-col items-center justify-center px-4 py-16 sm:px-6">
      <div
        aria-hidden
        className="nf-canvas pointer-events-none absolute inset-x-0 top-0 -z-10 h-144"
      />

      <div className="enter flex w-full max-w-md flex-col gap-8">
        <Link
          href="/"
          className="inline-flex w-fit items-center gap-2.5 rounded-[var(--radius-control)] text-text-primary"
        >
          <LogoMark />
          <Wordmark className="text-sm" />
        </Link>

        <div className="flex flex-col gap-4 sm:ui-card sm:rounded-[var(--radius-card)] sm:px-8 sm:py-8 sm:shadow-[var(--shadow-raised),var(--shadow-edge)]">
          {label ? (
            <>
              <h1 className="font-serif text-4xl leading-[1.05] font-normal tracking-display text-text-primary sm:text-5xl">
                You are unsubscribed
              </h1>
              <p className="text-sm text-pretty text-text-secondary">
                You will no longer receive <strong className="text-text-primary">{label}</strong>{' '}
                from
                {brand.name}. Your other email settings are unchanged, and essential account email
                continues while your account is open.
              </p>
            </>
          ) : (
            <>
              <h1 className="font-serif text-4xl leading-[1.05] font-normal tracking-display text-text-primary sm:text-5xl">
                This link has expired
              </h1>
              <p className="text-sm text-pretty text-text-secondary">
                Unsubscribe links work once. If you have already used this one, you are already
                unsubscribed. You can change every email setting from your account.
              </p>
            </>
          )}

          <p className="mt-4 border-t border-border-subtle pt-6 text-sm text-text-secondary">
            <Link
              href="/settings/email"
              className="inline-flex h-10 items-center gap-2 rounded-full bg-accent px-4.5 text-sm font-semibold text-accent-contrast transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:bg-accent/90"
            >
              Manage all email preferences
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}

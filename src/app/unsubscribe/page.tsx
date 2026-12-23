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
    <main className="relative isolate flex min-h-dvh flex-col items-center px-4 pt-20 pb-12 sm:justify-center sm:px-6">
      <Link
        href="/"
        className="absolute top-5 left-4 inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-control)] text-text-primary sm:left-8 lg:top-8 lg:left-12"
      >
        <LogoMark className="size-8" />
        <Wordmark className="text-lg" />
      </Link>

      <div className="enter w-full max-w-104">
        {label ? (
          <>
            <h1 className="font-display text-4xl leading-[1.05] font-bold tracking-display text-text-primary">
              You are unsubscribed
            </h1>
            <p className="mt-3 text-sm text-pretty text-text-secondary">
              You will no longer receive <strong className="text-text-primary">{label}</strong> from{' '}
              {brand.name}. Your other email settings are unchanged, and essential account email
              continues while your account is open.
            </p>
          </>
        ) : (
          <>
            <h1 className="font-display text-4xl leading-[1.05] font-bold tracking-display text-text-primary">
              This link has expired
            </h1>
            <p className="mt-3 text-sm text-pretty text-text-secondary">
              Unsubscribe links work once. If you have already used this one, you are already
              unsubscribed. You can change every email setting from your account.
            </p>
          </>
        )}

        <Link
          href="/settings/email"
          className="mt-8 inline-flex h-10 items-center rounded-[var(--radius-control)] bg-accent px-4.5 text-sm font-semibold text-accent-contrast transition-[filter] duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:brightness-110"
        >
          Manage all email preferences
        </Link>
      </div>
    </main>
  );
}

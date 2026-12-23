import type { Metadata } from 'next';
import Link from 'next/link';
import { isGoogleConfigured } from '@/modules/identity/oauth';
import { canDeliverToUsers } from '@/modules/email/service';
import { SignInForm } from './form';
import { brand } from '@/lib/brand';

export const metadata: Metadata = { title: 'Sign in' };

const ERRORS: Record<string, string> = {
  google_unavailable: 'Google sign-in is not configured on this deployment.',
  google_cancelled: 'Google sign-in was cancelled.',
  google_invalid: 'Google sign-in could not be completed. Please try again.',
  google_expired: 'That sign-in attempt expired. Please try again.',
  google_email_unverified:
    'Google has not verified that email address, so it cannot be used to sign in.',
  google_already_linked_elsewhere: `That Google account is already connected to a different ${brand.name} account.`,
  google_local_account_unverified:
    'An account already uses that address but has never confirmed it. Sign in with your password, then connect Google from Settings.',
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  // Looked up in a fixed table: nothing from the query string is rendered.
  const message = error ? ERRORS[error] : undefined;

  return (
    <>
      <h1 className="font-display text-4xl leading-[1.05] font-bold tracking-display text-text-primary">
        Welcome back
      </h1>
      <p className="mt-3 mb-6 text-sm text-pretty sm:mb-8 text-text-secondary">
        Sign in to pick up where you left off.
      </p>

      <SignInForm googleEnabled={isGoogleConfigured()} initialMessage={message} />

      <div className="mt-8 flex flex-wrap items-center justify-between gap-x-4 border-t border-border-subtle pt-3 text-sm text-text-secondary">
        <p>
          New here?{' '}
          <Link
            href="/sign-up"
            className="inline-flex min-h-10 items-center font-medium text-accent underline-offset-4 hover:underline"
          >
            Create an account
          </Link>
        </p>

        {/* Only offered where it can work: a reset email that cannot be sent
            would leave someone waiting on a message that never comes. */}
        {canDeliverToUsers() && (
          <Link
            href="/forgot-password"
            className="inline-flex min-h-10 items-center underline-offset-4 transition-colors hover:text-text-primary hover:underline"
          >
            Forgot your password?
          </Link>
        )}
      </div>
    </>
  );
}

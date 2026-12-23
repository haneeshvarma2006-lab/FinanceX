import type { Metadata } from 'next';
import Link from 'next/link';
import { isGoogleConfigured } from '@/modules/identity/oauth';
import { canDeliverToUsers } from '@/modules/email/service';
import { SignUpForm } from './form';

export const metadata: Metadata = { title: 'Create an account' };

// Only a plausible address is carried over from the landing page; anything
// else is dropped rather than echoed into the form.
const EMAIL_SHAPE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const { email } = await searchParams;
  const initialEmail = typeof email === 'string' && EMAIL_SHAPE.test(email) ? email : undefined;

  return (
    <>
      <h1 className="font-display text-4xl leading-[1.05] font-bold tracking-display text-text-primary">
        Create your account
      </h1>
      <p className="mt-3 mb-6 text-sm text-pretty sm:mb-8 text-text-secondary">
        One place for your tasks, your money and your trades.
      </p>

      <SignUpForm
        googleEnabled={isGoogleConfigured()}
        canResetByEmail={canDeliverToUsers()}
        initialEmail={initialEmail}
      />

      <p className="mt-8 border-t border-border-subtle pt-3 text-sm text-text-secondary">
        Already have one?{' '}
        <Link
          href="/sign-in"
          className="inline-flex min-h-10 items-center font-medium text-accent underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </>
  );
}

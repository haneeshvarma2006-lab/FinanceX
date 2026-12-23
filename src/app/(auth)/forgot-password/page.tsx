import type { Metadata } from 'next';
import Link from 'next/link';
import { canDeliverToUsers } from '@/modules/email/service';
import { ForgotPasswordForm } from './form';

export const metadata: Metadata = { title: 'Reset your password' };

// Whether email can reach users is read at request time: it depends on the
// deployment's configuration, and must not be frozen into a prerendered page.
export const dynamic = 'force-dynamic';

export default function ForgotPasswordPage() {
  const available = canDeliverToUsers();

  return (
    <>
      <h1 className="font-display text-4xl leading-[1.05] font-bold tracking-display text-text-primary">
        Reset your password
      </h1>

      {available ? (
        <>
          <p className="mt-3 mb-8 text-sm text-pretty text-text-secondary">
            Enter the address you signed up with and we will email you a link to choose a new
            password.
          </p>
          <ForgotPasswordForm />
        </>
      ) : (
        <p className="mt-6 rounded-[var(--radius-card)] border border-border-subtle bg-surface-inset px-4 py-3.5 text-sm text-pretty text-text-secondary">
          Password reset needs email, and this deployment cannot send email yet. Nothing you entered
          would reach you, so the form is switched off rather than pretending otherwise.
        </p>
      )}

      <p className="mt-8 border-t border-border-subtle pt-6 text-center text-sm text-text-secondary">
        Remembered it?{' '}
        <Link
          href="/sign-in"
          className="font-medium text-accent underline-offset-4 hover:underline"
        >
          Back to sign in
        </Link>
      </p>
    </>
  );
}

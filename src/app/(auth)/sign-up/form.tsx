'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { CheckboxField, Field, FormAlert } from '@/components/ui/form';
import { PasswordField } from '@/components/ui/password-field';
import { signUpAction } from '../actions';
import { useAuthForm } from '../use-auth-form';
import { brand } from '@/lib/brand';

export function SignUpForm({
  googleEnabled,
  canResetByEmail,
  initialEmail,
}: {
  googleEnabled: boolean;
  /** Without it, a forgotten password cannot be recovered, so say so here. */
  canResetByEmail: boolean;
  /** Carried over from the landing page's early-access field. */
  initialEmail?: string;
}) {
  const { state, pending, form } = useAuthForm(signUpAction);

  return (
    <div className="flex flex-col gap-5">
      {googleEnabled && (
        <>
          <a
            href="/api/auth/google"
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] border border-border-strong bg-surface-raised px-4.5 text-sm font-medium text-text-primary transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:bg-surface-overlay"
          >
            Continue with Google
          </a>
          <div className="flex items-center gap-3 text-xs text-text-muted">
            <span className="h-px flex-1 bg-border-subtle" />
            or
            <span className="h-px flex-1 bg-border-subtle" />
          </div>
        </>
      )}

      <form {...form} className="flex flex-col gap-4">
        {state.message && <FormAlert>{state.message}</FormAlert>}

        <Field
          label="Name"
          name="displayName"
          autoComplete="name"
          required
          error={state.fieldErrors?.displayName}
        />

        <Field
          label="Email"
          name="email"
          type="email"
          defaultValue={initialEmail}
          autoComplete="email"
          required
          error={state.fieldErrors?.email}
        />

        <PasswordField
          label="Password"
          name="password"
          autoComplete="new-password"
          required
          error={state.fieldErrors?.password}
        />

        <Field
          label="Date of birth"
          name="dateOfBirth"
          type="date"
          autoComplete="bday"
          required
          hint={`${brand.name} is for people aged 18 and over.`}
          error={state.fieldErrors?.dateOfBirth}
        />

        <div className="flex flex-col gap-4 border-t border-border-subtle pt-5">
          <div>
            <CheckboxField
              id="accepted-terms"
              name="acceptedTerms"
              label="I accept the terms and privacy notice"
              hint="Both are drafts and have not been reviewed by a lawyer."
              required
              aria-invalid={state.fieldErrors?.acceptedTerms ? true : undefined}
              aria-describedby="accepted-terms-hint accepted-terms-error"
            />
            {state.fieldErrors?.acceptedTerms && (
              <p id="accepted-terms-error" className="mt-1 pl-7 text-xs text-negative">
                {state.fieldErrors.acceptedTerms}
              </p>
            )}
            <p className="pl-7 text-xs text-text-muted">
              Read the{' '}
              <Link href="/legal/privacy" className="inline-block py-2 text-accent hover:underline">
                privacy notice
              </Link>{' '}
              and{' '}
              <Link href="/legal/terms" className="inline-block py-2 text-accent hover:underline">
                terms
              </Link>
              .
            </p>
          </div>

          <CheckboxField
            name="marketingOptIn"
            label="Send me tips and product updates"
            hint="Optional. Off unless you tick it, and you can change it at any time."
          />
        </div>

        {!canResetByEmail && (
          <p className="text-xs text-pretty text-text-muted">
            Password reset by email is not available in this build — no mail provider is configured.
            Keep your password somewhere safe.
          </p>
        )}

        <Button type="submit" fullWidth className="mt-2" loading={pending}>
          Create account
        </Button>
      </form>
    </div>
  );
}

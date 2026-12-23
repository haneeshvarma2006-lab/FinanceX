'use client';

import { Button } from '@/components/ui/button';
import { Field, FormAlert } from '@/components/ui/form';
import { signInAction } from '../actions';
import { useAuthForm } from '../use-auth-form';

export function SignInForm({
  googleEnabled,
  initialMessage,
}: {
  googleEnabled: boolean;
  initialMessage?: string;
}) {
  const { state, pending, form } = useAuthForm(signInAction);
  const message = state.message ?? initialMessage;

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
        {message && <FormAlert>{message}</FormAlert>}

        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="username"
          required
          error={state.fieldErrors?.email}
        />

        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          // Keeps the button in view when the keyboard opens on this field.
          className="scroll-mb-20"
          required
          error={state.fieldErrors?.password}
        />

        <Button type="submit" fullWidth loading={pending}>
          Sign in
        </Button>
      </form>
    </div>
  );
}

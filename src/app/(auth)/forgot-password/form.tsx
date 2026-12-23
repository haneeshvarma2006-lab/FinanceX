'use client';

import { Button } from '@/components/ui/button';
import { Field, FormAlert } from '@/components/ui/form';
import { requestPasswordResetAction } from '../actions';
import { useAuthForm } from '../use-auth-form';

export function ForgotPasswordForm() {
  const { state, pending, form } = useAuthForm(requestPasswordResetAction);

  return (
    <form {...form} className="flex flex-col gap-4">
      {state.message && <FormAlert tone={state.tone}>{state.message}</FormAlert>}

      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        error={state.fieldErrors?.email}
      />

      <Button type="submit" fullWidth loading={pending}>
        Email me a reset link
      </Button>
    </form>
  );
}

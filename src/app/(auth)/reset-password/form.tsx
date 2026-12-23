'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { FormAlert } from '@/components/ui/form';
import { PasswordField } from '@/components/ui/password-field';
import { completePasswordResetAction } from '../actions';
import { useAuthForm } from '../use-auth-form';

export function ResetPasswordForm({ token }: { token: string }) {
  const { state, pending, form } = useAuthForm(completePasswordResetAction);

  return (
    <form {...form} className="flex flex-col gap-4">
      {state.message && (
        <FormAlert>
          {state.message}{' '}
          <Link href="/forgot-password" className="underline">
            Send a new link
          </Link>
        </FormAlert>
      )}

      <input type="hidden" name="token" value={token} />

      <PasswordField
        label="New password"
        name="password"
        autoComplete="new-password"
        required
        error={state.fieldErrors?.password}
      />

      <Button type="submit" fullWidth loading={pending}>
        Set new password
      </Button>
    </form>
  );
}

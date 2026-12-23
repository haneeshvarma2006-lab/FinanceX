'use client';

import { useActionState, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, FormAlert } from '@/components/ui/form';
import { deleteAccount, type ActionState } from '../actions';

export function DeleteAccountForm({ hasPassword }: { hasPassword: boolean }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(deleteAccount, {});
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="flex flex-col gap-5">
      <p className="max-w-prose text-sm text-pretty text-text-secondary">
        This removes your account and every record in it: transactions, budgets, trades and notes.
        If you want a copy, download your export first.
      </p>

      {confirming ? (
        <form action={action} className="flex max-w-sm flex-col gap-4">
          {state.message && <FormAlert>{state.message}</FormAlert>}

          {hasPassword && (
            <Field
              label="Your password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              autoFocus
            />
          )}

          <Field
            label="Type DELETE to confirm"
            name="confirmation"
            required
            autoComplete="off"
            autoFocus={!hasPassword}
            hint="Exactly DELETE, in capitals."
          />

          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="danger" loading={pending}>
              Permanently delete
            </Button>
            <Button type="button" variant="secondary" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <Button
          variant="secondary"
          className="self-start border-negative/50 text-negative hover:bg-negative-soft"
          onClick={() => setConfirming(true)}
        >
          Delete my account
        </Button>
      )}
    </div>
  );
}

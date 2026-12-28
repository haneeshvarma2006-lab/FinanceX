'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, FormAlert } from '@/components/ui/form';
import type { FormState } from '@/lib/result';
import { setRightAction } from '../actions';

export function SetRightForm({
  accounts,
  payday,
}: {
  accounts: { id: string; name: string; currency: string; balance: string }[];
  payday: number | null;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(setRightAction, {});
  return (
    <form action={action} className="flex flex-col gap-5">
      {state.message && (
        <FormAlert tone={state.tone === 'success' ? 'success' : 'error'}>{state.message}</FormAlert>
      )}
      {accounts.map(({ id, name, currency, balance }) => (
        <div key={`${id} ${balance}`}>
          <input type="hidden" name={`was:${id}`} value={balance} />
          <Field
            name={`balance:${id}`}
            label={`${name} has now (${currency})`}
            inputMode="decimal"
            maxLength={20}
            defaultValue={balance}
            error={state.fieldErrors?.[`balance:${id}`]}
          />
        </div>
      ))}
      <Field
        key={`payday ${payday}`}
        name="payday"
        label="What day of the month does your money come in?"
        hint="Salary or pocket money, like 1 or 28. Leave it empty if there is no fixed day."
        inputMode="numeric"
        maxLength={2}
        placeholder="1"
        defaultValue={payday ?? ''}
        error={state.fieldErrors?.payday}
      />
      <Button type="submit" loading={pending} fullWidth>
        Save
      </Button>
    </form>
  );
}

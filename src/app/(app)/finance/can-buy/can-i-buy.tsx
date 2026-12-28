'use client';

import { useActionState } from 'react';
import { roughly, typedAmount } from '@nestedflow/domain/finance';
import type { Currency } from '@nestedflow/domain/money';
import { CanBuy, type Known } from '@/components/can-buy';
import { Button } from '@/components/ui/button';
import type { FormState } from '@/lib/result';
import { createTaskAction } from '../../tasks/actions';

/** Long enough for wanting it to pass. */
const later = (today: string) =>
  new Date(Date.parse(`${today}T00:00:00Z`) + 3 * 86_400_000).toISOString().slice(0, 10);

export function CanIBuy(props: { currency: Currency; today: string; known: Known }) {
  const { currency, today, known } = props;
  const [state, ask, asking] = useActionState<FormState, FormData>(createTaskAction, {});
  return (
    <CanBuy
      currency={currency}
      known={known}
      after={(price) => (
        <form action={ask} className="flex flex-wrap items-center gap-3">
          <input
            type="hidden"
            name="title"
            value={`Still want it? ${roughly(typedAmount(price, currency) ?? 0n, currency)}`}
          />
          <input type="hidden" name="scheduledFor" value={later(today)} />
          <Button type="submit" variant="secondary" loading={asking}>
            Ask me again in 3 days
          </Button>
          <span role="status" className="text-sm text-text-secondary">
            {state.tone === 'success' && 'On your task list for that day.'}
          </span>
        </form>
      )}
    />
  );
}

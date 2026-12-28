'use client';

import { useActionState, useState, useTransition } from 'react';
import { Check, Send, Trash2, Undo2 } from 'lucide-react';
import { reminder } from '@nestedflow/domain/finance';
import type { Currency } from '@nestedflow/domain/money';
import { celebrate } from '@/components/confetti';
import { Button } from '@/components/ui/button';
import { Field, FormAlert, SelectField } from '@/components/ui/form';
import type { FormState } from '@/lib/result';
import { friendLinkAction, iouAction, splitAction, upiAction } from '../actions';

export function SplitForm({ names }: { names: string[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(splitAction, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      {state.message && (
        <FormAlert tone={state.tone === 'success' ? 'success' : 'error'}>{state.message}</FormAlert>
      )}
      <Field
        name="amount"
        label="The whole amount"
        inputMode="decimal"
        required
        autoFocus
        placeholder="1200"
        error={state.fieldErrors?.amount}
      />
      <Field
        name="people"
        label="With whom?"
        hint="More than one: put a comma between the names. Use the name you see when they pay you."
        required
        list="friends"
        placeholder="Meera, Dev"
        maxLength={400}
        error={state.fieldErrors?.people}
      />
      <datalist id="friends">
        {names.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <SelectField name="how" label="How">
        <option value="split">Split equally, with me</option>
        <option value="they-owe">They owe me all of it</option>
        <option value="i-owe">I owe all of it</option>
      </SelectField>
      <Field
        name="note"
        label="What for? (optional)"
        placeholder="Dinner on Friday"
        maxLength={120}
        error={state.fieldErrors?.note}
      />
      <Button type="submit" loading={pending} fullWidth>
        Save
      </Button>
    </form>
  );
}

export function IouActions({ id, name, paid }: { id: string; name: string; paid?: boolean }) {
  const [, act, acting] = useActionState<FormState, FormData>(async (prev, data) => {
    const next = await iouAction(prev, data);
    if (data.get('do') === 'paid' && next.tone === 'success') celebrate();
    return next;
  }, {});
  return (
    <form action={act} className="flex shrink-0 items-center gap-1">
      <input type="hidden" name="id" value={id} />
      <Button
        type="submit"
        name="do"
        value={paid ? 'open' : 'paid'}
        variant={paid ? 'ghost' : 'secondary'}
        size="sm"
        disabled={acting}
        aria-label={paid ? `Not paid after all: ${name}` : `Mark paid: ${name}`}
      >
        {paid ? (
          <Undo2 aria-hidden className="size-3.5" />
        ) : (
          <>
            <Check aria-hidden className="size-3.5" />
            Paid
          </>
        )}
      </Button>
      {!paid && (
        <Button
          type="submit"
          name="do"
          value="delete"
          variant="ghost"
          size="sm"
          disabled={acting}
          aria-label={`Delete: ${name}`}
        >
          <Trash2 aria-hidden className="size-3.5" />
        </Button>
      )}
    </form>
  );
}

/** Makes the friend's own link, then opens the phone's share list, or copies where there is none. */
export function Remind(props: {
  person: string;
  totalMinor: bigint;
  currency: Currency;
  notes: string[];
}) {
  const [pending, start] = useTransition();
  const [said, setSaid] = useState('');
  const [text, setText] = useState('');
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="secondary"
          size="sm"
          loading={pending}
          onClick={() =>
            start(async () => {
              const link = await friendLinkAction(props.person);
              if (!link) return setSaid('That did not work. Try again.');
              const message = reminder({ ...props, link });
              setText(message);
              try {
                if (navigator.share) await navigator.share({ text: message });
                else {
                  await navigator.clipboard.writeText(message);
                  setSaid('Copied. Paste it to them.');
                }
              } catch {
                // Closed, or the browser wants a fresh tap: the message is below either way.
              }
            })
          }
        >
          <Send aria-hidden className="size-3.5" />
          Send {props.person} a link
        </Button>
        <span role="status" className="text-xs text-text-muted">
          {said}
        </span>
      </div>
      {text && (
        <p className="rounded-[var(--radius-control)] bg-surface-sunken p-3 text-xs wrap-anywhere whitespace-pre-line text-text-secondary select-all">
          {text}
        </p>
      )}
    </div>
  );
}

export function UpiForm({ upiId }: { upiId: string | null }) {
  const [state, action, pending] = useActionState<FormState, FormData>(upiAction, {});
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <div className="min-w-56 flex-1">
        <Field
          name="upiId"
          label="Your UPI ID (optional)"
          hint="Friends you send a link to see it, so that they can pay you."
          placeholder="name@bank"
          defaultValue={upiId ?? ''}
          maxLength={80}
          autoCapitalize="none"
          error={state.fieldErrors?.upiId}
        />
      </div>
      <Button type="submit" variant="secondary" loading={pending}>
        {state.tone === 'success' ? 'Saved' : 'Save'}
      </Button>
    </form>
  );
}

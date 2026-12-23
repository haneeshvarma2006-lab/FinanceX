'use client';

import { useActionState } from 'react';
import { CheckboxField, FormAlert } from '@/components/ui/form';
import { Button } from '@/components/ui/button';
import { updateEmailPreference, type ActionState } from '../actions';

export function PreferenceToggle({
  category,
  label,
  description,
  optional,
  subscribed,
}: {
  category: string;
  label: string;
  description: string;
  optional: boolean;
  subscribed: boolean;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateEmailPreference, {});

  if (!optional) {
    return (
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <span className="text-sm text-text-primary">{label}</span>
          <p className="mt-0.5 text-xs text-pretty text-text-muted">{description}</p>
        </div>
        <span className="inline-flex shrink-0 items-center rounded-[var(--radius-control)] border border-border-subtle bg-surface-inset px-2.5 py-0.5 text-2xs font-medium text-text-secondary">
          Always on
        </span>
      </div>
    );
  }

  return (
    <form
      action={action}
      className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:gap-x-6"
    >
      <input type="hidden" name="category" value={category} />

      <div className="min-w-0 flex-1">
        <CheckboxField
          name="subscribed"
          label={label}
          hint={description}
          defaultChecked={subscribed}
        />
      </div>

      <div className="flex shrink-0 items-center gap-3 pl-7 sm:flex-row-reverse sm:pl-0">
        <Button type="submit" variant="secondary" size="sm" loading={pending}>
          Save
        </Button>
        {state.message && (
          <span
            role="status"
            className={state.tone === 'error' ? 'text-xs text-negative' : 'text-xs text-positive'}
          >
            {state.message}
          </span>
        )}
      </div>

      {state.tone === 'error' && state.message && (
        <div className="sm:basis-full">
          <FormAlert>{state.message}</FormAlert>
        </div>
      )}
    </form>
  );
}

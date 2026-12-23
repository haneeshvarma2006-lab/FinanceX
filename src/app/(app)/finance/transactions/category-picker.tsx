'use client';

import { useActionState, useRef } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { FormState } from '@/lib/result';
import { recategoriseAction } from './actions';

/**
 * A payment's category, changed in place: picking one saves it straight
 * away, with no separate button to find on a phone.
 */
export function CategoryPicker({
  id,
  label,
  value,
  options,
}: {
  id: string;
  /** What the payment is, for its accessible name. */
  label: string;
  value: string | null;
  options: string[];
}) {
  const form = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState<FormState, FormData>(recategoriseAction, {});

  return (
    <form ref={form} action={action} className="inline-flex items-center gap-2 sm:flex-row-reverse">
      <input type="hidden" name="id" value={id} />
      <select
        name="category"
        aria-label={`Category for ${label}`}
        defaultValue={value ?? ''}
        disabled={pending}
        onChange={() => form.current?.requestSubmit()}
        className={cn(
          'h-8 w-40 max-w-full truncate rounded-[var(--radius-control)] border pr-2 pl-3 text-xs font-medium',
          'transition-[background-color,border-color,color] duration-[var(--duration-fast)] ease-(--ease-out-soft)',
          'disabled:cursor-progress disabled:opacity-60',
          value
            ? 'border-transparent bg-surface-overlay/60 text-text-secondary hover:border-border-subtle hover:bg-surface-overlay hover:text-text-primary'
            : 'border-dashed border-warning/60 bg-transparent text-text-primary hover:border-warning',
        )}
      >
        <option value="">Not sorted</option>
        {options.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
      {state.tone === 'error' && (
        <span role="alert" className="text-xs text-negative">
          {state.message}
        </span>
      )}
      {state.tone === 'success' && !pending && (
        <span role="status" className="inline-flex items-center gap-1 text-xs text-positive">
          <Check aria-hidden className="size-3" />
          Saved
        </span>
      )}
    </form>
  );
}

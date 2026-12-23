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
    <form
      ref={form}
      action={action}
      className="relative flex max-w-36 flex-col items-end sm:w-40 sm:max-w-none"
    >
      <input type="hidden" name="id" value={id} />
      <select
        name="category"
        aria-label={`Category for ${label}`}
        defaultValue={value ?? ''}
        disabled={pending}
        onChange={() => form.current?.requestSubmit()}
        className={cn(
          'h-10 field-sizing-content max-w-full truncate rounded-[var(--radius-control)] border pr-2 pl-3 text-xs font-medium sm:h-8 sm:w-full',
          'transition-[background-color,border-color,color] duration-[var(--duration-fast)] ease-(--ease-out-soft)',
          'disabled:cursor-progress disabled:opacity-60',
          value
            ? 'border-transparent bg-transparent text-text-secondary hover:border-border-strong hover:text-text-primary'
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
        <span role="alert" className="pb-1 text-xs text-negative">
          {state.message}
        </span>
      )}
      {state.tone === 'success' && !pending && (
        // Inside the control's own padding, so saving never shifts the row.
        <span
          role="status"
          className="pointer-events-none absolute inset-y-0 left-1 flex items-center text-positive"
        >
          <Check aria-hidden className="size-3" />
          <span className="sr-only">Saved</span>
        </span>
      )}
    </form>
  );
}

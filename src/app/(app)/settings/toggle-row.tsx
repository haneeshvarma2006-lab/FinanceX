'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { CheckboxField } from '@/components/ui/form';
import type { FormState } from '@/lib/result';

/**
 * One on/off setting. The whole row is the target, and Save appears only
 * once the choice differs from what is stored.
 */
export function ToggleRow({
  save,
  hidden,
  name,
  label,
  description,
  checked,
}: {
  save: (prev: FormState, formData: FormData) => Promise<FormState>;
  /** Says which setting this is. */
  hidden: { name: string; value: string };
  name: string;
  label: string;
  description: string;
  checked: boolean;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(save, {});
  const [changed, setChanged] = useState(false);
  const row = useRef<HTMLDivElement>(null);

  // A tick made before the page was ready, or restored by the browser.
  useEffect(() => {
    const box = row.current?.querySelector('input');
    if (box && box.checked !== box.defaultChecked) setChanged(true);
  }, []);

  return (
    <form
      action={action}
      // React resets the form once the save has finished.
      onReset={(event) => {
        setChanged(false);
        // Save is about to go; leave a keyboard on the setting, not nowhere.
        const active = document.activeElement;
        if (active === document.body || event.currentTarget.contains(active)) {
          row.current?.querySelector('input')?.focus({ preventScroll: true });
        }
      }}
      className="flex min-h-16 items-center justify-between gap-4 px-5"
    >
      <input type="hidden" name={hidden.name} value={hidden.value} />

      <div
        ref={row}
        className="relative min-w-0 flex-1 py-3.5 [&_label]:font-medium [&_label]:before:absolute [&_label]:before:inset-0"
      >
        <CheckboxField
          name={name}
          label={label}
          hint={description}
          defaultChecked={checked}
          onChange={(event) =>
            setChanged(event.currentTarget.checked !== event.currentTarget.defaultChecked)
          }
          className="relative z-10 size-5"
        />
      </div>

      {changed ? (
        <Button
          type="submit"
          variant="secondary"
          size="sm"
          loading={pending}
          className="max-sm:h-10"
        >
          Save
        </Button>
      ) : (
        state.message && (
          <span
            role="status"
            className={
              state.tone === 'error'
                ? 'max-w-32 text-xs text-negative'
                : 'shrink-0 text-xs text-positive'
            }
          >
            {state.message}
          </span>
        )
      )}
    </form>
  );
}

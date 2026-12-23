'use client';

import { startTransition, useActionState, useEffect, useRef, type SubmitEvent } from 'react';
import type { FormState } from './actions';

/**
 * An account form that survives being refused.
 *
 * React empties an uncontrolled form once its `action` resolves, so one short
 * password used to wipe the name, email and birthday typed with it. Sending
 * the form from onSubmit skips that reset; `action` stays for a submit made
 * before the page has hydrated. After a refusal, focus goes to the first field
 * to fix, or the message is brought into view if no field is to blame.
 */
export function useAuthForm(
  serverAction: (prev: FormState, formData: FormData) => Promise<FormState>,
) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState<FormState, FormData>(serverAction, {});

  useEffect(() => {
    const target = ref.current?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]');
    if (target instanceof HTMLInputElement) target.focus();
    else target?.scrollIntoView({ block: 'nearest' });
  }, [state]);

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  }

  return { state, pending, form: { ref, action, onSubmit, noValidate: true } };
}

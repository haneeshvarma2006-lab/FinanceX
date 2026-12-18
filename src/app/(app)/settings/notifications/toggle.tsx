'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { CheckboxField } from '@/components/ui/form';
import { setNotificationPreferenceAction, type FormState } from '../../notifications/actions';

export function NotificationToggle({
  kind,
  label,
  description,
  enabled,
}: {
  kind: string;
  label: string;
  description: string;
  enabled: boolean;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    setNotificationPreferenceAction,
    {},
  );

  return (
    <form
      action={action}
      className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6"
    >
      <input type="hidden" name="kind" value={kind} />

      <div className="min-w-0 flex-1">
        <CheckboxField name="enabled" label={label} hint={description} defaultChecked={enabled} />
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
    </form>
  );
}

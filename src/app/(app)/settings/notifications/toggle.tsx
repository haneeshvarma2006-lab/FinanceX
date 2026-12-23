'use client';

import { setNotificationPreferenceAction } from '../../notifications/actions';
import { ToggleRow } from '../toggle-row';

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
  return (
    <ToggleRow
      save={setNotificationPreferenceAction}
      hidden={{ name: 'kind', value: kind }}
      name="enabled"
      label={label}
      description={description}
      checked={enabled}
    />
  );
}

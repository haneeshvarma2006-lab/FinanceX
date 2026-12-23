'use client';

import { updateEmailPreference } from '../actions';
import { ToggleRow } from '../toggle-row';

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
  if (!optional) {
    return (
      <div className="flex items-start justify-between gap-4 px-5 py-3.5">
        <div className="min-w-0">
          <p className="text-sm font-medium text-text-primary">{label}</p>
          <p className="mt-0.5 text-xs text-pretty text-text-muted">{description}</p>
        </div>
        <span className="shrink-0 text-xs leading-5 text-text-secondary">Always on</span>
      </div>
    );
  }

  return (
    <ToggleRow
      save={updateEmailPreference}
      hidden={{ name: 'category', value: category }}
      name="subscribed"
      label={label}
      description={description}
      checked={subscribed}
    />
  );
}

import { Settings } from 'lucide-react';
import { PageHeader } from '@/components/ui/money';
import { SettingsTabs } from './tabs';

/**
 * Settings: the sections as a side list on a wide screen and a scrolling pill
 * row on a phone, with the section's cards in the reading column beside it.
 */
export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <PageHeader
        eyebrow="Account"
        icon={<Settings />}
        title="Settings"
        description="Your account, your data, your choices."
      />

      <div className="mt-8 flex flex-col gap-6 lg:mt-10 lg:flex-row lg:items-start lg:gap-10">
        <SettingsTabs />

        <div className="min-w-0 flex-1 lg:max-w-3xl">{children}</div>
      </div>
    </div>
  );
}

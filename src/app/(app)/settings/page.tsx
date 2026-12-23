import type { Metadata } from 'next';
import { requireUser } from '@/lib/auth/current-user';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/money';
import { brand } from '@/lib/brand';

export const metadata: Metadata = { title: 'Profile' };

export default async function ProfileSettingsPage() {
  const user = await requireUser();
  const locale = user.locale || 'en-IN';
  const currency = new Intl.DisplayNames(locale, { type: 'currency' }).of(user.baseCurrency);
  const created = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: user.timezone,
  }).format(user.createdAt);

  const rows: { label: string; value: React.ReactNode; note?: string }[] = [
    { label: 'Name', value: user.displayName },
    {
      label: 'Email',
      value: (
        <span className="flex flex-wrap items-center gap-2">
          <span className="min-w-0 break-all">{user.email}</span>
          {user.emailVerifiedAt ? (
            <Badge tone="positive">Verified</Badge>
          ) : (
            <Badge tone="warning">Unverified</Badge>
          )}
        </span>
      ),
      note: user.emailVerifiedAt
        ? undefined
        : 'There is nothing you need to do: verification emails are not available yet. Until they are, product updates and tips are not sent to this address.',
    },
    {
      label: 'Base currency',
      value:
        currency && currency !== user.baseCurrency
          ? `${currency} (${user.baseCurrency})`
          : user.baseCurrency,
    },
    { label: 'Time zone', value: user.timezone.replace(/_/g, ' ') },
    { label: 'Account created', value: created },
  ];

  return (
    <Card>
      <CardHeader title="Your profile" description={`What ${brand.name} knows about you.`} />
      <CardBody className="p-0">
        <dl className="divide-y divide-border-subtle/70 border-t border-border-subtle/70">
          {rows.map((row) => (
            <div key={row.label} className="px-5 py-3.5 sm:flex sm:gap-6">
              <dt className="text-xs leading-5 text-text-muted sm:w-40 sm:shrink-0 sm:text-sm">
                {row.label}
              </dt>
              <dd className="mt-0.5 min-w-0 text-sm font-medium break-words text-text-primary sm:mt-0">
                {row.value}
                {row.note && (
                  <p className="mt-1.5 max-w-prose text-xs font-normal text-pretty text-text-secondary">
                    {row.note}
                  </p>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </CardBody>
    </Card>
  );
}

import type { Metadata } from 'next';
import { requireUser } from '@/lib/auth/current-user';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/money';
import { brand } from '@/lib/brand';

export const metadata: Metadata = { title: 'Profile' };

export default async function ProfileSettingsPage() {
  const user = await requireUser();

  const rows: { label: string; value: React.ReactNode }[] = [
    { label: 'Name', value: user.displayName },
    {
      label: 'Email',
      value: (
        <span className="flex flex-wrap items-center justify-end gap-2">
          <span className="min-w-0 break-all">{user.email}</span>
          {user.emailVerifiedAt ? (
            <Badge tone="positive">Verified</Badge>
          ) : (
            <Badge tone="warning">Unverified</Badge>
          )}
        </span>
      ),
    },
    { label: 'Base currency', value: user.baseCurrency },
    { label: 'Time zone', value: user.timezone },
    {
      label: 'Account created',
      value: <span className="numeric">{user.createdAt.toISOString().slice(0, 10)}</span>,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader title="Your profile" description={`What ${brand.name} knows about you.`} />
        <CardBody className="p-0 sm:px-0">
          <dl className="divide-y divide-border-subtle/70 border-t border-border-subtle/70">
            {rows.map((row) => (
              <div
                key={row.label}
                className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-3.5 transition-colors hover:bg-surface-overlay/40 sm:px-6"
              >
                <dt className="text-xs text-text-muted">{row.label}</dt>
                <dd className="min-w-0 text-right text-sm font-medium text-text-primary">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </CardBody>
      </Card>

      {!user.emailVerifiedAt && (
        <Card tone="warning">
          <CardHeader title="Email verification" />
          <CardBody>
            <p className="text-sm text-pretty text-text-secondary">
              Your address is not verified yet. Verification needs an email provider, and none is
              configured on this deployment — so no verification message can be sent. Until one is
              set up, marketing email is withheld from unverified addresses rather than sent anyway.
            </p>
          </CardBody>
        </Card>
      )}
    </div>
  );
}

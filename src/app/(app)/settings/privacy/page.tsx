import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight, Download } from 'lucide-react';
import { requireUser } from '@/lib/auth/current-user';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import * as repo from '@/modules/identity/repository';
import { DeleteAccountForm } from './delete-form';
import { brand } from '@/lib/brand';

export const metadata: Metadata = { title: 'Privacy & data' };

const CONSENT_LABELS: Record<string, string> = {
  terms_and_privacy: 'Terms and privacy',
  marketing_email: 'Marketing email',
};

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

const NOTICE_LINK =
  'group flex items-center justify-between gap-3 px-5 py-3.5 text-sm font-medium text-text-primary transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:bg-surface-overlay/60';

export default async function PrivacySettingsPage() {
  const user = await requireUser();
  const consents = await repo.listConsents(user.id);
  const locale = user.locale || 'en-IN';
  const dateOnly = { day: 'numeric', month: 'short', year: 'numeric' } as const;
  const day = new Intl.DateTimeFormat(locale, { ...dateOnly, timeZone: user.timezone });
  // A document's version is itself a calendar day, with no timezone.
  const version = new Intl.DateTimeFormat(locale, { ...dateOnly, timeZone: 'UTC' });

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader
          title={`What ${brand.name} stores`}
          description="Plainly, so you can decide whether you are comfortable with it."
        />
        <CardBody>
          <ul className="flex max-w-prose list-disc flex-col gap-2.5 pl-5 text-sm text-pretty text-text-secondary marker:text-text-muted">
            <li>Your name, email address, time zone and base currency.</li>
            <li>Your date of birth, used only for the age check at sign-up and not shared.</li>
            <li>
              Everything you add: accounts, transactions, budgets, trades and notes. All of it comes
              from you: {brand.name} connects to no bank or broker.
            </li>
            <li>
              A security log of sign-ins, sign-outs and account changes, with the IP address and
              browser, so you can spot access you did not expect.
            </li>
            <li>
              A record of what you consented to and when, including the version of the document you
              agreed to.
            </li>
          </ul>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Your consents" description="What you have agreed to, and when." />
        <CardBody className="p-0">
          <ul className="divide-y divide-border-subtle/70 border-t border-border-subtle/70">
            {consents.length === 0 && (
              <li className="px-5 py-4 text-sm text-text-muted">Nothing recorded.</li>
            )}
            {consents.map((consent) => (
              <li
                key={consent.id}
                className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-0.5 px-5 py-3.5"
              >
                <span className="text-sm font-medium text-text-primary">
                  {CONSENT_LABELS[consent.kind] ?? consent.kind.replace(/_/g, ' ')}
                </span>
                <span className="numeric text-xs text-text-muted">
                  {consent.revokedAt
                    ? `Withdrawn ${day.format(consent.revokedAt)}`
                    : `Agreed ${day.format(consent.grantedAt)}`}{' '}
                  · version of{' '}
                  {ISO_DAY.test(consent.documentVersion)
                    ? version.format(new Date(consent.documentVersion))
                    : consent.documentVersion}
                </span>
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader
            title="Export your data"
            description={`Everything ${brand.name} holds about you, as JSON.`}
          />
          <CardBody className="flex flex-col gap-4">
            <p className="text-sm text-pretty text-text-secondary">
              The export contains your profile, financial records, trades and notes. It does not
              contain your password, which is stored only as an irreversible hash.
            </p>
            <div>
              <a
                href="/api/account/export"
                download
                className="inline-flex h-10 items-center justify-center gap-2 rounded-[var(--radius-control)] border border-border-strong bg-surface-raised px-4.5 text-sm font-medium text-text-primary transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:bg-surface-overlay"
              >
                <Download aria-hidden className="size-4 text-text-secondary" />
                Download export
              </a>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Notices" description="The documents behind your consents." />
          <CardBody className="divide-y divide-border-subtle/70 border-t border-border-subtle/70 p-0">
            <Link href="/legal/privacy" className={NOTICE_LINK}>
              Privacy notice
              <ChevronRight
                aria-hidden
                className="size-4 text-text-muted transition-transform duration-[var(--duration-fast)] ease-(--ease-out-soft) group-hover:translate-x-0.5"
              />
            </Link>
            <Link href="/legal/terms" className={NOTICE_LINK}>
              Terms of use
              <ChevronRight
                aria-hidden
                className="size-4 text-text-muted transition-transform duration-[var(--duration-fast)] ease-(--ease-out-soft) group-hover:translate-x-0.5"
              />
            </Link>
          </CardBody>
        </Card>
      </div>

      <Card tone="negative">
        <CardHeader
          title="Delete your account"
          description="This is permanent. Nothing can be recovered afterwards."
        />
        <CardBody>
          <DeleteAccountForm hasPassword={user.passwordHash !== repo.NO_PASSWORD} />
        </CardBody>
      </Card>
    </div>
  );
}

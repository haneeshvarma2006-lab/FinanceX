import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight, Download } from 'lucide-react';
import { requireUser } from '@/lib/auth/current-user';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import * as repo from '@/modules/identity/repository';
import { DeleteAccountForm } from './delete-form';
import { brand } from '@/lib/brand';

export const metadata: Metadata = { title: 'Privacy & data' };

const NOTICE_LINK =
  'group flex items-center justify-between gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-sm font-medium text-text-primary transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:bg-surface-overlay/60';

export default async function PrivacySettingsPage() {
  const user = await requireUser();
  const consents = await repo.listConsents(user.id);

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader
          title={`What ${brand.name} stores`}
          description="Plainly, so you can decide whether you are comfortable with it."
        />
        <CardBody>
          <ul className="flex list-disc flex-col gap-2.5 pl-5 text-sm text-pretty text-text-secondary marker:text-text-muted">
            <li>Your name, email address, time zone and base currency.</li>
            <li>Your date of birth, used only for the age check at sign-up and not shared.</li>
            <li>
              Everything you enter: accounts, transactions, budgets, trades and notes. All of it is
              entered by you — {brand.name} connects to no bank, broker or data provider.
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
        <CardBody className="p-0 sm:px-0">
          <ul className="divide-y divide-border-subtle/70 border-t border-border-subtle/70">
            {consents.length === 0 && (
              <li className="px-5 py-4 text-sm text-text-muted sm:px-6">Nothing recorded.</li>
            )}
            {consents.map((consent) => (
              <li
                key={consent.id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 transition-colors hover:bg-surface-overlay/40 sm:px-6"
              >
                <span className="text-sm font-medium text-text-primary">
                  {consent.kind.replace(/_/g, ' ')}
                </span>
                <span className="numeric text-xs text-text-muted">
                  v{consent.documentVersion} ·{' '}
                  {consent.revokedAt
                    ? `withdrawn ${consent.revokedAt.toISOString().slice(0, 10)}`
                    : `given ${consent.grantedAt.toISOString().slice(0, 10)}`}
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
                className="inline-flex h-10 items-center justify-center gap-2 rounded-[var(--radius-control)] border border-border-subtle bg-surface-overlay/70 px-4.5 text-sm font-medium text-text-primary transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:border-border-strong hover:bg-surface-overlay"
              >
                <Download aria-hidden className="size-4 text-text-secondary" />
                Download export
              </a>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Notices" />
          <CardBody className="flex flex-col gap-1 px-2 sm:px-3">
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
          description="Permanent. Everything above is removed and cannot be recovered."
        />
        <CardBody>
          <DeleteAccountForm hasPassword={user.passwordHash !== repo.NO_PASSWORD} />
        </CardBody>
      </Card>
    </div>
  );
}

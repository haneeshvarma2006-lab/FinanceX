import type { Metadata } from 'next';
import { Smartphone } from 'lucide-react';
import { requireUser } from '@/lib/auth/current-user';
import { brand } from '@/lib/brand';
import { Card, CardHeader } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/money';
import { Sheet } from '@/components/ui/sheet';
import { EmptyState } from '@/components/ui/states';
import * as repo from '@/modules/finance/repository';
import { AddAccountForm } from '../forms';
import { CaptureAccount } from './views';

export const metadata: Metadata = { title: 'Auto tracking' };

/** The steps on each phone, by the names its buttons have. */
const STEPS = [
  {
    phone: 'Android',
    lead: `In the ${brand.name} app. It needs no address from here.`,
    steps: [
      'In your messages app, hold your finger on the bank’s message.',
      `Tap Share, then ${brand.name}. The payment is filled in.`,
      'Check it and tap Save.',
    ],
  },
  {
    phone: 'iPhone',
    lead: 'Reads bank SMS only. Apple does not let any app read other apps’ notifications.',
    steps: [
      'Open Shortcuts, then Automation, and add a new one. Choose Message.',
      'Set Message Contains to a word your bank always uses, such as debited. Choose Run Immediately.',
      'Add the action Get Contents of URL and paste your address. Set the method to POST.',
      'Set the request body to JSON and add one text field named text. Its value is Shortcut Input.',
    ],
  },
];

export default async function AutoTrackingPage() {
  const user = await requireUser();
  const [accounts, keys] = await Promise.all([
    repo.listAccounts(user.id),
    repo.listCaptureKeys(user.id),
  ]);
  const rupee = accounts.filter((a) => a.currency === 'INR');
  const when = new Intl.DateTimeFormat(user.locale || 'en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: user.timezone,
  });

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Auto tracking"
        description="Your phone passes on each bank message, and the payment in it is added for you. Set it up once."
      />

      <Card>
        <CardHeader
          title="1. Get your address"
          description="For an iPhone. One for each account. It can only add payments, never read or change anything."
        />
        {rupee.length === 0 ? (
          <EmptyState
            icon={<Smartphone aria-hidden className="size-5" />}
            title="First, add the account"
            description="Add the bank account or card in rupees that your messages are about."
            action={
              <Sheet label="New account" description="A bank account or a card.">
                <AddAccountForm defaultCurrency="INR" />
              </Sheet>
            }
          />
        ) : (
          <ul className="divide-y divide-border-subtle border-t border-border-subtle">
            {rupee.map((account) => {
              const last = keys.get(account.id);
              return (
                <CaptureAccount
                  key={account.id}
                  id={account.id}
                  name={account.name}
                  on={keys.has(account.id)}
                  status={
                    !keys.has(account.id)
                      ? 'Off'
                      : last
                        ? `On. Last message ${when.format(last)}`
                        : 'On. Waiting for the first message'
                  }
                />
              );
            })}
          </ul>
        )}
      </Card>

      <Card>
        <CardHeader
          title="2. Set up your phone"
          description="Then make a small payment. It should show in Finance within a minute."
        />
        <div className="grid gap-x-10 gap-y-8 border-t border-border-subtle px-5 py-5 md:grid-cols-2">
          {STEPS.map(({ phone, lead, steps }) => (
            <section key={phone}>
              <h3 className="text-sm font-semibold text-text-primary">{phone}</h3>
              <p className="mt-1 text-sm text-pretty text-text-muted">{lead}</p>
              <ol className="mt-3 flex list-decimal flex-col gap-2 pl-5 text-sm leading-6 text-pretty text-text-secondary marker:text-text-muted">
                {steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      </Card>

      <Card>
        <CardHeader title="Good to know" />
        <ul className="flex list-disc flex-col gap-2 px-5 pb-5 pl-9 text-sm leading-6 text-pretty text-text-secondary">
          <li>The message itself is not kept, only the payment read from it.</li>
          <li>One-time passwords, payment requests, failed payments and offers are ignored.</li>
          <li>An SMS and an app notification for the same payment are counted once.</li>
          <li>
            Moving money between your own accounts looks like spending. Delete it and use Move
            money.
          </li>
          <li>Banks word messages differently, so check the first few.</li>
        </ul>
      </Card>
    </div>
  );
}

import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { Smartphone } from 'lucide-react';
import { requireUser } from '@/lib/auth/current-user';
import { Card, CardHeader } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/money';
import { Sheet } from '@/components/ui/sheet';
import { EmptyState } from '@/components/ui/states';
import * as repo from '@/modules/finance/repository';
import { AddAccountForm } from '../forms';
import { CaptureAccount } from './views';

export const metadata: Metadata = { title: 'Auto tracking' };

/** The steps in each phone app, by the names that app gives its own buttons. */
const STEPS = [
  {
    phone: 'Android',
    lead: 'Reads bank SMS and apps like Google Pay and PhonePe.',
    steps: [
      'Install the free app MacroDroid from the Play Store and add a new macro.',
      'Trigger: choose Notification, then Notification Received. Pick your Messages app and the payment apps you use. Set the text to contain your bank’s name if Messages gets other things too.',
      'Action: choose Web Interactions, then HTTP Request. Set it to POST and paste your address.',
      'In the body, put {not_title} on one line and {notification} on the next. Save it.',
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

/** Inside the Android app, which reads the messages itself (android/). */
const APP_STEPS = [
  'Tap Turn on for the account your messages are about, then Continue.',
  'On the screen that opens, switch on notification access for this app.',
  'If that switch is grey: open the phone’s Settings, Apps, this app, tap the three dots at the top, then Allow restricted settings. Come back and try again.',
  'Make a small payment. It should show in Finance within a few minutes.',
];

export default async function AutoTrackingPage() {
  const user = await requireUser();
  const inApp = (await headers()).get('user-agent')?.includes('reads-alerts') ?? false;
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
          title={inApp ? 'Turn it on' : '1. Get your address'}
          description={
            inApp
              ? 'This phone adds payments to one account: the last one you turned on here.'
              : 'One for each account. It can only add payments, never read or change anything.'
          }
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
                  inApp={inApp}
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

      {inApp ? (
        <Card>
          <CardHeader title="How to set it up" />
          <ol className="flex list-decimal flex-col gap-2 px-5 pb-5 pl-9 text-sm leading-6 text-pretty text-text-secondary marker:text-text-muted">
            {APP_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Card>
      ) : (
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
      )}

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

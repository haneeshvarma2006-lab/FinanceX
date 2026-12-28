import type { Metadata } from 'next';
import Link from 'next/link';
import { roughly } from '@nestedflow/domain/finance';
import type { Currency } from '@nestedflow/domain/money';
import { LogoMark } from '@/components/ui/logo-mark';
import { Wordmark } from '@/components/ui/wordmark';
import { brand } from '@/lib/brand';
import { shortDay } from '@/lib/dates';
import { sharedWith } from '@/modules/finance/friends';
import { Copy, SayPaid } from './buttons';

export const metadata: Metadata = {
  title: 'A bill to split',
  robots: { index: false, follow: false },
  openGraph: { title: 'Your share of the bill', description: 'See what it was for. No sign-up.' },
};

/**
 * What a friend sees when they are sent a link: their own share, how to pay
 * it, and nothing else of the user's. No account and no payment happens here.
 */
export default async function SharedPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const shared = await sharedWith(token);
  // One currency on the page: the first thing that is open says which.
  const currency = shared?.open[0]?.currency as Currency | undefined;
  const open = shared?.open.filter((i) => i.currency === currency) ?? [];
  const total = open.reduce((sum, i) => sum + i.amountMinor, 0n);
  const said = open.every((i) => i.amountMinor < 0n || i.saidPaidOn);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pt-6 pb-10">
      <Link
        href="/"
        className="inline-flex min-h-10 items-center gap-2 self-start text-text-primary"
      >
        <LogoMark className="size-8" />
        <Wordmark className="text-lg" />
      </Link>

      <div className="enter flex flex-1 flex-col justify-center py-10">
        {!shared ? (
          <>
            <h1 className="font-display text-4xl leading-none font-bold tracking-display text-text-primary">
              This link has run out
            </h1>
            <p className="mt-3 text-text-secondary">Ask your friend to send a new one.</p>
          </>
        ) : total <= 0n || !currency ? (
          <>
            <h1 className="font-display text-5xl leading-none font-bold tracking-display text-text-primary">
              All square
            </h1>
            <p className="mt-3 text-text-secondary">
              You do not owe {shared.from} anything, {shared.person}.
            </p>
          </>
        ) : (
          <>
            <div className="rounded-[var(--radius-card)] bg-slab p-6 text-slab-ink">
              <h1 className="text-lg font-medium">
                {shared.person}, your share with {shared.from}
              </h1>
              <p className="mt-2 font-display text-6xl leading-none font-bold tracking-display">
                {roughly(total, currency)}
              </p>
              <ul className="mt-6 divide-y divide-slab-ink/20 border-t border-slab-ink/20">
                {open.map((iou) => (
                  <li key={iou.id} className="flex justify-between gap-4 py-3 text-sm">
                    <span className="min-w-0 wrap-anywhere">
                      {iou.note ?? 'No note'}
                      <span className="block opacity-80">
                        {shortDay(iou.createdOn, shared.today)}
                        {iou.amountMinor < 0n && `, ${shared.from} owes you this`}
                      </span>
                    </span>
                    <span className="numeric shrink-0 font-medium">
                      {iou.amountMinor < 0n && '-'}
                      {roughly(iou.amountMinor < 0n ? -iou.amountMinor : iou.amountMinor, currency)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {shared.upiId && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-border-subtle bg-surface-raised p-5">
                <p className="min-w-0 text-sm text-text-secondary">
                  Pay {shared.from} in your own UPI app
                  <span className="mt-0.5 block font-medium wrap-anywhere text-text-primary">
                    {shared.upiId}
                  </span>
                </p>
                <Copy text={shared.upiId} />
              </div>
            )}
            <div className="mt-4">
              <SayPaid token={token} said={said} from={shared.from} />
            </div>
            <p className="mt-4 text-xs text-pretty text-text-muted">
              Only pay if you know {shared.from} and this bill. {brand.name} never takes money and
              never asks for your UPI PIN.
            </p>
          </>
        )}
      </div>

      <div className="rounded-[var(--radius-card)] border border-border-subtle bg-surface-raised p-5">
        <p className="font-display text-xl font-bold tracking-tight text-text-primary">
          Want to buy something?
        </p>
        <p className="mt-1 text-sm text-pretty text-text-secondary">
          Type the price and see if you can afford it. No sign-up.
        </p>
        <Link
          href="/#can-i-buy-it"
          className="mt-4 inline-flex h-11 items-center rounded-[var(--radius-control)] bg-accent px-4.5 text-sm font-semibold text-accent-contrast hover:brightness-110"
        >
          Can I buy it?
        </Link>
      </div>
    </main>
  );
}

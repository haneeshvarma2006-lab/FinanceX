import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Download } from 'lucide-react';
import { isCurrency } from '@nestedflow/domain/money';
import { requireUser } from '@/lib/auth/current-user';
import { Card, CardBody } from '@/components/ui/card';
import { Money } from '@/components/ui/money';
import * as repo from '@/modules/finance/repository';
import { DeleteBill } from './delete-bill';

export const metadata: Metadata = { title: 'Bill' };

/** One bill photo, full size, with the expense it belongs to. */
export default async function BillPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const bill = await repo.findBill(user.id, id);
  if (!bill) notFound();
  const tx = bill.transactionId
    ? await repo.findTransaction(user.id, bill.transactionId)
    : undefined;
  const locale = user.locale || 'en-IN';
  const day = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/finance/bills"
        className="inline-flex h-8 items-center gap-1.5 self-start rounded-full pr-3 pl-2 text-sm text-text-secondary transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:bg-surface-overlay/70 hover:text-text-primary"
      >
        <ArrowLeft aria-hidden className="size-4" />
        All bills
      </Link>

      {/* Phone: the facts, then the photo. Wide: the photo large, the facts
          and actions in a flat side panel. */}
      <div className="grid items-start gap-4 lg:grid-cols-12">
        <div className="flex flex-col gap-5 lg:col-span-4 lg:col-start-9 lg:row-start-1 lg:rounded-[var(--radius-card)] lg:border lg:border-border-subtle lg:bg-surface-raised lg:px-6 lg:py-6 lg:shadow-[var(--shadow-raised),var(--shadow-edge)]">
          <div>
            <h1 className="ui-ink font-serif text-display leading-[1.05] font-normal tracking-display text-balance sm:text-5xl">
              {bill.merchant ?? 'Bill'}
            </h1>
            <p className="numeric mt-3 text-sm text-text-secondary">
              {bill.billDate ? day.format(new Date(`${bill.billDate}T12:00:00Z`)) : ''}
              {bill.amountMinor !== null && bill.currency && isCurrency(bill.currency) && (
                <>
                  {' · '}
                  <Money
                    minor={bill.amountMinor}
                    currency={bill.currency}
                    locale={locale}
                    className="font-semibold text-text-primary"
                  />
                </>
              )}
            </p>
            <p className="mt-2 text-xs text-pretty text-text-muted">
              {tx
                ? `Attached to the expense “${tx.description}” on ${tx.occurredOn}.`
                : 'Not attached to an expense — the one it belonged to was deleted.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:border-t lg:border-border-subtle lg:pt-5">
            <a
              href={`/api/bills/${bill.id}?download=1`}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-border-subtle bg-surface-overlay/70 px-4.5 text-sm text-text-primary shadow-(--shadow-edge) transition-[background-color,border-color] duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:border-border-strong hover:bg-surface-overlay"
            >
              <Download aria-hidden className="size-4" />
              Download
            </a>
            <DeleteBill id={bill.id} />
          </div>
        </div>

        <Card className="lg:col-span-8 lg:col-start-1 lg:row-start-1">
          <CardBody className="bg-surface-inset/60 p-2 sm:p-3">
            {/* Served through the app after an ownership check; not optimisable by next/image. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/bills/${bill.id}`}
              alt={`Bill${bill.merchant ? ` from ${bill.merchant}` : ''}`}
              className="mx-auto max-h-[85dvh] w-auto rounded-xl object-contain"
            />
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

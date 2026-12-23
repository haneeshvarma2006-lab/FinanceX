import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Download } from 'lucide-react';
import { isCurrency, type Currency } from '@nestedflow/domain/money';
import { requireUser } from '@/lib/auth/current-user';
import { Card } from '@/components/ui/card';
import { Money, PageHeader } from '@/components/ui/money';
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

  const readDay = (iso: string) => day.format(new Date(`${iso}T12:00:00Z`));
  const billDay = bill.billDate && readDay(bill.billDate);
  const hasAmount = bill.amountMinor !== null && bill.currency && isCurrency(bill.currency);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Link
          href="/finance/bills"
          className="-ml-2 inline-flex h-10 items-center gap-1.5 self-start rounded-[var(--radius-control)] pr-3 pl-2 text-sm text-text-secondary transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:bg-surface-overlay/70 hover:text-text-primary"
        >
          <ArrowLeft aria-hidden className="size-4" />
          All bills
        </Link>
        <PageHeader title={bill.merchant ?? 'Bill'} />
      </div>

      {/* Phone: the amount, the photo, then the actions. Wide: the photo
          large, the rest beside it. */}
      <div className="grid items-start gap-4 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-x-6">
        <Card as="div" className="lg:col-span-4 lg:col-start-9 lg:row-start-1">
          {hasAmount ? (
            <div className="bg-slab px-5 py-5 text-slab-ink">
              <p className="font-display text-3xl leading-none font-bold tracking-display whitespace-nowrap lg:text-2xl xl:text-3xl">
                <Money
                  minor={bill.amountMinor!}
                  currency={bill.currency as Currency}
                  locale={locale}
                />
              </p>
              {billDay && <p className="mt-2 text-sm">{billDay}</p>}
            </div>
          ) : (
            billDay && <p className="px-5 pt-4 text-sm text-text-primary">{billDay}</p>
          )}
          <p className="px-5 py-4 text-sm text-pretty text-text-secondary">
            {tx
              ? `Attached to the expense “${tx.description}”${
                  tx.occurredOn === bill.billDate ? '' : ` on ${readDay(tx.occurredOn)}`
                }.`
              : 'Not attached to an expense. The one it belonged to was deleted.'}
          </p>
        </Card>

        <Card
          as="div"
          className="bg-surface-inset lg:col-span-8 lg:col-start-1 lg:row-span-2 lg:row-start-1"
        >
          {/* Served through the app after an ownership check; not optimisable by next/image. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/bills/${bill.id}`}
            alt={`Bill${bill.merchant ? ` from ${bill.merchant}` : ''}`}
            className="mx-auto max-h-[85dvh] w-auto object-contain"
          />
        </Card>

        <div className="flex flex-wrap items-center gap-2 lg:col-span-4 lg:col-start-9 lg:row-start-2">
          <a
            href={`/api/bills/${bill.id}?download=1`}
            className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] border border-border-strong bg-surface-raised px-4.5 text-sm font-medium text-text-primary transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:bg-surface-overlay"
          >
            <Download aria-hidden className="size-4" />
            Download
          </a>
          <DeleteBill id={bill.id} />
        </div>
      </div>
    </div>
  );
}

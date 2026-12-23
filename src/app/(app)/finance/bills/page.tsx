import type { Metadata } from 'next';
import Link from 'next/link';
import { Receipt, ScanLine } from 'lucide-react';
import { isCurrency } from '@nestedflow/domain/money';
import { requireUser } from '@/lib/auth/current-user';
import { Card } from '@/components/ui/card';
import { Money, PageHeader } from '@/components/ui/money';
import { EmptyState } from '@/components/ui/states';
import { shortDay } from '@/lib/dates';
import { todayFor } from '@/modules/dashboard/service';
import { billPhotosEnabled } from '@/modules/finance/bills';
import * as repo from '@/modules/finance/repository';

export const metadata: Metadata = { title: 'Bills' };

/** Every kept bill photo, newest first, by month. */
export default async function BillsPage() {
  const user = await requireUser();
  const bills = await repo.listBills(user.id);
  const enabled = billPhotosEnabled();
  const locale = user.locale || 'en-IN';

  const monthOf = new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const today = todayFor(user.timezone);
  const months = new Map<string, typeof bills>();
  for (const bill of bills) {
    const key = (bill.billDate ?? bill.createdAt.toISOString().slice(0, 10)).slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), bill]);
  }

  const scan = (
    <Link
      href="/finance/scan"
      className="inline-flex h-11 items-center justify-center gap-2 max-sm:w-full rounded-[var(--radius-control)] bg-accent px-4.5 text-sm font-semibold text-accent-contrast transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:bg-accent/90"
    >
      <ScanLine aria-hidden className="size-4" />
      Scan a bill
    </Link>
  );

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Bills"
        description="Photos of your bills, kept privately with the expenses they belong to. Only you can open them."
        action={bills.length > 0 && scan}
      />

      {bills.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Receipt aria-hidden className="size-5" />}
            title="No bills kept yet"
            description={
              enabled
                ? 'Scan a bill and keep its photo: it lands here, attached to its expense.'
                : 'Bill photos are not switched on for this site yet. Scanning still records the expense.'
            }
            action={scan}
          />
        </Card>
      ) : (
        // A contact sheet: one heading per month, then the photos as flat
        // tiles showing the top of the bill, where the shop's name is.
        [...months].map(([key, items]) => (
          <section key={key} aria-labelledby={`bills-${key}`} className="flex flex-col gap-4">
            <div className="flex items-baseline justify-between gap-4 border-b border-border-subtle pb-2">
              <h2
                id={`bills-${key}`}
                className="text-lg font-semibold tracking-tight text-text-primary"
              >
                {monthOf.format(new Date(`${key}-15T12:00:00Z`))}
              </h2>
              <p className="numeric shrink-0 text-sm text-text-muted">
                {`${items.length} bill${items.length === 1 ? '' : 's'}`}
              </p>
            </div>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
              {items.map((bill) => (
                <li key={bill.id}>
                  <Link
                    href={`/finance/bills/${bill.id}`}
                    className="flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] border border-border-subtle bg-surface-raised transition-[border-color] duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:border-border-strong"
                  >
                    {/* Served through the app after an ownership check; not optimisable by next/image. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/bills/${bill.id}`}
                      alt={`Bill${bill.merchant ? ` from ${bill.merchant}` : ''}`}
                      loading="lazy"
                      className="aspect-square w-full border-b border-border-subtle bg-surface-inset object-cover object-top"
                    />
                    <span className="flex flex-col px-3.5 py-3">
                      <span className="truncate text-sm text-text-primary">
                        {bill.merchant ?? 'Bill'}
                      </span>
                      {bill.amountMinor !== null && bill.currency && isCurrency(bill.currency) && (
                        <Money
                          minor={bill.amountMinor}
                          currency={bill.currency}
                          locale={locale}
                          className="text-base font-semibold whitespace-nowrap text-text-primary"
                        />
                      )}
                      {bill.billDate && (
                        <span className="mt-0.5 text-xs text-text-muted">
                          {shortDay(bill.billDate, today)}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

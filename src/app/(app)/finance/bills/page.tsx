import type { Metadata } from 'next';
import Link from 'next/link';
import { Receipt, ScanLine } from 'lucide-react';
import { isCurrency } from '@nestedflow/domain/money';
import { requireUser } from '@/lib/auth/current-user';
import { Card } from '@/components/ui/card';
import { Money, PageHeader } from '@/components/ui/money';
import { EmptyState } from '@/components/ui/states';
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
  const dayOf = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  const months = new Map<string, typeof bills>();
  for (const bill of bills) {
    const key = (bill.billDate ?? bill.createdAt.toISOString().slice(0, 10)).slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), bill]);
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Money"
        accent="finance"
        icon={<Receipt />}
        title="Bills"
        description="Photos of your bills, kept privately with the expenses they belong to. Only you can open them."
        action={
          <Link
            href="/finance/scan"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-accent px-4.5 text-sm font-semibold text-accent-contrast shadow-(--shadow-raised) transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:bg-accent/90"
          >
            <ScanLine aria-hidden className="size-4" />
            Scan a bill
          </Link>
        }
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
          />
        </Card>
      ) : (
        // A contact sheet: one serif heading per month, then the photos as
        // flat tiles on the page itself.
        [...months].map(([key, items]) => (
          <section key={key} aria-labelledby={`bills-${key}`} className="flex flex-col gap-4">
            <div className="flex items-end justify-between gap-4 border-b border-border-subtle pb-3">
              <h2
                id={`bills-${key}`}
                className="font-serif text-3xl leading-[1.05] font-normal tracking-display text-text-primary sm:text-4xl"
              >
                {monthOf.format(new Date(`${key}-15T12:00:00Z`))}
              </h2>
              <p className="numeric shrink-0 pb-1 text-xs text-text-muted">
                {`${items.length} bill${items.length === 1 ? '' : 's'}`}
              </p>
            </div>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
              {items.map((bill) => (
                <li key={bill.id}>
                  <Link
                    href={`/finance/bills/${bill.id}`}
                    className="group ui-card flex h-full flex-col overflow-hidden rounded-2xl shadow-[var(--shadow-raised),var(--shadow-edge)] transition-[border-color] duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:border-border-strong"
                  >
                    <span className="block border-b border-border-subtle bg-surface-inset p-2">
                      {/* Served through the app after an ownership check; not optimisable by next/image. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/bills/${bill.id}`}
                        alt={`Bill${bill.merchant ? ` from ${bill.merchant}` : ''}`}
                        loading="lazy"
                        className="aspect-[3/4] w-full rounded-lg object-cover object-top"
                      />
                    </span>
                    <span className="flex flex-col gap-0.5 px-3.5 py-3">
                      <span className="truncate text-sm font-medium text-text-primary">
                        {bill.merchant ?? 'Bill'}
                      </span>
                      <span className="numeric text-xs text-text-muted">
                        {bill.billDate ? dayOf.format(new Date(`${bill.billDate}T12:00:00Z`)) : ''}
                        {bill.amountMinor !== null &&
                          bill.currency &&
                          isCurrency(bill.currency) && (
                            <>
                              {' · '}
                              <Money
                                minor={bill.amountMinor}
                                currency={bill.currency}
                                locale={locale}
                              />
                            </>
                          )}
                      </span>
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

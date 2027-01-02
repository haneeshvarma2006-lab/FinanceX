import { Fragment } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Download, Pencil, Receipt, Search } from 'lucide-react';
import { requireUser } from '@/lib/auth/current-user';
import { Card } from '@/components/ui/card';
import { Field, SelectField } from '@/components/ui/form';
import { Money, PageHeader } from '@/components/ui/money';
import { Sheet } from '@/components/ui/sheet';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState } from '@/components/ui/states';
import { formatMoney, isCurrency, toDecimalString, type Currency } from '@nestedflow/domain/money';
import { cn } from '@/lib/cn';
import { shortDay } from '@/lib/dates';
import { paginate, paginationSchema } from '@/lib/query';
import { todayFor } from '@/modules/dashboard/service';
import { AUTO_CATEGORIES } from '@nestedflow/domain/finance';
import { ledgerFilter, ledgerParamsSchema, ledgerQuery } from '@/modules/finance/ledger';
import { SUGGESTED_CATEGORIES } from '@/modules/finance/recurring';
import * as repo from '@/modules/finance/repository';
import { monthLabel, shiftMonth } from '@/modules/finance/insights';
import { AddTransactionForm, DeleteButton } from '../forms';
import { CategoryPicker } from './category-picker';

export const metadata: Metadata = { title: 'All transactions' };

// Just enough trimmed on a phone for "September 2026" to show whole.
const FILTER = 'max-sm:pl-3 max-sm:[&:is(select)]:pr-8';

const HEADER_LINK = cn(
  'inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-control)] px-2 text-sm font-medium whitespace-nowrap text-accent',
  'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:bg-surface-overlay',
);

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const raw = await searchParams;
  const flat = Object.fromEntries(
    Object.entries(raw).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v]] : [])),
  );
  const params = ledgerParamsSchema.parse(flat);
  const pagination = paginationSchema.parse({ ...flat, pageSize: flat.pageSize ?? 50 });
  const filter = ledgerFilter(params);
  const today = todayFor(user.timezone);
  const locale = user.locale || 'en-IN';

  const [rows, summary, accounts, categories] = await Promise.all([
    repo.searchLedger(
      user.id,
      filter,
      pagination.pageSize,
      (pagination.page - 1) * pagination.pageSize,
    ),
    repo.ledgerTotals(user.id, filter),
    repo.listAccounts(user.id, true),
    repo.listCategories(user.id),
  ]);
  const bills = await repo.billIdsForTransactions(
    user.id,
    rows.map((r) => r.id),
  );

  const page = paginate(rows, summary.count, pagination);
  const accountName = new Map(accounts.map((a) => [a.id, a.name]));
  const categoryName = new Map(categories.map((c) => [c.id, c.name]));
  const expenseCategories = categories.filter((c) => c.kind === 'expense' && !c.archivedAt);
  const options = [
    ...new Set([
      ...expenseCategories.map((c) => c.name),
      ...SUGGESTED_CATEGORIES,
      ...AUTO_CATEGORIES,
    ]),
  ].sort((a, b) => a.localeCompare(b));
  const filtered = Boolean(
    params.q || params.month || params.category || params.account || params.direction,
  );
  const months = Array.from({ length: 13 }, (_, i) => shiftMonth(today.slice(0, 7), -i));
  const money = (minor: bigint, currency: string) =>
    isCurrency(currency) ? formatMoney(minor, currency, { locale }) : `${minor} ${currency}`;

  // Nothing recorded at all: there is nothing to search or download yet.
  const blank = summary.count === 0 && !filtered;

  const formAccounts = accounts.map(({ id, name, currency }) => ({ id, name, currency }));
  const formCategories = categories.map(({ id, name, kind }) => ({ id, name, kind }));

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      <PageHeader title="All transactions" description="Search, filter and fix any payment." />

      {!blank && (
        <Card>
          <form
            method="get"
            role="search"
            aria-label="Filter transactions"
            // Below xl the button sits beside the search box, so the filters
            // stay two or three short rows and the payments start on the first screen.
            className={cn(
              'grid grid-cols-[minmax(0,1fr)_auto] gap-2 p-3 sm:gap-3 sm:p-5 xl:items-end',
              'xl:grid-cols-[minmax(0,1.5fr)_repeat(4,minmax(0,1fr))_auto]',
            )}
          >
            <div className="relative max-sm:[&_label]:sr-only">
              <Field
                label="Search"
                name="q"
                type="search"
                defaultValue={params.q ?? ''}
                placeholder="Swiggy, rent, a name…"
                maxLength={80}
                className="pl-10"
              />
              <Search
                aria-hidden
                className="pointer-events-none absolute bottom-3 left-3.5 size-4 text-text-muted"
              />
            </div>
            {/* On a phone each choice names itself ("Any month"), so its label is only read out. */}
            <div className="col-span-2 row-start-2 grid grid-cols-[minmax(0,6fr)_minmax(0,5fr)] gap-2 max-sm:[&_label]:sr-only sm:grid-cols-4 sm:gap-3 xl:contents">
              <SelectField
                label="Month"
                name="month"
                defaultValue={params.month ?? ''}
                className={FILTER}
              >
                <option value="">Any month</option>
                {months.map((m) => (
                  <option key={m} value={m}>
                    {monthLabel(m, locale)}
                  </option>
                ))}
              </SelectField>
              <SelectField
                label="Category"
                name="category"
                defaultValue={params.category ?? ''}
                className={FILTER}
              >
                <option value="">Any category</option>
                <option value="none">Not sorted</option>
                {categories
                  .filter((c) => !c.archivedAt)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </SelectField>
              <SelectField
                label="Account"
                name="account"
                defaultValue={params.account ?? ''}
                className={FILTER}
              >
                <option value="">Any account</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </SelectField>
              <SelectField
                label="Money"
                name="direction"
                defaultValue={params.direction ?? ''}
                className={FILTER}
              >
                <option value="">In and out</option>
                <option value="out">Money out</option>
                <option value="in">Money in</option>
              </SelectField>
            </div>
            <button
              type="submit"
              className={cn(
                'col-start-2 row-start-1 inline-flex h-10 items-center self-end xl:col-start-auto xl:row-start-auto',
                'rounded-[var(--radius-control)] bg-accent px-4.5 text-sm font-semibold text-accent-contrast',
                'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
                'hover:bg-accent/90',
              )}
            >
              Show
            </button>
          </form>
        </Card>
      )}

      <Card labelledBy="ledger-results">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-4 sm:px-5">
          <h2
            id="ledger-results"
            className="min-w-0 flex-1 text-base leading-6 font-semibold tracking-tight text-text-primary"
          >
            {filtered ? 'Matching transactions' : 'Every transaction'}
          </h2>
          {(filtered || summary.count > 0) && (
            <div
              className={cn(
                '-my-2 -mr-2 flex shrink-0 items-center',
                // Two links and the title do not fit one phone line.
                filtered && summary.count > 0 && 'max-sm:order-last max-sm:-ml-2 max-sm:basis-full',
              )}
            >
              {filtered && (
                <Link href="/finance/transactions" className={HEADER_LINK}>
                  Clear filters
                </Link>
              )}
              {summary.count > 0 && (
                <a
                  href={`/finance/transactions/export${ledgerQuery(params)}`}
                  download
                  className={HEADER_LINK}
                >
                  <Download aria-hidden className="size-4 max-sm:hidden" />
                  Download CSV
                </a>
              )}
            </div>
          )}
          <p className="numeric basis-full text-xs text-pretty sm:text-sm text-text-secondary">
            {[
              `${summary.count} transaction${summary.count === 1 ? '' : 's'}`,
              ...summary.totals.flatMap((t) => [
                ...(t.outMinor > 0n ? [`${money(t.outMinor, t.currency)} out`] : []),
                ...(t.inMinor > 0n ? [`${money(t.inMinor, t.currency)} in`] : []),
              ]),
            ].map((part, i) => (
              <Fragment key={part}>
                {i > 0 && ' · '}
                <span className="whitespace-nowrap">{part}</span>
              </Fragment>
            ))}
          </p>
        </div>
        {page.items.length === 0 ? (
          <div className="border-t border-border-subtle max-sm:-mx-1">
            {summary.count > 0 ? (
              // Past the end: an old link, or the last payment on this page was deleted.
              <EmptyState
                icon={<Search aria-hidden />}
                title="Nothing on this page"
                description="The list is shorter than this now."
                action={
                  <Link
                    href={`/finance/transactions${ledgerQuery(params)}` as '/finance/transactions'}
                    className={cn(HEADER_LINK, 'max-sm:-ml-2')}
                  >
                    Go to the first page
                  </Link>
                }
              />
            ) : (
              <EmptyState
                icon={filtered ? <Search aria-hidden /> : <Receipt aria-hidden />}
                title={filtered ? 'Nothing matches' : 'No transactions yet'}
                description={
                  filtered
                    ? 'Try other words, or clear the filters.'
                    : 'Add one on Finance, or import a bank statement PDF to bring in a whole month at once.'
                }
                action={
                  filtered ? undefined : (
                    <Link
                      href="/finance/import"
                      className={cn(
                        'inline-flex h-10 items-center rounded-[var(--radius-control)] bg-accent px-4.5',
                        'text-sm font-semibold text-accent-contrast hover:bg-accent/90',
                        'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
                      )}
                    >
                      Import a statement
                    </Link>
                  )
                }
              />
            )}
          </div>
        ) : (
          // One grid shared by every row, so dates, payees, accounts, categories
          // and amounts each line up down the page. On a phone a row is two lines.
          <ul
            className={cn(
              'divide-y divide-border-subtle border-t border-border-subtle',
              'sm:grid sm:grid-cols-[auto_minmax(0,1fr)_auto_auto_auto_auto]',
            )}
          >
            {page.items.map((tx, i) => (
              <Fragment key={tx.id}>
                {/* A heading wherever the month changes, so a long list scans by month. */}
                {(i === 0 ||
                  page.items[i - 1]!.occurredOn.slice(0, 7) !== tx.occurredOn.slice(0, 7)) && (
                  <li
                    aria-hidden
                    className="col-span-full bg-surface-sunken px-4 py-2 text-xs font-semibold text-text-secondary sm:px-5"
                  >
                    {monthLabel(tx.occurredOn.slice(0, 7), locale)}
                  </li>
                )}
                <li
                  className={cn(
                    'px-4 pt-2.5 pb-1 sm:py-1.5 sm:pr-2 sm:pl-5',
                    'sm:col-span-full sm:grid sm:grid-cols-subgrid sm:items-center sm:gap-x-4',
                    'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
                    'hover:bg-surface-overlay/40',
                  )}
                >
                  <div className="flex items-center gap-3 sm:contents">
                    <div className="flex min-w-0 flex-1 items-center gap-1 sm:col-start-2 sm:row-start-1">
                      <p
                        className="truncate text-sm font-medium text-text-primary"
                        title={tx.notes ?? tx.description}
                      >
                        {tx.description}
                      </p>
                      {bills.has(tx.id) && (
                        <Link
                          href={`/finance/bills/${bills.get(tx.id)}`}
                          aria-label={`Bill photo for ${tx.description}`}
                          className={cn(
                            '-my-2.5 inline-flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] text-text-muted',
                            'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
                            'hover:bg-surface-overlay hover:text-text-primary',
                          )}
                        >
                          <Receipt aria-hidden className="size-4" />
                        </Link>
                      )}
                    </div>
                    {/* Money out is plain ink with its minus sign: a page of red hides what needs a look. */}
                    <Money
                      minor={tx.amountMinor}
                      currency={tx.currency as Currency}
                      signed
                      className={cn(
                        'shrink-0 text-right text-sm font-semibold whitespace-nowrap sm:col-start-5 sm:row-start-1',
                        tx.amountMinor < 0n && 'text-text-primary',
                      )}
                    />
                  </div>
                  <div className="mt-1 flex items-center gap-2 sm:contents">
                    <p className="numeric min-w-0 flex-1 truncate text-xs text-text-muted sm:contents">
                      <span className="whitespace-nowrap sm:col-start-1 sm:row-start-1">
                        {shortDay(tx.occurredOn, today)}
                      </span>
                      <span className="sm:hidden"> · </span>
                      <span className="sm:col-start-3 sm:row-start-1 sm:max-w-40 sm:truncate">
                        {accountName.get(tx.accountId) ?? 'Account'}
                      </span>
                    </p>
                    <div className="shrink-0 sm:col-start-4 sm:row-start-1">
                      {tx.kind === 'expense' ? (
                        <CategoryPicker
                          id={tx.id}
                          label={`${tx.description} on ${tx.occurredOn}`}
                          value={tx.categoryId ? (categoryName.get(tx.categoryId) ?? null) : null}
                          options={options}
                        />
                      ) : (
                        <p className="px-2 text-xs sm:px-4 font-medium text-text-secondary">
                          {[
                            tx.categoryId && categoryName.get(tx.categoryId),
                            tx.kind === 'transfer' && 'Transfer',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </div>
                    <div className="-mr-3.5 flex h-10 shrink-0 items-center sm:col-start-6 sm:row-start-1 sm:mr-0">
                      {tx.kind !== 'transfer' && (
                        <Sheet
                          iconOnly
                          label={`Change ${tx.description}`}
                          title="Change this payment"
                          variant="ghost"
                          icon={<Pencil />}
                          className="max-sm:size-10"
                        >
                          <AddTransactionForm
                            accounts={formAccounts}
                            categories={formCategories}
                            today={today}
                            payment={{
                              id: tx.id,
                              description: tx.description,
                              amount: toDecimalString(
                                tx.amountMinor < 0n ? -tx.amountMinor : tx.amountMinor,
                                tx.currency as Currency,
                              ),
                              kind: tx.kind,
                              accountId: tx.accountId,
                              categoryId: tx.categoryId,
                              occurredOn: tx.occurredOn,
                            }}
                          />
                        </Sheet>
                      )}
                      <DeleteButton id={tx.id} />
                    </div>
                  </div>
                </li>
              </Fragment>
            ))}
          </ul>
        )}
        {page.items.length > 0 && page.totalPages > 1 && (
          <div className="border-t border-border-subtle px-4 py-3 sm:px-5">
            <Pagination page={page} />
          </div>
        )}
      </Card>
    </div>
  );
}

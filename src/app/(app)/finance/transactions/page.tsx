import { Fragment } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Download,
  ListFilter,
  Receipt,
  Rows3,
  Search,
} from 'lucide-react';
import { requireUser } from '@/lib/auth/current-user';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Field, SelectField } from '@/components/ui/form';
import { Money, PageHeader } from '@/components/ui/money';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState } from '@/components/ui/states';
import { formatMoney, isCurrency, type Currency } from '@nestedflow/domain/money';
import { cn } from '@/lib/cn';
import { shortDay } from '@/lib/dates';
import { paginate, paginationSchema } from '@/lib/query';
import { todayFor } from '@/modules/dashboard/service';
import { AUTO_CATEGORIES } from '@/modules/finance/categorize';
import { ledgerFilter, ledgerParamsSchema, ledgerQuery } from '@/modules/finance/ledger';
import { SUGGESTED_CATEGORIES } from '@/modules/finance/recurring';
import * as repo from '@/modules/finance/repository';
import { monthLabel, shiftMonth } from '@/modules/finance/insights';
import { DeleteTransactionButton } from '../forms';
import { CategoryPicker } from './category-picker';

export const metadata: Metadata = { title: 'All transactions' };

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

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <PageHeader
        eyebrow="Money"
        accent="finance"
        icon={<Rows3 />}
        title="All transactions"
        description="Search, filter and fix any payment. Download what you see as a spreadsheet."
        action={
          <a
            href={`/finance/transactions/export${ledgerQuery(params)}`}
            download
            className={cn(
              'inline-flex h-10 w-full items-center justify-center gap-2 rounded-full px-4.5 sm:w-auto',
              'border border-border-subtle bg-surface-overlay/70 shadow-(--shadow-edge)',
              'text-sm font-medium text-text-primary',
              'transition-[background-color,border-color] duration-[var(--duration-fast)] ease-(--ease-out-soft)',
              'hover:border-border-strong hover:bg-surface-overlay',
            )}
          >
            <Download aria-hidden className="size-4 text-text-muted" />
            Download CSV
          </a>
        }
      />

      <Card>
        <CardBody className="py-4 sm:py-5">
          <form
            method="get"
            role="search"
            aria-label="Filter transactions"
            className="grid gap-3 sm:gap-4 xl:grid-cols-[minmax(0,1.5fr)_repeat(4,minmax(0,1fr))_auto] xl:items-end xl:gap-3"
          >
            <div className="relative">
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
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:contents">
              <SelectField label="Month" name="month" defaultValue={params.month ?? ''}>
                <option value="">Any month</option>
                {months.map((m) => (
                  <option key={m} value={m}>
                    {monthLabel(m, locale)}
                  </option>
                ))}
              </SelectField>
              <SelectField label="Category" name="category" defaultValue={params.category ?? ''}>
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
              <SelectField label="Account" name="account" defaultValue={params.account ?? ''}>
                <option value="">Any account</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </SelectField>
              <SelectField label="Money" name="direction" defaultValue={params.direction ?? ''}>
                <option value="">In and out</option>
                <option value="out">Money out</option>
                <option value="in">Money in</option>
              </SelectField>
            </div>
            <div className="flex flex-wrap items-center gap-2 xl:flex-nowrap">
              <button
                type="submit"
                className={cn(
                  'inline-flex h-10 items-center gap-2 rounded-full bg-accent px-4.5',
                  'text-sm font-semibold text-accent-contrast',
                  'shadow-(--shadow-raised) transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
                  'hover:bg-accent/90',
                )}
              >
                <Search aria-hidden className="size-4" />
                Show
              </button>
              {filtered && (
                <Link
                  href="/finance/transactions"
                  className={cn(
                    'inline-flex h-10 items-center rounded-full px-4 text-sm font-medium whitespace-nowrap text-text-secondary',
                    'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
                    'hover:bg-surface-overlay/70 hover:text-text-primary',
                  )}
                >
                  Clear filters
                </Link>
              )}
            </div>
          </form>
        </CardBody>
      </Card>

      <Card labelledBy="ledger-results">
        <CardHeader
          id="ledger-results"
          title={filtered ? 'Matching transactions' : 'Every transaction'}
          accent="finance"
          icon={<ListFilter className="size-4" />}
          description={[
            `${summary.count} transaction${summary.count === 1 ? '' : 's'}`,
            ...summary.totals.flatMap((t) => [
              ...(t.outMinor > 0n ? [`${money(t.outMinor, t.currency)} out`] : []),
              ...(t.inMinor > 0n ? [`${money(t.inMinor, t.currency)} in`] : []),
            ]),
          ].join(' · ')}
        />
        {page.items.length === 0 ? (
          <EmptyState
            icon={<Search aria-hidden className="size-5" />}
            title={filtered ? 'Nothing matches' : 'No transactions yet'}
            description={
              filtered
                ? 'Try other words, or clear the filters.'
                : 'Add one on Finance, or import a bank statement PDF to bring in a whole month at once.'
            }
          />
        ) : (
          <ul className="divide-y divide-border-subtle/70 border-t border-border-subtle/70">
            {page.items.map((tx, i) => (
              <Fragment key={tx.id}>
                {/* A heading wherever the month changes, so a long list scans by month. */}
                {(i === 0 ||
                  page.items[i - 1]!.occurredOn.slice(0, 7) !== tx.occurredOn.slice(0, 7)) && (
                  <li
                    aria-hidden
                    className={cn(
                      'flex items-center gap-3 px-5 pb-2 sm:px-6',
                      i === 0 ? 'pt-4' : 'pt-7',
                      'text-2xs font-semibold tracking-eyebrow text-text-muted uppercase',
                    )}
                  >
                    <span className="size-1.5 shrink-0 rounded-full bg-finance" />
                    {monthLabel(tx.occurredOn.slice(0, 7), locale)}
                  </li>
                )}
                <li
                  className={cn(
                    'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-5 py-3.5',
                    'sm:grid-cols-[auto_minmax(0,1fr)_auto_auto] sm:gap-x-4 sm:px-6',
                    'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
                    'hover:bg-surface-overlay/40',
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      'hidden size-9 items-center justify-center rounded-xl sm:inline-flex',
                      'bg-surface-overlay/60 ring-1 ring-border-subtle/70 ring-inset [&>svg]:size-4',
                      tx.kind === 'income' ? 'text-positive' : 'text-text-muted',
                    )}
                  >
                    {tx.kind === 'income' ? (
                      <ArrowDownLeft />
                    ) : tx.kind === 'transfer' ? (
                      <ArrowLeftRight />
                    ) : (
                      <ArrowUpRight />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p
                      className="truncate text-sm font-medium text-text-primary"
                      title={tx.notes ?? undefined}
                    >
                      {tx.description}
                    </p>
                    <p className="numeric mt-0.5 truncate text-xs text-text-muted">
                      {shortDay(tx.occurredOn, today)} ·{' '}
                      {accountName.get(tx.accountId) ?? 'Account'}
                      {tx.kind !== 'expense' && tx.categoryId
                        ? ` · ${categoryName.get(tx.categoryId) ?? ''}`
                        : ''}
                      {tx.kind === 'transfer' ? ' · Transfer' : ''}
                    </p>
                  </div>
                  {tx.kind === 'expense' && (
                    <div className="col-start-1 row-start-2 sm:col-start-3 sm:row-start-1 sm:justify-self-end">
                      <CategoryPicker
                        id={tx.id}
                        label={`${tx.description} on ${tx.occurredOn}`}
                        value={tx.categoryId ? (categoryName.get(tx.categoryId) ?? null) : null}
                        options={options}
                      />
                    </div>
                  )}
                  <div className="col-start-2 row-start-1 flex shrink-0 items-center gap-1 sm:col-start-4">
                    {bills.has(tx.id) ? (
                      <Link
                        href={`/finance/bills/${bills.get(tx.id)}`}
                        aria-label={`Bill photo for ${tx.description}`}
                        className={cn(
                          'inline-flex size-7 items-center justify-center rounded-full text-text-muted',
                          'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
                          'hover:bg-surface-overlay hover:text-text-primary',
                        )}
                      >
                        <Receipt aria-hidden className="size-3.5" />
                      </Link>
                    ) : (
                      <span aria-hidden className="hidden size-7 sm:block" />
                    )}
                    <Money
                      minor={tx.amountMinor}
                      currency={tx.currency as Currency}
                      signed
                      className="inline-block text-right text-sm font-semibold tracking-tight sm:min-w-28"
                    />
                    <DeleteTransactionButton id={tx.id} />
                  </div>
                </li>
              </Fragment>
            ))}
          </ul>
        )}
        {page.totalPages > 1 && (
          <CardBody className="border-t border-border-subtle/70 pt-4 pb-4">
            <Pagination page={page} />
          </CardBody>
        )}
      </Card>
    </div>
  );
}

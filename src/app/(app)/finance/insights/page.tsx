import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, FileUp } from 'lucide-react';
import { requireUser } from '@/lib/auth/current-user';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/money';
import { EmptyState } from '@/components/ui/states';
import { formatMoney, type Currency } from '@nestedflow/domain/money';
import { cn } from '@/lib/cn';
import { shortDay } from '@/lib/dates';
import * as repo from '@/modules/finance/repository';
import {
  highlights,
  isMonthKey,
  monthLabel,
  monthRange,
  percentChange,
  share,
  shiftMonth,
  type CategorySpend,
} from '@/modules/finance/insights';
import { todayFor } from '@/modules/dashboard/service';
import { AUTO_CATEGORIES, brandLook, PLAIN_LOOK, wheelOf } from '@nestedflow/domain/finance';
import { SUGGESTED_CATEGORIES } from '@/modules/finance/recurring';
import { SortPayees, type UnsortedPayee } from './sort-payees';
import { BrandTile, shade } from './brand-tile';
import { SpendingWheel } from './wheel';
import { MonthlyBills, type MonthlyView } from './monthly-bills';
import * as finance from '@/modules/finance/service';
import { toDecimalString } from '@nestedflow/domain/money';

export const metadata: Metadata = { title: 'Spending insights' };

export default async function InsightsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const user = await requireUser();
  const today = todayFor(user.timezone);
  const thisMonth = today.slice(0, 7);
  const { month: asked } = await searchParams;
  const month = isMonthKey(asked) && asked <= thisMonth ? asked : thisMonth;
  const previous = shiftMonth(month, -1);
  const { from, to } = monthRange(month);
  const before = monthRange(previous);
  const currency = user.baseCurrency as Currency;
  const locale = user.locale || 'en-IN';

  const trendFrom = monthRange(shiftMonth(month, -5)).from;
  const [
    totals,
    lastTotals,
    byCategory,
    lastByCategory,
    places,
    largest,
    categories,
    unsorted,
    trend,
    monthly,
    bills,
  ] = await Promise.all([
    repo.totalsIn(user.id, from, to, currency),
    repo.totalsIn(user.id, before.from, before.to, currency),
    repo.spendingByCategoryIn(user.id, from, to, currency),
    repo.spendingByCategoryIn(user.id, before.from, before.to, currency),
    finance.spendingByPlace(user.id, from, to, currency),
    repo.largestExpenses(user.id, from, to, currency, 5),
    repo.listCategories(user.id),
    finance.unsortedPlaces(user.id, from, to, currency),
    repo.monthlySpending(user.id, trendFrom, to, currency),
    finance.monthlyCandidates(user.id, today),
    repo.listSubscriptions(user.id),
  ]);

  const payees = places.slice(0, 20);
  const name = new Map(categories.map((c) => [c.id, c.name]));
  const lastBy = new Map(lastByCategory.map((r) => [r.categoryId, r.spentMinor]));
  const rows: CategorySpend[] = byCategory
    .map((r) => ({
      id: r.categoryId,
      name: r.categoryId ? (name.get(r.categoryId) ?? 'Category') : 'Not sorted',
      sorted: r.categoryId !== null,
      spentMinor: r.spentMinor,
      previousMinor: lastBy.get(r.categoryId) ?? 0n,
      count: r.count,
    }))
    .sort((a, b) => (b.spentMinor > a.spentMinor ? 1 : b.spentMinor < a.spentMinor ? -1 : 0));

  const money = (minor: bigint) => formatMoney(minor, currency, { locale });

  const wheel = (list: Parameters<typeof wheelOf>[0], href?: (id: string) => string) =>
    wheelOf(list).map(({ id, name, spentMinor, from, share, look }) => ({
      id,
      name,
      from,
      share,
      look,
      amount: money(spentMinor),
      href: id === 'rest' ? undefined : href?.(id),
    }));
  const byPlace = wheel(places.map((p) => ({ id: p.name, ...p })));
  const placeLook = (place: string) =>
    byPlace.find((p) => p.id === place)?.look ?? brandLook(place) ?? PLAIN_LOOK;

  const toSort: UnsortedPayee[] = unsorted.map((p) => ({
    key: p.key,
    name: p.name,
    count: p.count,
    spent: money(p.spentMinor),
    guess: p.guess,
  }));
  const categoryOptions = [
    ...new Set([
      ...categories.filter((c) => c.kind === 'expense' && !c.archivedAt).map((c) => c.name),
      ...SUGGESTED_CATEGORIES,
      ...AUTO_CATEGORIES,
    ]),
  ].sort((a, b) => a.localeCompare(b));
  const label = monthLabel(month, locale);
  const previousLabel = monthLabel(previous, locale).split(' ')[0]!;
  const spent = totals.expenseMinor;
  const notes = highlights({
    categories: rows,
    spentMinor: spent,
    incomeMinor: totals.incomeMinor,
    previousSpentMinor: lastTotals.expenseMinor,
    previousLabel,
    money,
  });
  const overall = percentChange(spent, lastTotals.expenseMinor);

  // Six months up to this one, every month present even when nothing was spent.
  const spentIn = new Map(trend.map((t) => [t.month, t.spentMinor]));
  const sixMonths = Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5)).map((m) => ({
    month: m,
    spentMinor: spentIn.get(m) ?? 0n,
  }));
  const trendMax = sixMonths.reduce((a, t) => (t.spentMinor > a ? t.spentMinor : a), 0n);
  const compact = new Intl.NumberFormat(locale, {
    notation: 'compact',
    style: 'currency',
    currency,
    maximumSignificantDigits: 3,
  });
  const short = (minor: bigint) => compact.format(Number(toDecimalString(minor, currency)));

  const monthlyItems: MonthlyView[] = monthly
    .filter((c) => c.currency === currency)
    .map((c) => ({
      key: c.key,
      name: c.name,
      amount: money(c.amountMinor),
      count: c.count,
      next: `next around ${new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${c.nextDueOn}T00:00:00Z`))}`,
    }));
  const showMonthly = monthlyItems.length > 0 || bills.some((b) => b.status === 'active');

  const monthNav = (
    <nav
      aria-label="Month"
      className={cn(
        'flex w-full items-center justify-between gap-1 rounded-[var(--radius-control)] border border-border-subtle bg-surface-raised',
        'sm:w-auto',
      )}
    >
      <Link
        href={`/finance/insights?month=${previous}`}
        aria-label={`Previous month, ${monthLabel(previous, locale)}`}
        className={STEP}
      >
        <ChevronLeft aria-hidden className="size-4" />
      </Link>
      <p
        className="numeric min-w-36 px-2 text-center text-sm font-semibold tracking-tight text-text-primary"
        aria-live="polite"
      >
        {label}
      </p>
      {month < thisMonth ? (
        <Link
          href={`/finance/insights?month=${shiftMonth(month, 1)}`}
          aria-label={`Next month, ${monthLabel(shiftMonth(month, 1), locale)}`}
          className={STEP}
        >
          <ChevronRight aria-hidden className="size-4" />
        </Link>
      ) : (
        <span aria-hidden className="size-10" />
      )}
    </nav>
  );

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <PageHeader
        title="Where your money went"
        description="By category, by place and by month, from what you recorded or imported."
        action={monthNav}
      />

      {spent === 0n && totals.incomeMinor === 0n ? (
        <Card>
          <EmptyState
            icon={<FileUp aria-hidden className="size-5" />}
            title={`Nothing recorded for ${label}`}
            description="Upload that month's bank statement PDF and every payment lands here, sorted into categories."
            action={
              <Link
                href="/finance/import"
                className={cn(
                  'inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] bg-accent px-4.5',
                  'text-sm font-semibold text-accent-contrast hover:bg-accent/90',
                  'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
                )}
              >
                <FileUp aria-hidden className="size-4" />
                Import a statement
              </Link>
            }
          />
        </Card>
      ) : (
        <>
          {/* Each row pairs sections of similar height, so neither side of a wide
              screen is left with a hole under it. */}
          <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-3">
            <section
              aria-label={`${label} in numbers`}
              className={cn(
                'flex flex-col overflow-clip rounded-[var(--radius-card)] border border-border-subtle bg-surface-raised',
                notes.length > 0 ? 'lg:col-span-2' : 'lg:col-span-3',
              )}
            >
              <div className="flex flex-1 flex-col justify-center bg-slab px-5 py-6 text-slab-ink">
                <p className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
                  <span>Spent</span>
                  {overall !== null && (
                    <span className="numeric">
                      {Math.round(overall) === 0
                        ? `Same as ${previousLabel}`
                        : `${overall > 0 ? '▲' : '▼'} ${Math.abs(Math.round(overall))}% vs ${previousLabel}`}
                    </span>
                  )}
                </p>
                <p
                  className={cn(
                    'mt-2 font-display leading-tight font-bold tracking-display whitespace-nowrap sm:text-6xl xl:text-7xl',
                    // Lakhs and crores have to fit a phone on one line.
                    money(spent).length > 11 ? 'text-4xl' : 'text-5xl',
                  )}
                >
                  {money(spent)}
                </p>
              </div>
              <div className="grid grid-cols-2 divide-x divide-border-subtle">
                <Figure label="Came in" value={money(totals.incomeMinor)} tone="positive" />
                <Figure
                  label={totals.incomeMinor >= spent ? 'Left over' : 'Out more than in'}
                  value={money(
                    totals.incomeMinor >= spent
                      ? totals.incomeMinor - spent
                      : spent - totals.incomeMinor,
                  )}
                  tone={totals.incomeMinor >= spent ? 'positive' : 'negative'}
                />
              </div>
            </section>

            {notes.length > 0 && (
              <Card>
                <CardHeader title="In short" />
                <ul className="divide-y divide-border-subtle px-5 pb-2">
                  {notes.map((note) => (
                    <li
                      key={note}
                      className="numeric py-3 text-sm leading-6 text-pretty text-text-primary"
                    >
                      {note}
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            {rows.length > 0 && (
              <Card labelledBy="insights-wheel" className="lg:col-span-3">
                <CardHeader
                  id="insights-wheel"
                  title="At a glance"
                  description="Point at a colour, or press a name"
                />
                <SpendingWheel
                  key={month}
                  total={money(spent)}
                  views={[
                    { id: 'places', label: 'Apps and shops', parts: byPlace },
                    {
                      id: 'categories',
                      label: 'Categories',
                      parts: wheel(
                        rows.map((r) => ({ ...r, id: r.id ?? 'none' })),
                        (id) => `/finance/transactions?month=${month}&category=${id}&direction=out`,
                      ),
                    },
                  ]}
                />
              </Card>
            )}

            {rows.length > 0 && (
              <Card labelledBy="insights-categories" className="flex flex-col lg:col-span-2">
                <CardHeader
                  id="insights-categories"
                  title="By category"
                  description={`${rows.length} categor${rows.length === 1 ? 'y' : 'ies'}, biggest first`}
                />
                <ul className="flex flex-1 flex-col divide-y divide-border-subtle border-t border-border-subtle">
                  {rows.map((row) => {
                    const change = percentChange(row.spentMinor, row.previousMinor);
                    const percent = share(row.spentMinor, spent);
                    return (
                      <li
                        key={row.name}
                        className={cn(
                          'relative flex flex-auto flex-wrap items-center gap-x-4 gap-y-2.5 px-5 py-4 sm:flex-nowrap sm:gap-x-6 lg:max-h-28',
                          'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:bg-surface-overlay/40',
                        )}
                      >
                        <div className="min-w-0 flex-1 sm:w-56 sm:flex-none">
                          <p
                            className={cn(
                              'truncate text-sm font-medium',
                              row.sorted ? 'text-text-primary' : 'text-text-muted',
                            )}
                          >
                            {/* The link covers the whole row. */}
                            <Link
                              href={`/finance/transactions?month=${month}&category=${row.id ?? 'none'}&direction=out`}
                              className="after:absolute after:inset-0"
                            >
                              {row.name}
                            </Link>
                          </p>
                          <p className="numeric mt-0.5 text-xs text-text-muted">
                            {row.count} payment{row.count === 1 ? '' : 's'}
                            {change !== null ? (
                              <>
                                {' · '}
                                <span
                                  className={cn(
                                    'whitespace-nowrap',
                                    change >= 20 && 'text-warning',
                                    change <= -20 && 'text-positive',
                                  )}
                                >
                                  {Math.round(change) === 0
                                    ? `same as ${previousLabel}`
                                    : `${change > 0 ? '▲' : '▼'} ${Math.abs(Math.round(change))}% vs ${previousLabel}`}
                                </span>
                              </>
                            ) : (
                              lastTotals.expenseMinor > 0n && ` · new since ${previousLabel}`
                            )}
                          </p>
                        </div>
                        <div
                          role="img"
                          aria-label={`${Math.round(percent)}% of spending`}
                          className="h-2 w-full overflow-hidden rounded-xs bg-surface-overlay max-sm:order-last sm:w-auto sm:flex-1"
                        >
                          <div
                            className={cn(
                              'h-full rounded-xs',
                              row.sorted ? 'bg-accent' : 'bg-text-muted/60',
                            )}
                            style={{ width: `${Math.max(1, percent)}%` }}
                          />
                        </div>
                        <div className="shrink-0 text-right sm:w-32">
                          <p className="numeric text-sm font-semibold tracking-tight whitespace-nowrap text-text-primary">
                            {money(row.spentMinor)}
                          </p>
                          <p className="numeric mt-0.5 text-xs text-text-muted">
                            {Math.round(percent)}% of spending
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            )}

            <div
              className={cn(
                'flex min-w-0 flex-col gap-4 sm:gap-5',
                rows.length === 0 && 'lg:col-span-3',
              )}
            >
              <Card labelledBy="insights-trend" className="flex flex-auto flex-col lg:max-h-96">
                <CardHeader id="insights-trend" title="Last 6 months" />
                <CardBody className="flex flex-1 flex-col">
                  <ol className="flex min-h-48 flex-1 items-stretch">
                    {sixMonths.map((t) => {
                      const pct = trendMax > 0n ? share(t.spentMinor, trendMax) : 0;
                      const current = t.month === month;
                      return (
                        <li key={t.month} className="flex min-w-0 flex-1 flex-col">
                          <Link
                            href={`/finance/insights?month=${t.month}`}
                            aria-label={`${monthLabel(t.month, locale)}: ${money(t.spentMinor)} spent`}
                            aria-current={current ? 'page' : undefined}
                            className="group flex flex-1 flex-col rounded-[var(--radius-control)]"
                          >
                            <span className="flex min-h-0 flex-1 flex-col items-center justify-end gap-1.5 px-1.5">
                              <span
                                className={cn(
                                  'numeric text-xs whitespace-nowrap',
                                  current ? 'font-semibold text-text-primary' : 'text-text-muted',
                                )}
                              >
                                {t.spentMinor > 0n ? short(t.spentMinor) : '—'}
                              </span>
                              {t.spentMinor > 0n && (
                                <span
                                  aria-hidden
                                  className={cn(
                                    'w-full max-w-12 rounded-t-xs',
                                    'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
                                    current
                                      ? 'bg-accent'
                                      : 'bg-text-muted/25 group-hover:bg-text-muted/45',
                                  )}
                                  style={{ height: `${Math.max(1, pct * 0.82)}%` }}
                                />
                              )}
                            </span>
                            <span
                              className={cn(
                                'border-t border-border-strong pt-2 text-center text-xs',
                                current
                                  ? 'font-semibold text-text-primary'
                                  : 'text-text-muted group-hover:text-text-primary',
                              )}
                            >
                              {monthLabel(t.month, locale, true).split(' ')[0]}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ol>
                </CardBody>
              </Card>

              {largest.length > 0 && (
                <Card labelledBy="insights-largest" className="flex flex-auto flex-col">
                  <CardHeader id="insights-largest" title="Biggest payments" />
                  <ul className="flex flex-1 flex-col divide-y divide-border-subtle border-t border-border-subtle">
                    {largest.map((tx) => (
                      <li
                        key={tx.id}
                        className="flex flex-auto items-center gap-3 px-5 py-3 lg:max-h-20"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-text-primary">
                            {tx.description}
                          </p>
                          <p className="numeric truncate text-xs text-text-muted">
                            {shortDay(tx.occurredOn, today)}
                            {tx.categoryId && name.get(tx.categoryId)
                              ? ` · ${name.get(tx.categoryId)}`
                              : ''}
                          </p>
                        </div>
                        <span className="numeric shrink-0 text-sm font-semibold tracking-tight whitespace-nowrap text-text-primary">
                          {money(-tx.amountMinor)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </div>

            {/* Stays once everything is sorted, so the last confirmation is not cut off. */}
            {spent > 0n && (
              <Card labelledBy="insights-sort" className="lg:col-span-3">
                <CardHeader
                  id="insights-sort"
                  title="Sort your payments"
                  description="One choice files every payment to that place, in every month, and is remembered for your next statement."
                />
                <SortPayees payees={toSort} categories={categoryOptions} />
              </Card>
            )}

            {payees.length > 0 && (
              <Card
                labelledBy="insights-payees"
                className={cn('flex flex-col', showMonthly ? 'lg:col-span-2' : 'lg:col-span-3')}
              >
                <CardHeader
                  id="insights-payees"
                  title="By app, shop and person"
                  description={
                    places.length > payees.length
                      ? `The ${payees.length} biggest of ${places.length}`
                      : 'Biggest first'
                  }
                />
                {/* Ranked down the first column, then down the second. */}
                <ol
                  className={cn(
                    'grid flex-1 gap-x-10 px-5 pb-2 lg:grid-flow-col lg:grid-cols-2',
                    payees.length < 7 && 'content-start',
                  )}
                  style={{ gridTemplateRows: `repeat(${Math.ceil(payees.length / 2)}, auto)` }}
                >
                  {payees.map((p, i) => (
                    <li
                      key={p.name}
                      className="flex min-w-0 items-center gap-3 border-t border-border-subtle py-3"
                    >
                      <span className="numeric w-5 shrink-0 text-sm text-text-muted">{i + 1}</span>
                      <BrandTile name={p.name} look={placeLook(p.name)} />
                      <div className="min-w-0 flex-1">
                        <p
                          className="truncate text-sm font-semibold text-text-primary"
                          style={{ color: shade(placeLook(p.name), 'word') }}
                        >
                          {p.name}
                        </p>
                        <p className="numeric text-xs text-text-muted">
                          {p.count} payment{p.count === 1 ? '' : 's'}
                          {p.categoryId && name.has(p.categoryId)
                            ? ` · ${name.get(p.categoryId)}`
                            : ''}
                        </p>
                      </div>
                      <span className="numeric shrink-0 text-sm font-semibold tracking-tight whitespace-nowrap text-text-primary">
                        {money(p.spentMinor)}
                      </span>
                    </li>
                  ))}
                </ol>
              </Card>
            )}

            {showMonthly && (
              <Card
                labelledBy="insights-monthly"
                className={cn(payees.length === 0 && 'lg:col-span-3')}
              >
                <CardHeader
                  id="insights-monthly"
                  title="Paid every month"
                  description="Found in your last six months. Track one as a bill and you get a reminder three days before it is due."
                />
                <MonthlyBills items={monthlyItems} />
              </Card>
            )}
          </div>

          <p className="text-xs text-pretty text-text-muted">
            Only {currency} accounts are counted. Transfers between your own accounts are not
            spending.
          </p>
        </>
      )}
    </div>
  );
}

const STEP = cn(
  'inline-flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] text-text-secondary',
  'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
  'hover:bg-surface-overlay hover:text-text-primary',
);

function Figure({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: 'positive' | 'negative';
}) {
  return (
    <div className="min-w-0 px-5 py-4">
      <p className="text-sm text-text-muted">{label}</p>
      <p
        className={cn(
          'numeric mt-1 text-base leading-tight font-semibold tracking-tight whitespace-nowrap sm:text-xl',
          tone === 'positive' ? 'text-positive' : 'text-negative',
        )}
      >
        {value}
      </p>
    </div>
  );
}

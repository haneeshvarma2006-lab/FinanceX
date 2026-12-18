import type { Metadata } from 'next';
import Link from 'next/link';
import {
  BarChart3,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  FileUp,
  PieChart,
  Sparkles,
  Store,
  Tags,
  Trophy,
} from 'lucide-react';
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
import { AUTO_CATEGORIES, canonicalKeys, merchantKey } from '@/modules/finance/categorize';
import { SUGGESTED_CATEGORIES } from '@/modules/finance/recurring';
import { SortPayees, type UnsortedPayee } from './sort-payees';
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
    payees,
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
    repo.topPayees(user.id, from, to, currency, 8),
    repo.largestExpenses(user.id, from, to, currency, 5),
    repo.listCategories(user.id),
    repo.uncategorisedPayeesIn(user.id, from, to, currency),
    repo.monthlySpending(user.id, trendFrom, to, currency),
    finance.monthlyCandidates(user.id, today),
    repo.listSubscriptions(user.id),
  ]);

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

  // Unsorted spending, one row per place: spellings the bank shortened
  // differently count as the same place.
  const places = new Map<string, { name: string; count: number; spentMinor: bigint }>();
  const canonical = canonicalKeys(unsorted.map((p) => merchantKey(p.name)));
  for (const p of unsorted) {
    const key = canonical.get(merchantKey(p.name));
    if (!key) continue;
    const place = places.get(key) ?? { name: p.name, count: 0, spentMinor: 0n };
    place.count += p.count;
    place.spentMinor += p.spentMinor;
    if (p.name.length > place.name.length) place.name = p.name;
    places.set(key, place);
  }
  const toSort: UnsortedPayee[] = [...places]
    .sort((a, b) => b[1].count - a[1].count || (b[1].spentMinor > a[1].spentMinor ? 1 : -1))
    .map(([key, p]) => ({ key, name: p.name, count: p.count, spent: money(p.spentMinor) }));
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
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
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
  const hasBills = bills.some((b) => b.status === 'active');
  const biggest = rows[0]?.spentMinor ?? 0n;

  const monthNav = (
    <nav
      aria-label="Month"
      className={cn(
        'flex w-full items-center justify-between gap-1 rounded-full border border-border-subtle bg-surface-raised p-1',
        'shadow-[var(--shadow-raised),var(--shadow-edge)] sm:w-auto',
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
        <span aria-hidden className="size-9" />
      )}
    </nav>
  );

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <PageHeader
        eyebrow="Money"
        accent="finance"
        icon={<PieChart />}
        title="Where your money went"
        description="Your spending by category, who you paid most and what changed, from what you recorded or imported."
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
                  'inline-flex h-10 items-center gap-2 rounded-full bg-accent px-4.5',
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
          {/* A report in two columns on a wide screen: the story on the left,
              the margin notes on the right. On a phone the columns dissolve
              and the tiles fall into reading order. */}
          <div className="grid gap-4 sm:gap-5 lg:grid-cols-3 lg:items-start">
            <div className="flex flex-col gap-4 max-lg:contents sm:gap-5 lg:col-span-2">
              <section
                aria-label={`${label} in numbers`}
                className={cn(
                  'ui-card relative isolate overflow-clip rounded-[var(--radius-card)] max-lg:order-1',
                  'shadow-[var(--shadow-raised),var(--shadow-edge)]',
                  'before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-0.5',
                  'before:bg-linear-to-r before:from-transparent before:via-finance/70 before:to-transparent',
                  'px-5 py-6 sm:px-7 sm:py-8',
                )}
              >
                <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between sm:gap-8">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <p className="text-2xs font-semibold tracking-eyebrow text-text-muted uppercase">
                        Spent
                      </p>
                      {overall !== null && (
                        <p className="numeric inline-flex items-center rounded-full bg-surface-overlay/60 px-2 py-0.5 text-2xs font-medium text-text-secondary ring-1 ring-border-subtle/70 ring-inset">
                          {overall >= 0 ? '▲' : '▼'} {Math.abs(Math.round(overall))}% vs{' '}
                          {previousLabel}
                        </p>
                      )}
                    </div>
                    <p className="mt-3 font-serif text-5xl leading-[1.05] font-normal tracking-display break-words text-text-primary sm:text-6xl xl:text-7xl">
                      {money(spent)}
                    </p>
                  </div>
                  <div className="grid shrink-0 grid-cols-2 gap-4 border-t border-border-subtle/70 pt-5 sm:min-w-48 sm:grid-cols-1 sm:gap-5 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-7">
                    <Figure label="Came in" value={money(totals.incomeMinor)} tone="positive" />
                    <Figure
                      label={totals.incomeMinor >= spent ? 'Left over' : 'Overspent'}
                      value={money(
                        totals.incomeMinor >= spent
                          ? totals.incomeMinor - spent
                          : spent - totals.incomeMinor,
                      )}
                      tone={totals.incomeMinor >= spent ? 'positive' : 'negative'}
                    />
                  </div>
                </div>
              </section>

              {rows.length > 0 && (
                <Card labelledBy="insights-categories" className="max-lg:order-4">
                  <CardHeader
                    id="insights-categories"
                    title="By category"
                    accent="finance"
                    icon={<PieChart className="size-4" />}
                    description={`${rows.length} categor${rows.length === 1 ? 'y' : 'ies'} · ${money(spent)}`}
                  />
                  <ul className="divide-y divide-border-subtle/70 border-t border-border-subtle/70">
                    {rows.map((row) => {
                      const change = percentChange(row.spentMinor, row.previousMinor);
                      return (
                        <li
                          key={row.name}
                          className="flex flex-col gap-2.5 px-5 py-4 transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:bg-surface-overlay/40 sm:px-6"
                        >
                          <div className="flex items-baseline gap-3">
                            <p
                              className={cn(
                                'min-w-0 truncate text-sm font-medium',
                                row.sorted ? 'text-text-primary' : 'text-text-muted',
                              )}
                            >
                              <Link
                                href={`/finance/transactions?month=${month}&category=${row.id ?? 'none'}&direction=out`}
                                className="underline-offset-4 hover:underline"
                              >
                                {row.name}
                              </Link>
                              <span className="numeric ml-2 text-xs font-normal text-text-muted">
                                {row.count} payment{row.count === 1 ? '' : 's'}
                              </span>
                            </p>
                            <span
                              className={cn(
                                'numeric shrink-0 text-xs whitespace-nowrap text-text-muted',
                                change !== null && change >= 20 && 'text-warning',
                                change !== null && change <= -20 && 'text-positive',
                              )}
                            >
                              {change === null
                                ? row.previousMinor === 0n && lastTotals.expenseMinor > 0n
                                  ? `New since ${previousLabel}`
                                  : ''
                                : Math.round(change) === 0
                                  ? `Same as ${previousLabel}`
                                  : `${change >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(change))}% vs ${previousLabel}`}
                            </span>
                            <p className="numeric ml-auto shrink-0 text-sm font-semibold tracking-tight text-text-primary">
                              {money(row.spentMinor)}
                            </p>
                          </div>
                          <div className="flex items-center gap-4">
                            <div
                              role="img"
                              aria-label={`${Math.round(share(row.spentMinor, spent))}% of spending`}
                              className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-inset"
                            >
                              <div
                                className={cn(
                                  'h-full rounded-full',
                                  row.sorted ? 'bg-finance' : 'bg-text-muted/40',
                                )}
                                style={{
                                  width: `${Math.max(2, share(row.spentMinor, biggest))}%`,
                                }}
                              />
                            </div>
                            <p className="numeric w-28 shrink-0 text-right text-xs whitespace-nowrap text-text-muted">
                              {Math.round(share(row.spentMinor, spent))}% of spending
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </Card>
              )}

              {/* Stays once everything is sorted, so the last confirmation is not cut off. */}
              {spent > 0n && (
                <Card labelledBy="insights-sort" className="max-lg:order-5">
                  <CardHeader
                    id="insights-sort"
                    title="Sort your payments"
                    accent="finance"
                    icon={<Tags className="size-4" />}
                    description="One choice files every payment to that place, in every month, and is remembered for your next statement."
                  />
                  <SortPayees payees={toSort} categories={categoryOptions} />
                </Card>
              )}

              {(monthlyItems.length > 0 || hasBills) && (
                <Card labelledBy="insights-monthly" className="max-lg:order-6">
                  <CardHeader
                    id="insights-monthly"
                    title="Paid every month"
                    accent="finance"
                    icon={<CalendarClock className="size-4" />}
                    description="Found in your last six months. Track one as a bill and you get a reminder three days before it is due."
                  />
                  <MonthlyBills items={monthlyItems} />
                </Card>
              )}
            </div>

            <div className="flex flex-col gap-4 max-lg:contents sm:gap-5">
              {notes.length > 0 && (
                <Card className="max-lg:order-2">
                  <CardHeader
                    title="In short"
                    accent="finance"
                    icon={<Sparkles className="size-4" />}
                  />
                  <CardBody>
                    <ul className="flex flex-col gap-3">
                      {notes.map((note) => (
                        <li
                          key={note}
                          className="numeric flex gap-3 text-sm leading-6 text-pretty text-text-primary"
                        >
                          <span
                            aria-hidden
                            className="mt-2.5 size-1.5 shrink-0 rounded-full bg-finance"
                          />
                          {note}
                        </li>
                      ))}
                    </ul>
                  </CardBody>
                </Card>
              )}

              <Card labelledBy="insights-trend" className="max-lg:order-3">
                <CardHeader
                  id="insights-trend"
                  title="Last 6 months"
                  accent="finance"
                  icon={<BarChart3 className="size-4" />}
                />
                <CardBody className="pt-3">
                  <ol className="flex h-48 items-stretch">
                    {sixMonths.map((t) => {
                      const pct = trendMax > 0n ? share(t.spentMinor, trendMax) : 0;
                      const current = t.month === month;
                      return (
                        <li key={t.month} className="flex min-w-0 flex-1 flex-col">
                          <Link
                            href={`/finance/insights?month=${t.month}`}
                            aria-label={`${monthLabel(t.month, locale)}: ${money(t.spentMinor)} spent`}
                            aria-current={current ? 'page' : undefined}
                            className="group flex h-full flex-col rounded-xl"
                          >
                            <span className="flex min-h-0 flex-1 flex-col items-center justify-end gap-1.5 px-1 sm:px-2">
                              <span
                                className={cn(
                                  'numeric text-2xs whitespace-nowrap',
                                  current ? 'font-semibold text-text-primary' : 'text-text-muted',
                                )}
                              >
                                {t.spentMinor > 0n ? short(t.spentMinor) : '—'}
                              </span>
                              <span
                                aria-hidden
                                className={cn(
                                  'w-full max-w-10 rounded-t-md',
                                  'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
                                  current
                                    ? 'bg-finance'
                                    : 'bg-text-muted/25 group-hover:bg-text-muted/45',
                                )}
                                style={{ height: `${Math.max(2, pct * 0.82)}%` }}
                              />
                            </span>
                            <span
                              className={cn(
                                'border-t pt-2 text-center text-xs',
                                current
                                  ? 'border-text-primary/60 font-semibold text-text-primary'
                                  : 'border-border-subtle text-text-muted group-hover:text-text-secondary',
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

              {payees.length > 0 && (
                <Card labelledBy="insights-payees" className="max-lg:order-7">
                  <CardHeader
                    id="insights-payees"
                    title="Where you spent most"
                    accent="finance"
                    icon={<Store className="size-4" />}
                  />
                  <ol className="divide-y divide-border-subtle/70 border-t border-border-subtle/70">
                    {payees.map((p, i) => (
                      <li key={p.name} className="flex items-center gap-3 px-5 py-3 sm:px-6">
                        <span className="numeric w-5 shrink-0 text-xs font-medium text-text-muted">
                          {i + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-text-primary">{p.name}</p>
                          <p className="numeric text-xs text-text-muted">
                            {p.count} payment{p.count === 1 ? '' : 's'}
                          </p>
                        </div>
                        <span className="numeric shrink-0 text-sm font-semibold tracking-tight text-text-primary">
                          {money(p.spentMinor)}
                        </span>
                      </li>
                    ))}
                  </ol>
                </Card>
              )}

              {largest.length > 0 && (
                <Card labelledBy="insights-largest" className="max-lg:order-8">
                  <CardHeader
                    id="insights-largest"
                    title="Biggest payments"
                    accent="finance"
                    icon={<Trophy className="size-4" />}
                  />
                  <ul className="divide-y divide-border-subtle/70 border-t border-border-subtle/70">
                    {largest.map((tx) => (
                      <li key={tx.id} className="flex items-center gap-3 px-5 py-3 sm:px-6">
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
                        <span className="numeric shrink-0 text-sm font-semibold tracking-tight text-text-primary">
                          {money(-tx.amountMinor)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </div>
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
  'inline-flex size-9 shrink-0 items-center justify-center rounded-full text-text-secondary',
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
    <div className="flex min-w-0 flex-col gap-1.5">
      <p className="text-2xs font-semibold tracking-eyebrow text-text-muted uppercase">{label}</p>
      <p
        className={cn(
          'numeric text-lg leading-tight font-semibold tracking-tight break-words sm:text-xl',
          tone === 'positive' ? 'text-positive' : 'text-negative',
        )}
      >
        {value}
      </p>
    </div>
  );
}

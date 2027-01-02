import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowLeftRight,
  CalendarClock,
  FileUp,
  HandCoins,
  Pencil,
  PieChart,
  Receipt,
  ScanLine,
  Smartphone,
  Users,
  Wallet,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { requireUser } from '@/lib/auth/current-user';
import { Card, CardAction, CardBody, CardHeader } from '@/components/ui/card';
import { ExpandableStats } from '@/components/ui/expandable-stats';
import { EmptyState } from '@/components/ui/states';
import { Badge, Money, PageHeader, Progress } from '@/components/ui/money';
import {
  formatMoney,
  isCurrency,
  ratioToPercent,
  toDecimalString,
  type Currency,
} from '@nestedflow/domain/money';
import * as repo from '@/modules/finance/repository';
import * as finance from '@/modules/finance/service';
import { QuickAdd } from './quick-add';
import {
  AddAccountForm,
  AddBudgetForm,
  AddRecurringForm,
  AddTransactionForm,
  AddTransferForm,
  DeleteBudgetButton,
  RecurringActions,
} from './forms';
import {
  CADENCE_LABEL,
  daysUntil,
  dueLabel,
  monthlyEquivalent,
  SUGGESTED_CATEGORIES,
  type Cadence,
} from '@/modules/finance/recurring';
import { Sheet } from '@/components/ui/sheet';
import { shortDay } from '@/lib/dates';
import { todayFor } from '@/modules/dashboard/service';

export const metadata: Metadata = { title: 'Finance' };

/**
 * The quiet tools beside "Add transaction": tiles with the icon over the
 * label on a phone, secondary pills from `sm` up. Solid cobalt stays on the one
 * primary action.
 */
const TOOL_LINK = [
  'flex flex-col items-center justify-center gap-1.5 rounded-[var(--radius-card)] border border-border-subtle bg-surface-raised py-3.5 text-xs font-medium text-text-primary',
  'transition-[background-color,border-color] duration-[var(--duration-fast)] ease-(--ease-out-soft)',
  'hover:border-border-strong hover:bg-surface-overlay',
  'sm:h-10 sm:flex-row sm:gap-2 sm:rounded-[var(--radius-control)] sm:px-3.5 sm:py-0 sm:text-sm',
].join(' ');

/** Rows inside cards: hairline between, a soft well on hover. */
const ROW =
  'px-5 py-3 transition-colors duration-[var(--duration-fast)] hover:bg-surface-overlay/40';

function monthBounds(now = new Date()) {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const start = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  const end = new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10);
  return { start, end };
}

export default async function FinancePage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const user = await requireUser();
  const { new: opening } = await searchParams;
  const today = todayFor(user.timezone);
  const currency = user.baseCurrency as Currency;
  const { start, end } = monthBounds();

  const [accounts, categories, balances, totals, transactions, budgets, monthTx, byCategory] =
    await Promise.all([
      repo.listAccounts(user.id),
      repo.listCategories(user.id),
      repo.accountBalances(user.id),
      repo.periodTotals(user.id, start, end),
      repo.listTransactions(user.id, { limit: 8 }),
      finance.budgetProgress(user.id, start, end),
      repo.listTransactions(user.id, { from: start, to: end, limit: 500 }),
      repo.spendByCategory(user.id, start, end),
    ]);
  const recurring = (await repo.listSubscriptions(user.id)).filter((b) => b.status === 'active');

  const billFor = await repo.billIdsForTransactions(
    user.id,
    monthTx.map((tx) => tx.id),
  );
  const categoryName = new Map(categories.map((c) => [c.id, c.name]));
  const accountName = new Map(accounts.map((a) => [a.id, a.name]));
  const totalBalance = [...balances.values()].reduce((a, b) => a + b, 0n);

  const expenseCategories = categories.filter((c) => c.kind === 'expense');
  const budgetSuggestions = [
    ...new Set([...expenseCategories.map((c) => c.name), ...SUGGESTED_CATEGORIES]),
  ];
  // What recurring bills cost a month, per currency (usually just one).
  const perMonth = new Map<string, bigint>();
  for (const bill of recurring) {
    perMonth.set(
      bill.currency,
      (perMonth.get(bill.currency) ?? 0n) +
        monthlyEquivalent(bill.amountMinor, bill.cadence as Cadence),
    );
  }

  const formAccounts = accounts.map(({ id, name, kind, currency }) => ({
    id,
    name,
    kind,
    currency,
  }));
  const formCategories = categories.map(({ id, name, kind }) => ({ id, name, kind }));

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Finance"
        description="Accounts, spending and bills. Never linked to a bank."
        action={
          <div className="grid grid-cols-4 gap-2 sm:flex sm:flex-wrap sm:items-center">
            {accounts.length > 0 && (
              <Sheet
                label="Add transaction"
                description="Money in or out of one of your accounts."
                defaultOpen={opening === 'transaction'}
                className="col-span-4 h-12 text-base sm:order-last sm:h-10 sm:px-4.5 sm:text-sm"
              >
                <AddTransactionForm accounts={accounts} categories={categories} today={today} />
              </Sheet>
            )}
            <Link href="/finance/can-buy" className={TOOL_LINK}>
              <HandCoins aria-hidden className="size-4 text-text-secondary" />
              <span>
                <span className="max-sm:sr-only">Can I </span>
                <span className="max-sm:hidden">buy it?</span>
                <span className="sm:hidden">Buy it?</span>
              </span>
            </Link>
            <Link href="/finance/friends" className={TOOL_LINK}>
              <Users aria-hidden className="size-4 text-text-secondary" />
              Friends
            </Link>
            <Link href="/finance/scan" className={TOOL_LINK}>
              <ScanLine aria-hidden className="size-4 text-text-secondary" />
              <span>
                Scan<span className="max-sm:sr-only"> a bill</span>
              </span>
            </Link>
            <Link href="/finance/import" className={TOOL_LINK}>
              <FileUp aria-hidden className="size-4 text-text-secondary" />
              <span>
                Import<span className="max-sm:sr-only"> statement</span>
              </span>
            </Link>
            <Link href="/finance/bills" className={TOOL_LINK}>
              <Receipt aria-hidden className="size-4 text-text-secondary" />
              Bills
            </Link>
            <Link href="/finance/insights" className={TOOL_LINK}>
              <PieChart aria-hidden className="size-4 text-text-secondary" />
              Insights
            </Link>
            <Link href="/finance/auto" className={TOOL_LINK}>
              <Smartphone aria-hidden className="size-4 text-text-secondary" />
              <span>
                Auto<span className="max-sm:sr-only"> tracking</span>
              </span>
            </Link>
          </div>
        }
      />

      {accounts.length > 0 && <QuickAdd />}

      {/* A bento: the balance and the accounts behind it, then the month's
          limits and bills, then the ledger itself. */}
      <div className="group grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="grid grid-cols-1 xl:col-span-7">
          <ExpandableStats
            stats={[
              {
                key: 'balance',
                label: 'Total balance',
                action: 'Show the accounts behind your balance',
                value: <Money minor={totalBalance} currency={currency} />,
                detail: (
                  <BalanceDetail
                    rows={accounts.map((a) => ({
                      id: a.id,
                      name: a.name,
                      kind: a.kind,
                      minor: balances.get(a.id) ?? 0n,
                      currency: a.currency as Currency,
                    }))}
                    total={totalBalance}
                  />
                ),
              },
              {
                key: 'income',
                label: 'Income this month',
                tone: 'positive',
                action: 'Show your income this month',
                value: <Money minor={totals.incomeMinor} currency={currency} />,
                detail: (
                  <TransactionHistory
                    rows={monthTx.filter((tx) => tx.kind === 'income')}
                    accountName={accountName}
                    categoryName={categoryName}
                    billFor={billFor}
                    today={today}
                    empty="No income recorded this month yet."
                  />
                ),
              },
              {
                key: 'spent',
                label: 'Spent this month',
                tone: 'negative',
                action: 'Show what you spent this month',
                value: <Money minor={totals.expenseMinor} currency={currency} />,
                detail: (
                  <SpendDetail
                    byCategory={byCategory.map((row) => ({
                      name: row.categoryId
                        ? (categoryName.get(row.categoryId) ?? 'Category')
                        : 'Uncategorised',
                      minor: row.spentMinor,
                    }))}
                    total={totals.expenseMinor}
                    currency={currency}
                    history={
                      <TransactionHistory
                        rows={monthTx.filter((tx) => tx.kind === 'expense')}
                        accountName={accountName}
                        categoryName={categoryName}
                        billFor={billFor}
                        today={today}
                        empty="Nothing spent this month yet."
                      />
                    }
                  />
                ),
              },
            ]}
          />
        </div>

        {/* Opening a figure beside it must not stretch this card. */}
        <Card className="xl:col-span-5 xl:group-has-aria-expanded:self-start">
          <CardHeader
            title="Accounts"
            description={accounts.length === 0 ? 'Where your money lives' : undefined}
            action={
              // One stable spot for "New account", empty or not: the sheet has
              // to survive the first account appearing, or its confirmation
              // would vanish with the empty state.
              <Sheet
                label="New account"
                variant={accounts.length === 0 ? 'primary' : 'secondary'}
                description="Cash, a bank account or a card."
                defaultOpen={opening === 'account'}
                className="h-10 px-3 text-xs sm:h-8"
              >
                <AddAccountForm defaultCurrency={currency} />
              </Sheet>
            }
          />
          <CardBody className="px-0 pt-1 pb-2 sm:px-0">
            {accounts.length === 0 ? (
              <EmptyState
                icon={<Wallet aria-hidden className="size-5" />}
                title="No accounts yet"
                description="Tap New account to add your bank account, cash or a card. Then record what you spend."
              />
            ) : (
              <ul className="divide-y divide-border-subtle/70">
                {accounts.map((account) => (
                  <li key={account.id} className={`flex items-center justify-between gap-4 ${ROW}`}>
                    <span className="flex min-w-0 flex-col gap-x-2 sm:flex-row sm:items-baseline">
                      <span className="truncate text-sm font-medium text-text-primary">
                        {account.name}
                      </span>
                      <span className="text-xs text-text-muted capitalize">{account.kind}</span>
                    </span>
                    <Money
                      minor={balances.get(account.id) ?? 0n}
                      currency={account.currency as Currency}
                      className="shrink-0 text-sm font-semibold text-text-primary"
                    />
                  </li>
                ))}
              </ul>
            )}
            {accounts.length >= 2 && (
              <div className="border-t border-border-subtle/70 px-2 pt-2">
                <Sheet
                  label="Move money"
                  variant="ghost"
                  icon={<ArrowLeftRight />}
                  description="Between your own accounts. Not counted as income or spending."
                  className="px-3"
                >
                  <AddTransferForm accounts={accounts} today={today} />
                </Sheet>
              </div>
            )}
          </CardBody>
        </Card>

        {/* --------------------------------------------------------- budgets */}
        <Card labelledBy="finance-budgets" className="xl:col-span-5">
          <CardHeader
            id="finance-budgets"
            title="Budgets"
            description={
              budgets.length === 0
                ? 'A monthly limit per category'
                : `This month · ${budgets.filter((b) => b.overBudget).length} over`
            }
            action={
              <Sheet
                label="New budget"
                variant="secondary"
                description="A limit for one category, every month."
                defaultOpen={opening === 'budget'}
                className="h-10 px-3 text-xs sm:h-8"
              >
                <AddBudgetForm suggestions={budgetSuggestions} currency={currency} />
              </Sheet>
            }
          />
          <CardBody className={budgets.length === 0 ? 'p-0 sm:p-0' : 'pt-3'}>
            {budgets.length === 0 ? (
              <EmptyState
                icon={<PieChart aria-hidden className="size-5" />}
                title="No budgets yet"
                description="Set a monthly limit for food, fuel or shopping and watch how close you are. You hear about it before you go over."
              />
            ) : (
              <ul className="flex flex-col divide-y divide-border-subtle/70">
                {budgets.map((budget) => {
                  const name = categoryName.get(budget.categoryId) ?? 'Category';
                  const pct = ratioToPercent(budget.spentMinor, budget.limitMinor);
                  const tone = budget.overBudget ? 'negative' : pct >= 80 ? 'warning' : 'accent';
                  return (
                    <li
                      key={budget.budgetId}
                      className="flex flex-col gap-2.5 py-4 first:pt-0 last:pb-0"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 text-sm font-medium text-text-primary">
                            {name}
                            {budget.overBudget ? (
                              <Badge tone="negative">Over</Badge>
                            ) : pct >= 80 ? (
                              <Badge tone="warning">{pct}% used</Badge>
                            ) : null}
                          </p>
                          <p className="numeric mt-0.5 text-xs text-text-muted">
                            <Money minor={budget.spentMinor} currency={currency} /> of{' '}
                            <Money minor={budget.limitMinor} currency={currency} />
                            {' · '}
                            {budget.overBudget ? (
                              <span className="text-negative">
                                <Money minor={-budget.remainingMinor} currency={currency} /> over
                              </span>
                            ) : (
                              <>
                                <Money minor={budget.remainingMinor} currency={currency} /> left
                              </>
                            )}
                          </p>
                        </div>
                        <div className="-mr-3.5">
                          <DeleteBudgetButton id={budget.budgetId} name={name} />
                        </div>
                      </div>
                      <Progress value={pct} label={`${name} budget used`} tone={tone} />
                    </li>
                  );
                })}
              </ul>
            )}
          </CardBody>
        </Card>

        {/* ------------------------------------------------- recurring bills */}
        <Card labelledBy="finance-recurring" className="xl:col-span-7">
          <CardHeader
            id="finance-recurring"
            title="Recurring bills"
            description={
              recurring.length === 0
                ? 'Subscriptions, rent, EMIs'
                : [...perMonth]
                    .map(([cur, minor]) => `About ${formatMinor(minor, cur)} a month`)
                    .join(' · ')
            }
            action={
              <Sheet
                label="New bill"
                variant="secondary"
                description="Anything that repeats: Netflix, rent, EMI, phone, gym."
                defaultOpen={opening === 'bill'}
                className="h-10 px-3 text-xs sm:h-8"
              >
                <AddRecurringForm
                  accounts={formAccounts}
                  categories={formCategories}
                  today={today}
                />
              </Sheet>
            }
          />
          <CardBody className={recurring.length === 0 ? 'p-0 sm:p-0' : 'px-0 pt-1 pb-2 sm:px-0'}>
            {recurring.length === 0 ? (
              <EmptyState
                icon={<CalendarClock aria-hidden className="size-5" />}
                title="Nothing recurring yet"
                description="Add the bills that repeat. You get a reminder three days before each, and Paid records it in one tap."
              />
            ) : (
              <ul className="divide-y divide-border-subtle/70">
                {recurring.map((bill) => {
                  const days = daysUntil(bill.nextDueOn, today);
                  return (
                    <li
                      key={bill.id}
                      className={`flex items-center justify-between gap-3 max-sm:flex-wrap ${ROW}`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-text-primary">
                          {bill.name}
                        </p>
                        <p className="mt-0.5 text-xs text-text-muted">
                          <span
                            className={
                              days < 0
                                ? 'font-medium text-negative'
                                : days <= 3
                                  ? 'font-medium text-warning'
                                  : undefined
                            }
                          >
                            {dueLabel(bill.nextDueOn, today)}
                          </span>
                          {' · '}
                          {CADENCE_LABEL[bill.cadence as Cadence]}
                          {bill.accountId
                            ? ` · ${accountName.get(bill.accountId) ?? 'Account'}`
                            : ''}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center justify-between gap-3 max-sm:w-full">
                        <Money
                          minor={bill.amountMinor}
                          currency={bill.currency as Currency}
                          className="text-sm font-semibold text-text-primary"
                        />
                        <div className="-mr-3.5">
                          <RecurringActions id={bill.id} name={bill.name}>
                            <Sheet
                              iconOnly
                              label={`Change ${bill.name}`}
                              title="Change this bill"
                              variant="ghost"
                              icon={<Pencil />}
                            >
                              <AddRecurringForm
                                accounts={formAccounts}
                                categories={formCategories}
                                today={today}
                                bill={{
                                  id: bill.id,
                                  name: bill.name,
                                  amount: toDecimalString(
                                    bill.amountMinor,
                                    bill.currency as Currency,
                                  ),
                                  cadence: bill.cadence,
                                  nextDueOn: bill.nextDueOn,
                                  accountId: bill.accountId,
                                  categoryId: bill.categoryId,
                                }}
                              />
                            </Sheet>
                          </RecurringActions>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card labelledBy="finance-recent" className="xl:col-span-12">
          <CardHeader
            id="finance-recent"
            title="Recent transactions"
            action={
              transactions.length > 0 ? (
                <CardAction href="/finance/transactions">See all</CardAction>
              ) : undefined
            }
          />
          <CardBody className="px-0 pt-1 pb-2 sm:px-0">
            {transactions.length === 0 ? (
              <EmptyState
                title="Nothing recorded yet"
                description={
                  accounts.length === 0
                    ? 'Add an account first, then your spending shows up here.'
                    : 'Tap Add transaction, or scan a bill.'
                }
              />
            ) : (
              <ul className="divide-y divide-border-subtle/70">
                {transactions.map((tx) => (
                  <li
                    key={tx.id}
                    className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-0.5 lg:grid-cols-12 ${ROW}`}
                  >
                    <p className="truncate text-sm font-medium text-text-primary lg:col-span-4">
                      {tx.description}
                    </p>
                    {/* One line under the name on a phone, columns of a statement from `lg`. */}
                    <p className="numeric col-start-1 truncate text-xs text-text-muted lg:contents lg:text-sm">
                      <span className="lg:col-span-2">{shortDay(tx.occurredOn, today)}</span>
                      <span className="lg:col-span-2 lg:truncate">
                        <span className="lg:hidden"> · </span>
                        {accountName.get(tx.accountId) ?? 'Account'}
                      </span>
                      <span className="lg:col-span-2 lg:truncate">
                        {tx.categoryId || tx.kind === 'transfer' ? (
                          <span className="lg:hidden"> · </span>
                        ) : null}
                        {tx.categoryId ? categoryName.get(tx.categoryId) : null}
                        {tx.kind === 'transfer' ? 'Transfer' : null}
                      </span>
                    </p>
                    <Money
                      minor={tx.amountMinor}
                      currency={tx.currency as Currency}
                      signed
                      // Most rows are money out, so only money in is coloured.
                      className={cn(
                        'col-start-2 row-span-2 row-start-1 text-right text-sm font-semibold lg:col-span-2 lg:col-start-11 lg:row-span-1',
                        tx.amountMinor < 0n && 'text-text-primary',
                      )}
                    />
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------------------------ histories under the totals */

type Tx = Awaited<ReturnType<typeof repo.listTransactions>>[number];

function BalanceDetail({
  rows,
  total,
}: {
  rows: { id: string; name: string; kind: string; minor: bigint; currency: Currency }[];
  total: bigint;
}) {
  if (rows.length === 0) {
    return <p className="text-sm text-text-muted">No accounts yet.</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((row) => (
        <li key={row.id} className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-text-primary">
              {row.name}
              <span className="ml-2 text-xs text-text-muted capitalize">{row.kind}</span>
            </span>
            <Money minor={row.minor} currency={row.currency} />
          </div>
          <Progress
            value={total > 0n && row.minor > 0n ? ratioToPercent(row.minor, total) : 0}
            label={`${row.name} share of your total balance`}
          />
        </li>
      ))}
    </ul>
  );
}

function SpendDetail({
  byCategory,
  total,
  currency,
  history,
}: {
  byCategory: { name: string; minor: bigint }[];
  total: bigint;
  currency: Currency;
  history: React.ReactNode;
}) {
  const sorted = [...byCategory].sort((a, b) =>
    b.minor > a.minor ? 1 : b.minor < a.minor ? -1 : 0,
  );
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div>
        <p className="mb-3 text-xs font-medium text-text-muted">Where it went</p>
        {sorted.length === 0 ? (
          <p className="text-sm text-text-muted">Nothing spent this month yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {sorted.map((row) => (
              <li key={row.name} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate text-text-primary">{row.name}</span>
                  <span className="flex shrink-0 items-center gap-2">
                    <Money minor={row.minor} currency={currency} />
                    <span className="numeric w-10 text-right text-xs text-text-muted">
                      {total > 0n ? `${Math.round(ratioToPercent(row.minor, total))}%` : ''}
                    </span>
                  </span>
                </div>
                <Progress
                  value={total > 0n ? ratioToPercent(row.minor, total) : 0}
                  label={`${row.name} share of this month's spending`}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <p className="mb-3 text-xs font-medium text-text-muted">Every purchase</p>
        {history}
      </div>
    </div>
  );
}

function TransactionHistory({
  rows,
  accountName,
  categoryName,
  billFor,
  today,
  empty,
}: {
  rows: Tx[];
  accountName: Map<string, string>;
  categoryName: Map<string, string>;
  /** Transaction id → its kept bill photo. */
  billFor: Map<string, string>;
  today: string;
  empty: string;
}) {
  if (rows.length === 0) return <p className="text-sm text-text-muted">{empty}</p>;
  return (
    <ul className="-my-2 max-h-80 divide-y divide-border-subtle/70 overflow-y-auto overscroll-contain">
      {rows.map((tx) => (
        <li key={tx.id} className="flex items-center justify-between gap-4 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-sm text-text-primary">{tx.description}</p>
            <p className="numeric mt-0.5 text-xs text-text-muted">
              {shortDay(tx.occurredOn, today)} · {accountName.get(tx.accountId) ?? 'Account'}
              {tx.categoryId ? ` · ${categoryName.get(tx.categoryId) ?? ''}` : ''}
            </p>
          </div>
          <span className="flex shrink-0 items-center gap-2">
            {billFor.has(tx.id) && (
              <Link
                href={`/finance/bills/${billFor.get(tx.id)}`}
                aria-label={`Bill photo for ${tx.description}`}
                title="Bill photo"
                className="inline-flex size-10 items-center justify-center rounded-[var(--radius-control)] text-text-muted hover:bg-surface-overlay hover:text-text-primary"
              >
                <Receipt aria-hidden className="size-3.5" />
              </Link>
            )}
            <Money minor={tx.amountMinor} currency={tx.currency as Currency} signed />
          </span>
        </li>
      ))}
    </ul>
  );
}

function formatMinor(minor: bigint, currency: string): string {
  return isCurrency(currency) ? formatMoney(minor, currency) : `${minor} ${currency}`;
}

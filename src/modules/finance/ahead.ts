import type { Room } from '@nestedflow/domain/finance';
import { mulDiv } from '@nestedflow/domain/money';
import { findUserById } from '@/modules/identity/repository';
import { detectMonthly, type Payment } from './detect-monthly';
import { daysUntil, monthlyEquivalent, nextDue, type Cadence } from './recurring';
import * as repo from './repository';
import { FRIENDS, spendingByPlace } from './service';

/** What there is to spend before the next money comes in. */
export type Ahead = Room & {
  balanceMinor: bigint;
  /** Kept aside for the bills due before then. */
  billsMinor: bigint;
  /** What is free, spread over the days. */
  perDayMinor: bigint;
  spentTodayMinor: bigint;
  /** What is left of today's share. Zero once it is spent, and then `tomorrowMinor` is what each day after gets. */
  leftTodayMinor: bigint;
  tomorrowMinor: bigint;
  until: string;
  /** Who pays them around that day, when their history shows it. Otherwise it is 30 days from now. */
  payer: string | null;
  /** The day of the month the person gave, when they did. */
  payday: number | null;
};

const WINDOW = 30;
/** Money that can be spent. A broker's cash, an investment or a loan is not. */
export const SPENDABLE = new Set(['cash', 'bank', 'card']);

const shift = (day: string, by: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10);

/** The next payday after today. The 31st is the last day in a shorter month. */
function nextPayday(today: string, payday: number): string {
  const [year, month] = [Number(today.slice(0, 4)), Number(today.slice(5, 7))];
  const inMonth = (m: number) =>
    new Date(Date.UTC(year, m, Math.min(payday, new Date(Date.UTC(year, m + 1, 0)).getUTCDate())))
      .toISOString()
      .slice(0, 10);
  const here = inMonth(month - 1);
  return here > today ? here : inMonth(month);
}

/** Pure: the sum itself, from the records it is given. */
export function lookAhead(input: {
  today: string;
  balanceMinor: bigint;
  bills: {
    amountMinor: bigint;
    cadence: Cadence;
    nextDueOn: string;
    lastChargedOn?: string | null;
  }[];
  incomes: Payment[];
  payday?: number | null;
  /** What was spent on each of the last 30 days that had any, oldest first, today included. */
  spent: { day: string; spentMinor: bigint }[];
}): Ahead {
  const { today, balanceMinor, bills, incomes, payday = null } = input;
  const spent = input.spent.filter((d) => d.day < today);

  // Pay is found the way bills are: about the same, from the same place, every month.
  const pay = detectMonthly(
    incomes.map((p) => ({ ...p, amountMinor: -p.amountMinor })),
    { today, trackedNames: [] },
  ).find((p) => p.nextDueOn > today && daysUntil(today, p.lastOn) <= 40);
  const until = payday ? nextPayday(today, payday) : (pay?.nextDueOn ?? shift(today, WINDOW));
  const days = daysUntil(until, today);

  let billsMinor = 0n;
  for (const bill of bills) {
    let due = bill.nextDueOn;
    if (due < today) {
      // Late, however late: it still has to be paid, once.
      billsMinor += bill.amountMinor;
      while (due < today) due = nextDue(due, bill.cadence);
    }
    for (; due < until; due = nextDue(due, bill.cadence)) billsMinor += bill.amountMinor;
  }

  // An ordinary day, without the bills, which are kept aside already. A week is the least that tells.
  const seen = spent[0] ? daysUntil(today, spent[0].day) : 0;
  let usualPerDayMinor: bigint | null = null;
  if (seen >= 7) {
    const total = spent.reduce((sum, d) => sum + d.spentMinor, 0n);
    const monthly = bills.reduce((sum, b) => sum + monthlyEquivalent(b.amountMinor, b.cadence), 0n);
    const everyday = total / BigInt(seen) - mulDiv(monthly, 1n, BigInt(WINDOW));
    usualPerDayMinor = everyday > 0n ? everyday : 0n;
  }

  const freeMinor = balanceMinor - billsMinor;
  const each = (minor: bigint, over: number) =>
    minor > 0n && over > 0 ? minor / BigInt(over) : 0n;
  // A bill paid today was kept aside already, so it is not today's spending.
  const paidToday = bills
    .filter((b) => b.lastChargedOn === today)
    .reduce((sum, b) => sum + b.amountMinor, 0n);
  const outToday = (input.spent.find((d) => d.day === today)?.spentMinor ?? 0n) - paidToday;
  const spentTodayMinor = outToday > 0n ? outToday : 0n;
  // Today's share is of what there was this morning, or every payment would shrink it twice.
  const left = each(freeMinor + spentTodayMinor, days) - spentTodayMinor;
  return {
    balanceMinor,
    billsMinor,
    freeMinor,
    days,
    perDayMinor: each(freeMinor, days),
    spentTodayMinor,
    leftTodayMinor: left > 0n ? left : 0n,
    tomorrowMinor: each(freeMinor, days - 1),
    usualPerDayMinor,
    until,
    payer: payday ? null : (pay?.name ?? null),
    payday,
  };
}

export async function moneyAhead(userId: string, currency: string, today: string): Promise<Ahead> {
  const [user, accounts, balances, bills, incomes, spent] = await Promise.all([
    findUserById(userId),
    repo.listAccounts(userId),
    repo.accountBalances(userId),
    repo.listSubscriptions(userId),
    repo.paymentsSince(userId, shift(today, -200), 2000, 'income'),
    repo.dailySpending(userId, shift(today, -WINDOW), today, currency),
  ]);
  return lookAhead({
    today,
    payday: user?.payday,
    balanceMinor: accounts
      .filter((a) => a.currency === currency && SPENDABLE.has(a.kind))
      .reduce((sum, a) => sum + (balances.get(a.id) ?? 0n), 0n),
    bills: bills
      .filter((b) => b.status === 'active' && b.currency === currency)
      .map((b) => ({
        amountMinor: b.amountMinor,
        cadence: b.cadence as Cadence,
        nextDueOn: b.nextDueOn,
        lastChargedOn: b.lastChargedOn,
      })),
    incomes: incomes.filter((p) => p.currency === currency),
    spent,
  });
}

/** The place paid most often this month past, to say a price in: "about 8 of your Zomato payments". */
export async function favouritePlace(userId: string, currency: string, today: string) {
  const [places, categories] = await Promise.all([
    spendingByPlace(userId, shift(today, -WINDOW), today, currency),
    repo.listCategories(userId),
  ]);
  const friends = categories.find((c) => c.name === FRIENDS)?.id;
  const [most] = places
    .filter((p) => p.count >= 3 && (!friends || p.categoryId !== friends))
    .sort((a, b) => b.count - a.count);
  return most ? { name: most.name, averageMinor: most.spentMinor / BigInt(most.count) } : null;
}

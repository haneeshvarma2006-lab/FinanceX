import type { StoryFacts } from '@nestedflow/domain/finance';
import { isMonthKey, monthRange, shiftMonth } from '@/modules/finance/insights';
import * as finance from '@/modules/finance/repository';
import { spendingByPlace } from '@/modules/finance/service';
import * as tradingRepo from '@/modules/trading/repository';
import * as repo from './repository';

/** The month to tell: the one asked for, or the last one until a week of this one has gone. */
export function storyMonth(today: string, asked?: string): string {
  const now = today.slice(0, 7);
  if (isMonthKey(asked) && asked <= now) return asked;
  return Number(today.slice(8)) <= 7 ? shiftMonth(now, -1) : now;
}

/** One month of the user's own records, for `storyOf`. */
export async function monthFacts(
  user: { id: string; timezone: string; baseCurrency: string },
  month: string,
  today: string,
): Promise<StoryFacts> {
  const { from, to } = monthRange(month);
  const range = { start: from, end: to };
  const last = monthRange(shiftMonth(month, -1));
  const end = today < to ? today : to;
  const currency = user.baseCurrency;

  const [places, days, previous, tasks, habits, tradingAccounts] = await Promise.all([
    spendingByPlace(user.id, from, to, currency),
    finance.dailySpending(user.id, from, to, currency),
    finance.totalsIn(user.id, last.from, last.to, currency),
    repo.taskFacts(user.id, user.timezone, range, new Date()),
    repo.habitFacts(user.id, user.timezone, range, Number(end.slice(8))),
    tradingRepo.listTradingAccounts(user.id),
  ]);

  const account = tradingAccounts.find((a) => a.environment === 'live') ?? tradingAccounts[0];
  const closed = account
    ? (await repo.closedTradesInWeek(user.id, account.id, user.timezone, range)).closed
    : [];

  const top = [...places].sort(
    (a, b) => b.count - a.count || (b.spentMinor > a.spentMinor ? 1 : -1),
  );
  const biggest = [...days].sort((a, b) => (b.spentMinor > a.spentMinor ? 1 : -1))[0];
  // Before the month's first payment there may be no records at all, so those days do not count.
  const watched = days[0] ? Number(end.slice(8)) - Number(days[0].day.slice(8)) + 1 : 0;
  const best = habits.filter((h) => h.done > 0).sort((a, b) => b.done - a.done)[0];

  return {
    month,
    currency,
    spentMinor: String(days.reduce((sum, d) => sum + d.spentMinor, 0n)),
    previousSpentMinor: String(previous.expenseMinor),
    payments: places.reduce((sum, p) => sum + p.count, 0),
    top: top[0]
      ? { name: top[0].name, count: top[0].count, spentMinor: String(top[0].spentMinor) }
      : null,
    biggestDay: biggest ? { day: biggest.day, spentMinor: String(biggest.spentMinor) } : null,
    quietDays: Math.max(0, watched - days.filter((d) => d.day <= end).length),
    tasksDone: tasks.completed,
    bestHabit: best ? { name: best.name, done: best.done } : null,
    trading:
      account && closed.length > 0
        ? {
            currency: account.currency,
            closed: closed.length,
            wins: closed.filter((t) => t.pnlMinor > 0n).length,
            netPnlMinor: String(closed.reduce((sum, t) => sum + t.pnlMinor, 0n)),
          }
        : null,
  };
}

/**
 * The example figures behind every product picture on the landing page.
 *
 * They are EXAMPLES, and the page labels them as such wherever they appear.
 * They describe one plausible person's month, with a real losing streak, a
 * budget slightly over and a goal running late, because a page full of
 * impossible numbers is exactly the kind of misleading financial claim this
 * product promises not to make. Nothing here is a user's data, a performance
 * record, or a promise of results.
 *
 * Amounts are whole rupees. Totals are DERIVED, never typed in, so two
 * pictures on the page can never disagree.
 */

export const EXAMPLE_NOTE = 'Example data for illustration';

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
const percent = (part: number, whole: number) => Math.round((part / whole) * 100);

/* ------------------------------------------------------------------ money */

export const accounts = [
  { name: 'Savings account', kind: 'Bank', balance: 640000 },
  { name: 'Mutual funds', kind: 'Investment', balance: 1120000 },
  { name: 'Trading account', kind: 'Investment', balance: 750000 },
  { name: 'Credit card', kind: 'Card', balance: -23600 },
] as const;

export const netWorth = sum(accounts.map((a) => a.balance));

/** Twelve month-ends, October to now, finishing on today's total. */
export const netWorthSeries = [
  2140000,
  2175000,
  2200000,
  2185000,
  2240000,
  2275000,
  2310000,
  2360000,
  2345000,
  2400000,
  2430000,
  netWorth,
];

const month = { income: 100000, spent: 55000 };
export const savingsRate = percent(month.income - month.spent, month.income);

export const budgets = {
  rent: { name: 'Rent', spent: 28000, limit: 28000 },
  groceries: { name: 'Groceries', spent: 7200, limit: 10000 },
  dining: { name: 'Dining', spent: 14160, limit: 12000 },
} as const;

export type Budget = (typeof budgets)[keyof typeof budgets];

/* ------------------------------------------------------------------ goals */

export const goals = {
  emergency: { name: 'Emergency fund', saved: 222000, target: 300000, behind: false },
  deposit: { name: 'House deposit', saved: 300000, target: 1000000, behind: true },
} as const;

export type Goal = (typeof goals)[keyof typeof goals];

export const goalPercent = (goal: Goal) => percent(goal.saved, goal.target);

export const goalsAverage = Math.round(
  sum(Object.values(goals).map(goalPercent)) / Object.keys(goals).length,
);

/* ---------------------------------------------------------------- trading */

/** The last twelve closed trades, in order. Numbers four to six are the streak. */
const tradeResults = [
  2400, 3100, -2400, 4200, -1900, -2600, -2200, 2800, 3600, -3600, 1900, 2640,
] as const;

export const equityCurve = tradeResults.reduce<number[]>(
  (curve, r) => [...curve, (curve[curve.length - 1] ?? 0) + r],
  [],
);

function summarise(results: readonly number[]) {
  const wins = results.filter((r) => r > 0).length;
  return {
    closed: results.length,
    winRate: percent(wins, results.length),
    net: sum(results),
  };
}

export const tradeStats = {
  ...summarise(tradeResults),
  /** Peak to trough on the curve, the way the journal measures it. */
  maxDrawdown: Math.max(...equityCurve.map((v, i) => Math.max(...equityCurve.slice(0, i + 1)) - v)),
};

export const recentTrades = [
  { symbol: 'BANKNIFTY FUT', side: 'Long', r: '+1.3R', pnl: tradeResults[11] },
  { symbol: 'RELIANCE', side: 'Short', r: '+0.9R', pnl: tradeResults[10] },
  { symbol: 'NIFTY 24500 CE', side: 'Long', r: '-1.0R', pnl: tradeResults[9] },
] as const;

export const losingStreak = [
  { symbol: 'TATAMOTORS', pnl: tradeResults[4] },
  { symbol: 'NIFTY 24300 PE', pnl: tradeResults[5] },
  { symbol: 'HDFCBANK', pnl: tradeResults[6] },
] as const;

/* ------------------------------------------------------------------- week */

export const tasksWeek = { planned: 12, plannedDone: 9, completed: 14, overdue: 1 };

const weekMoney = { income: 100000, spent: 31400 };

/** The week with the losing streak in it, as the weekly review adds it up. */
export const week = {
  money: {
    ...weekMoney,
    kept: percent(weekMoney.income - weekMoney.spent, weekMoney.income),
    topCategory: budgets.rent,
  },
  trading: summarise(tradeResults.slice(4, 9)),
};

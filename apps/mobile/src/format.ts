import { formatMoney, type Currency } from '@nestedflow/domain/money';

/** `₹1,200.50`, and `₹1,200` when there are no paise: easier to read down a list. */
export const money = (minor: string, currency: string, signDisplay?: 'always') =>
  formatMoney(BigInt(minor), currency as Currency, signDisplay ? { signDisplay } : {}).replace(
    /\.00$/,
    '',
  );

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const two = (n: number) => String(n).padStart(2, '0');

/** The day on this phone's own calendar, as YYYY-MM-DD. */
export const isoDay = (date = new Date()) =>
  `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;

export const dayAfter = (day: string, days: number) => {
  const [y = 0, m = 1, d = 1] = day.split('-').map(Number);
  return isoDay(new Date(y, m - 1, d + days));
};

const LONG_MONTHS =
  'January February March April May June July August September October November December'.split(
    ' ',
  );
/** `2026-12` as "December 2026". */
export const longMonth = (month: string) =>
  `${LONG_MONTHS[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;
export const shiftMonth = (month: string, by: number) =>
  isoDay(new Date(Number(month.slice(0, 4)), Number(month.slice(5)) - 1 + by, 1)).slice(0, 7);
export const daysIn = (month: string) =>
  new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate();
const WEEKDAYS = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ');
/** `Thursday, 24 December` */
export const longDay = (date = new Date()) =>
  `${WEEKDAYS[date.getDay()]}, ${date.getDate()} ${LONG_MONTHS[date.getMonth()]}`;

/** `2026-10-17` as "Today", "Yesterday", "Tomorrow" or "17 Oct", with the year if it is another one. */
export function shortDay(day: string, today = isoDay()): string {
  if (day === today) return 'Today';
  if (day === dayAfter(today, -1)) return 'Yesterday';
  if (day === dayAfter(today, 1)) return 'Tomorrow';
  const [y, m, d] = day.split('-').map(Number);
  const short = `${d} ${MONTHS[m! - 1]}`;
  return day.slice(0, 4) === today.slice(0, 4) ? short : `${short} ${y}`;
}

/** Digits typed for a date of birth, shown as DD/MM/YYYY while typing. */
export const typedDate = (text: string) =>
  [
    text.replace(/\D/g, '').slice(0, 2),
    text.replace(/\D/g, '').slice(2, 4),
    text.replace(/\D/g, '').slice(4, 8),
  ]
    .filter(Boolean)
    .join('/');

/** `24/12/1999` as `1999-12-24`; anything unfinished is returned as typed for the server to refuse. */
export const toIsoDate = (typed: string) =>
  typed.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$3-$2-$1');

/** False for days no calendar has, such as `01/44/2007` or 30 February. */
export const isRealDay = (typed: string) => {
  const day = toIsoDate(typed);
  return /^\d{4}-/.test(day) && dayAfter(day, 0) === day;
};

/** `12.50000000` as `12.5`. */
export const plainNumber = (decimal: string) =>
  decimal.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');

export const monthsAfter = (day: string, months: number) => {
  const [y = 0, m = 1, d = 1] = day.split('-').map(Number);
  // Day 0 is the last day of the month before, so 31 August and six months is 28 February.
  const last = new Date(y, m + months, 0).getDate();
  return isoDay(new Date(y, m - 1 + months, Math.min(d, last)));
};

/** `₹1,000.00 of ₹4,000.00, 12 days left`, or `Not yet` for a goal that is done or not. */
export function goalText(
  goal: {
    currentLabel: string;
    targetLabel: string;
    daysRemaining: number | null;
    offTrack: boolean;
  },
  unit?: string | null,
) {
  const { currentLabel, targetLabel, daysRemaining: days, offTrack } = goal;
  const far = targetLabel === 'Done' ? currentLabel : `${currentLabel} of ${targetLabel}`;
  const left =
    days === null
      ? ''
      : days < 0
        ? ', past its date'
        : days === 0
          ? ', due today'
          : `, ${days} ${days === 1 ? 'day' : 'days'} left`;
  return `${far}${unit ? ` ${unit}` : ''}${left}${offTrack && (days ?? 0) > 0 ? ', behind' : ''}`;
}

/** What is left of a monthly limit, or how far past it. */
export function budgetText(budget: { limitMinor: string; spentMinor: string; currency: string }) {
  const { currency } = budget;
  const left = BigInt(budget.limitMinor) - BigInt(budget.spentMinor);
  return left < 0n
    ? `Over by ${money(String(-left), currency)}`
    : `${money(String(left), currency)} left of ${money(budget.limitMinor, currency)}`;
}

/** How much of a limit is spent, in whole percent. */
export const spentPercent = (budget: { limitMinor: string; spentMinor: string }) =>
  Number((BigInt(budget.spentMinor) * 100n) / BigInt(budget.limitMinor));

/** All budgets in one line. */
export function budgetsText(budgets?: { limitMinor: string; spentMinor: string }[]) {
  if (!budgets?.length) return 'Set a monthly limit for food, fuel, anything';
  const over = budgets.filter((b) => BigInt(b.spentMinor) > BigInt(b.limitMinor)).length;
  if (over) return `${over} over the limit this month`;
  return budgets.length === 1 ? 'Within its limit' : `All ${budgets.length} within their limits`;
}

/** The next bill in one line. */
export const billsText = (bills?: { name: string; due: string }[]) =>
  bills?.[0]
    ? `${bills[0].name}: ${bills[0].due.toLowerCase()}`
    : 'Rent, phone, Netflix: see what is due next';

/** Open sums between friends in one line. */
export function friendsText(
  { people, owedMinor, owingMinor }: { people: number; owedMinor: string; owingMinor: string },
  currency: string,
) {
  const parts = [
    BigInt(owedMinor) > 0n &&
      `${people === 1 ? 'A friend owes' : 'Friends owe'} you ${money(owedMinor, currency)}`,
    BigInt(owingMinor) > 0n && `you owe ${money(owingMinor, currency)}`,
  ].filter((part) => !!part);
  const text = parts.join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** A note in a list: its title, or its first line when it has none, then what follows. */
export function noteLines({ title, body }: { title: string | null; body: string }) {
  const lines = body.split('\n').flatMap((line) => line.trim() || []);
  const cut = (text = '') => (text.length > 80 ? `${text.slice(0, 79).trimEnd()}…` : text);
  return title
    ? { title, detail: cut(lines[0]) }
    : { title: cut(lines[0]) || 'Handwritten page', detail: cut(lines[1]) };
}

import { formatMoney, type Currency } from '@nestedflow/domain/money';

export const money = (minor: string, currency: string, signDisplay?: 'always') =>
  formatMoney(BigInt(minor), currency as Currency, signDisplay ? { signDisplay } : {});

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

import { exponentOf, formatMoney, parseAmount, type Currency } from '../money';

/**
 * The big number on Today. Once today's share is spent it is what each day
 * after gets: a bare "₹0" reads as having no money at all.
 */
export const todayFigure = (ahead: { leftTodayMinor: bigint; tomorrowMinor: bigint }) =>
  ahead.leftTodayMinor > 0n || ahead.tomorrowMinor <= 0n
    ? { minor: ahead.leftTodayMinor, label: 'left today' }
    : { minor: ahead.tomorrowMinor, label: 'a day from tomorrow' };

/** The line under "left today", in the same words on the website and the phone. */
export function leftText(
  ahead: {
    leftTodayMinor: bigint;
    tomorrowMinor: bigint;
    billsMinor: bigint;
    until: string;
    payday: number | null;
    payer: string | null;
  },
  currency: Currency,
  today: string,
): string {
  const days = Math.round((Date.parse(ahead.until) - Date.parse(today)) / 86_400_000);
  const end =
    ahead.payday || ahead.payer
      ? `${days} ${days === 1 ? 'day' : 'days'} to payday.`
      : 'Counted for the next 30 days.';
  const bills =
    ahead.billsMinor > 0n ? ` ${roughly(ahead.billsMinor, currency)} kept for bills.` : '';
  if (ahead.leftTodayMinor > 0n) return end + bills;
  return ahead.tomorrowMinor > 0n
    ? `You have spent today's part. ${end}${bills}`
    : `Your bills need all of it. ${end}`;
}

export type Room = {
  /** What is left once the bills until then are kept aside. */
  freeMinor: bigint;
  /** Days that has to last: at least 1. */
  days: number;
  /** What they spend on an ordinary day, or null before there is enough to tell. */
  usualPerDayMinor: bigint | null;
  /** What is left of today's share, when that is known. */
  leftTodayMinor?: bigint;
};

export type Answer = {
  verdict: 'yes' | 'tight' | 'no';
  /** Left after buying it. Below zero, it is how much is missing. */
  leftMinor: bigint;
  /** What that comes to a day. */
  perDayMinor: bigint;
};

/**
 * Whether a price fits: no when it eats into the bills, tight when the days
 * after it would have less than an ordinary day takes, yes otherwise. Before
 * the ordinary day is known, half of what is free is the line, and `leanMinor`
 * is the least a day can take.
 */
export function canBuy(
  priceMinor: bigint,
  { freeMinor, days, usualPerDayMinor }: Room,
  leanMinor = 0n,
): Answer {
  const leftMinor = freeMinor - priceMinor;
  const perDayMinor = leftMinor > 0n ? leftMinor / BigInt(days) : 0n;
  if (leftMinor < 0n) return { verdict: 'no', leftMinor, perDayMinor };
  const tight =
    usualPerDayMinor === null
      ? leftMinor < priceMinor || perDayMinor < leanMinor
      : perDayMinor < usualPerDayMinor;
  return { verdict: tight ? 'tight' : 'yes', leftMinor, perDayMinor };
}

/** What was typed as minor units: null while it is empty or not a number yet. */
export function typedAmount(text: string, currency: Currency): bigint | null {
  try {
    const value = parseAmount(text, currency);
    return value < 0n ? null : value;
  } catch {
    return null;
  }
}

/** `₹1,240`: whole rupees, as an estimate of a day should not look exact to the paisa. */
export function roughly(minor: bigint, currency: Currency): string {
  const unit = 10n ** BigInt(exponentOf(currency));
  const whole = minor >= unit || minor <= -unit ? minor - (minor % unit) : minor;
  return formatMoney(whole, currency).replace(/\.00$/, '');
}

/** Food and a bus fare. shortcut: rupees only, add others when people use them. */
const LEAN: Partial<Record<Currency, bigint>> = { INR: 200_00n };

const TITLE = { yes: 'Yes, you can.', tight: 'You can, but it gets tight.', no: 'Not now.' };

/** The answer in words. `usual` is what they often pay for, to say the price in. */
export function buyAdvice(
  priceMinor: bigint,
  room: Room,
  currency: Currency,
  usual?: { name: string; averageMinor: bigint } | null,
): Answer & { title: string; text: string; same: string | null } {
  const answer = canBuy(priceMinor, room, LEAN[currency]);
  const perDay = `${roughly(answer.perDayMinor, currency)} a day`;
  const days = room.days === 1 ? '1 day' : `${room.days} days`;
  const normal =
    room.usualPerDayMinor === null
      ? ''
      : ` A normal day costs you ${roughly(room.usualPerDayMinor, currency)}.`;
  const text =
    answer.verdict === 'no'
      ? room.freeMinor <= 0n
        ? 'What you have is already spoken for.'
        : `You would be ${roughly(-answer.leftMinor, currency)} short.`
      : `You would have ${perDay} left for ${days}.${normal}${
          room.leftTodayMinor === 0n
            ? " You have spent today's part, so this comes out of those days."
            : ''
        }`;
  const times = usual && usual.averageMinor > 0n ? priceMinor / usual.averageMinor : 0n;
  return {
    ...answer,
    title: TITLE[answer.verdict],
    text,
    same: times >= 2n ? `That is about ${times} of your ${usual!.name} payments.` : null,
  };
}

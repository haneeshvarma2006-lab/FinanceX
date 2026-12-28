import { formatMoney, type Currency } from '../money';

/** A month of someone's own records, as the server counts them. Money is in minor units. */
export type StoryFacts = {
  /** `2026-12` */
  month: string;
  currency: string;
  spentMinor: string;
  previousSpentMinor: string;
  payments: number;
  top: { name: string; count: number; spentMinor: string } | null;
  biggestDay: { day: string; spentMinor: string } | null;
  /** Days with nothing spent, counted from the month's first payment. */
  quietDays: number;
  tasksDone: number;
  bestHabit: { name: string; done: number } | null;
  trading: { currency: string; closed: number; wins: number; netPnlMinor: string } | null;
};

export type Slide = {
  key: 'open' | 'spent' | 'top' | 'day' | 'quiet' | 'tasks' | 'habit' | 'trading' | 'end';
  small: string;
  big: string;
  after: string;
};

/** What each screen is painted in. White reads at 4.5 to 1 or better on all of them. */
export const STORY_PAINT: Record<Slide['key'], string> = {
  open: '#1045d9',
  spent: '#0b1f66',
  top: '#a8321c',
  day: '#7a2a8c',
  quiet: '#0b6b5e',
  tasks: '#1e6b2e',
  habit: '#a3154a',
  trading: '#22304f',
  end: '#1045d9',
};

const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' ',
  );
export const monthName = (month: string) => MONTHS[Number(month.slice(5, 7)) - 1]!;
const times = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The month as a handful of screens to tap through. Only what there is a record of gets one. */
export function storyOf(facts: StoryFacts): Slide[] {
  const { month, top, biggestDay, bestHabit, trading } = facts;
  const name = monthName(month);
  const money = (minor: string, currency = facts.currency, signDisplay?: 'always') =>
    formatMoney(BigInt(minor), currency as Currency, signDisplay && { signDisplay }).replace(
      /\.00$/,
      '',
    );
  const spent = BigInt(facts.spentMinor);
  const before = BigInt(facts.previousSpentMinor);
  const slides: (Slide | false | null)[] = [
    spent > 0n && {
      key: 'spent',
      small: 'You spent',
      big: money(facts.spentMinor),
      after:
        before === 0n
          ? `across ${times(facts.payments, 'payment')}`
          : before > spent
            ? `${money(String(before - spent))} less than the whole month before`
            : before < spent
              ? `${money(String(spent - before))} more than the month before`
              : 'exactly as much as the month before',
    },
    top && {
      key: 'top',
      small: 'Your number one',
      big: top.name,
      after: `${times(top.count, 'payment')}, ${money(top.spentMinor)}`,
    },
    biggestDay && {
      key: 'day',
      small: 'Your biggest day',
      big: `${Number(biggestDay.day.slice(8))} ${name}`,
      after: `${money(biggestDay.spentMinor)} in one day`,
    },
    facts.quietDays > 0 && {
      key: 'quiet',
      small: 'You spent nothing on',
      big: times(facts.quietDays, 'day'),
      after: facts.quietDays >= 7 ? 'That takes some doing.' : 'Every one of them counts.',
    },
    facts.tasksDone > 0 && {
      key: 'tasks',
      small: 'You finished',
      big: times(facts.tasksDone, 'task'),
      after: 'Off your list and out of your head.',
    },
    bestHabit && {
      key: 'habit',
      small: 'Your steadiest habit',
      big: bestHabit.name,
      after: `kept on ${times(bestHabit.done, 'day')}`,
    },
    trading && {
      key: 'trading',
      small: `You closed ${times(trading.closed, 'trade')}`,
      big: money(trading.netPnlMinor, trading.currency, 'always'),
      after: `${trading.wins} of ${trading.closed} made money`,
    },
  ];
  const told = slides.filter((slide) => !!slide);
  if (told.length === 0) return [];
  return [
    { key: 'open', small: 'Your month', big: name, after: 'Tap to see how it went.' },
    ...told,
    { key: 'end', small: 'That was your', big: name, after: 'A new page starts on the 1st.' },
  ];
}

/** What is sent to friends: counts and names of places, never an amount of money. */
export function storyShare(facts: StoryFacts, site: string): string {
  const lines = [
    facts.top && `Most visited: ${facts.top.name}, ${times(facts.top.count, 'time')}`,
    facts.quietDays > 0 && `Spent nothing on ${times(facts.quietDays, 'day')}`,
    facts.tasksDone > 0 && `${times(facts.tasksDone, 'task')} done`,
    facts.bestHabit && `${facts.bestHabit.name}: ${times(facts.bestHabit.done, 'day')}`,
  ].filter((line) => !!line);
  return [`My ${monthName(facts.month)}`, ...lines, `See yours: ${site}`].join('\n');
}

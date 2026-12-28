import { formatMoney, type Currency } from '../money';

const wordsOf = (name: string): string[] => name.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/**
 * Whether the name a person typed ("Meera", "Meera Rao") can be the name a
 * bank printed ("MEERA RAO", "MEERA R"). The first name has to be there in
 * full; the others may be cut to an initial by the bank.
 */
export function samePerson(typed: string, printed: string): boolean {
  const [first, ...others] = wordsOf(typed);
  const there = wordsOf(printed);
  return (
    first !== undefined &&
    first.length > 1 &&
    there.includes(first) &&
    others.every((word) => there.some((other) => word.startsWith(other) || other.startsWith(word)))
  );
}

export type Owed = {
  id: string;
  person: string;
  /** Above zero they owe you, below zero you owe them. */
  amountMinor: bigint;
  currency: string;
  createdOn: string;
};

/**
 * What a payment settles: one thing of exactly that amount, or everything
 * that person owes when it comes to exactly that. Nothing when two people
 * could be the one who paid: a wrong tick is worse than none.
 */
export function settledBy(
  payment: { name: string; amountMinor: bigint; currency: string; day: string },
  open: readonly Owed[],
): Owed[] {
  const byPerson = new Map<string, Owed[]>();
  for (const owed of open) {
    if (
      owed.currency !== payment.currency ||
      owed.amountMinor > 0n !== payment.amountMinor > 0n ||
      owed.createdOn > payment.day ||
      !samePerson(owed.person, payment.name)
    )
      continue;
    const key = wordsOf(owed.person).join(' ');
    byPerson.set(key, [...(byPerson.get(key) ?? []), owed]);
  }
  const matches = [...byPerson.values()].flatMap((theirs) => {
    const one = theirs.find((o) => o.amountMinor === payment.amountMinor);
    if (one) return [[one]];
    return theirs.reduce((sum, o) => sum + o.amountMinor, 0n) === payment.amountMinor
      ? [theirs]
      : [];
  });
  return matches.length === 1 ? matches[0]! : [];
}

/** A friendly nudge to send. Only what it is for, how much, and where it came from. */
export function reminder({
  person,
  totalMinor,
  currency,
  notes,
  link,
}: {
  person: string;
  totalMinor: bigint;
  currency: Currency;
  notes: string[];
  /** The page that shows them what is open (friend_links). */
  link: string;
}): string {
  const amount = formatMoney(totalMinor, currency).replace(/\.00$/, '');
  const what = notes.length > 0 ? ` for ${notes.slice(0, 3).join(', ')}` : '';
  return `Hi ${person.split(' ')[0]}, ${amount}${what} is still open between us. Whenever you can!\n${link}`;
}

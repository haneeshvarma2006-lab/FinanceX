import type { Currency } from '../money/index';
import {
  canonicalKeys,
  cleanNarration,
  looksLikeFriend,
  merchantKey,
  suggestCategory,
} from './categorize';
import {
  foldDrCrColumn,
  guessMapping,
  readRows,
  type ColumnMapping,
  type StatementRow,
} from './statement';

/**
 * What a person checks before a statement is saved, on the website and on the
 * phone alike: which payments the file holds, and where each will be filed.
 */

/** A file's table with its columns understood, or null when it holds no rows. */
export function understandTable(
  raw: { header: readonly string[]; body: readonly string[][] },
  kind: 'csv' | 'pdf',
): { header: string[]; body: string[][]; mapping: ColumnMapping } | null {
  const { header, body } = foldDrCrColumn(raw.header, raw.body);
  if (header.length < 2 || body.length === 0) return null;
  const mapping = guessMapping(header, body);
  // A card statement in one column lists spending as plain positive
  // numbers and marks refunds and payments "Cr": spending is money out.
  if (kind === 'pdf' && mapping.amount !== null) {
    const cells = body.map((r) => (r[mapping.amount!] ?? '').trim()).filter(Boolean);
    const unsigned = cells.every((c) => !/^[-(]|\bdr\b|\(dr\)/i.test(c));
    const noCr = cells.every((c) => !/\bcr\b|\(cr\)/i.test(c));
    if (unsigned && noCr) mapping.invert = true;
  }
  return { header, body, mapping };
}

export type ReviewedPayment = StatementRow & {
  occurredOn: string;
  amountMinor: bigint;
  /** The payee, out of the bank's own line. */
  name: string;
  /** One key per place, across the spellings the bank uses for it. */
  key: string;
  category: string | null;
  source: 'yours' | 'remembered' | 'guess' | null;
};

/**
 * The rows that could be read, each with its payee and category: the choice
 * made just now first, then the one made last time, then a guess.
 */
export function reviewPayments(
  body: readonly string[][],
  mapping: ColumnMapping,
  currency: Currency,
  /** How each place was filed before, by merchant key. */
  known: Readonly<Record<string, string>>,
  /** What was picked on this preview, by the `key` below. */
  chosen: ReadonlyMap<string, string | null>,
): { payments: ReviewedPayment[]; unread: StatementRow[] } {
  const rows = readRows(body, mapping, currency);
  const readable = rows.flatMap((r) =>
    r.error === null
      ? { ...r, occurredOn: r.occurredOn!, amountMinor: r.amountMinor!, name: payee(r.description) }
      : [],
  );
  const canonical = canonicalKeys([
    ...readable.map((r) => merchantKey(r.name)),
    ...Object.keys(known),
  ]);
  const remembered = new Map<string, string>();
  for (const [key, category] of Object.entries(known)) {
    const root = canonical.get(key);
    if (root && !remembered.has(root)) remembered.set(root, category);
  }
  const paidMe = new Set(
    readable.filter((r) => r.amountMinor > 0n).map((r) => merchantKey(r.name)),
  );
  const payments = readable.map((r): ReviewedPayment => {
    const key = canonical.get(merchantKey(r.name)) ?? merchantKey(r.name);
    if (r.amountMinor > 0n) return { ...r, key, category: null, source: null };
    if (chosen.has(key)) return { ...r, key, category: chosen.get(key)!, source: 'yours' };
    const last = remembered.get(key);
    return last
      ? { ...r, key, category: last, source: 'remembered' }
      : {
          ...r,
          key,
          category:
            suggestCategory(r.description, r.amountMinor) ??
            (looksLikeFriend(key, paidMe) ? 'Friends & family' : null),
          source: 'guess',
        };
  });
  return { payments, unread: rows.filter((r) => r.error !== null) };
}

const payee = (narration: string) => cleanNarration(narration) || narration;

/**
 * Every place money went to, unsorted ones first and then the busiest: the
 * quickest way through a long statement is one choice per place.
 */
export function placesIn(payments: readonly ReviewedPayment[]) {
  const places = new Map<
    string,
    Pick<ReviewedPayment, 'key' | 'name' | 'category' | 'source'> & {
      count: number;
      spentMinor: bigint;
    }
  >();
  for (const { key, name, category, source, amountMinor } of payments) {
    if (amountMinor > 0n) continue;
    const place = places.get(key) ?? { key, name, category, source, count: 0, spentMinor: 0n };
    place.count += 1;
    place.spentMinor -= amountMinor;
    // The fullest spelling the bank used this time.
    if (name.length > place.name.length) place.name = name;
    places.set(key, place);
  }
  return [...places.values()].sort(
    (a, b) =>
      Number(a.category !== null) - Number(b.category !== null) ||
      b.count - a.count ||
      (b.spentMinor > a.spentMinor ? 1 : -1),
  );
}

/** The rows as an import is asked for. Unticked ones still go: they hold their place in it. */
export const importRows = (
  payments: readonly ReviewedPayment[],
  selected: (index: number) => boolean,
) =>
  payments.map((r, i) => ({
    occurredOn: r.occurredOn,
    amountMinor: r.amountMinor.toString(),
    description: r.name.slice(0, 240),
    narration: r.description,
    ...(r.category ? { category: r.category } : {}),
    selected: selected(i),
  }));

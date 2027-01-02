/** Words that only ever mean money coming in. */
const MONEY_IN = /^(salary|pension|stipend|wages|refund|cashback|got|received)\b/i;
const AMOUNT =
  /(?:₹|\brs\.?)?\s*(?<![\w.])(\d[\d,]*(?:\.\d{1,2})?)(?![\w.]*\d)\s*(?:\/-|₹|\b(?:rs|rupees)\b\.?)?/gi;

/**
 * A payment typed the way people say it: "chai 20", "20 chai", "auto ₹150".
 * With two numbers the last word wins ("2 chai 40"), or else the first
 * ("500 petrol for 2 days"). Null when it has no amount or no name.
 */
export function readQuick(
  text: string,
): { amount: string; description: string; kind: 'expense' | 'income' } | null {
  const line = text.replace(/\s+/g, ' ').trim();
  const found = [...line.matchAll(AMOUNT)];
  const last = found.at(-1);
  const pick = last && last.index + last[0].length === line.length ? last : found[0];
  if (!pick) return null;
  const amount = pick[1]!.replaceAll(',', '');
  const name = (line.slice(0, pick.index) + ' ' + line.slice(pick.index + pick[0].length))
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-:,]+|[\s\-:,]+$/g, '');
  if (!/[1-9]/.test(amount) || !/\p{L}/u.test(name)) return null;
  return {
    amount,
    description: (name[0]!.toUpperCase() + name.slice(1)).slice(0, 240),
    kind: MONEY_IN.test(name) ? 'income' : 'expense',
  };
}

/** Where a payment goes when nobody says: the bank account, or the first one there is. */
export const usualAccount = <T extends { kind: string }>(accounts: readonly T[]): T | undefined =>
  accounts.find((a) => a.kind === 'bank') ?? accounts[0];

/** The names in "Arjun, Sai and Imran". */
export const namesIn = (text: string): string[] =>
  text
    .split(/[,;&\n]|\band\b/i)
    .map((name) => name.trim())
    .filter(Boolean);

import type { Transaction } from './api';
import { dayAfter } from './format';

const TOP = 4;

/** Where the money went in the last 30 days, or in as many of them as `payments` (newest first) covers. */
export function spending({
  payments,
  hasOlder,
  category,
  currency,
  today,
}: {
  payments: Pick<Transaction, 'kind' | 'occurredOn' | 'currency' | 'categoryId' | 'amountMinor'>[];
  hasOlder: boolean;
  category: Map<string, string>;
  currency: string;
  today: string;
}) {
  const oldest = payments.at(-1)?.occurredOn ?? today;
  const monthAgo = dayAfter(today, -29);
  // The oldest day on the phone may have more payments on the next page, so it is left out.
  const from = hasOlder && oldest >= monthAgo ? dayAfter(oldest, 1) : monthAgo;
  const inDays = payments.filter(
    (p) => p.kind === 'expense' && p.occurredOn >= from && p.occurredOn <= today,
  );

  const sums = new Map<string, bigint>();
  let total = 0n;
  for (const p of inDays) {
    if (p.currency !== currency) continue;
    const name = category.get(p.categoryId ?? '') ?? 'No category';
    const spent = -BigInt(p.amountMinor);
    sums.set(name, (sums.get(name) ?? 0n) + spent);
    total += spent;
  }

  const sorted = [...sums].sort((a, b) => (a[1] < b[1] ? 1 : -1));
  // One left over is shown by its own name.
  const cut = sorted.length > TOP + 1 ? TOP : sorted.length;
  const rest = sorted.slice(cut).reduce((sum, [, spent]) => sum + spent, 0n);
  const rows: [string, bigint][] =
    rest > 0n ? [...sorted.slice(0, cut), ['Everything else', rest]] : sorted;
  /** Whether payments in another currency were left out. */
  const skipped = inDays.some((p) => p.currency !== currency);
  return { from, total, rows, skipped };
}

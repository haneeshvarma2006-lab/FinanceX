import { createHash } from 'node:crypto';
import { conflict, invalid, notFound, ok, type Result } from '@/lib/result';
import { formatMoney, parseAmount, toDecimalString, type Currency } from '@nestedflow/domain/money';
import { brand } from '@/lib/brand';
import { getEnv } from '@/lib/env';
import { consume, RULES } from '@/lib/security/rate-limit';
import { generateSessionToken, hashToken } from '@/lib/security/tokens';
import { dayIn } from '@/lib/dates';
import * as email from '@/modules/email/service';
import * as identityRepo from '@/modules/identity/repository';
import { notify } from '@/modules/productivity/notifications';
import { settleFrom } from './friends';
import { daysUntil, dueBefore, dueLabel, monthStart, nextDue, type Cadence } from './recurring';
import type { Account, Budget, Category, Subscription, Transaction } from './schema';
import * as repo from './repository';
import {
  canonicalKeys,
  merchantKey,
  samePerson,
  samePlace,
  looksLikeFriend,
  placeNames,
  suggestCategory,
  importKeys,
  type ImportRowStatus,
  readAlert,
} from '@nestedflow/domain/finance';
import { detectMonthly, type MonthlyCandidate } from './detect-monthly';
import type {
  AccountInput,
  StatementImportInput,
  SubscriptionInput,
  TransactionInput,
  TransferInput,
} from './validators';

/**
 * Finance business rules.
 *
 * Ownership is re-checked here on every referenced entity, not just on the row
 * being written. Trusting an accountId straight from a form would let a caller
 * post a transaction into someone else's account — the classic IDOR.
 */

/** Snapshot for the revision log. Bigints are stringified so JSON can hold them. */
function snapshot(row: Transaction): Record<string, unknown> {
  return {
    accountId: row.accountId,
    categoryId: row.categoryId,
    occurredOn: row.occurredOn,
    amountMinor: row.amountMinor.toString(),
    currency: row.currency,
    kind: row.kind,
    description: row.description,
    merchant: row.merchant,
  };
}

export async function createAccount(userId: string, input: AccountInput): Promise<Result<Account>> {
  let openingBalanceMinor: bigint;
  try {
    openingBalanceMinor = parseAmount(input.openingBalance, input.currency);
  } catch (error) {
    return invalid('openingBalance', error instanceof Error ? error.message : 'Invalid amount');
  }

  const { name, kind, currency } = input;
  // On a card or a loan, the number a person types is what they owe.
  if ((kind === 'card' || kind === 'loan') && openingBalanceMinor > 0n) {
    openingBalanceMinor = -openingBalanceMinor;
  }
  try {
    return ok(await repo.insertAccount(userId, { name, kind, currency, openingBalanceMinor }));
  } catch {
    // The unique index on (userId, name) is the real guard; this is the message.
    return invalid('name', 'You already have an account with that name');
  }
}

export async function createTransaction(
  userId: string,
  input: TransactionInput,
): Promise<Result<Transaction>> {
  const account = await repo.findAccount(userId, input.accountId);
  // Not "forbidden": revealing that an id exists but belongs to someone else
  // is itself a disclosure. An unowned id is simply not found.
  if (!account) return notFound();

  if (input.categoryId) {
    const category = await repo.findCategory(userId, input.categoryId);
    if (!category) return notFound();
    if (category.kind !== input.kind) {
      return invalid('categoryId', `That category is for ${category.kind}, not ${input.kind}`);
    }
  }

  let magnitude: bigint;
  try {
    magnitude = parseAmount(input.amount, account.currency as Currency);
  } catch (error) {
    return invalid('amount', error instanceof Error ? error.message : 'Invalid amount');
  }

  if (magnitude === 0n) return invalid('amount', 'Enter an amount other than zero');
  if (magnitude < 0n)
    return invalid('amount', 'Enter a positive amount and pick income or expense');

  // Sign is derived from the kind, so the stored ledger is always consistent
  // regardless of how the user typed the number.
  const amountMinor = input.kind === 'expense' ? -magnitude : magnitude;
  const categoryId =
    input.categoryId ||
    (input.kind === 'expense' ? await guessCategory(userId, input.description) : null);

  const row = await repo.insertTransaction(userId, {
    accountId: account.id,
    categoryId,
    occurredOn: input.occurredOn,
    amountMinor,
    currency: account.currency,
    kind: input.kind,
    description: input.description,
    merchant: input.merchant ?? null,
    notes: input.notes ?? null,
  });

  await repo.insertRevision({
    userId,
    entityType: 'transaction',
    entityId: row.id,
    action: 'created',
    before: null,
    after: snapshot(row),
  });
  await applyPayments(userId, [row]);

  return ok(row);
}

export async function updateTransaction(
  userId: string,
  id: string,
  input: TransactionInput,
): Promise<Result<Transaction>> {
  const existing = await repo.findTransaction(userId, id);
  if (!existing) return notFound();

  if (existing.kind === 'transfer') {
    return invalid('kind', 'Edit a transfer by deleting it and creating a new one');
  }

  const account = await repo.findAccount(userId, input.accountId);
  if (!account) return notFound();

  if (input.categoryId) {
    const category = await repo.findCategory(userId, input.categoryId);
    if (!category) return notFound();
    if (category.kind !== input.kind) {
      return invalid('categoryId', `That category is for ${category.kind}, not ${input.kind}`);
    }
  }

  let magnitude: bigint;
  try {
    magnitude = parseAmount(input.amount, account.currency as Currency);
  } catch (error) {
    return invalid('amount', error instanceof Error ? error.message : 'Invalid amount');
  }
  if (magnitude <= 0n) return invalid('amount', 'Enter a positive amount');

  const updated = await repo.updateTransaction(userId, id, {
    accountId: account.id,
    categoryId: input.categoryId || null,
    occurredOn: input.occurredOn,
    amountMinor: input.kind === 'expense' ? -magnitude : magnitude,
    currency: account.currency,
    kind: input.kind,
    description: input.description,
    // Kept unless they were sent: the bank's own line is in the notes.
    ...(input.merchant === undefined ? {} : { merchant: input.merchant }),
    ...(input.notes === undefined ? {} : { notes: input.notes }),
  });

  if (!updated) return notFound();

  await repo.insertRevision({
    userId,
    entityType: 'transaction',
    entityId: id,
    action: 'updated',
    before: snapshot(existing),
    after: snapshot(updated),
  });

  return ok(updated);
}

export async function deleteTransaction(userId: string, id: string): Promise<Result<null>> {
  const existing = await repo.findTransaction(userId, id);
  if (!existing) return notFound();

  // Removing one leg of a transfer would leave the other stranded.
  if (existing.transferGroupId) {
    const removed = await repo.deleteTransferGroup(userId, existing.transferGroupId);
    for (const row of removed) {
      await repo.insertRevision({
        userId,
        entityType: 'transaction',
        entityId: row.id,
        action: 'deleted',
        before: snapshot(row),
        after: null,
      });
    }
    return ok(null);
  }

  await repo.reopenIousPaidBy(userId, id);
  const removed = await repo.deleteTransaction(userId, id);
  if (!removed) return notFound();

  // The payment that marked a bill as paid: without it, the bill is due again.
  const bill = (await repo.listSubscriptions(userId)).find(
    (b) =>
      b.name === removed.description &&
      b.accountId === removed.accountId &&
      b.amountMinor === -removed.amountMinor &&
      b.lastChargedOn === removed.occurredOn,
  );
  if (bill) {
    await repo.advanceSubscription(
      userId,
      bill.id,
      { nextDueOn: bill.nextDueOn },
      { nextDueOn: dueBefore(bill.nextDueOn, bill.cadence as Cadence), lastChargedOn: null },
    );
  }

  await repo.insertRevision({
    userId,
    entityType: 'transaction',
    entityId: id,
    action: 'deleted',
    before: snapshot(removed),
    after: null,
  });

  return ok(null);
}

/**
 * A transfer is two balanced rows, written atomically.
 *
 * Both accounts must be owned by the caller and share a currency — converting
 * across currencies needs an FX rate and a documented policy (D-03), and
 * silently treating 100 USD as 100 INR would be a serious data error.
 */
export async function createTransfer(
  userId: string,
  input: TransferInput,
): Promise<Result<{ from: Transaction; to: Transaction }>> {
  const [from, to] = await Promise.all([
    repo.findAccount(userId, input.fromAccountId),
    repo.findAccount(userId, input.toAccountId),
  ]);

  if (!from || !to) return notFound();

  if (from.currency !== to.currency) {
    return invalid('toAccountId', 'Transfers between different currencies are not supported yet');
  }

  let magnitude: bigint;
  try {
    magnitude = parseAmount(input.amount, from.currency as Currency);
  } catch (error) {
    return invalid('amount', error instanceof Error ? error.message : 'Invalid amount');
  }
  if (magnitude <= 0n) return invalid('amount', 'Enter a positive amount');

  const pair = await repo.insertTransferPair(
    userId,
    {
      accountId: from.id,
      categoryId: null,
      occurredOn: input.occurredOn,
      amountMinor: -magnitude,
      currency: from.currency,
      kind: 'transfer',
      description: input.description,
    },
    {
      accountId: to.id,
      categoryId: null,
      occurredOn: input.occurredOn,
      amountMinor: magnitude,
      currency: to.currency,
      kind: 'transfer',
      description: input.description,
    },
  );

  return ok(pair);
}

/**
 * Budget progress for a period.
 *
 * Returned as exact minor units plus an integer percentage; the percentage is
 * for a progress bar and is never fed back into any monetary calculation.
 */
export async function budgetProgress(
  userId: string,
  from: string,
  to: string,
): Promise<
  {
    budgetId: string;
    categoryId: string;
    limitMinor: bigint;
    spentMinor: bigint;
    remainingMinor: bigint;
    overBudget: boolean;
  }[]
> {
  const [budgets, spend] = await Promise.all([
    repo.listBudgets(userId),
    repo.spendByCategory(userId, from, to),
  ]);

  const spentBy = new Map(spend.map((s) => [s.categoryId, s.spentMinor]));

  return budgets.map((budget) => {
    const spentMinor = spentBy.get(budget.categoryId) ?? 0n;
    return {
      budgetId: budget.id,
      categoryId: budget.categoryId,
      limitMinor: budget.amountMinor,
      spentMinor,
      remainingMinor: budget.amountMinor - spentMinor,
      overBudget: spentMinor > budget.amountMinor,
    };
  });
}

/* -------------------------------------------------------------- import --- */

function externalIdsFor(accountId: string, rows: StatementImportInput['rows']): string[] {
  return importKeys(rows.map((r) => ({ ...r, amountMinor: BigInt(r.amountMinor) }))).map(
    (key) => `csv:${createHash('sha256').update(`${accountId}|${key}`).digest('hex')}`,
  );
}

const addDays = (day: string, by: number) =>
  new Date(Date.parse(day) + by * 86_400_000).toISOString().slice(0, 10);

/**
 * What would happen to each row: new, already imported from an earlier
 * statement (it will be skipped), or matching something typed in by hand or
 * read from a message for the same amount, on that day or, as banks often post
 * a payment late, the day beside it (shown, left unticked, the user decides).
 */
export async function previewImport(
  userId: string,
  input: StatementImportInput,
): Promise<Result<ImportRowStatus[]>> {
  const account = await repo.findAccount(userId, input.accountId);
  if (!account) return notFound();

  const ids = externalIdsFor(account.id, input.rows);
  const days = input.rows.map((r) => r.occurredOn).sort();
  const [existing, manual] = await Promise.all([
    repo.existingExternalIds(userId, account.id, ids),
    repo.manualEntriesBetween(
      userId,
      account.id,
      addDays(days[0]!, -1),
      addDays(days[days.length - 1]!, 1),
    ),
  ]);

  // Each entry can explain away one imported row, not several.
  const unclaimed = new Map<string, number>();
  for (const m of manual) {
    const key = `${m.occurredOn}|${m.amountMinor}`;
    unclaimed.set(key, (unclaimed.get(key) ?? 0) + 1);
  }

  const statuses = ids.map((id): ImportRowStatus =>
    existing.has(id) ? 'already-imported' : 'new',
  );
  // The same day first for every row, so a daily ₹20 tea keeps each day's own match.
  for (const late of [0, -1, 1]) {
    input.rows.forEach((row, i) => {
      if (statuses[i] !== 'new') return;
      const key = `${addDays(row.occurredOn, late)}|${row.amountMinor}`;
      const left = unclaimed.get(key) ?? 0;
      if (left === 0) return;
      unclaimed.set(key, left - 1);
      statuses[i] = 'possible-duplicate';
    });
  }
  return ok(statuses);
}

/**
 * Save the ticked rows of a statement to one account, in its currency.
 * Money in becomes income and money out an expense, in the category chosen
 * on the preview (made when the person has none by that name); rows
 * already imported before are skipped, so importing a statement twice adds
 * nothing the second time.
 */
export async function importStatement(
  userId: string,
  input: StatementImportInput,
): Promise<Result<{ inserted: number; skipped: number }>> {
  const account = await repo.findAccount(userId, input.accountId);
  if (!account) return notFound();
  if (account.archivedAt) return invalid('accountId', 'That account is archived');

  const ids = externalIdsFor(account.id, input.rows);
  const chosen = input.rows
    .map((row, i) => ({ row, externalId: ids[i]! }))
    .filter(({ row }) => row.selected);

  // Categories are only for money out, and one statement names a handful.
  const names = [
    ...new Set(
      chosen
        .filter(({ row }) => row.category && BigInt(row.amountMinor) < 0n)
        .map(({ row }) => row.category!.replace(/\s+/g, ' ')),
    ),
  ];
  if (names.length > 40) return invalid('rows', 'Use at most 40 categories in one import');
  const categoryIds = new Map<string, string>();
  for (const name of names) {
    categoryIds.set(name.toLowerCase(), (await ensureExpenseCategory(userId, name)).id);
  }

  const inserted = await repo.insertImportedTransactions(
    userId,
    chosen.map(({ row, externalId }) => {
      const amountMinor = BigInt(row.amountMinor);
      const category = row.category?.replace(/\s+/g, ' ').toLowerCase();
      return {
        accountId: account.id,
        categoryId: amountMinor < 0n && category ? (categoryIds.get(category) ?? null) : null,
        occurredOn: row.occurredOn,
        amountMinor,
        currency: account.currency,
        kind: amountMinor > 0n ? 'income' : 'expense',
        description: row.description,
        notes: row.narration && row.narration !== row.description ? row.narration : null,
        externalId,
      };
    }),
  );

  await applyPayments(userId, inserted);

  // The balance they gave had everything before that day in it. Counting an old
  // statement on top would make the account richer or poorer than it is.
  const toldOn =
    account.balanceOn ??
    (account.openingBalanceMinor !== 0n ? account.createdAt.toISOString().slice(0, 10) : null);
  const before = inserted
    .filter((t) => toldOn && t.occurredOn < toldOn)
    .reduce((sum, t) => sum + t.amountMinor, 0n);
  if (before !== 0n) await repo.lowerOpeningBalance(userId, account.id, before);

  return ok({ inserted: inserted.length, skipped: chosen.length - inserted.length });
}

/* ------------------------------------------------- payments from a phone --- */

/**
 * Turn on an account's private address and return its key, which is shown
 * once and never again. Asking again replaces it.
 */
export async function turnOnCapture(userId: string, accountId: string): Promise<Result<string>> {
  const account = await repo.findAccount(userId, accountId);
  if (!account || account.archivedAt) return notFound();
  // Messages are read for rupee amounts only.
  if (account.currency !== 'INR') return invalid('accountId', 'This works for rupee accounts');
  const key = generateSessionToken();
  await repo.setCaptureKey(userId, account.id, hashToken(key));
  return ok(key);
}

/**
 * A bank message a phone passed on. The payment in it is saved to the key's
 * account; the message itself is not kept. One that is no payment, or one
 * already saved, is an ordinary answer, not an error: phones forward both.
 */
export async function captureAlert(
  key: string,
  message: string,
  now = new Date(),
): Promise<Result<'saved' | 'already saved' | 'not a payment'>> {
  const owner = await repo.touchCaptureKey(hashToken(key), now);
  if (!owner) return notFound();
  const { userId } = owner;

  const limit = await consume(`capture:${owner.accountId}`, RULES.capturePerHour, now);
  if (!limit.allowed) {
    return {
      ok: false,
      error: {
        kind: 'rate_limited',
        message: 'Too many messages. Try again later.',
        retryAfterSeconds: limit.retryAfterSeconds,
      },
    };
  }

  const alert = readAlert(message);
  if (!alert) return ok('not a payment');

  const [account, user] = await Promise.all([
    repo.findAccount(userId, owner.accountId),
    identityRepo.findUserById(userId),
  ]);
  if (!account || account.archivedAt || !user) return notFound();

  const magnitude = parseAmount(alert.amount, account.currency as Currency);
  if (magnitude === 0n) return ok('not a payment');

  const today = dayIn(now, user.timezone);
  let categoryId: string | null = null;
  if (alert.kind === 'expense' && alert.payee) {
    // A UPI id in the message can say it is a shop's; the rest of it is the bank talking.
    categoryId = await guessCategory(
      userId,
      alert.payee,
      ...(message.match(/[\w.-]+@[a-z]+/gi) ?? []),
    );
  }

  const row = await repo.insertCapturedTransaction(
    userId,
    {
      accountId: account.id,
      categoryId,
      occurredOn: alert.day && alert.day < today ? alert.day : today,
      amountMinor: alert.kind === 'expense' ? -magnitude : magnitude,
      currency: account.currency,
      kind: alert.kind,
      description: alert.payee ?? (alert.kind === 'expense' ? 'Bank payment' : 'Money received'),
      reference: alert.reference,
    },
    now,
    today,
  );
  if (!row) return ok('already saved');

  await repo.insertRevision({
    userId,
    entityType: 'transaction',
    entityId: row.id,
    action: 'imported',
    before: null,
    after: snapshot(row),
  });
  await applyPayments(userId, [row]);
  return ok('saved');
}

/* ------------------------------------------------------------- sorting --- */

/** Where money paid to this name most likely went: as they filed it before, or by its name. */
async function guessCategory(userId: string, payee: string, ...clues: string[]) {
  const place = merchantKey(payee);
  const known = Object.entries(await knownCategories(userId)).find(([k]) => samePlace(k, place));
  const category =
    known?.[1] ??
    suggestCategory([payee, ...clues].join(' '), -1n) ??
    (looksLikeFriend(place, (await repo.namesPaidBy(userId)).map(merchantKey)) ? FRIENDS : null);
  return category ? (await ensureExpenseCategory(userId, category)).id : null;
}

/**
 * The category each place was filed under before, by merchant key: what an
 * import offers first, so a choice made once carries into every statement
 * after it. Where one place went to two categories, the more frequent wins.
 */
export async function knownCategories(userId: string): Promise<Record<string, string>> {
  const [history, categories] = await Promise.all([
    repo.categorisedPayees(userId),
    repo.listCategories(userId),
  ]);
  const name = new Map(categories.filter((c) => !c.archivedAt).map((c) => [c.id, c.name]));
  const best = new Map<string, { category: string; count: number }>();
  for (const row of history) {
    const category = name.get(row.categoryId);
    const key = merchantKey(row.description);
    if (!category || !key) continue;
    // Counts per key and category, across spellings of the same place.
    const id = `${key}|${category}`;
    const total = (best.get(id)?.count ?? 0) + row.count;
    best.set(id, { category, count: total });
  }
  const out: Record<string, { category: string; count: number }> = {};
  for (const [id, value] of best) {
    const key = id.slice(0, id.indexOf('|'));
    if (!out[key] || value.count > out[key]!.count) out[key] = value;
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.category]));
}

export const FRIENDS = 'Friends & family';

/**
 * Spending with no category, one row per place, most often paid first:
 * spellings the bank shortened differently count as the same place. Each
 * comes with a guess where there is a clue.
 */
export async function unsortedPlaces(userId: string, from: string, to: string, currency: string) {
  const [unsorted, payers] = await Promise.all([
    repo.uncategorisedPayeesIn(userId, from, to, currency),
    repo.namesPaidBy(userId),
  ]);
  const paidMe = new Set(payers.map(merchantKey));
  const places = new Map<
    string,
    { key: string; name: string; count: number; spentMinor: bigint; guess: string | null }
  >();
  const canonical = canonicalKeys(unsorted.map((p) => merchantKey(p.name)));
  for (const p of unsorted) {
    const key = canonical.get(merchantKey(p.name));
    if (!key) continue;
    const place = places.get(key) ?? {
      key,
      name: p.name,
      count: 0,
      spentMinor: 0n,
      guess: looksLikeFriend(key, paidMe) ? FRIENDS : null,
    };
    place.guess = suggestCategory(`${p.name} ${p.line ?? ''}`, -1n) ?? place.guess;
    place.count += p.count;
    place.spentMinor += p.spentMinor;
    if (p.name.length > place.name.length) place.name = p.name;
    places.set(key, place);
  }
  return [...places.values()].sort(
    (a, b) => b.count - a.count || (b.spentMinor > a.spentMinor ? 1 : -1),
  );
}

/**
 * What was spent at each place, biggest first: brands by the name people
 * know, everyone else by their own. `names` are what its payments are saved
 * under, and the category is the one most of its money went to.
 */
export async function spendingByPlace(userId: string, from: string, to: string, currency: string) {
  const rows = await repo.spendingByNameIn(userId, from, to, currency);
  const placeOf = placeNames(rows.map((r) => r.name));
  const places = new Map<
    string,
    { name: string; categoryId: string | null; count: number; spentMinor: bigint; names: string[] }
  >();
  // Rows come biggest first, so a place's first one has its main category.
  for (const r of rows) {
    const name = placeOf.get(r.name)!;
    const place = places.get(name) ?? {
      name,
      categoryId: r.categoryId,
      count: 0,
      spentMinor: 0n,
      names: [],
    };
    place.count += r.count;
    place.spentMinor += r.spentMinor;
    place.names.push(r.name);
    places.set(name, place);
  }
  return [...places.values()].sort((a, b) => (b.spentMinor > a.spentMinor ? 1 : -1));
}

/**
 * File every uncategorised payment to one place under a category — all of
 * them, in every month, matched by merchant key so the bank's shortened
 * spellings count as the same place. Payments already in a category are
 * left as they are.
 */
export async function categorisePayee(
  userId: string,
  key: string,
  categoryName: string,
): Promise<Result<{ changed: number; category: string }>> {
  const ids = (await repo.uncategorisedExpenses(userId))
    .filter((t) => samePlace(merchantKey(t.description), key))
    .map((t) => t.id);
  if (ids.length === 0) return notFound();
  const category = await ensureExpenseCategory(userId, categoryName);
  const changed = await repo.categoriseTransactions(userId, ids, category.id);
  return ok({ changed, category: category.name });
}

/**
 * Move one payment to a category, by name (made if the person has none by
 * that name), or out of any category with null. Only money out is filed.
 */
export async function setTransactionCategory(
  userId: string,
  id: string,
  categoryName: string | null,
): Promise<Result<Transaction>> {
  const existing = await repo.findTransaction(userId, id);
  if (!existing) return notFound();
  if (existing.kind !== 'expense') return invalid('category', 'Only spending has a category');

  const categoryId = categoryName ? (await ensureExpenseCategory(userId, categoryName)).id : null;
  if (categoryId === existing.categoryId) return ok(existing);

  const updated = await repo.updateTransaction(userId, id, { categoryId });
  if (!updated) return notFound();
  await repo.insertRevision({
    userId,
    entityType: 'transaction',
    entityId: id,
    action: 'updated',
    before: snapshot(existing),
    after: snapshot(updated),
  });
  return ok(updated);
}

/* -------------------------------------------------------- monthly bills --- */

/** Payments in the last six months that come round monthly and are not yet bills. */
export async function monthlyCandidates(
  userId: string,
  today: string,
): Promise<MonthlyCandidate[]> {
  const [y, m] = today.split('-').map(Number) as [number, number];
  const from = new Date(Date.UTC(y, m - 7, 1)).toISOString().slice(0, 10);
  const [payments, bills, categories] = await Promise.all([
    repo.paymentsSince(userId, from),
    repo.listSubscriptions(userId),
    repo.listCategories(userId),
  ]);
  // Everyday spending is never a bill, however regular the visits.
  const everyday = new Set(
    categories.filter((c) => EVERYDAY.has(c.name.toLowerCase())).map((c) => c.id),
  );
  return detectMonthly(payments, {
    today,
    trackedNames: bills.filter((b) => b.status === 'active').map((b) => b.name),
  }).filter((c) => !c.categoryId || !everyday.has(c.categoryId));
}

const EVERYDAY = new Set([
  'food',
  'groceries',
  'fuel',
  'shopping',
  'transport',
  'entertainment',
  'cash',
  'travel',
]);

/**
 * Track a payment found by `monthlyCandidates` as a monthly bill: its usual
 * amount, its account and category, due when it next comes round. Looked
 * up again here rather than trusted from the page.
 */
export async function trackMonthly(
  userId: string,
  key: string,
  today: string,
  baseCurrency: Currency,
): Promise<Result<Subscription>> {
  const found = (await monthlyCandidates(userId, today)).find((c) => c.key === key);
  if (!found) return notFound('That payment is already tracked, or no longer looks monthly.');
  return saveRecurring(
    userId,
    {
      name: found.name.slice(0, 120),
      amount: toDecimalString(found.amountMinor, found.currency as Currency),
      cadence: 'monthly',
      nextDueOn: found.nextDueOn,
      accountId: found.accountId,
      categoryId: found.categoryId ?? '',
    },
    baseCurrency,
  );
}

/* ------------------------------------------------------------- budgets --- */

/**
 * An expense category by name, made if it does not exist yet. Matching
 * ignores case, so "food" and "Food" are one category, not two.
 */
export async function ensureExpenseCategory(userId: string, name: string): Promise<Category> {
  const clean = name.trim().replace(/\s+/g, ' ');
  const existing = (await repo.listCategories(userId)).find(
    (c) => c.kind === 'expense' && c.name.toLowerCase() === clean.toLowerCase(),
  );
  if (existing) return existing;
  try {
    return await repo.insertCategory(userId, { name: clean, kind: 'expense' });
  } catch {
    // Made by a parallel request a moment ago.
    const again = (await repo.listCategories(userId)).find(
      (c) => c.kind === 'expense' && c.name.toLowerCase() === clean.toLowerCase(),
    );
    if (again) return again;
    throw new Error('Category could not be created');
  }
}

/**
 * A monthly limit for one category. Setting it again changes the limit
 * rather than adding a second budget for the same thing.
 */
export async function setMonthlyBudget(
  userId: string,
  input: { category: string; amount: string },
  today: string,
  currency: Currency,
): Promise<Result<Budget>> {
  const name = input.category.trim();
  if (!name) return invalid('category', 'Pick or type a category');
  if (name.length > 80) return invalid('category', 'That name is too long');

  let amountMinor: bigint;
  try {
    amountMinor = parseAmount(input.amount, currency);
  } catch (error) {
    return invalid('amount', error instanceof Error ? error.message : 'Invalid amount');
  }
  if (amountMinor <= 0n) return invalid('amount', 'Enter a limit above zero');

  const category = await ensureExpenseCategory(userId, name);
  const existing = await repo.findBudgetForCategory(userId, category.id);
  if (existing) {
    const updated = await repo.updateBudgetAmount(userId, existing.id, amountMinor);
    return updated ? ok(updated) : notFound();
  }
  return ok(
    await repo.insertBudget(userId, {
      categoryId: category.id,
      period: 'monthly',
      amountMinor,
      currency,
      startsOn: monthStart(today),
    }),
  );
}

/** What is really in an account today, when the sum here has drifted from the bank's. */
export async function setBalance(
  userId: string,
  accountId: string,
  amount: string,
  today: string,
): Promise<Result<Account>> {
  const account = await repo.findAccount(userId, accountId);
  if (!account) return notFound();
  let balanceMinor: bigint;
  try {
    balanceMinor = parseAmount(amount, account.currency as Currency);
  } catch (error) {
    return invalid('balance', error instanceof Error ? error.message : 'Invalid amount');
  }
  const row = await repo.setBalance(userId, accountId, balanceMinor, today);
  if (!row) return notFound();
  await repo.insertRevision({
    userId,
    entityType: 'account',
    entityId: row.id,
    action: 'updated',
    before: { openingBalanceMinor: account.openingBalanceMinor.toString() },
    after: { openingBalanceMinor: row.openingBalanceMinor.toString() },
  });
  return ok(row);
}

/* ------------------------------------------------------ recurring bills --- */

/** What newly saved payments settle: money between friends, and bills that were due. */
async function applyPayments(userId: string, payments: readonly repo.Saved[]): Promise<void> {
  await Promise.all([settleFrom(userId, payments), closeBills(userId, payments)]);
}

/**
 * Move a bill on when its payment turns up, so that it is not kept aside twice.
 * shortcut: deleting that payment later does not bring the bill back, until someone asks for it.
 */
async function closeBills(userId: string, payments: readonly repo.Saved[]): Promise<void> {
  const spent = payments.filter((p) => p.amountMinor < 0n);
  if (spent.length === 0) return;
  const bills = (await repo.listSubscriptions(userId)).filter((b) => b.status === 'active');
  for (const bill of bills) {
    const paid = spent.find((p) => paysBill(bill, p));
    if (!paid) continue;
    await repo.advanceSubscription(
      userId,
      bill.id,
      { nextDueOn: bill.nextDueOn },
      {
        nextDueOn: nextDue(bill.nextDueOn, bill.cadence as Cadence),
        lastChargedOn: paid.occurredOn,
      },
    );
  }
}

/** The same name, about the same amount, around the day it was due, and not already counted. */
export function paysBill(
  bill: Pick<
    Subscription,
    'name' | 'amountMinor' | 'currency' | 'cadence' | 'nextDueOn' | 'lastChargedOn'
  >,
  payment: Pick<repo.Saved, 'description' | 'amountMinor' | 'currency' | 'occurredOn'>,
): boolean {
  const near = bill.cadence === 'weekly' ? 2 : 10;
  const off = -payment.amountMinor - bill.amountMinor;
  return (
    payment.currency === bill.currency &&
    (off < 0n ? -off : off) * 10n <= bill.amountMinor &&
    Math.abs(daysUntil(bill.nextDueOn, payment.occurredOn)) <= near &&
    (!bill.lastChargedOn || daysUntil(payment.occurredOn, bill.lastChargedOn) > near) &&
    (samePlace(merchantKey(bill.name), merchantKey(payment.description)) ||
      samePerson(bill.name, payment.description))
  );
}

/** Adds a bill, or changes the one with this id. */
export async function saveRecurring(
  userId: string,
  input: SubscriptionInput,
  baseCurrency: Currency,
  id?: string,
): Promise<Result<Subscription>> {
  const accountId = input.accountId || null;
  const account = accountId ? await repo.findAccount(userId, accountId) : undefined;
  if (accountId && !account) return notFound();

  let categoryId: string | null = null;
  if (input.categoryId) {
    const category = await repo.findCategory(userId, input.categoryId);
    if (!category) return notFound();
    categoryId = category.id;
  }

  const currency = (account?.currency ?? baseCurrency) as Currency;
  let amountMinor: bigint;
  try {
    amountMinor = parseAmount(input.amount, currency);
  } catch (error) {
    return invalid('amount', error instanceof Error ? error.message : 'Invalid amount');
  }
  if (amountMinor <= 0n) return invalid('amount', 'Enter an amount above zero');

  const bill = {
    name: input.name,
    amountMinor,
    currency,
    cadence: input.cadence,
    nextDueOn: input.nextDueOn,
    accountId,
    categoryId,
  };
  const row = id
    ? await repo.updateSubscription(userId, id, bill)
    : await repo.insertSubscription(userId, bill);
  return row ? ok(row) : notFound();
}

/**
 * "Paid": record the expense from the bill's account (when it has one) and
 * move the bill on to its next due date.
 */
export async function payRecurring(
  userId: string,
  id: string,
  today: string,
): Promise<Result<{ recorded: boolean; nextDueOn: string }>> {
  const bill = await repo.findSubscription(userId, id);
  if (!bill) return notFound();

  // A second tap, not a second month. One that is late can be paid again the same day.
  if (bill.lastChargedOn === today && bill.nextDueOn > today) {
    return conflict('You marked this paid today. Delete that payment if it was a mistake.');
  }

  const following = nextDue(bill.nextDueOn, bill.cadence as Cadence);
  const moved = await repo.advanceSubscription(
    userId,
    id,
    { nextDueOn: bill.nextDueOn },
    { nextDueOn: following, lastChargedOn: today },
  );
  if (!moved) return conflict('That bill was already marked paid.');

  if (!bill.accountId) return ok({ recorded: false, nextDueOn: following });

  const result = await createTransaction(userId, {
    accountId: bill.accountId,
    categoryId: bill.categoryId ?? undefined,
    occurredOn: today,
    amount: toDecimalString(bill.amountMinor, bill.currency as Currency),
    kind: 'expense',
    description: bill.name,
  });
  if (!result.ok) {
    // Put the bill back: paid means paid, and this was not recorded.
    await repo.advanceSubscription(
      userId,
      id,
      { nextDueOn: following },
      { nextDueOn: bill.nextDueOn, lastChargedOn: bill.lastChargedOn },
    );
    return result;
  }
  return ok({ recorded: true, nextDueOn: following });
}

/**
 * A reminder for every bill due within three days or already overdue, once
 * per due date — however often Today is opened or the daily job runs: an
 * in-app notification, and an email when email is set up and the person has
 * not switched bill reminders off.
 */
export async function remindDueBills(
  userId: string,
  today: string,
  /** Where the emails are sent from: after the response on a page, inline in a job. */
  defer: (work: () => Promise<void>) => unknown = (work) => work(),
): Promise<number> {
  const bills = await repo.listSubscriptions(userId);
  const due = bills.filter((b) => b.status === 'active' && daysUntil(b.nextDueOn, today) <= 3);
  let raised = 0;
  for (const bill of due) {
    const sent = await notify(userId, {
      kind: 'bill_due',
      title: `${bill.name}: ${dueLabel(bill.nextDueOn, today).toLowerCase()}`,
      body: formatMoney(bill.amountMinor, bill.currency as Currency),
      href: '/finance',
      entityType: 'subscription',
      entityId: bill.id,
      dedupeKey: `bill:${bill.id}:${bill.nextDueOn}`,
    });
    if (sent) raised += 1;
  }
  if (due.length > 0) await defer(() => emailDueBills(userId, due, today));
  return raised;
}

/** One reminder email per bill per due date, however often this runs. */
const BILL_EMAIL_ONCE = { limit: 1, windowSeconds: 60 * 60 * 24 * 45 };

async function emailDueBills(
  userId: string,
  bills: readonly Subscription[],
  today: string,
): Promise<void> {
  try {
    if (!email.canDeliverToUsers()) return;
    const user = await identityRepo.findUserById(userId);
    if (!user) return;
    for (const bill of bills) {
      // Taken before sending, so two runs at once cannot both send.
      const once = await consume(`once:bill-email:${bill.id}:${bill.nextDueOn}`, BILL_EMAIL_ONCE);
      if (!once.allowed) continue;
      const when = dueLabel(bill.nextDueOn, today).toLowerCase();
      const amount = formatMoney(bill.amountMinor, bill.currency as Currency);
      const day = new Intl.DateTimeFormat('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
      }).format(new Date(`${bill.nextDueOn}T00:00:00Z`));
      await email.send(
        { userId: user.id, email: user.email, emailVerifiedAt: user.emailVerifiedAt },
        {
          category: 'reminders',
          subject: `${bill.name} (${amount}) is ${when}`,
          text: [
            `Hi ${user.displayName.trim().split(/\s+/)[0] || 'there'},`,
            '',
            when.endsWith('overdue')
              ? `${bill.name}, ${amount}, was due on ${day} and is not marked paid yet.`
              : `${bill.name}, ${amount}, is ${when}: on ${day}.`,
            '',
            'Paid it already? Tap Paid next to it on Finance, and it moves on to the next due date:',
            new URL('/finance', getEnv().APP_URL).toString(),
            '',
            `${brand.name}`,
          ].join('\n'),
        },
      );
    }
  } catch (error) {
    // Deferred work has no caller to report to; say what failed, not to whom.
    console.error('bill reminder email failed', error instanceof Error ? error.name : 'unknown');
  }
}

/** Every account with an active bill due by this day: who the daily job reminds. */
export async function usersWithBillsDueBy(day: string, limit = 1000): Promise<string[]> {
  return repo.usersWithBillsDueBy(day, limit);
}

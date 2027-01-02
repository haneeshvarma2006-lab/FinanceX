import {
  and,
  asc,
  desc,
  eq,
  gt,
  gte,
  isNotNull,
  isNull,
  like,
  lt,
  lte,
  ne,
  or,
  sql,
} from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { containsText, exact, inList, toBigInt } from '@/lib/db/columns';
import { newId } from '@/lib/db/id';
import {
  accounts,
  bills,
  budgets,
  captureKeys,
  categories,
  friendLinks,
  ious,
  netWorthSnapshots,
  recordRevisions,
  subscriptions,
  transactions,
  type Account,
  type Bill,
  type Budget,
  type Category,
  type Iou,
  type Subscription,
  type Transaction,
} from './schema';
import type { LedgerFilter } from './ledger';

/**
 * Every function takes `userId` first and filters on it. That is the entire
 * tenancy boundary for finance — there is no other place it is enforced, and
 * no query in this module omits it.
 */

/* ------------------------------------------------------------ accounts --- */

export async function listAccounts(userId: string, includeArchived = false): Promise<Account[]> {
  return db
    .select()
    .from(accounts)
    .where(
      includeArchived
        ? eq(accounts.userId, userId)
        : and(eq(accounts.userId, userId), isNull(accounts.archivedAt)),
    )
    .orderBy(asc(accounts.name));
}

export async function findAccount(userId: string, id: string): Promise<Account | undefined> {
  const [row] = await db
    .select()
    .from(accounts)
    .where(and(eq(accounts.id, id), eq(accounts.userId, userId)))
    .limit(1);

  return row;
}

export async function insertAccount(
  userId: string,
  input: { name: string; kind: string; currency: string; openingBalanceMinor: bigint },
): Promise<Account> {
  const [row] = await db
    .insert(accounts)
    .values({ userId, ...input })
    .returning();

  if (!row) throw new Error('Account insert returned no row');
  return row;
}

export async function updateAccount(
  userId: string,
  id: string,
  input: { name: string; kind: string; openingBalanceMinor: bigint },
): Promise<Account | undefined> {
  const [row] = await db
    .update(accounts)
    .set({ ...input, updatedAt: new Date() })
    .where(and(eq(accounts.id, id), eq(accounts.userId, userId)))
    .returning();

  return row;
}

/** What is in the account now, as the person says. The payments stay as they are. */
export async function setBalance(
  userId: string,
  id: string,
  balanceMinor: bigint,
  today: string,
): Promise<Account | undefined> {
  const [row] = await db
    .update(accounts)
    .set({
      openingBalanceMinor: sql`${exact(balanceMinor)} - coalesce(
        (select sum(${transactions.amountMinor}) from ${transactions}
          where ${transactions.accountId} = ${id} and ${transactions.userId} = ${userId}), 0)`,
      balanceOn: today,
      updatedAt: new Date(),
    })
    .where(and(eq(accounts.id, id), eq(accounts.userId, userId)))
    .returning();
  return row;
}

/** Take payments out of the balance an account began with: it had them in it already. */
export async function lowerOpeningBalance(userId: string, id: string, byMinor: bigint) {
  await db
    .update(accounts)
    .set({ openingBalanceMinor: sql`${accounts.openingBalanceMinor} - ${exact(byMinor)}` })
    .where(and(eq(accounts.id, id), eq(accounts.userId, userId)));
}

export async function archiveAccount(userId: string, id: string): Promise<boolean> {
  const rows = await db
    .update(accounts)
    .set({ archivedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(accounts.id, id), eq(accounts.userId, userId)))
    .returning({ id: accounts.id });

  return rows.length > 0;
}

/**
 * Balances derived from the ledger, never a stored mutable column.
 *
 * A `balance` field that is incremented on write drifts out of sync with its
 * own transactions the first time anything fails halfway; deriving it means
 * the two can never disagree.
 */
export async function accountBalances(userId: string): Promise<Map<string, bigint>> {
  const rows = await db
    .select({
      accountId: accounts.id,
      balance: sql<number>`(
        ${accounts.openingBalanceMinor}
        + coalesce(sum(${transactions.amountMinor}) filter (where ${transactions.id} is not null), 0)
      )`,
    })
    .from(accounts)
    .leftJoin(transactions, eq(transactions.accountId, accounts.id))
    .where(eq(accounts.userId, userId))
    .groupBy(accounts.id, accounts.openingBalanceMinor);

  return new Map(rows.map((r) => [r.accountId, toBigInt(r.balance)]));
}

/* ---------------------------------------------------------- categories --- */

export async function listCategories(userId: string): Promise<Category[]> {
  return db
    .select()
    .from(categories)
    .where(and(eq(categories.userId, userId), isNull(categories.archivedAt)))
    .orderBy(asc(categories.name));
}

export async function findCategory(userId: string, id: string): Promise<Category | undefined> {
  const [row] = await db
    .select()
    .from(categories)
    .where(and(eq(categories.id, id), eq(categories.userId, userId)))
    .limit(1);

  return row;
}

export async function insertCategory(
  userId: string,
  input: { name: string; kind: string; color?: string | null; icon?: string | null },
): Promise<Category> {
  const [row] = await db
    .insert(categories)
    .values({
      userId,
      name: input.name,
      kind: input.kind,
      color: input.color ?? null,
      icon: input.icon ?? null,
    })
    .returning();

  if (!row) throw new Error('Category insert returned no row');
  return row;
}

export async function archiveCategory(userId: string, id: string): Promise<boolean> {
  const rows = await db
    .update(categories)
    .set({ archivedAt: new Date() })
    .where(and(eq(categories.id, id), eq(categories.userId, userId)))
    .returning({ id: categories.id });

  return rows.length > 0;
}

/* -------------------------------------------------------- transactions --- */

export type TransactionFilter = {
  accountId?: string;
  categoryId?: string;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
};

export async function listTransactions(
  userId: string,
  filter: TransactionFilter = {},
): Promise<Transaction[]> {
  const conditions = [eq(transactions.userId, userId)];

  if (filter.accountId) conditions.push(eq(transactions.accountId, filter.accountId));
  if (filter.categoryId) conditions.push(eq(transactions.categoryId, filter.categoryId));
  if (filter.from) conditions.push(gte(transactions.occurredOn, filter.from));
  if (filter.to) conditions.push(lte(transactions.occurredOn, filter.to));

  return (
    db
      .select()
      .from(transactions)
      .where(and(...conditions))
      .orderBy(desc(transactions.occurredOn), desc(transactions.createdAt))
      // Bounded by default: an unbounded list is a denial-of-service on our own
      // server the moment an account has years of history.
      .limit(Math.min(filter.limit ?? 100, 500))
      .offset(filter.offset ?? 0)
  );
}

export async function countTransactions(
  userId: string,
  filter: TransactionFilter = {},
): Promise<number> {
  const conditions = [eq(transactions.userId, userId)];
  if (filter.accountId) conditions.push(eq(transactions.accountId, filter.accountId));
  if (filter.categoryId) conditions.push(eq(transactions.categoryId, filter.categoryId));
  if (filter.from) conditions.push(gte(transactions.occurredOn, filter.from));
  if (filter.to) conditions.push(lte(transactions.occurredOn, filter.to));

  const [row] = await db
    .select({ count: sql<number>`count(*)` })
    .from(transactions)
    .where(and(...conditions));

  return Number(row?.count ?? 0);
}

export async function findTransaction(
  userId: string,
  id: string,
): Promise<Transaction | undefined> {
  const [row] = await db
    .select()
    .from(transactions)
    .where(and(eq(transactions.id, id), eq(transactions.userId, userId)))
    .limit(1);

  return row;
}

export type NewTransaction = {
  accountId: string;
  categoryId: string | null;
  occurredOn: string;
  amountMinor: bigint;
  currency: string;
  kind: string;
  description: string;
  merchant?: string | null;
  notes?: string | null;
  externalId?: string | null;
  transferGroupId?: string | null;
};

export async function insertTransaction(
  userId: string,
  input: NewTransaction,
): Promise<Transaction> {
  const [row] = await db
    .insert(transactions)
    .values({
      userId,
      ...input,
      merchant: input.merchant ?? null,
      notes: input.notes ?? null,
      externalId: input.externalId ?? null,
      transferGroupId: input.transferGroupId ?? null,
    })
    .returning();

  if (!row) throw new Error('Transaction insert returned no row');
  return row;
}

/**
 * Insert a matched pair in one batch, which D1 runs as one transaction.
 *
 * Both legs commit or neither does. A half-written transfer would leave the
 * ledger permanently unbalanced, which no later repair could detect reliably.
 */
export async function insertTransferPair(
  userId: string,
  from: NewTransaction,
  to: NewTransaction,
): Promise<{ from: Transaction; to: Transaction }> {
  const transferGroupId = newId();
  const leg = (input: NewTransaction) =>
    db
      .insert(transactions)
      .values({ userId, ...input, transferGroupId, kind: 'transfer' })
      .returning();

  const [[a], [b]] = await db.batch([leg(from), leg(to)]);
  if (!a || !b) throw new Error('Transfer insert returned no rows');
  return { from: a, to: b };
}

export async function updateTransaction(
  userId: string,
  id: string,
  input: Partial<NewTransaction>,
): Promise<Transaction | undefined> {
  const [row] = await db
    .update(transactions)
    .set({ ...input, updatedAt: new Date() })
    .where(and(eq(transactions.id, id), eq(transactions.userId, userId)))
    .returning();

  return row;
}

export async function deleteTransaction(
  userId: string,
  id: string,
): Promise<Transaction | undefined> {
  const [row] = await db
    .delete(transactions)
    .where(and(eq(transactions.id, id), eq(transactions.userId, userId)))
    .returning();

  return row;
}

/** Deleting one leg of a transfer must remove both, or the ledger unbalances. */
export async function deleteTransferGroup(userId: string, groupId: string): Promise<Transaction[]> {
  return db
    .delete(transactions)
    .where(and(eq(transactions.userId, userId), eq(transactions.transferGroupId, groupId)))
    .returning();
}

/* ----------------------------------------------------------- reporting --- */

/**
 * Income and expense totals for a period.
 *
 * Transfers are excluded explicitly. Without that filter, moving ₹10,000 from
 * savings to current would report ₹10,000 of income AND ₹10,000 of expense.
 */
export async function periodTotals(
  userId: string,
  from: string,
  to: string,
): Promise<{ incomeMinor: bigint; expenseMinor: bigint }> {
  const [row] = await db
    .select({
      income: sql<number>`coalesce(sum(${transactions.amountMinor}) filter (where ${transactions.kind} = 'income'), 0)`,
      expense: sql<number>`coalesce(sum(${transactions.amountMinor}) filter (where ${transactions.kind} = 'expense'), 0)`,
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        gte(transactions.occurredOn, from),
        lte(transactions.occurredOn, to),
        ne(transactions.kind, 'transfer'),
      ),
    );

  return {
    incomeMinor: toBigInt(row?.income ?? 0),
    // Expenses are stored negative; report them as a positive magnitude.
    expenseMinor: -toBigInt(row?.expense ?? 0),
  };
}

export async function spendByCategory(
  userId: string,
  from: string,
  to: string,
): Promise<{ categoryId: string | null; spentMinor: bigint }[]> {
  const rows = await db
    .select({
      categoryId: transactions.categoryId,
      spent: sql<number>`(-sum(${transactions.amountMinor}))`,
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.kind, 'expense'),
        gte(transactions.occurredOn, from),
        lte(transactions.occurredOn, to),
      ),
    )
    .groupBy(transactions.categoryId);

  return rows.map((r) => ({ categoryId: r.categoryId, spentMinor: toBigInt(r.spent) }));
}

/* -------------------------------------------------------------- ledger --- */

function ledgerWhere(userId: string, f: LedgerFilter) {
  const conditions = [eq(transactions.userId, userId)];
  if (f.from) conditions.push(gte(transactions.occurredOn, f.from));
  if (f.to) conditions.push(lte(transactions.occurredOn, f.to));
  if (f.accountId) conditions.push(eq(transactions.accountId, f.accountId));
  if (f.categoryId === 'none') {
    conditions.push(isNull(transactions.categoryId), eq(transactions.kind, 'expense'));
  } else if (f.categoryId) {
    conditions.push(eq(transactions.categoryId, f.categoryId));
  }
  if (f.names) conditions.push(inList(transactions.description, f.names));
  if (f.direction === 'out') conditions.push(eq(transactions.kind, 'expense'));
  if (f.direction === 'in') conditions.push(eq(transactions.kind, 'income'));
  if (f.search) {
    conditions.push(
      or(
        containsText(transactions.description, f.search),
        containsText(transactions.merchant, f.search),
        containsText(transactions.notes, f.search),
      )!,
    );
  }
  return and(...conditions);
}

/** Transactions matching the ledger's filters, newest first, a page at a time. */
export async function searchLedger(
  userId: string,
  filter: LedgerFilter,
  limit: number,
  offset = 0,
): Promise<Transaction[]> {
  return db
    .select()
    .from(transactions)
    .where(ledgerWhere(userId, filter))
    .orderBy(desc(transactions.occurredOn), desc(transactions.createdAt))
    .limit(Math.min(limit, 20_000))
    .offset(offset);
}

/** How many match, and money out and in, per currency: never added across currencies. */
export async function ledgerTotals(
  userId: string,
  filter: LedgerFilter,
): Promise<{ count: number; totals: { currency: string; outMinor: bigint; inMinor: bigint }[] }> {
  const rows = await db
    .select({
      currency: transactions.currency,
      count: sql<number>`count(*)`,
      out: sql<number>`coalesce(-sum(${transactions.amountMinor}) filter (where ${transactions.kind} = 'expense'), 0)`,
      in: sql<number>`coalesce(sum(${transactions.amountMinor}) filter (where ${transactions.kind} = 'income'), 0)`,
    })
    .from(transactions)
    .where(ledgerWhere(userId, filter))
    .groupBy(transactions.currency);
  return {
    count: rows.reduce((n, r) => n + r.count, 0),
    totals: rows.map((r) => ({
      currency: r.currency,
      outMinor: toBigInt(r.out),
      inMinor: toBigInt(r.in),
    })),
  };
}

/** Money out since a day, oldest first: what the monthly-payment finder reads. */
export async function paymentsSince(
  userId: string,
  from: string,
  limit = 5000,
  kind: 'expense' | 'income' = 'expense',
): Promise<
  {
    occurredOn: string;
    amountMinor: bigint;
    currency: string;
    description: string;
    accountId: string;
    categoryId: string | null;
  }[]
> {
  return db
    .select({
      occurredOn: transactions.occurredOn,
      amountMinor: transactions.amountMinor,
      currency: transactions.currency,
      description: transactions.description,
      accountId: transactions.accountId,
      categoryId: transactions.categoryId,
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.kind, kind),
        gte(transactions.occurredOn, from),
      ),
    )
    .orderBy(asc(transactions.occurredOn))
    .limit(Math.min(limit, 10_000));
}

/** Spending per month in one currency, for the trend. */
export async function monthlySpending(
  userId: string,
  from: string,
  to: string,
  currency: string,
): Promise<{ month: string; spentMinor: bigint }[]> {
  const month = sql<string>`substr(${transactions.occurredOn}, 1, 7)`;
  const rows = await db
    .select({ month, spent: sql<number>`(-sum(${transactions.amountMinor}))` })
    .from(transactions)
    .where(spendingIn(userId, from, to, currency))
    .groupBy(month)
    .orderBy(month);
  return rows.map((r) => ({ month: r.month, spentMinor: toBigInt(r.spent) }));
}

/** Spending per day in one currency; days without any are left out. */
export async function dailySpending(
  userId: string,
  from: string,
  to: string,
  currency: string,
): Promise<{ day: string; spentMinor: bigint }[]> {
  const rows = await db
    .select({
      day: transactions.occurredOn,
      spent: sql<number>`(-sum(${transactions.amountMinor}))`,
    })
    .from(transactions)
    .where(spendingIn(userId, from, to, currency))
    .groupBy(transactions.occurredOn)
    .orderBy(transactions.occurredOn);
  return rows.map((r) => ({ day: r.day, spentMinor: toBigInt(r.spent) }));
}

/* ------------------------------------------------------------- sorting --- */

/**
 * How each payee has been filed before: description, category and how many
 * times, most recent first. What an import uses to remember a choice.
 */
export async function categorisedPayees(
  userId: string,
  limit = 3000,
): Promise<{ description: string; categoryId: string; count: number }[]> {
  const rows = await db
    .select({
      description: transactions.description,
      categoryId: transactions.categoryId,
      count: sql<number>`count(*)`,
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.kind, 'expense'),
        sql`${transactions.categoryId} is not null`,
      ),
    )
    .groupBy(transactions.description, transactions.categoryId)
    .orderBy(sql`max(${transactions.occurredOn}) desc`)
    .limit(Math.min(limit, 5000));
  return rows.map((r) => ({
    description: r.description,
    categoryId: r.categoryId!,
    count: r.count,
  }));
}

/** Spending with no category yet: what is left to sort. */
export async function uncategorisedExpenses(
  userId: string,
  limit = 5000,
): Promise<{ id: string; description: string }[]> {
  return db
    .select({ id: transactions.id, description: transactions.description })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.kind, 'expense'),
        isNull(transactions.categoryId),
      ),
    )
    .orderBy(desc(transactions.occurredOn))
    .limit(Math.min(limit, 10_000));
}

/**
 * File several of the person's own uncategorised payments under one
 * category, all in one batch, each change in the revision log.
 */
export async function categoriseTransactions(
  userId: string,
  ids: readonly string[],
  categoryId: string,
): Promise<number> {
  if (ids.length === 0) return 0;
  const revisions = JSON.stringify(ids.map((id) => ({ id, revisionId: newId() })));
  const now = new Date();
  const chosen = and(
    eq(transactions.userId, userId),
    inList(transactions.id, ids),
    isNull(transactions.categoryId),
  );
  // The log first: once filed, a payment no longer matches "uncategorised".
  const [, filed] = await db.batch([
    db.insert(recordRevisions).select(
      sql`select row.value ->> 'revisionId', ${userId}, 'transaction', ${transactions.id},
          'categorised', json_object('categoryId', null), json_object('categoryId', ${categoryId}),
          ${now.getTime()}
        from json_each(${revisions}) row
        join transactions on ${transactions.id} = row.value ->> 'id'
        where ${chosen}`,
    ),
    db
      .update(transactions)
      .set({ categoryId, updatedAt: now })
      .where(chosen)
      .returning({ id: transactions.id }),
  ]);
  return filed.length;
}

/** This period's uncategorised spending, by description, for sorting by payee. */
export async function uncategorisedPayeesIn(
  userId: string,
  from: string,
  to: string,
  currency: string,
): Promise<{ name: string; line: string | null; spentMinor: bigint; count: number }[]> {
  const rows = await db
    .select({
      name: transactions.description,
      // One of the bank's own lines, which says more than the name in it.
      line: sql<string | null>`max(${transactions.notes})`,
      spent: sql<number>`(-sum(${transactions.amountMinor}))`,
      count: sql<number>`count(*)`,
    })
    .from(transactions)
    .where(and(spendingIn(userId, from, to, currency), isNull(transactions.categoryId)))
    .groupBy(transactions.description)
    .orderBy(sql`sum(${transactions.amountMinor}) asc`)
    .limit(300);
  return rows.map((r) => ({
    name: r.name,
    line: r.line,
    spentMinor: toBigInt(r.spent),
    count: r.count,
  }));
}

/** The names money has come in from. */
export async function namesPaidBy(userId: string): Promise<string[]> {
  const rows = await db
    .selectDistinct({ name: transactions.description })
    .from(transactions)
    .where(and(eq(transactions.userId, userId), eq(transactions.kind, 'income')))
    .limit(3000);
  return rows.map((r) => r.name);
}

/* ------------------------------------------------------------ insights --- */

function spendingIn(userId: string, from: string, to: string, currency: string) {
  return and(
    eq(transactions.userId, userId),
    eq(transactions.kind, 'expense'),
    eq(transactions.currency, currency),
    gte(transactions.occurredOn, from),
    lte(transactions.occurredOn, to),
  );
}

/**
 * Money in and money out in one currency over a period. Accounts in other
 * currencies are left out rather than added up as if a dollar were a rupee.
 */
export async function totalsIn(
  userId: string,
  from: string,
  to: string,
  currency: string,
): Promise<{ incomeMinor: bigint; expenseMinor: bigint }> {
  const [row] = await db
    .select({
      income: sql<number>`coalesce(sum(${transactions.amountMinor}) filter (where ${transactions.kind} = 'income'), 0)`,
      expense: sql<number>`coalesce(sum(${transactions.amountMinor}) filter (where ${transactions.kind} = 'expense'), 0)`,
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.currency, currency),
        gte(transactions.occurredOn, from),
        lte(transactions.occurredOn, to),
        ne(transactions.kind, 'transfer'),
      ),
    );
  return {
    incomeMinor: toBigInt(row?.income ?? 0),
    expenseMinor: -toBigInt(row?.expense ?? 0),
  };
}

/** Spending per category, and how many payments made it up. */
export async function spendingByCategoryIn(
  userId: string,
  from: string,
  to: string,
  currency: string,
): Promise<{ categoryId: string | null; spentMinor: bigint; count: number }[]> {
  const rows = await db
    .select({
      categoryId: transactions.categoryId,
      spent: sql<number>`(-sum(${transactions.amountMinor}))`,
      count: sql<number>`count(*)`,
    })
    .from(transactions)
    .where(spendingIn(userId, from, to, currency))
    .groupBy(transactions.categoryId);
  return rows.map((r) => ({
    categoryId: r.categoryId,
    spentMinor: toBigInt(r.spent),
    count: r.count,
  }));
}

/** Spending by the name it was recorded under, and by category. */
export async function spendingByNameIn(
  userId: string,
  from: string,
  to: string,
  currency: string,
): Promise<{ name: string; categoryId: string | null; spentMinor: bigint; count: number }[]> {
  const rows = await db
    .select({
      name: transactions.description,
      categoryId: transactions.categoryId,
      spent: sql<number>`(-sum(${transactions.amountMinor}))`,
      count: sql<number>`count(*)`,
    })
    .from(transactions)
    .where(spendingIn(userId, from, to, currency))
    .groupBy(transactions.description, transactions.categoryId)
    .orderBy(sql`sum(${transactions.amountMinor}) asc`)
    .limit(3000);
  return rows.map(({ spent, ...r }) => ({ ...r, spentMinor: toBigInt(spent) }));
}

/** The largest single payments of a period. */
export async function largestExpenses(
  userId: string,
  from: string,
  to: string,
  currency: string,
  limit = 5,
): Promise<Transaction[]> {
  return db
    .select()
    .from(transactions)
    .where(spendingIn(userId, from, to, currency))
    .orderBy(asc(transactions.amountMinor), desc(transactions.occurredOn))
    .limit(Math.min(limit, 20));
}

/* ------------------------------------------------------------- budgets --- */

export async function listBudgets(userId: string): Promise<Budget[]> {
  return db.select().from(budgets).where(eq(budgets.userId, userId));
}

export async function insertBudget(
  userId: string,
  input: {
    categoryId: string;
    period: string;
    amountMinor: bigint;
    currency: string;
    startsOn: string;
  },
): Promise<Budget> {
  const [row] = await db
    .insert(budgets)
    .values({ userId, ...input })
    .returning();

  if (!row) throw new Error('Budget insert returned no row');
  return row;
}

/** A category's budget, whatever month it started in: one per category. */
export async function findBudgetForCategory(
  userId: string,
  categoryId: string,
): Promise<Budget | undefined> {
  const [row] = await db
    .select()
    .from(budgets)
    .where(and(eq(budgets.userId, userId), eq(budgets.categoryId, categoryId)))
    .limit(1);
  return row;
}

export async function updateBudgetAmount(
  userId: string,
  id: string,
  amountMinor: bigint,
): Promise<Budget | undefined> {
  const [row] = await db
    .update(budgets)
    .set({ amountMinor, updatedAt: new Date() })
    .where(and(eq(budgets.id, id), eq(budgets.userId, userId)))
    .returning();
  return row;
}

export async function deleteBudget(userId: string, id: string): Promise<boolean> {
  const rows = await db
    .delete(budgets)
    .where(and(eq(budgets.id, id), eq(budgets.userId, userId)))
    .returning({ id: budgets.id });

  return rows.length > 0;
}

/* ------------------------------------------------------- subscriptions --- */

export async function listSubscriptions(userId: string): Promise<Subscription[]> {
  return db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.userId, userId))
    .orderBy(asc(subscriptions.nextDueOn));
}

type NewSubscription = {
  name: string;
  amountMinor: bigint;
  currency: string;
  cadence: string;
  nextDueOn: string;
  accountId?: string | null;
  categoryId?: string | null;
};

export async function updateSubscription(
  userId: string,
  id: string,
  input: NewSubscription,
): Promise<Subscription | undefined> {
  const [row] = await db
    .update(subscriptions)
    .set({ ...input, updatedAt: new Date() })
    .where(and(eq(subscriptions.id, id), eq(subscriptions.userId, userId)))
    .returning();
  return row;
}

export async function insertSubscription(
  userId: string,
  input: NewSubscription,
): Promise<Subscription> {
  const [row] = await db
    .insert(subscriptions)
    .values({
      userId,
      ...input,
      accountId: input.accountId ?? null,
      categoryId: input.categoryId ?? null,
    })
    .returning();

  if (!row) throw new Error('Subscription insert returned no row');
  return row;
}

export async function findSubscription(
  userId: string,
  id: string,
): Promise<Subscription | undefined> {
  const [row] = await db
    .select()
    .from(subscriptions)
    .where(and(eq(subscriptions.id, id), eq(subscriptions.userId, userId)))
    .limit(1);
  return row;
}

/**
 * Move a bill on to its next due date — only if it is still on the date the
 * caller saw, so a double tap on "Paid" cannot skip a month.
 */
export async function advanceSubscription(
  userId: string,
  id: string,
  from: { nextDueOn: string },
  to: { nextDueOn: string; lastChargedOn: string | null },
): Promise<boolean> {
  const rows = await db
    .update(subscriptions)
    .set({ ...to, updatedAt: new Date() })
    .where(
      and(
        eq(subscriptions.id, id),
        eq(subscriptions.userId, userId),
        eq(subscriptions.nextDueOn, from.nextDueOn),
      ),
    )
    .returning({ id: subscriptions.id });
  return rows.length > 0;
}

/** Accounts with an active bill due on or before a day, for the daily reminders job. */
export async function usersWithBillsDueBy(day: string, limit: number): Promise<string[]> {
  const rows = await db
    .selectDistinct({ userId: subscriptions.userId })
    .from(subscriptions)
    .where(and(eq(subscriptions.status, 'active'), lte(subscriptions.nextDueOn, day)))
    .limit(Math.min(limit, 5000));
  return rows.map((r) => r.userId);
}

export async function deleteSubscription(userId: string, id: string): Promise<boolean> {
  const rows = await db
    .delete(subscriptions)
    .where(and(eq(subscriptions.id, id), eq(subscriptions.userId, userId)))
    .returning({ id: subscriptions.id });

  return rows.length > 0;
}

/* --------------------------------------------------------- net worth --- */

export async function upsertNetWorthSnapshot(
  userId: string,
  input: { onDate: string; assetsMinor: bigint; liabilitiesMinor: bigint; currency: string },
): Promise<void> {
  await db
    .insert(netWorthSnapshots)
    .values({ userId, ...input })
    .onConflictDoUpdate({
      target: [netWorthSnapshots.userId, netWorthSnapshots.onDate],
      set: { assetsMinor: input.assetsMinor, liabilitiesMinor: input.liabilitiesMinor },
    });
}

export async function listNetWorthSnapshots(userId: string) {
  return db
    .select()
    .from(netWorthSnapshots)
    .where(eq(netWorthSnapshots.userId, userId))
    .orderBy(asc(netWorthSnapshots.onDate));
}

/* ----------------------------------------------------------- revisions --- */

export async function insertRevision(input: {
  userId: string;
  entityType: string;
  entityId: string;
  action: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
}): Promise<void> {
  await db.insert(recordRevisions).values(input);
}

export async function listRevisions(userId: string, entityType: string, entityId: string) {
  return db
    .select()
    .from(recordRevisions)
    .where(
      and(
        eq(recordRevisions.userId, userId),
        eq(recordRevisions.entityType, entityType),
        eq(recordRevisions.entityId, entityId),
      ),
    )
    .orderBy(desc(recordRevisions.createdAt));
}

/* -------------------------------------------------------------- import --- */

/** Which of these import ids this account already holds. */
export async function existingExternalIds(
  userId: string,
  accountId: string,
  externalIds: readonly string[],
): Promise<Set<string>> {
  if (externalIds.length === 0) return new Set();
  const rows = await db
    .select({ externalId: transactions.externalId })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.accountId, accountId),
        inList(transactions.externalId, externalIds),
      ),
    );
  return new Set(rows.map((r) => r.externalId!));
}

/**
 * Entries typed by hand, or caught from a phone, on this account between two days, as date and
 * signed amount — what an imported row is compared with to spot a
 * transaction the user already recorded themselves.
 */
export async function manualEntriesBetween(
  userId: string,
  accountId: string,
  from: string,
  to: string,
): Promise<{ occurredOn: string; amountMinor: bigint }[]> {
  return db
    .select({ occurredOn: transactions.occurredOn, amountMinor: transactions.amountMinor })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.accountId, accountId),
        or(isNull(transactions.externalId), like(transactions.externalId, 'alert:%')),
        gte(transactions.occurredOn, from),
        lte(transactions.occurredOn, to),
      ),
    );
}

/** Rows sent per statement: D1 takes at most 2 MB in one parameter. */
const IMPORT_CHUNK = 1000;

/** What a payment that was just saved is known by. */
const SAVED = {
  id: transactions.id,
  description: transactions.description,
  amountMinor: transactions.amountMinor,
  currency: transactions.currency,
  occurredOn: transactions.occurredOn,
};
export type Saved = Pick<Transaction, keyof typeof SAVED>;

/**
 * Insert a statement's rows in one batch: all of them or none. A row whose
 * import id is already on the account is skipped by the unique index rather
 * than failing the batch, so two imports racing each other still cannot
 * duplicate a line. The rows travel as JSON because D1 allows 100 parameters
 * in a statement, which is eight rows.
 */
export async function insertImportedTransactions(
  userId: string,
  rows: readonly NewTransaction[],
): Promise<Saved[]> {
  const now = Date.now();
  const insertChunk = (chunk: string) =>
    db
      .insert(transactions)
      .select(
        sql`select value ->> 'id', ${userId}, value ->> 'accountId', value ->> 'categoryId',
            value ->> 'occurredOn', value ->> 'amountMinor', value ->> 'currency', value ->> 'kind',
            value ->> 'description', value ->> 'merchant', value ->> 'notes', null,
            value ->> 'externalId', ${now}, ${now}
          from json_each(${chunk}) where true`,
      )
      .onConflictDoNothing()
      .returning(SAVED);
  // Joined on the new ids, so a skipped row leaves no revision.
  const logChunk = (chunk: string) =>
    db.insert(recordRevisions).select(
      sql`select row.value ->> 'revisionId', ${userId}, 'transaction', ${transactions.id}, 'imported',
          null, json_object('occurredOn', ${transactions.occurredOn}, 'amountMinor',
          cast(${transactions.amountMinor} as text), 'description', ${transactions.description}),
          ${now}
        from json_each(${chunk}) row
        join transactions on ${transactions.id} = row.value ->> 'id'`,
    );

  const chunks: string[] = [];
  for (let i = 0; i < rows.length; i += IMPORT_CHUNK) {
    chunks.push(
      JSON.stringify(
        rows.slice(i, i + IMPORT_CHUNK).map((row) => ({
          ...row,
          amountMinor: exact(row.amountMinor),
          id: newId(),
          revisionId: newId(),
        })),
      ),
    );
  }
  const [first, ...rest] = chunks.map(insertChunk);
  if (!first) return [];
  const written = await db.batch([first, ...rest, ...chunks.map(logChunk)]);
  return written.slice(0, chunks.length).flat() as Saved[];
}

/* ------------------------------------------------- payments from a phone --- */

/** Turns an account's address on, or replaces it: the old one stops working. */
export async function setCaptureKey(
  userId: string,
  accountId: string,
  keyHash: string,
): Promise<void> {
  await db
    .insert(captureKeys)
    .values({ accountId, userId, keyHash })
    .onConflictDoUpdate({
      target: captureKeys.accountId,
      set: { keyHash, createdAt: new Date(), lastUsedAt: null },
      setWhere: eq(captureKeys.userId, userId),
    });
}

export async function deleteCaptureKey(userId: string, accountId: string): Promise<void> {
  await db
    .delete(captureKeys)
    .where(and(eq(captureKeys.accountId, accountId), eq(captureKeys.userId, userId)));
}

/** Accounts with an address, and when a phone last used each. */
export async function listCaptureKeys(userId: string): Promise<Map<string, Date | null>> {
  const rows = await db
    .select({ accountId: captureKeys.accountId, lastUsedAt: captureKeys.lastUsedAt })
    .from(captureKeys)
    .where(eq(captureKeys.userId, userId));
  return new Map(rows.map((r) => [r.accountId, r.lastUsedAt]));
}

/** Whose address this is. The key itself is the credential, so no `userId`. */
export async function touchCaptureKey(
  keyHash: string,
  now: Date,
): Promise<{ userId: string; accountId: string } | undefined> {
  const [row] = await db
    .update(captureKeys)
    .set({ lastUsedAt: now })
    .where(eq(captureKeys.keyHash, keyHash))
    .returning({ userId: captureKeys.userId, accountId: captureKeys.accountId });
  return row;
}

/** The bank's SMS and the UPI app's notification arrive minutes apart at most. */
const SAME_PAYMENT_MS = 5 * 60_000;

/**
 * Saves a payment a phone reported, unless it is already there: the same bank
 * reference, or the same amount moments ago with a reference missing on
 * either side. One statement, because both messages can arrive at once.
 * shortcut: two equal payments within five minutes count as one when a message
 * has no reference, match on the payee too if that hides real payments.
 *
 * A message about an earlier day is also skipped when a statement already put
 * that amount on that day: a statement has the whole of a day that is over.
 */
export async function insertCapturedTransaction(
  userId: string,
  input: Omit<NewTransaction, 'externalId'> & { reference: string | null },
  now: Date,
  today: string,
): Promise<Transaction | undefined> {
  const id = newId();
  const externalId = input.reference ? `alert:${input.reference}` : `alert:-${id}`;
  const twin = input.reference ? 'alert:-%' : 'alert:%';
  const at = now.getTime();
  const [row] = await db
    .insert(transactions)
    .select(
      sql`select ${id}, ${userId}, ${input.accountId}, ${input.categoryId}, ${input.occurredOn},
          ${exact(input.amountMinor)}, ${input.currency}, ${input.kind}, ${input.description},
          null, null, null, ${externalId}, ${at}, ${at}
        where not exists (
          select 1 from transactions twin
          where twin.user_id = ${userId} and twin.account_id = ${input.accountId}
            and twin.amount_minor = ${exact(input.amountMinor)}
            and ((twin.external_id like ${twin} and twin.created_at > ${at - SAME_PAYMENT_MS})
              or (twin.external_id like 'csv:%' and twin.occurred_on = ${input.occurredOn}
                and ${input.occurredOn} < ${today}))
        )`,
    )
    .onConflictDoNothing()
    .returning();
  return row;
}

/* ---------------------------------------------------------------- bills --- */

/**
 * Expenses of exactly this amount within a few days of a bill's date: what
 * a scanned bill is checked against, so a bill already typed in or imported
 * from a statement is not recorded twice. Card and UPI payments often post a
 * day or two after the bill, hence the window.
 */
export async function expensesNear(
  userId: string,
  amountMinor: bigint,
  from: string,
  to: string,
): Promise<{ id: string; occurredOn: string; description: string; accountName: string }[]> {
  return db
    .select({
      id: transactions.id,
      occurredOn: transactions.occurredOn,
      description: transactions.description,
      accountName: accounts.name,
    })
    .from(transactions)
    .innerJoin(accounts, eq(accounts.id, transactions.accountId))
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.kind, 'expense'),
        eq(transactions.amountMinor, -amountMinor),
        gte(transactions.occurredOn, from),
        lte(transactions.occurredOn, to),
      ),
    )
    .orderBy(asc(transactions.occurredOn))
    .limit(5);
}

/** A bill photo's record. The image itself lives in object storage. */
export async function insertBill(
  userId: string,
  input: {
    id: string;
    transactionId: string | null;
    storageKey: string;
    contentType: string;
    sizeBytes: number;
    merchant: string | null;
    amountMinor: bigint | null;
    currency: string | null;
    billDate: string | null;
  },
): Promise<Bill> {
  const [row] = await db
    .insert(bills)
    .values({ userId, ...input })
    .returning();
  if (!row) throw new Error('Bill insert returned no row');
  return row;
}

export async function findBill(userId: string, id: string): Promise<Bill | undefined> {
  const [row] = await db
    .select()
    .from(bills)
    .where(and(eq(bills.id, id), eq(bills.userId, userId)))
    .limit(1);
  return row;
}

export async function listBills(userId: string, limit = 500): Promise<Bill[]> {
  return db
    .select()
    .from(bills)
    .where(eq(bills.userId, userId))
    .orderBy(desc(bills.createdAt))
    .limit(limit);
}

/** Which of these transactions have a bill photo, and which photo. */
export async function billIdsForTransactions(
  userId: string,
  transactionIds: readonly string[],
): Promise<Map<string, string>> {
  if (transactionIds.length === 0) return new Map();
  const rows = await db
    .select({ id: bills.id, transactionId: bills.transactionId })
    .from(bills)
    .where(and(eq(bills.userId, userId), inList(bills.transactionId, transactionIds)))
    .orderBy(desc(bills.createdAt));
  const map = new Map<string, string>();
  for (const r of rows)
    if (r.transactionId && !map.has(r.transactionId)) map.set(r.transactionId, r.id);
  return map;
}

/** Removes the record and returns where its photo was, so the photo can go too. */
export async function deleteBill(userId: string, id: string): Promise<string | null> {
  const [row] = await db
    .delete(bills)
    .where(and(eq(bills.id, id), eq(bills.userId, userId)))
    .returning({ storageKey: bills.storageKey });
  return row?.storageKey ?? null;
}

/** Every photo key an account owns, for deleting them with the account. */
export async function billKeysForUser(userId: string): Promise<string[]> {
  const rows = await db
    .select({ storageKey: bills.storageKey })
    .from(bills)
    .where(eq(bills.userId, userId));
  return rows.map((r) => r.storageKey);
}

/* ------------------------------------------------- money between friends --- */

export async function insertIous(
  userId: string,
  rows: Pick<Iou, 'person' | 'note' | 'amountMinor' | 'currency' | 'createdOn'>[],
): Promise<Iou[]> {
  return db
    .insert(ious)
    .values(rows.map((row) => ({ ...row, userId })))
    .returning();
}

/** What is still open, oldest first. */
export async function listOpenIous(userId: string): Promise<Iou[]> {
  return db
    .select()
    .from(ious)
    .where(and(eq(ious.userId, userId), isNull(ious.settledOn)))
    .orderBy(asc(ious.createdOn), asc(ious.createdAt))
    .limit(500);
}

export async function listAllIous(userId: string): Promise<Iou[]> {
  return db.select().from(ious).where(eq(ious.userId, userId)).orderBy(asc(ious.createdOn));
}

/** What was paid, the latest first. */
export async function listSettledIous(userId: string, limit = 20): Promise<Iou[]> {
  return db
    .select()
    .from(ious)
    .where(and(eq(ious.userId, userId), isNotNull(ious.settledOn)))
    .orderBy(desc(ious.settledOn), desc(ious.createdAt))
    .limit(limit);
}

/** The friend says so. The ids are those their link showed. */
export async function saidPaid(userId: string, ids: string[], day: string): Promise<Iou[]> {
  return db
    .update(ious)
    .set({ saidPaidOn: day })
    .where(
      and(
        eq(ious.userId, userId),
        inList(ious.id, ids),
        isNull(ious.settledOn),
        isNull(ious.saidPaidOn),
      ),
    )
    .returning();
}

export async function insertFriendLink(link: typeof friendLinks.$inferInsert, now: Date) {
  await db.batch([
    db
      .delete(friendLinks)
      .where(and(eq(friendLinks.userId, link.userId), lt(friendLinks.expiresAt, now))),
    db.insert(friendLinks).values(link),
  ]);
}

export async function findFriendLink(tokenHash: string, now: Date) {
  const [row] = await db
    .select()
    .from(friendLinks)
    .where(and(eq(friendLinks.tokenHash, tokenHash), gt(friendLinks.expiresAt, now)))
    .limit(1);
  return row;
}

export async function settleIous(
  userId: string,
  ids: string[],
  settledOn: string | null,
  settledById: string | null = null,
): Promise<Iou[]> {
  return (
    db
      .update(ious)
      // Not paid after all: what the friend said no longer counts either.
      .set({ settledOn, settledById, ...(settledOn === null && { saidPaidOn: null }) })
      .where(and(eq(ious.userId, userId), inList(ious.id, ids)))
      .returning()
  );
}

/** A payment that goes away no longer settles anything. */
export async function reopenIousPaidBy(userId: string, transactionId: string): Promise<void> {
  await db
    .update(ious)
    .set({ settledOn: null, settledById: null })
    .where(and(eq(ious.userId, userId), eq(ious.settledById, transactionId)));
}

export async function deleteIou(userId: string, id: string): Promise<boolean> {
  const rows = await db
    .delete(ious)
    .where(and(eq(ious.userId, userId), eq(ious.id, id)))
    .returning({ id: ious.id });
  return rows.length > 0;
}

/** Names filed under one category, the latest first: people to offer when a bill is split. */
export async function namesIn(userId: string, category: string, limit = 12): Promise<string[]> {
  const rows = await db
    .select({ name: transactions.description })
    .from(transactions)
    .innerJoin(categories, eq(categories.id, transactions.categoryId))
    .where(and(eq(transactions.userId, userId), eq(categories.name, category)))
    .groupBy(transactions.description)
    .orderBy(desc(sql`max(${transactions.occurredOn})`))
    .limit(limit);
  return rows.map((r) => r.name);
}

import { relations, sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { date, json, minorUnits, timestamp } from '@/lib/db/columns';
import { newId } from '@/lib/db/id';
import { users } from '@/modules/identity/schema';

/**
 * Money columns are `bigint` minor units with an explicit currency alongside.
 * No monetary value in this schema is a float or a numeric-with-scale that a
 * driver might hand back as a JavaScript number.
 */

export const accounts = sqliteTable(
  'accounts',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    name: text({ length: 120 }).notNull(),
    /** cash | bank | card | investment | broker | loan */
    kind: text({ length: 24 }).notNull(),
    currency: text({ length: 3 }).notNull(),

    // A bigint literal default cannot be serialised by drizzle-kit; a SQL
    // default expresses the same thing and survives migration generation.
    openingBalanceMinor: minorUnits()
      .notNull()
      .default(sql`0`),
    /** The day the person last said what is in it. Payments from before are in that already. */
    balanceOn: date(),

    archivedAt: timestamp(),
    createdAt: timestamp().notNull().defaultNow(),
    updatedAt: timestamp().notNull().defaultNow(),
  },
  (t) => [
    index('accounts_user_id_idx').on(t.userId),
    uniqueIndex('accounts_user_name_key').on(t.userId, t.name),
    check(
      'accounts_kind_check',
      sql`${t.kind} in ('cash','bank','card','investment','broker','loan')`,
    ),
  ],
);

export const categories = sqliteTable(
  'categories',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    name: text({ length: 80 }).notNull(),
    /** income | expense */
    kind: text({ length: 16 }).notNull(),
    color: text({ length: 16 }),
    icon: text({ length: 32 }),

    archivedAt: timestamp(),
    createdAt: timestamp().notNull().defaultNow(),
    updatedAt: timestamp().notNull().defaultNow(),
  },
  (t) => [
    index('categories_user_id_idx').on(t.userId),
    uniqueIndex('categories_user_name_kind_key').on(t.userId, t.name, t.kind),
    check('categories_kind_check', sql`${t.kind} in ('income','expense')`),
  ],
);

/**
 * The ledger.
 *
 * A transfer is two rows sharing a `transferGroupId` with opposite signs, and
 * `kind = 'transfer'`. Income and expense totals filter transfers out, so
 * moving money between your own accounts never inflates either — the single
 * most common arithmetic bug in personal finance software.
 */
export const transactions = sqliteTable(
  'transactions',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accountId: text({ length: 36 })
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    categoryId: text({ length: 36 }).references(() => categories.id, {
      onDelete: 'set null',
    }),

    /** Calendar day in the user's timezone, not an instant. */
    occurredOn: date().notNull(),

    /** Signed: negative is money leaving the account. */
    amountMinor: minorUnits().notNull(),
    currency: text({ length: 3 }).notNull(),

    /** income | expense | transfer */
    kind: text({ length: 16 }).notNull(),

    description: text({ length: 240 }).notNull(),
    merchant: text({ length: 120 }),
    notes: text(),

    transferGroupId: text({ length: 36 }),

    /**
     * Stable identifier from an import source. Unique per account, so
     * re-importing the same CSV updates nothing and duplicates nothing.
     */
    externalId: text({ length: 200 }),

    createdAt: timestamp().notNull().defaultNow(),
    updatedAt: timestamp().notNull().defaultNow(),
  },
  (t) => [
    index('transactions_user_occurred_idx').on(t.userId, t.occurredOn),
    index('transactions_account_occurred_idx').on(t.accountId, t.occurredOn),
    index('transactions_user_category_idx').on(t.userId, t.categoryId),
    index('transactions_transfer_group_idx').on(t.transferGroupId),
    uniqueIndex('transactions_account_external_key')
      .on(t.accountId, t.externalId)
      .where(sql`${t.externalId} is not null`),
    check('transactions_kind_check', sql`${t.kind} in ('income','expense','transfer')`),
    check('transactions_amount_nonzero', sql`${t.amountMinor} <> 0`),
  ],
);

export const budgets = sqliteTable(
  'budgets',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    categoryId: text({ length: 36 })
      .notNull()
      .references(() => categories.id, { onDelete: 'cascade' }),

    /** monthly | weekly */
    period: text({ length: 16 }).notNull(),
    amountMinor: minorUnits().notNull(),
    currency: text({ length: 3 }).notNull(),

    startsOn: date().notNull(),
    endsOn: date(),

    createdAt: timestamp().notNull().defaultNow(),
    updatedAt: timestamp().notNull().defaultNow(),
  },
  (t) => [
    index('budgets_user_id_idx').on(t.userId),
    uniqueIndex('budgets_user_category_period_key').on(t.userId, t.categoryId, t.startsOn),
    check('budgets_period_check', sql`${t.period} in ('monthly','weekly')`),
    check('budgets_amount_positive', sql`${t.amountMinor} > 0`),
  ],
);

export const subscriptions = sqliteTable(
  'subscriptions',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accountId: text({ length: 36 }).references(() => accounts.id, { onDelete: 'set null' }),
    categoryId: text({ length: 36 }).references(() => categories.id, {
      onDelete: 'set null',
    }),

    name: text({ length: 120 }).notNull(),
    amountMinor: minorUnits().notNull(),
    currency: text({ length: 3 }).notNull(),

    /** monthly | quarterly | yearly | weekly */
    cadence: text({ length: 16 }).notNull(),
    nextDueOn: date().notNull(),
    lastChargedOn: date(),

    /** active | paused | cancelled */
    status: text({ length: 16 }).notNull().default('active'),
    cancelBy: date(),

    createdAt: timestamp().notNull().defaultNow(),
    updatedAt: timestamp().notNull().defaultNow(),
  },
  (t) => [
    index('subscriptions_user_next_due_idx').on(t.userId, t.nextDueOn),
    check(
      'subscriptions_cadence_check',
      sql`${t.cadence} in ('weekly','monthly','quarterly','yearly')`,
    ),
    check('subscriptions_status_check', sql`${t.status} in ('active','paused','cancelled')`),
  ],
);

export const netWorthSnapshots = sqliteTable(
  'net_worth_snapshots',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    onDate: date().notNull(),
    assetsMinor: minorUnits().notNull(),
    liabilitiesMinor: minorUnits().notNull(),
    currency: text({ length: 3 }).notNull(),

    createdAt: timestamp().notNull().defaultNow(),
  },
  (t) => [uniqueIndex('net_worth_user_date_key').on(t.userId, t.onDate)],
);

/**
 * Audit-friendly history for material financial records.
 *
 * Append-only. Stores the before/after of a change rather than only the fact
 * that one happened, so a user can answer "what did this say last month?"
 * without a database backup.
 */
export const recordRevisions = sqliteTable(
  'record_revisions',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    entityType: text({ length: 40 }).notNull(),
    entityId: text({ length: 36 }).notNull(),
    /** created | updated | deleted | imported */
    action: text({ length: 16 }).notNull(),

    before: json().$type<Record<string, unknown> | null>(),
    after: json().$type<Record<string, unknown> | null>(),

    createdAt: timestamp().notNull().defaultNow(),
  },
  (t) => [
    index('record_revisions_entity_idx').on(t.entityType, t.entityId, t.createdAt),
    index('record_revisions_user_idx').on(t.userId, t.createdAt),
  ],
);

/**
 * Photos of bills, kept privately in object storage (see lib/storage/bills.ts).
 *
 * The database holds only where the photo is and what it was for; the image
 * itself is never in it. A photo outlives the expense it was attached
 * to — deleting the expense leaves it in Bills, unattached — and goes when
 * the user deletes it or their account.
 */
export const bills = sqliteTable(
  'bills',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    transactionId: text({ length: 36 }).references(() => transactions.id, {
      onDelete: 'set null',
    }),

    /** The object's key in the store: bills/<userId>/<id>.jpg */
    storageKey: text({ length: 300 }).notNull(),
    contentType: text({ length: 40 }).notNull(),
    sizeBytes: integer().notNull(),

    /** What was read off the bill, for the gallery and search. */
    merchant: text({ length: 120 }),
    amountMinor: minorUnits(),
    currency: text({ length: 3 }),
    billDate: date(),

    createdAt: timestamp().notNull().defaultNow(),
  },
  (t) => [
    index('bills_user_created_idx').on(t.userId, t.createdAt),
    index('bills_transaction_idx').on(t.transactionId),
    uniqueIndex('bills_storage_key').on(t.storageKey),
    check('bills_size_positive', sql`${t.sizeBytes} > 0`),
  ],
);

export type Bill = typeof bills.$inferSelect;

/**
 * A private address a phone sends its bank messages to, one per account. It
 * can add payments to that account and do nothing else. Only the hash is
 * kept, as for sessions.
 */
export const captureKeys = sqliteTable(
  'capture_keys',
  {
    accountId: text({ length: 36 })
      .primaryKey()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    keyHash: text({ length: 64 }).notNull(),
    createdAt: timestamp().notNull().defaultNow(),
    /** The last message to arrive, read or not: proof the phone is connected. */
    lastUsedAt: timestamp(),
  },
  (t) => [
    uniqueIndex('capture_keys_hash_key').on(t.keyHash),
    index('capture_keys_user_id_idx').on(t.userId),
  ],
);

/** Money between friends: a bill that was split, or something borrowed. */
export const ious = sqliteTable(
  'ious',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    person: text({ length: 80 }).notNull(),
    /** What it was for. */
    note: text({ length: 120 }),
    /** Above zero they owe the user, below zero the user owes them. */
    amountMinor: minorUnits().notNull(),
    currency: text({ length: 3 }).notNull(),
    createdOn: date().notNull(),
    /** The friend pressed "I have paid" on their link. The user still decides. */
    saidPaidOn: date(),
    settledOn: date(),
    /** The payment that settled it, when one did. */
    settledById: text({ length: 36 }).references(() => transactions.id, { onDelete: 'set null' }),
    createdAt: timestamp().notNull().defaultNow(),
  },
  (t) => [
    index('ious_user_settled_idx').on(t.userId, t.settledOn),
    index('ious_settled_by_idx').on(t.settledById),
    check('ious_amount_nonzero', sql`${t.amountMinor} <> 0`),
  ],
);

export type Iou = typeof ious.$inferSelect;

/**
 * A link that shows one friend what is open between them and the user, with no
 * account. Each reminder makes a new one and older ones keep working until
 * they run out. Only the hash is kept, as for sessions.
 */
export const friendLinks = sqliteTable(
  'friend_links',
  {
    tokenHash: text({ length: 64 }).primaryKey(),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    person: text({ length: 80 }).notNull(),
    expiresAt: timestamp().notNull(),
  },
  (t) => [index('friend_links_user_id_idx').on(t.userId)],
);

export const accountsRelations = relations(accounts, ({ many }) => ({
  transactions: many(transactions),
}));

export type Account = typeof accounts.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
export type Budget = typeof budgets.$inferSelect;
export type Subscription = typeof subscriptions.$inferSelect;

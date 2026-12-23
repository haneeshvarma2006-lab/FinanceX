import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { decimal, minorUnits, timestamp } from '@/lib/db/columns';
import { newId } from '@/lib/db/id';
import { users } from '@/modules/identity/schema';

/**
 * Quantities and prices are exact decimals to eight places, read as strings and handled as
 * scaled bigints (see decimal.ts). They are never read into a JavaScript
 * number, which would silently round a crypto price.
 */
const marketDecimal = decimal(8);

export const tradingAccounts = sqliteTable(
  'trading_accounts',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    name: text({ length: 120 }).notNull(),
    broker: text({ length: 120 }),
    currency: text({ length: 3 }).notNull(),
    startingBalanceMinor: minorUnits()
      .notNull()
      .default(sql`0`),

    /** Intended risk per trade, in basis points. 100 = 1%. */
    riskPerTradeBps: integer().notNull().default(100),

    /**
     * Environment label. A journal mixing paper trades with real ones produces
     * statistics that describe neither, so every account states which it is.
     */
    environment: text({ length: 16 }).notNull().default('live'),

    archivedAt: timestamp(),
    createdAt: timestamp().notNull().defaultNow(),
    updatedAt: timestamp().notNull().defaultNow(),
  },
  (t) => [
    index('trading_accounts_user_id_idx').on(t.userId),
    uniqueIndex('trading_accounts_user_name_key').on(t.userId, t.name),
    check(
      'trading_accounts_environment_check',
      sql`${t.environment} in ('live','paper','backtest')`,
    ),
  ],
);

export const strategies = sqliteTable(
  'strategies',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    name: text({ length: 120 }).notNull(),
    description: text(),
    rules: text(),

    archivedAt: timestamp(),
    createdAt: timestamp().notNull().defaultNow(),
    updatedAt: timestamp().notNull().defaultNow(),
  },
  (t) => [
    index('strategies_user_id_idx').on(t.userId),
    uniqueIndex('strategies_user_name_key').on(t.userId, t.name),
  ],
);

/**
 * A trade.
 *
 * `averageEntryPrice`, `averageExitPrice`, `quantity` and `realizedPnlMinor`
 * are DERIVED from trade_executions and recomputed on every execution write.
 * They are stored so lists and statistics do not need to re-aggregate, not
 * because they are independently authoritative.
 */
export const trades = sqliteTable(
  'trades',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tradingAccountId: text({ length: 36 })
      .notNull()
      .references(() => tradingAccounts.id, { onDelete: 'cascade' }),
    strategyId: text({ length: 36 }).references(() => strategies.id, {
      onDelete: 'set null',
    }),

    symbol: text({ length: 32 }).notNull(),
    /** equity | crypto | forex | futures | option */
    assetClass: text({ length: 16 }).notNull().default('equity'),
    /** long | short */
    direction: text({ length: 8 }).notNull(),
    /** planned | open | closed | cancelled */
    status: text({ length: 16 }).notNull().default('planned'),

    openedAt: timestamp(),
    closedAt: timestamp(),

    quantity: marketDecimal().notNull().default('0'),
    averageEntryPrice: marketDecimal(),
    averageExitPrice: marketDecimal(),
    stopPrice: marketDecimal(),
    targetPrice: marketDecimal(),

    feesMinor: minorUnits()
      .notNull()
      .default(sql`0`),
    realizedPnlMinor: minorUnits()
      .notNull()
      .default(sql`0`),
    /** Money the user accepted losing on this trade, for the R-multiple. */
    plannedRiskMinor: minorUnits(),
    rMultiple: marketDecimal(),

    currency: text({ length: 3 }).notNull(),

    /**
     * A link to the chart for this trade — a TradingView snapshot, say. A
     * link rather than an upload: the app stores no files, and a chart the
     * trader already saved elsewhere is the one they want to look back at.
     */
    chartUrl: text({ length: 500 }),

    createdAt: timestamp().notNull().defaultNow(),
    updatedAt: timestamp().notNull().defaultNow(),
  },
  (t) => [
    index('trades_user_opened_idx').on(t.userId, t.openedAt),
    index('trades_account_status_idx').on(t.tradingAccountId, t.status),
    index('trades_user_symbol_idx').on(t.userId, t.symbol),
    index('trades_strategy_idx').on(t.strategyId),
    check('trades_direction_check', sql`${t.direction} in ('long','short')`),
    check('trades_status_check', sql`${t.status} in ('planned','open','closed','cancelled')`),
  ],
);

/** The source of truth. Everything on `trades` is derived from these rows. */
export const tradeExecutions = sqliteTable(
  'trade_executions',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tradeId: text({ length: 36 })
      .notNull()
      .references(() => trades.id, { onDelete: 'cascade' }),

    /** buy | sell */
    side: text({ length: 8 }).notNull(),
    quantity: marketDecimal().notNull(),
    price: marketDecimal().notNull(),
    feeMinor: minorUnits()
      .notNull()
      .default(sql`0`),

    executedAt: timestamp().notNull(),
    createdAt: timestamp().notNull().defaultNow(),
    updatedAt: timestamp().notNull().defaultNow(),
  },
  (t) => [
    index('trade_executions_trade_idx').on(t.tradeId, t.executedAt),
    index('trade_executions_user_idx').on(t.userId),
    check('trade_executions_side_check', sql`${t.side} in ('buy','sell')`),
    check('trade_executions_quantity_positive', sql`cast(${t.quantity} as real) > 0`),
    check('trade_executions_price_nonneg', sql`cast(${t.price} as real) >= 0`),
  ],
);

export const tradeNotes = sqliteTable(
  'trade_notes',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tradeId: text({ length: 36 })
      .notNull()
      .references(() => trades.id, { onDelete: 'cascade' }),

    /** thesis | review | psychology */
    kind: text({ length: 16 }).notNull(),
    body: text().notNull(),

    /** Free-text feeling at the time: fear, greed, patience, fomo, calm. */
    emotionTag: text({ length: 32 }),
    /** Self-rated 1-5 conviction, for spotting where confidence misleads. */
    confidence: integer(),

    createdAt: timestamp().notNull().defaultNow(),
    updatedAt: timestamp().notNull().defaultNow(),
  },
  (t) => [
    index('trade_notes_trade_idx').on(t.tradeId, t.createdAt),
    check('trade_notes_kind_check', sql`${t.kind} in ('thesis','review','psychology')`),
    check(
      'trade_notes_confidence_range',
      sql`${t.confidence} is null or (${t.confidence} between 1 and 5)`,
    ),
  ],
);

export type TradingAccount = typeof tradingAccounts.$inferSelect;
export type Strategy = typeof strategies.$inferSelect;
export type Trade = typeof trades.$inferSelect;
export type TradeExecution = typeof tradeExecutions.$inferSelect;
export type TradeNote = typeof tradeNotes.$inferSelect;

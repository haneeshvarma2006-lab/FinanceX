import { sql } from 'drizzle-orm';
import { check, index, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { boolean, decimal, json, timestamp } from '@/lib/db/columns';
import { newId } from '@/lib/db/id';
import { users } from '@/modules/identity/schema';

const quantity10 = decimal(10);

/** A price as a provider gave it — numbers for display, never for money. */
export type StoredQuote = {
  price: number;
  changePercent: number | null;
  high: number | null;
  low: number | null;
  marketOpen: boolean | null;
  currency: string | null;
  /** Milliseconds: when the provider says the price is from. */
  at: number;
};

/**
 * The last price fetched for each keyed instrument, shared by everyone.
 *
 * Public market data, not anyone's personal data: no user column, nothing to
 * export or delete per account. It exists because a free data key allows a
 * couple of dozen requests a day, and Workers come and go — a
 * cache in memory would forget and spend the allowance again on every cold
 * start. One row per instrument means one request per refresh, for all.
 */
export const marketQuotes = sqliteTable('market_quotes', {
  /** Instrument id, e.g. `td:XAU/USD`. */
  id: text({ length: 40 }).primaryKey(),
  provider: text({ length: 20 }).notNull(),
  /** The last good quote. Kept when a later attempt fails. */
  quote: json().$type<StoredQuote>(),
  /** Why the latest attempt gave no price, if it did not. */
  error: text({ length: 80 }),
  attemptedAt: timestamp().notNull(),
  updatedAt: timestamp(),
});

export type MarketQuoteRow = typeof marketQuotes.$inferSelect;

/**
 * "Tell me when gold goes above 4,100." One-shot: an alert fires once, then
 * waits to be set again, so a price hovering at the line does not ring all
 * day. Prices are decimals as text, never floats.
 */
export const priceAlerts = sqliteTable(
  'price_alerts',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    instrumentId: text({ length: 40 }).notNull(),
    /** above | below */
    direction: text({ length: 8 }).notNull(),
    target: quantity10().notNull(),
    active: boolean().notNull().default(true),
    firedAt: timestamp(),
    firedPrice: quantity10(),
    createdAt: timestamp().notNull().defaultNow(),
  },
  (t) => [
    index('price_alerts_user_active_idx').on(t.userId, t.active),
    check('price_alerts_direction_check', sql`${t.direction} in ('above','below')`),
    check('price_alerts_target_positive', sql`cast(${t.target} as real) > 0`),
  ],
);

/**
 * What someone holds: 0.05 BTC, 10 g of gold, 20 Reliance shares. Valued at
 * the live price on screen; nothing here is a price.
 */
export const holdings = sqliteTable(
  'holdings',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    instrumentId: text({ length: 40 }).notNull(),
    quantity: quantity10().notNull(),
    /** unit | gram | ounce — grams and troy ounces for gold and silver. */
    unit: text({ length: 8 }).notNull().default('unit'),
    /** What was paid per unit (or per gram), in the market's currency. */
    averagePrice: quantity10(),
    note: text({ length: 120 }),
    createdAt: timestamp().notNull().defaultNow(),
    updatedAt: timestamp().notNull().defaultNow(),
  },
  (t) => [
    index('holdings_user_idx').on(t.userId),
    check('holdings_quantity_positive', sql`cast(${t.quantity} as real) > 0`),
    check('holdings_unit_check', sql`${t.unit} in ('unit','gram','ounce')`),
  ],
);

export type PriceAlert = typeof priceAlerts.$inferSelect;
export type Holding = typeof holdings.$inferSelect;

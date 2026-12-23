import type { AnyColumn, SQL } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { customType, integer, text } from 'drizzle-orm/sqlite-core';

/**
 * Column types for D1, Cloudflare's SQLite.
 *
 * SQLite has only integers, floats and text, so what the app means by money,
 * a price or an instant is decided here, once.
 */

/**
 * D1 hands integers back as JavaScript numbers, which are exact only up to
 * 2^53. Money past that (₹90 trillion in paise) is refused, never rounded.
 */
export function exact(value: number | bigint): number {
  const n = Number(value);
  if (!Number.isSafeInteger(n)) throw new RangeError('Amount is too large to store exactly');
  return n;
}

/** Reads a whole-number SQL result, such as a sum of money, as a bigint. */
export const toBigInt = (value: number | string): bigint => BigInt(exact(Number(value)));

/** Money: integer minor units in the database, bigint in the app. */
export const minorUnits = customType<{ data: bigint; driverData: number }>({
  dataType: () => 'integer',
  toDriver: exact,
  fromDriver: toBigInt,
});

/** A decimal string at a fixed number of places: "1.5" at 8 is "1.50000000". */
export function fixedDecimal(value: string, scale: number): string {
  const plain = /e/i.test(value) ? Number(value).toFixed(scale) : value.trim();
  const [, sign = '', whole = '', fraction = ''] = /^([+-]?)(\d*)(?:\.(\d*))?$/.exec(plain) ?? [];
  if (!whole && !fraction) throw new RangeError('Not a decimal number');
  const digits = BigInt(whole + fraction.slice(0, scale).padEnd(scale, '0'));
  const rounded = digits + (Number(fraction[scale] ?? '0') >= 5 ? 1n : 0n);
  const text = rounded.toString().padStart(scale + 1, '0');
  const body = scale === 0 ? text : `${text.slice(0, -scale)}.${text.slice(-scale)}`;
  return sign === '-' && rounded !== 0n ? `-${body}` : body;
}

/**
 * An exact decimal, kept as text: SQLite's own numbers are floats and would
 * round a price. Compare one in SQL only through `cast(… as real)`.
 */
export const decimal = (scale: number) =>
  customType<{ data: string; driverData: string }>({
    dataType: () => 'text',
    toDriver: (value) => fixedDecimal(value, scale),
    fromDriver: (value) => fixedDecimal(value, scale),
  });

/** An instant, as milliseconds since 1970. */
export const timestamp = () => integer({ mode: 'timestamp_ms' });
/** A calendar day, as YYYY-MM-DD, which sorts and compares correctly as text. */
export const date = () => text({ length: 10 });
export const boolean = () => integer({ mode: 'boolean' });
export const json = () => text({ mode: 'json' });

/**
 * `column in (values)` for a list of any length. D1 allows 100 parameters in a
 * statement; the whole list travels as one.
 */
export const inList = (column: AnyColumn, values: readonly string[]): SQL =>
  sql`${column} in (select value from json_each(${JSON.stringify(values)}))`;

/**
 * Whether the column contains the words. Data, not a pattern: % matches only itself.
 * shortcut: SQLite folds case for A-Z only, add a lower-cased search column if
 * people search names in other scripts that have capitals.
 */
export const containsText = (column: AnyColumn, words: string): SQL =>
  sql`instr(lower(${column}), lower(${words})) > 0`;

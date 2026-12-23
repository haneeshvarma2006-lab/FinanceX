import { getCloudflareContext } from '@opennextjs/cloudflare';
import { drizzle, type AnyD1Database } from 'drizzle-orm/d1';

const connect = (binding: AnyD1Database) => drizzle(binding, { casing: 'snake_case' });

export type Database = ReturnType<typeof connect>;

const clients = new WeakMap<object, Database>();

/** The client for this app's D1 database, the `DB` binding in wrangler.jsonc. */
function getClient(): Database {
  const binding = (getCloudflareContext().env as { DB?: AnyD1Database }).DB;
  if (!binding) throw new Error('No D1 database is bound as DB: see wrangler.jsonc');
  const client = clients.get(binding) ?? connect(binding);
  clients.set(binding, client);
  return client;
}

/**
 * A lazy stand-in for the Drizzle client.
 *
 * `next build` imports every route module to read its configuration, with no
 * database anywhere, so nothing may be built at import time. Every call site
 * keeps writing `db.select(...)`; the proxy finds the real client the first
 * time anything is read off it.
 */
export const db: Database = new Proxy({} as Database, {
  get(_target, property) {
    const client = getClient();
    const value = Reflect.get(client, property) as unknown;
    return typeof value === 'function' ? value.bind(client) : value;
  },
});

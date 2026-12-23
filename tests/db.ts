import { randomUUID } from 'node:crypto';
import { cpSync } from 'node:fs';
import { getPlatformProxy } from 'wrangler';
import { afterAll } from 'vitest';

/**
 * A real local D1 for integration tests: the same engine Cloudflare runs,
 * reached the same way the app reaches it in production. Importing this file
 * gives the test file a database of its own, copied from the migrated one
 * tests/global-setup.ts makes, so files can run at the same time.
 */
const folder = `.wrangler/test/${randomUUID()}`;
cpSync('.wrangler/test/template', folder, { recursive: true });
const platform = await getPlatformProxy<{ DB: D1; BILLS: Bucket }>({
  environment: 'local',
  persist: { path: `${folder}/v3` },
  remoteBindings: false,
});
Object.assign(globalThis, { [Symbol.for('__cloudflare-context__')]: platform });
afterAll(() => platform.dispose());

type D1 = {
  prepare(text: string): Statement;
  batch(statements: Statement[]): Promise<unknown>;
};
type Statement = {
  bind(...values: unknown[]): Statement;
  all<Row>(): Promise<{ results: Row[] }>;
};

type Bucket = {
  list(): Promise<{ objects: { key: string }[] }>;
  delete(keys: string[]): Promise<void>;
};

/** Raw SQL, for arranging and checking what the app itself never would. */
export async function query<Row = Record<string, unknown>>(
  text: string,
  values: unknown[] = [],
): Promise<{ rows: Row[] }> {
  const bound = values.map((v) => (v instanceof Date ? v.getTime() : v));
  const { results } = await platform.env.DB.prepare(text)
    .bind(...bound)
    .all<Row>();
  return { rows: results };
}

/** The keys of every bill photo kept. */
export async function storedFiles(): Promise<string[]> {
  return (await platform.env.BILLS.list()).objects.map((o) => o.key);
}

/** Empty every table, and the photo store. */
export async function reset(): Promise<void> {
  const { rows } = await query<{ name: string }>(
    `select name from sqlite_master where type = 'table'
     and name not like 'sqlite_%' and name not like '_cf_%' and name <> 'd1_migrations'`,
  );
  // The log last: emptying the other tables writes to it.
  const names = rows.map((r) => r.name).sort((a) => (a === 'change_log' ? 1 : -1));
  const { DB } = platform.env;
  await DB.batch([
    DB.prepare('pragma defer_foreign_keys = on'),
    ...names.map((name) => DB.prepare(`delete from ${name}`)),
  ]);
  await platform.env.BILLS.delete(await storedFiles());
}

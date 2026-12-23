import { NextResponse } from 'next/server';

import journal from '../../../../db/migrations/meta/_journal.json';
import { inspectEnv } from '@/lib/env';
import { appliedMigrationCount, ping } from '@/modules/system/repository';

/**
 * Deployment health, for the operator.
 *
 * A misconfigured deployment otherwise shows every visitor the same opaque
 * "a server error occurred", and the reason sits in logs the operator may not
 * be able to reach. This answers the three questions that account for nearly
 * every first-deploy failure — is the configuration valid, can the database be
 * reached, have the migrations been run — in a form someone can read off a
 * browser tab.
 *
 * What it will never include: a variable's value or a raw database error.
 * Names of invalid variables and a short reason are the whole disclosure. It
 * must also work when configuration is broken, so it never calls `getEnv()`,
 * which throws.
 */
export const dynamic = 'force-dynamic';

type Check = { ok: true; detail?: string } | { ok: false; reason: string; hint?: string };

const EXPECTED_MIGRATIONS = journal.entries.length;

async function checkDatabase(): Promise<Check> {
  try {
    await ping();
    return { ok: true };
  } catch {
    return {
      ok: false,
      reason: 'could not reach the database',
      hint: 'Check the DB binding in wrangler.jsonc.',
    };
  }
}

async function checkMigrations(): Promise<Check> {
  try {
    const applied = await appliedMigrationCount();
    if (applied >= EXPECTED_MIGRATIONS) {
      return { ok: true, detail: `${applied} of ${EXPECTED_MIGRATIONS} applied` };
    }
    return {
      ok: false,
      reason: `${applied} of ${EXPECTED_MIGRATIONS} migrations applied`,
      hint: 'Run `pnpm db:migrate`.',
    };
  } catch (error) {
    // Drizzle wraps the database's own message in `cause`.
    if (/no such table/.test(String((error as Error).cause ?? error))) {
      return {
        ok: false,
        reason: 'migrations have never been run on this database',
        hint: 'Run `pnpm db:migrate`.',
      };
    }
    return { ok: false, reason: 'could not read migration state' };
  }
}

export async function GET(): Promise<NextResponse> {
  const env = inspectEnv();

  const environment: Check = env.ok
    ? { ok: true }
    : {
        ok: false,
        reason: `invalid or missing: ${env.invalid.join(', ')}`,
        hint: 'Set these with `wrangler secret put`, or in wrangler.jsonc.',
      };

  // One problem at a time: a broken configuration is reported on its own.
  const database: Check = env.ok
    ? await checkDatabase()
    : { ok: false, reason: 'not checked — fix the environment first' };

  const migrations: Check = database.ok
    ? await checkMigrations()
    : { ok: false, reason: 'not checked — the database is not reachable' };

  const healthy = environment.ok && database.ok && migrations.ok;

  return NextResponse.json(
    { status: healthy ? 'ok' : 'unhealthy', checks: { environment, database, migrations } },
    { status: healthy ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  );
}

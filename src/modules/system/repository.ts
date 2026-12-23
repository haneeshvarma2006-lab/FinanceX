import { sql } from 'drizzle-orm';
import { db } from '@/lib/db/client';

/**
 * Queries about the deployment itself, not about any user.
 *
 * Kept in a repository like every other query so the rule "only repositories
 * touch the database" has no exceptions to argue about. Neither query reads
 * user data, which is why neither takes a userId.
 */

export async function ping(): Promise<void> {
  await db.get(sql`select 1`);
}

/** How many migrations Wrangler has recorded; throws when none were ever run. */
export async function appliedMigrationCount(): Promise<number> {
  const row = await db.get<{ applied: number }>(sql`select count(*) as applied from d1_migrations`);
  return row.applied;
}

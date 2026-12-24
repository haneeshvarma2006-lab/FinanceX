import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { dayIn } from '../../src/lib/dates';

/** The SQLite file behind the running server's local D1 database. */
function database(): DatabaseSync {
  const folder = '.wrangler/e2e/v3/d1/miniflare-D1DatabaseObject';
  const file = readdirSync(folder).find((f) => /^[0-9a-f]{64}\.sqlite$/.test(f));
  if (!file) throw new Error('The e2e database has not been created');
  return new DatabaseSync(join(folder, file), { timeout: 5000 });
}

/**
 * Rate-limit counters are global by design, so without a reset between specs
 * each test spends the next one's budget and the suite fails on its own
 * throttling rather than on a real defect.
 */
export function resetRateLimits(): void {
  const db = database();
  db.exec('delete from rate_limits');
  db.close();
}

/**
 * The task form keeps its refining fields — schedule, repeat, project — behind
 * a "More options" disclosure so capturing a task stays one field and one
 * click. Tests that set those fields open it first, as a user would.
 */
export async function openTaskOptions(page: import('@playwright/test').Page): Promise<void> {
  const details = page.locator('form details').first();
  const alreadyOpen = await details.evaluate((el) => (el as HTMLDetailsElement).open);
  if (!alreadyOpen) await details.locator('summary').click();
}

/**
 * A date `offsetDays` from today, as `YYYY-MM-DD`.
 *
 * Recurrence successors are computed from the clock at completion time, not
 * from the task's own scheduled date, so a test that pins an absolute date
 * passes only on that one day. Two of them rotted exactly that way.
 */
export function isoDay(offsetDays = 0): string {
  // New accounts live in India, where the day turns at 18:30 UTC.
  return dayIn(new Date(Date.now() + offsetDays * 86_400_000), 'Asia/Kolkata');
}

/**
 * Plant a password-reset token for an account, as if the reset email had been
 * sent and opened. The E2E server has no email provider, so this stands in for
 * the inbox; the request half of the flow is covered by the integration tests.
 * Returns the raw token, which is what the emailed link would carry.
 */
export function plantResetToken(email: string, minutesValid = 30): string {
  const token = randomBytes(32).toString('base64url');
  const db = database();
  db.prepare(
    `insert into email_tokens (id, user_id, kind, token_hash, expires_at)
     select ?, id, 'password_reset', ?, ? from users where lower(email) = lower(?)`,
  ).run(
    randomUUID(),
    createHash('sha256').update(token).digest('hex'),
    Date.now() + minutesValid * 60_000,
    email,
  );
  db.close();
  return token;
}

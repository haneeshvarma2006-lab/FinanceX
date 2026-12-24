import { conflict, ok, type Result } from '@/lib/result';
import { verifyPassword } from '@/lib/security/password';
import { deleteAllBillPhotos } from '@/modules/finance/bills';
import * as repo from './repository';
import type { User } from './schema';
import type { RequestContext } from './service';

/**
 * Deletes an account and everything in it, for good. It removes real financial
 * history, so it needs the current password, not just a tap.
 */
export async function closeAccount(
  user: User,
  password: string,
  ctx: RequestContext,
): Promise<Result<null>> {
  if (user.passwordHash !== repo.NO_PASSWORD) {
    if (!(await verifyPassword(user.passwordHash, password))) {
      return conflict('That password is not correct');
    }
  } else if ((await repo.listOAuthAccountsForUser(user.id)).length === 0) {
    return conflict('Cannot verify this account');
  }

  await repo.insertAuditEntry({
    userId: user.id,
    action: 'account.deleted',
    entityType: 'user',
    entityId: user.id,
    ip: ctx.ip,
    userAgent: ctx.userAgent,
  });

  // Bill photos live outside the database, so they go first; then every
  // child table cascades from users.id, which removes the data rather than
  // hiding it.
  await deleteAllBillPhotos(user.id);
  await repo.hardDeleteUser(user.id);
  return ok(null);
}

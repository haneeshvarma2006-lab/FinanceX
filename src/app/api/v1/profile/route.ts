import { authenticated, readBody } from '@/lib/api/handler';
import { ok } from '@/lib/result';
import { moneyProfileSchema } from '@/modules/finance/validators';
import { updateProfile } from '@/modules/identity/repository';

/** The day money comes in, and the UPI ID friends can pay to. */
export const PATCH = authenticated(async ({ user, request }) => {
  const body = await readBody(request, moneyProfileSchema);
  if (!body.ok) return body;
  await updateProfile(user.id, body.value);
  return ok(null);
});

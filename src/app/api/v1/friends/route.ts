import type { Currency } from '@nestedflow/domain/money';
import { authenticated, readBody } from '@/lib/api/handler';
import { ok } from '@/lib/result';
import { todayFor } from '@/modules/dashboard/service';
import { friendsOf, splitBill } from '@/modules/finance/friends';
import { splitSchema } from '@/modules/finance/validators';

/** Money between the person and their friends: what is open, what was paid, and names to offer. */
export const GET = authenticated(async ({ user }) =>
  ok({ ...(await friendsOf(user.id)), upiId: user.upiId }),
);

export const POST = authenticated(async ({ user, request }) => {
  const body = await readBody(request, splitSchema);
  if (!body.ok) return body;
  return splitBill(user.id, body.value, user.baseCurrency as Currency, todayFor(user.timezone));
});

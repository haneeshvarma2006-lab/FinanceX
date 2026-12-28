import { authenticated, readBody } from '@/lib/api/handler';
import { todayFor } from '@/modules/dashboard/service';
import { setBalance } from '@/modules/finance/service';
import { balanceSchema } from '@/modules/finance/validators';

/** What is really in the account now. */
export const POST = authenticated(async ({ user, params, request }) => {
  const body = await readBody(request, balanceSchema);
  if (!body.ok) return body;
  return setBalance(user.id, params.id ?? '', body.value.balance, todayFor(user.timezone));
});

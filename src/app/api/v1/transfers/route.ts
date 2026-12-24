import { authenticated, readBody } from '@/lib/api/handler';
import * as finance from '@/modules/finance/service';
import { transferSchema } from '@/modules/finance/validators';

/** Money moved between two of the person's own accounts: neither spent nor earned. */
export const POST = authenticated(async ({ user, request }) => {
  const body = await readBody(request, transferSchema);
  return body.ok ? finance.createTransfer(user.id, body.value) : body;
});

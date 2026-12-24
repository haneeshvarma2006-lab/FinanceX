import { z } from 'zod';
import { authenticated, readBody } from '@/lib/api/handler';
import { getRequestContext } from '@/lib/auth/request-context';
import { closeAccount } from '@/modules/identity/close-account';

const bodySchema = z.object({ password: z.string().max(200).default('') });

/** Deletes the account and everything in it. Asks for the password again. */
export const DELETE = authenticated(async ({ user, request }) => {
  const body = await readBody(request, bodySchema);
  if (!body.ok) return body;

  return closeAccount(user, body.value.password, await getRequestContext());
});

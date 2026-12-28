import { z } from 'zod';
import { authenticated, readBody } from '@/lib/api/handler';
import { linkFor } from '@/modules/finance/friends';

/** A link to send one friend: what is open between them, with no account needed. */
export const POST = authenticated(async ({ user, request }) => {
  const body = await readBody(request, z.object({ person: z.string().trim().min(1).max(80) }));
  return body.ok ? linkFor(user.id, body.value.person) : body;
});

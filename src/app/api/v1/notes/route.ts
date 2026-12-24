import { authenticated, readBody } from '@/lib/api/handler';
import { ok } from '@/lib/result';
import * as repo from '@/modules/notes/repository';
import { noteSchema } from '@/modules/notes/validators';

export const GET = authenticated(async ({ user }) => ok(await repo.listNotes(user.id)));

export const POST = authenticated(async ({ user, request }) => {
  const body = await readBody(request, noteSchema);
  return body.ok ? ok(await repo.createNote(user.id, body.value)) : body;
});

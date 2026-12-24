import { z } from 'zod';
import { authenticated, readBody } from '@/lib/api/handler';
import { invalid, notFound, ok } from '@/lib/result';
import * as repo from '@/modules/notes/repository';
import { noteUpdateSchema, type NoteInput } from '@/modules/notes/validators';

const bodySchema = noteUpdateSchema.omit({ id: true, mood: true }).extend({
  pinned: z.boolean().optional(),
});

/** Changes the words, and the pin when it is given. */
export const PATCH = authenticated(async ({ user, request, params }) => {
  if (!params.id) return notFound();
  const body = await readBody(request, bodySchema);
  if (!body.ok) return body;
  const note = await repo.findNote(user.id, params.id);
  if (!note) return notFound();

  const { pinned, ...words } = body.value;
  // Only a handwritten page may be left without words.
  if (!words.body && !note.ink) return invalid('body', 'Write something first');
  // The app does not show moods, so one given on the website is kept.
  await repo.updateNote(user.id, note.id, {
    title: note.title,
    ...words,
    mood: note.mood as NoteInput['mood'],
  });
  if (pinned !== undefined) await repo.setNotePinned(user.id, note.id, pinned);
  return ok(null);
});

export const DELETE = authenticated(async ({ user, params }) =>
  params.id && (await repo.deleteNote(user.id, params.id)) ? ok(null) : notFound(),
);

import { authenticated } from '@/lib/api/handler';
import { notFound, ok } from '@/lib/result';
import * as repo from '@/modules/productivity/repository';

/** Takes it off the list. The days already ticked are kept, as on the website. */
export const DELETE = authenticated(async ({ user, params }) =>
  params.id && (await repo.archiveHabit(user.id, params.id)) ? ok(null) : notFound(),
);

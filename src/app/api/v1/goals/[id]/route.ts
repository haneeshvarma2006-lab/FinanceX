import { authenticated } from '@/lib/api/handler';
import { notFound, ok } from '@/lib/result';
import * as repo from '@/modules/productivity/repository';

export const DELETE = authenticated(async ({ user, params }) =>
  params.id && (await repo.deleteGoal(user.id, params.id)) ? ok(null) : notFound(),
);

import { authenticated } from '@/lib/api/handler';
import { notFound, ok } from '@/lib/result';
import * as repo from '@/modules/trading/repository';

export const DELETE = authenticated(async ({ user, params }) =>
  params.id && (await repo.deleteTrade(user.id, params.id)) ? ok(null) : notFound(),
);

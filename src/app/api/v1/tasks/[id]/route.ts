import { authenticated } from '@/lib/api/handler';
import { notFound } from '@/lib/result';
import * as productivity from '@/modules/productivity/service';

export const DELETE = authenticated(async ({ user, params }) =>
  params.id ? productivity.deleteTask(user.id, params.id) : notFound(),
);

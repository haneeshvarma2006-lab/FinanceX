import { authenticated } from '@/lib/api/handler';
import { removeIou } from '@/modules/finance/friends';

export const DELETE = authenticated(async ({ user, params }) =>
  removeIou(user.id, params.id ?? ''),
);

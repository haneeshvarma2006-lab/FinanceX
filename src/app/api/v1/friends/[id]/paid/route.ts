import { authenticated } from '@/lib/api/handler';
import { todayFor } from '@/modules/dashboard/service';
import { markPaid } from '@/modules/finance/friends';

export const POST = authenticated(async ({ user, params }) =>
  markPaid(user.id, params.id ?? '', todayFor(user.timezone)),
);

/** Not paid after all. */
export const DELETE = authenticated(async ({ user, params }) =>
  markPaid(user.id, params.id ?? '', null),
);

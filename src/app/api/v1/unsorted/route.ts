import { authenticated, readBody } from '@/lib/api/handler';
import { ok } from '@/lib/result';
import * as finance from '@/modules/finance/service';
import { sortPayeeSchema } from '@/modules/finance/validators';

/** Everyone who was paid with no category yet, most often first. */
export const GET = authenticated(async ({ user }) =>
  ok(await finance.unsortedPlaces(user.id, '0000-01-01', '9999-12-31', user.baseCurrency)),
);

/** Files every payment to one of them under a category. */
export const POST = authenticated(async ({ user, request }) => {
  const body = await readBody(request, sortPayeeSchema);
  return body.ok ? finance.categorisePayee(user.id, body.value.key, body.value.category) : body;
});

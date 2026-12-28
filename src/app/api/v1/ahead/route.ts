import { authenticated } from '@/lib/api/handler';
import { ok } from '@/lib/result';
import { todayFor } from '@/modules/dashboard/service';
import { favouritePlace, moneyAhead } from '@/modules/finance/ahead';

/** What there is to spend before the next money comes in, for "Can I buy it?". */
export const GET = authenticated(async ({ user }) => {
  const today = todayFor(user.timezone);
  const [ahead, favourite] = await Promise.all([
    moneyAhead(user.id, user.baseCurrency, today),
    favouritePlace(user.id, user.baseCurrency, today),
  ]);
  return ok({ ...ahead, favourite });
});

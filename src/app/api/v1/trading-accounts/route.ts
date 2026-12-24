import { authenticated, readBody } from '@/lib/api/handler';
import { ok } from '@/lib/result';
import * as repo from '@/modules/trading/repository';
import * as trading from '@/modules/trading/service';
import { tradingAccountSchema } from '@/modules/trading/validators';

/** Each account with the results of its own closed trades. */
export const GET = authenticated(async ({ user }) => {
  const accounts = await repo.listTradingAccounts(user.id);
  return ok(
    await Promise.all(
      accounts.map(async ({ id, name, currency, environment }) => ({
        id,
        name,
        currency,
        environment,
        stats: (await trading.accountPerformance(user.id, id))?.stats,
      })),
    ),
  );
});

export const POST = authenticated(async ({ user, request }) => {
  const body = await readBody(request, tradingAccountSchema);
  return body.ok ? trading.createTradingAccount(user.id, body.value) : body;
});

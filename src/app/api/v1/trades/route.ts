import { authenticated, readBody } from '@/lib/api/handler';
import { ok } from '@/lib/result';
import { paginate, paginationSchema } from '@/lib/query';
import * as repo from '@/modules/trading/repository';
import * as trading from '@/modules/trading/service';
import { executionSchema, tradeSchema } from '@/modules/trading/validators';

/** A trade may come with the fill that opened it, saved together or not at all. */
const bodySchema = tradeSchema.extend({ entry: executionSchema.omit({ side: true }).optional() });

export const GET = authenticated(async ({ user, request }) => {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const pagination = paginationSchema.parse(params);

  const filter = {
    ...(params.account ? { tradingAccountId: params.account } : {}),
    ...(params.status ? { status: params.status } : {}),
    ...(params.symbol ? { symbol: params.symbol.toUpperCase() } : {}),
  };

  const items = await repo.listTrades(user.id, {
    ...filter,
    limit: pagination.pageSize,
    offset: (pagination.page - 1) * pagination.pageSize,
  });

  return ok(paginate(items, items.length, pagination));
});

export const POST = authenticated(async ({ user, request }) => {
  const body = await readBody(request, bodySchema);
  if (!body.ok) return body;

  const { entry, ...input } = body.value;
  const trade = await trading.createTrade(user.id, input);
  if (!trade.ok || !entry) return trade;

  const side = input.direction === 'long' ? 'buy' : 'sell';
  const opened = await trading.addExecution(user.id, trade.value.id, { ...entry, side });
  if (!opened.ok) await repo.deleteTrade(user.id, trade.value.id);
  return opened.ok ? ok(opened.value.trade) : opened;
});

import { z } from 'zod';
import { authenticated, readBody } from '@/lib/api/handler';
import { ok } from '@/lib/result';
import { paginate, paginationSchema, toOffset } from '@/lib/query';
import { ledgerFilter, ledgerParamsSchema } from '@/modules/finance/ledger';
import * as repo from '@/modules/finance/repository';
import * as finance from '@/modules/finance/service';
import { transactionSchema } from '@/modules/finance/validators';

/** Payments, newest first, found the way the website's ledger finds them. */
export const GET = authenticated(async ({ user, request }) => {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const pagination = paginationSchema.parse(params);

  const { limit, offset } = toOffset(pagination);

  const filter = {
    ...ledgerFilter(ledgerParamsSchema.parse(params)),
    ...(params.from ? { from: params.from } : {}),
    ...(params.to ? { to: params.to } : {}),
    // A place as the spending list names it: every spelling of it in that time.
    ...(params.place && params.from && params.to
      ? {
          names:
            (
              await finance.spendingByPlace(user.id, params.from, params.to, user.baseCurrency)
            ).find((p) => p.name === params.place)?.names ?? [],
        }
      : {}),
  };

  const [items, { count, totals }] = await Promise.all([
    repo.searchLedger(user.id, filter, limit, offset),
    repo.ledgerTotals(user.id, filter),
  ]);

  return ok({ ...paginate(items, count, pagination), totals });
});

/**
 * Expense capture — the highest-value mobile write.
 *
 * Amount arrives as a string and is parsed into integer minor units by the
 * service, exactly as on the web. It never passes through a float on either
 * side of the wire. Spending may name its category; one that does not exist
 * yet is made, as it is everywhere else.
 */
const bodySchema = transactionSchema.extend({
  category: z.string().trim().min(1).max(80).optional(),
});

export const POST = authenticated(async ({ user, request }) => {
  const body = await readBody(request, bodySchema);
  if (!body.ok) return body;

  const { category, ...input } = body.value;
  if (category && input.kind === 'expense') {
    input.categoryId = (await finance.ensureExpenseCategory(user.id, category)).id;
  }
  return finance.createTransaction(user.id, input);
});

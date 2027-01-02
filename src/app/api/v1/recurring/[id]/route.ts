import type { Currency } from '@nestedflow/domain/money';
import { authenticated, readBody } from '@/lib/api/handler';
import { notFound, ok } from '@/lib/result';
import * as repo from '@/modules/finance/repository';
import * as finance from '@/modules/finance/service';
import { namedSubscriptionSchema } from '@/modules/finance/validators';

/** The whole bill, as it should be from now on. */
export const PUT = authenticated(async ({ user, request, params }) => {
  if (!params.id) return notFound();
  const body = await readBody(request, namedSubscriptionSchema);
  if (!body.ok) return body;
  const { category, ...input } = body.value;
  if (category) input.categoryId = (await finance.ensureExpenseCategory(user.id, category)).id;
  return finance.saveRecurring(user.id, input, user.baseCurrency as Currency, params.id);
});

export const DELETE = authenticated(async ({ user, params }) =>
  params.id && (await repo.deleteSubscription(user.id, params.id)) ? ok(null) : notFound(),
);

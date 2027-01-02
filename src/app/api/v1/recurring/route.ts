import type { Currency } from '@nestedflow/domain/money';
import { authenticated, readBody } from '@/lib/api/handler';
import { ok } from '@/lib/result';
import { todayFor } from '@/modules/dashboard/service';
import { daysUntil, dueLabel } from '@/modules/finance/recurring';
import * as repo from '@/modules/finance/repository';
import * as finance from '@/modules/finance/service';
import { namedSubscriptionSchema } from '@/modules/finance/validators';

/** Bills and subscriptions, the next one due first. */
export const GET = authenticated(async ({ user }) => {
  const today = todayFor(user.timezone);
  const bills = (await repo.listSubscriptions(user.id)).filter((b) => b.status === 'active');
  return ok(
    bills
      .map(({ id, name, amountMinor, currency, cadence, nextDueOn, accountId, categoryId }) => ({
        id,
        name,
        amountMinor,
        currency,
        cadence,
        nextDueOn,
        accountId,
        categoryId,
        due: dueLabel(nextDueOn, today),
        daysLeft: daysUntil(nextDueOn, today),
      }))
      .sort((a, b) => a.daysLeft - b.daysLeft),
  );
});

export const POST = authenticated(async ({ user, request }) => {
  const body = await readBody(request, namedSubscriptionSchema);
  if (!body.ok) return body;

  const { category, ...input } = body.value;
  if (category) input.categoryId = (await finance.ensureExpenseCategory(user.id, category)).id;
  return finance.saveRecurring(user.id, input, user.baseCurrency as Currency);
});

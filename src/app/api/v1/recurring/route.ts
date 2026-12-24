import { z } from 'zod';
import type { Currency } from '@nestedflow/domain/money';
import { authenticated, readBody } from '@/lib/api/handler';
import { ok } from '@/lib/result';
import { todayFor } from '@/modules/dashboard/service';
import { daysUntil, dueLabel } from '@/modules/finance/recurring';
import * as repo from '@/modules/finance/repository';
import * as finance from '@/modules/finance/service';
import { subscriptionSchema } from '@/modules/finance/validators';

/** Bills and subscriptions, the next one due first. */
export const GET = authenticated(async ({ user }) => {
  const today = todayFor(user.timezone);
  const bills = (await repo.listSubscriptions(user.id)).filter((b) => b.status === 'active');
  return ok(
    bills
      .map(({ id, name, amountMinor, currency, cadence, nextDueOn, accountId }) => ({
        id,
        name,
        amountMinor,
        currency,
        cadence,
        nextDueOn,
        accountId,
        due: dueLabel(nextDueOn, today),
        daysLeft: daysUntil(nextDueOn, today),
      }))
      .sort((a, b) => a.daysLeft - b.daysLeft),
  );
});

/** Like a payment, a bill may name its category, and one that does not exist yet is made. */
const bodySchema = subscriptionSchema.extend({
  category: z.string().trim().min(1).max(80).optional(),
});

export const POST = authenticated(async ({ user, request }) => {
  const body = await readBody(request, bodySchema);
  if (!body.ok) return body;

  const { category, ...input } = body.value;
  if (category) input.categoryId = (await finance.ensureExpenseCategory(user.id, category)).id;
  return finance.addRecurring(user.id, input, user.baseCurrency as Currency);
});

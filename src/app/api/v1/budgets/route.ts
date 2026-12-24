import { z } from 'zod';
import type { Currency } from '@nestedflow/domain/money';
import { authenticated, readBody } from '@/lib/api/handler';
import { ok } from '@/lib/result';
import { todayFor } from '@/modules/dashboard/service';
import { monthStart } from '@/modules/finance/recurring';
import * as repo from '@/modules/finance/repository';
import * as finance from '@/modules/finance/service';

/** Each monthly limit, and what has gone from it since the 1st. */
export const GET = authenticated(async ({ user }) => {
  const today = todayFor(user.timezone);
  const [progress, budgets, categories] = await Promise.all([
    finance.budgetProgress(user.id, monthStart(today), `${today.slice(0, 7)}-31`),
    repo.listBudgets(user.id),
    repo.listCategories(user.id),
  ]);
  return ok(
    progress.map(({ budgetId, categoryId, limitMinor, spentMinor }) => ({
      id: budgetId,
      category: categories.find((c) => c.id === categoryId)?.name ?? '',
      currency: budgets.find((b) => b.id === budgetId)?.currency ?? user.baseCurrency,
      limitMinor,
      spentMinor,
    })),
  );
});

const bodySchema = z.object({ category: z.string(), amount: z.string().max(40) });

/** Setting a category again changes its limit. */
export const POST = authenticated(async ({ user, request }) => {
  const body = await readBody(request, bodySchema);
  if (!body.ok) return body;
  return finance.setMonthlyBudget(
    user.id,
    body.value,
    todayFor(user.timezone),
    user.baseCurrency as Currency,
  );
});

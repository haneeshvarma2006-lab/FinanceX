import { z } from 'zod';
import { authenticated, readBody } from '@/lib/api/handler';
import { notFound } from '@/lib/result';
import * as finance from '@/modules/finance/service';
import { namedTransactionSchema } from '@/modules/finance/validators';

const bodySchema = z.object({ category: z.string().trim().min(1).max(80).nullable() });

/** Moves a payment to a category, by name, or out of any with null. */
export const PATCH = authenticated(async ({ user, request, params }) => {
  if (!params.id) return notFound();
  const body = await readBody(request, bodySchema);
  return body.ok ? finance.setTransactionCategory(user.id, params.id, body.value.category) : body;
});

/** The whole payment, corrected. */
export const PUT = authenticated(async ({ user, request, params }) => {
  if (!params.id) return notFound();
  const body = await readBody(request, namedTransactionSchema);
  if (!body.ok) return body;
  const { category, ...input } = body.value;
  if (category && input.kind === 'expense') {
    input.categoryId = (await finance.ensureExpenseCategory(user.id, category)).id;
  }
  return finance.updateTransaction(user.id, params.id, input);
});

export const DELETE = authenticated(async ({ user, params }) =>
  params.id ? finance.deleteTransaction(user.id, params.id) : notFound(),
);

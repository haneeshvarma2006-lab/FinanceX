import { z } from 'zod';
import { authenticated, readBody } from '@/lib/api/handler';
import { conflict, notFound } from '@/lib/result';
import { todayFor } from '@/modules/dashboard/service';
import * as repo from '@/modules/finance/repository';
import * as finance from '@/modules/finance/service';

/** The due date the person was looking at, so a second tap cannot pay next month too. */
const bodySchema = z.object({ dueOn: z.string() });

export const POST = authenticated(async ({ user, request, params }) => {
  if (!params.id) return notFound();
  const body = await readBody(request, bodySchema);
  if (!body.ok) return body;
  const bill = await repo.findSubscription(user.id, params.id);
  if (!bill) return notFound();
  if (bill.nextDueOn !== body.value.dueOn) return conflict('That bill was already marked paid.');
  return finance.payRecurring(user.id, params.id, todayFor(user.timezone));
});

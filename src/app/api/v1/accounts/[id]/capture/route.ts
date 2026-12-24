import { authenticated } from '@/lib/api/handler';
import { getEnv } from '@/lib/env';
import { notFound, ok } from '@/lib/result';
import * as repo from '@/modules/finance/repository';
import * as finance from '@/modules/finance/service';

/** Turns on automatic tracking and returns the private address, this once. */
export const POST = authenticated(async ({ user, params }) => {
  const result = await finance.turnOnCapture(user.id, params.id ?? '');
  if (!result.ok) return result;
  return ok({ address: `${getEnv().APP_URL}/api/capture/${result.value}` });
});

export const DELETE = authenticated(async ({ user, params }) => {
  if (!params.id) return notFound();
  await repo.deleteCaptureKey(user.id, params.id);
  return ok({ tracked: false });
});

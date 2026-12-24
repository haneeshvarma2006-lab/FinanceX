import type { NextResponse } from 'next/server';
import { z } from 'zod';
import { errorResponse, readBody } from '@/lib/api/handler';
import { sessionResponse } from '@/lib/api/session-response';
import { getRequestContext } from '@/lib/auth/request-context';
import { redeemAppCode } from '@/modules/identity/app-sign-in';

const bodySchema = z.object({
  code: z.string().min(1).max(64),
  claim: z.string().min(1).max(64),
  deviceName: z.string().trim().max(120).optional(),
});

/** Ends it: the browser's code and the app's secret together make a session. */
export async function POST(request: Request): Promise<NextResponse> {
  const body = await readBody(request, bodySchema);
  if (!body.ok) return errorResponse(body.error);

  const { code, claim, deviceName } = body.value;
  const ctx = await getRequestContext();
  const session = await redeemAppCode(code, claim, {
    ...ctx,
    userAgent: deviceName ?? ctx.userAgent,
  });
  return session
    ? sessionResponse(session)
    : errorResponse({ kind: 'forbidden', message: 'That sign-in expired. Please try again.' });
}

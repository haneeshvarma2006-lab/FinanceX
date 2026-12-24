import type { NextResponse } from 'next/server';
import { z } from 'zod';
import { errorResponse, readBody } from '@/lib/api/handler';
import { sessionResponse } from '@/lib/api/session-response';
import { getRequestContext } from '@/lib/auth/request-context';
import * as identity from '@/modules/identity/service';
import { signUpSchema } from '@/modules/identity/validators';

const bodySchema = signUpSchema.extend({ deviceName: z.string().trim().max(120).optional() });

/** The web's sign-up, age check and recorded consent included. */
export async function POST(request: Request): Promise<NextResponse> {
  const body = await readBody(request, bodySchema);
  if (!body.ok) return errorResponse(body.error);

  const { deviceName, ...input } = body.value;
  const ctx = await getRequestContext();
  return sessionResponse(
    await identity.signUp(input, {
      ...ctx,
      client: 'mobile',
      userAgent: deviceName ?? ctx.userAgent,
    }),
  );
}

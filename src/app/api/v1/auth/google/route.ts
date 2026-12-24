import type { NextResponse } from 'next/server';
import { errorResponse, jsonResponse } from '@/lib/api/handler';
import { getEnv } from '@/lib/env';
import { newClaim } from '@/modules/identity/app-sign-in';
import { isGoogleConfigured } from '@/modules/identity/oauth';

export const dynamic = 'force-dynamic';

/** Whether the app should offer Google at all. */
export function GET(): NextResponse {
  return jsonResponse({ available: isGoogleConfigured() });
}

/** Starts it: a page for the phone's browser, and the secret the app keeps meanwhile. */
export function POST(): NextResponse {
  if (!isGoogleConfigured()) {
    return errorResponse({ kind: 'conflict', message: 'Google sign-in is not set up yet.' });
  }
  const { claim, challenge } = newClaim();
  return jsonResponse({ claim, url: `${getEnv().APP_URL}/api/auth/google?app=${challenge}` });
}

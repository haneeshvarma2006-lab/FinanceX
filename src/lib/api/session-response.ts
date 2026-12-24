import type { NextResponse } from 'next/server';
import { rateLimited } from '@/lib/result';
import type { AuthResult } from '@/modules/identity/service';
import { errorResponse, jsonResponse } from './handler';

/** What a native client gets back from signing in or signing up. */
export function sessionResponse(result: AuthResult): NextResponse {
  if (!result.ok) {
    switch (result.error.kind) {
      case 'rate_limited':
        return errorResponse(rateLimited(result.error.retryAfterSeconds).error);
      case 'age_restricted':
        return errorResponse({ kind: 'forbidden', message: result.error.message });
      case 'email_taken':
        return errorResponse({
          kind: 'invalid',
          field: 'email',
          message: 'An account already uses this address',
        });
      default:
        // One message for unknown-address and wrong-password alike, matching
        // the web exactly — a separate API must not become an enumeration
        // oracle the web form is not.
        return errorResponse({
          kind: 'forbidden',
          message: 'That email and password do not match.',
        });
    }
  }

  return jsonResponse(
    {
      token: result.token,
      expiresAt: result.expiresAt.toISOString(),
      user: {
        id: result.user.id,
        email: result.user.email,
        displayName: result.user.displayName,
        timezone: result.user.timezone,
        baseCurrency: result.user.baseCurrency,
      },
    },
    201,
  );
}

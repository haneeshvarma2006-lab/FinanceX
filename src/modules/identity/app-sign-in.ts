import { addMinutes } from 'date-fns';
import { generateSessionToken, hashToken, safeEquals } from '@/lib/security/tokens';
import * as repo from './repository';
import { startSessionForUser, type AuthResult, type RequestContext } from './service';

/**
 * Google sign-in for the phone app, by way of the phone's browser.
 *
 * Google refuses to run inside an app, and a browser can only hand a result
 * back through a `nestedflow://` address, which another app could claim too.
 * So two halves are needed, as in PKCE: the app keeps a secret `claim` and
 * sends only its hash (the challenge) through the browser; the browser hands
 * back a one-time code. Neither the code alone (a nosy app) nor the claim
 * alone (someone who sent the link to another person) opens a session.
 */

const MARK = 'app:';
const CODE_TTL_MINUTES = 5;

export function newClaim(): { claim: string; challenge: string } {
  const claim = generateSessionToken();
  return { claim, challenge: hashToken(claim) };
}

/** Carried where the website keeps the page to land on; `safeRedirectPath` refuses it. */
export function markFor(challenge: string | null): string | null {
  return challenge && /^[0-9a-f]{64}$/.test(challenge) ? MARK + challenge : null;
}

export function challengeIn(redirectTo: string | null | undefined): string | null {
  return redirectTo?.startsWith(MARK) ? redirectTo.slice(MARK.length) : null;
}

/** The page that opens the app again, with the code in it. */
export async function returnToApp(
  userId: string,
  challenge: string,
  now: Date = new Date(),
): Promise<string> {
  const code = generateSessionToken();
  // The handshake table already holds what this needs: hashed, short-lived, used once.
  await repo.insertOAuthState({
    stateHash: hashToken(code),
    codeVerifier: challenge,
    nonce: 'app',
    redirectTo: null,
    linkToUserId: userId,
    expiresAt: addMinutes(now, CODE_TTL_MINUTES),
  });
  return `/app-return?code=${code}`;
}

export async function redeemAppCode(
  code: string,
  claim: string,
  ctx: RequestContext,
  now: Date = new Date(),
): Promise<Extract<AuthResult, { ok: true }> | null> {
  const row = await repo.consumeOAuthState(hashToken(code), now);
  if (row?.nonce !== 'app' || !row.linkToUserId) return null;
  if (!safeEquals(row.codeVerifier, hashToken(claim))) return null;

  const user = await repo.findUserById(row.linkToUserId);
  if (!user) return null;
  const session = await startSessionForUser(user, { ...ctx, client: 'mobile' }, now);
  await repo.insertAuditEntry({
    userId: user.id,
    action: 'auth.google.app_signin',
    entityType: 'user',
    entityId: user.id,
    ip: ctx.ip,
    userAgent: ctx.userAgent,
  });
  return { ok: true, user, ...session };
}

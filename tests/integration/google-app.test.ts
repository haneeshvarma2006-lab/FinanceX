import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reset } from '../db';
import { completeOAuthSignUpAction } from '@/app/(auth)/actions';
import { GET as begin } from '@/app/api/auth/google/route';
import { GET as callback } from '@/app/api/auth/google/callback/route';
import { GET as accounts } from '@/app/api/v1/accounts/route';
import { POST as start } from '@/app/api/v1/auth/google/route';
import { POST as finish } from '@/app/api/v1/auth/google/session/route';
import { safeRedirectPath } from '@/modules/identity/oauth';
import { NextRequest } from 'next/server';

/** Google sign-in for the phone app, start to finish. Only Google itself is played by a stand-in. */

const jar = new Map<string, string>();
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'user-agent': 'vitest' }),
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined),
    set: (name: string, value: string) => void jar.set(name, value),
    delete: (name: string) => void jar.delete(name),
  }),
}));
let handshakes = 0;
vi.mock('@/modules/identity/oauth', async (original) => {
  const real = await original<typeof import('@/modules/identity/oauth')>();
  return {
    ...real,
    isGoogleConfigured: () => true,
    beginGoogleSignIn: () => {
      const state = `state-${(handshakes += 1)}`;
      return {
        url: `https://accounts.google.com/?state=${state}`,
        state,
        stateHash: real.hashState(state),
        codeVerifier: 'verifier',
        nonce: 'nonce',
      };
    },
    completeGoogleSignIn: async () => ({
      subject: 'google-1',
      email: 'asha@example.com',
      emailVerified: true,
      name: 'Asha',
      picture: null,
    }),
  };
});

/** The app's first call, then the browser's trip to Google and back. */
async function throughGoogle() {
  const { claim, url } = await (await start()).json();
  const toGoogle = await begin(new NextRequest(url));
  const state = new URL(toGoogle.headers.get('location')!).searchParams.get('state');
  const back = await callback(
    new NextRequest(`http://localhost/api/auth/google/callback?code=x&state=${state}`),
  );
  return { claim, landed: new URL(back.headers.get('location')!) };
}
const exchange = async (code: string | null, claim: string) => {
  const response = await finish(
    new Request('http://localhost', { method: 'POST', body: JSON.stringify({ code, claim }) }),
  );
  return { status: response.status, data: await response.json() };
};
/** The page a new person fills in, up to where it sends them next. */
async function fillIn(): Promise<string> {
  const form = new FormData();
  form.set('displayName', 'Asha');
  form.set('dateOfBirth', '1990-01-01');
  form.set('acceptedTerms', 'on');
  return completeOAuthSignUpAction({}, form).then(
    () => 'stayed',
    (e: { digest?: string }) => e.digest ?? String(e),
  );
}

beforeEach(async () => {
  jar.clear();
  await reset();
});

describe('Google sign-in for the phone app', () => {
  it('takes a new person through the age check, then lets them straight in', async () => {
    const first = await throughGoogle();
    expect(first.landed.pathname).toBe('/complete-signup');
    const code = /app-return\?code=([\w-]{43})/.exec(await fillIn())?.[1] ?? null;
    expect((await exchange(code, first.claim)).status).toBe(201);

    jar.clear();
    const again = await throughGoogle();
    expect(again.landed.pathname).toBe('/app-return');
    // The browser it borrowed is not left signed in.
    expect([...jar.keys()].filter((name) => name.endsWith('_session'))).toEqual([]);

    const { status, data } = await exchange(again.landed.searchParams.get('code'), again.claim);
    expect(status).toBe(201);
    expect(data.user.email).toBe('asha@example.com');
    const used = await accounts(
      new Request('http://localhost', { headers: { authorization: `Bearer ${data.token}` } }),
      { params: Promise.resolve({}) },
    );
    expect(used.status).toBe(200);
  });

  it('needs both halves, once', async () => {
    await throughGoogle();
    await fillIn();
    jar.clear();
    const mine = await throughGoogle();
    const code = mine.landed.searchParams.get('code');
    const theirs = await (await start()).json();
    // Whoever catches the code has no claim, and trying uses the code up.
    expect((await exchange(code, theirs.claim)).status).toBe(403);
    expect((await exchange(code, mine.claim)).status).toBe(403);

    const next = await throughGoogle();
    const good = next.landed.searchParams.get('code');
    expect((await exchange(good, next.claim)).status).toBe(201);
    expect((await exchange(good, next.claim)).status).toBe(403);
    // The website's own hand-off value is not a code.
    expect((await exchange('state-1', next.claim)).status).toBe(403);
  });

  it('never treats the app’s mark as a page to visit', () => {
    expect(safeRedirectPath(`app:${'a'.repeat(64)}`)).toBe('/today');
  });
});

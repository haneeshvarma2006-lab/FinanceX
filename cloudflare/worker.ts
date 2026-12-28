// @ts-expect-error part of the Workers runtime
import { DurableObject } from 'cloudflare:workers';
// @ts-expect-error built by `pnpm cf:build`
import app from '../.open-next/worker.js';
import { hash, verify } from '../src/lib/security/argon2';

/** Hashes passwords and keeps nothing: see src/lib/security/password.ts for why it is here. */
export class PasswordHasher extends DurableObject {
  hash(plaintext: string): string {
    return hash(plaintext);
  }
  verify(digest: string, plaintext: string): boolean {
    return verify(digest, plaintext);
  }
}

type Env = { APP_URL: string; CRON_SECRET?: string };

const worker = {
  /** Pages live at APP_URL only. The API answers at the old address too, for apps already installed. */
  fetch(request: Request, env: Env, ctx: unknown): Response | Promise<Response> {
    const url = new URL(request.url);
    if (
      request.method === 'GET' &&
      url.host !== new URL(env.APP_URL).host &&
      !url.pathname.startsWith('/api/')
    ) {
      return Response.redirect(new URL(url.pathname + url.search, env.APP_URL).toString(), 308);
    }
    return app.fetch(request, env, ctx);
  },

  /** The daily bill reminders: the app's own guarded route. */
  async scheduled(_event: unknown, env: Env, ctx: unknown) {
    const response: Response = await app.fetch(
      new Request(`${env.APP_URL}/api/cron/reminders`, {
        headers: { authorization: `Bearer ${env.CRON_SECRET ?? ''}` },
      }),
      env,
      ctx,
    );
    // Thrown, so a failed run shows as failed in the Cloudflare dashboard.
    if (!response.ok) throw new Error(`Reminders job answered ${response.status}`);
  },
};

export default worker;

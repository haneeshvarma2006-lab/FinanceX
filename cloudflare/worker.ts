// @ts-expect-error built by `pnpm cf:build`
import app from '../.open-next/worker.js';

type Env = { APP_URL: string; CRON_SECRET?: string };

const worker = {
  fetch: app.fetch,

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

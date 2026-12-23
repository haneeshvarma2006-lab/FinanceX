import { z } from 'zod';

import { emailFrom } from './brand';

/**
 * Environment contract. The process refuses to start when it is not satisfied,
 * which is deliberately louder than discovering a missing secret at the moment
 * a user tries to sign in.
 */
const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

    /**
     * z.string().url() alone is too permissive here: it accepts "localhost:5432",
     * reading "localhost" as the scheme. That would pass boot validation and then
     * fail at connection time with a far less obvious error, so the scheme is
     * checked explicitly.
     */
    DATABASE_URL: z.string().refine(
      (value) => {
        try {
          const { protocol, hostname } = new URL(value);
          return (protocol === 'postgres:' || protocol === 'postgresql:') && hostname !== '';
        } catch {
          return false;
        }
      },
      { message: 'DATABASE_URL must be a postgres:// or postgresql:// connection string' },
    ),

    /**
     * Used to derive secondary keys. Must be at least 32 bytes of real entropy.
     * Generate with: openssl rand -base64 48
     */
    AUTH_SECRET: z.string().min(32, 'AUTH_SECRET must be at least 32 characters'),

    /** Absolute origin, used for cookie and redirect safety checks. */
    APP_URL: z
      .string()
      .refine(
        (value) => {
          try {
            const { protocol } = new URL(value);
            return protocol === 'http:' || protocol === 'https:';
          } catch {
            return false;
          }
        },
        { message: 'APP_URL must be an http:// or https:// origin' },
      )
      .default('http://localhost:3000'),

    /** Sessions expire absolutely at this age, regardless of activity. */
    SESSION_ABSOLUTE_DAYS: z.coerce.number().int().positive().default(30),
    /** Sessions expire this long after the last request. */
    SESSION_IDLE_HOURS: z.coerce.number().int().positive().default(72),

    /**
     * Google OAuth/OIDC. Optional: without a client id and secret the Google
     * button is not rendered and the routes refuse rather than half-working.
     * These are credentials — they come from a Google Cloud project the operator
     * creates, and there is no default that could possibly be correct.
     */
    GOOGLE_CLIENT_ID: z.string().min(1).optional(),
    GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),

    /**
     * Email transport.
     *
     * "console" writes the message to the server log and sends nothing — the
     * honest default when no provider is configured. "resend" delivers through
     * Resend's HTTP API and needs RESEND_API_KEY. "none" disables sending.
     */
    EMAIL_TRANSPORT: z.enum(['console', 'resend', 'none']).default('console'),

    /**
     * The From address. With Resend this must be on a domain verified in the
     * Resend account; `onboarding@resend.dev` works without one, but only
     * delivers to the Resend account owner's own address.
     */
    EMAIL_FROM: z.string().default(emailFrom('no-reply@localhost')),

    /** Required when EMAIL_TRANSPORT is "resend". A credential: never logged. */
    RESEND_API_KEY: z.string().min(1).optional(),

    /**
     * Where bill photos are kept.
     *
     * "auto" uses the R2 bucket on Cloudflare, or Vercel Blob when BLOB_READ_WRITE_TOKEN is set (Vercel adds
     * it when a Blob store is connected to the project) and otherwise keeps
     * no photos. "local" writes to BILL_STORAGE_DIR on this machine — for
     * development and the end-to-end tests only; a serverless host has no
     * lasting disk. "none" keeps no photos.
     */
    BILL_STORAGE: z.enum(['auto', 'vercel-blob', 'local', 'none']).default('auto'),
    BILL_STORAGE_DIR: z.string().default('.data/bills'),
    /** The Vercel Blob store's token. A credential: never logged. */
    BLOB_READ_WRITE_TOKEN: z.string().min(1).optional(),

    /**
     * Web Push (notifications on a phone with the app closed). A VAPID key
     * pair identifies this server to the browsers' push services: generate
     * one with `npx web-push generate-vapid-keys`. The subject is a contact
     * address the push services can reach the operator at (mailto: or https:).
     * All three set and well formed, push is on; otherwise it is simply off —
     * a malformed value never stops the app from starting. The private key is
     * a credential: never logged, never sent to a browser.
     */
    VAPID_PUBLIC_KEY: z
      .string()
      .regex(/^[A-Za-z0-9_-]{80,100}$/)
      .optional()
      .catch(undefined),
    VAPID_PRIVATE_KEY: z
      .string()
      .regex(/^[A-Za-z0-9_-]{40,50}$/)
      .optional()
      .catch(undefined),
    /**
     * "webpush" sends through the browsers' push services. "log" writes each
     * push to the server log and counts it delivered — for tests, where no
     * push service can be reached; never for real people.
     */
    PUSH_TRANSPORT: z.enum(['webpush', 'log']).default('webpush').catch('webpush'),
    VAPID_SUBJECT: z
      .string()
      .regex(/^(mailto:\S+@\S+|https:\/\/\S+)$/)
      .optional()
      .catch(undefined),
    /**
     * The shared secret the host's cron sends as "Authorization: Bearer …" to
     * the daily reminders job. Unset, the job refuses every call. A
     * credential: never logged.
     */
    CRON_SECRET: z.string().min(16).optional(),
    /**
     * Live markets. Crypto streams from Binance's public feed and needs
     * nothing. Spot gold, forex and shares need a market-data key: Alpha
     * Vantage is used when its key is set, otherwise Twelve Data. Without
     * either, those tiles say so instead of showing a price. Credentials:
     * the browser never sees them.
     */
    ALPHA_VANTAGE_API_KEY: z.string().min(8).optional(),
    /**
     * Alpha Vantage's allowance. The free key allows 25 requests a day and
     * 5 a minute; a paid plan has no daily cap (set 0) and more per minute.
     * The app never spends past these, across every server instance.
     */
    ALPHA_VANTAGE_DAILY_LIMIT: z.coerce.number().int().min(0).max(1_000_000).default(25),
    ALPHA_VANTAGE_PER_MINUTE: z.coerce.number().int().min(1).max(10_000).default(5),
    TWELVE_DATA_API_KEY: z.string().min(8).optional(),
    /**
     * How often each keyed price is refreshed, shared by every viewer. Left
     * unset, it follows the provider's allowance: on a daily-capped plan the
     * day's requests are spread across the day rather than spent by noon.
     */
    MARKET_POLL_SECONDS: z.coerce.number().int().min(10).max(86_400).optional(),

    /**
     * Maximum Postgres connections held by ONE instance of this process.
     *
     * This matters far more on a serverless host than on a server. A long-lived
     * server is one process holding one pool; a serverless platform runs many
     * instances concurrently, and each one opens its own pool, so the real
     * connection count is this number times however many instances are warm.
     * Ten of those against a default `max_connections` of 100 exhausts the
     * database at ten instances.
     *
     * Behind a transaction-mode pooler (PgBouncer, or a provider's pooled
     * endpoint) set this low — 1 or 2 — and let the pooler do the multiplexing.
     */
    DATABASE_MAX_CONNECTIONS: z.coerce.number().int().min(1).max(100).default(10),

    /**
     * Only enable behind a proxy that overwrites X-Forwarded-For. With no such
     * proxy, a caller can set the header themselves and walk past per-IP limits.
     */
    TRUST_PROXY_HEADERS: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
  })
  .superRefine((env, ctx) => {
    // Choosing a provider without its credential would otherwise boot fine and
    // fail on the first send — as a user staring at a reset form that never
    // delivers. Refuse at startup instead.
    if (env.BILL_STORAGE === 'vercel-blob' && !env.BLOB_READ_WRITE_TOKEN) {
      ctx.addIssue({
        code: 'custom',
        path: ['BLOB_READ_WRITE_TOKEN'],
        message: 'BLOB_READ_WRITE_TOKEN is required when BILL_STORAGE is "vercel-blob"',
      });
    }
    if (env.EMAIL_TRANSPORT === 'resend' && !env.RESEND_API_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['RESEND_API_KEY'],
        message: 'RESEND_API_KEY is required when EMAIL_TRANSPORT is "resend"',
      });
    }
  });

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

/**
 * An empty string means "not set", not "set to nothing".
 *
 * Hosting platforms create variables with blank values when you add a key and
 * leave the field empty, and a blank value otherwise defeats every default
 * above: `z.default()` only fires on `undefined`, so a blank
 * TRUST_PROXY_HEADERS fails the enum and a blank SESSION_IDLE_HOURS coerces to
 * 0 and fails the bound. The result is a build that dies on variables the
 * operator never meant to set.
 */
function presentVariables(): Record<string, string | undefined> {
  return Object.fromEntries(Object.entries(process.env).filter(([, value]) => value !== ''));
}

export function getEnv(): Env {
  if (cached) return cached;

  const parsed = schema.safeParse(presentVariables());

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`)
      .join('\n');
    throw new Error(
      `Invalid environment configuration.\n${issues}\n\n` +
        `Copy .env.example to .env and fill in the values.`,
    );
  }

  cached = parsed.data;
  return cached;
}

/**
 * Which variables are wrong, by NAME only — never by value.
 *
 * For diagnostics that must work precisely when `getEnv()` would throw. The
 * names are safe to show; the values are secrets, and a message like "must be
 * at least 32 characters" is as far as this goes.
 */
export function inspectEnv(): { ok: true } | { ok: false; invalid: string[] } {
  const parsed = schema.safeParse(presentVariables());
  if (parsed.success) return { ok: true };
  const invalid = [...new Set(parsed.error.issues.map((i) => i.path.join('.') || '(root)'))];
  return { ok: false, invalid: invalid.sort() };
}

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

/**
 * Whether DATABASE_URL names this machine. Non-throwing, for diagnostics.
 *
 * On a hosting platform "localhost" is the function instance, never the
 * database, and a connection string copied from a developer's `.env` is the
 * most common first-deploy failure there is.
 */
export function databaseUrlIsLoopback(): boolean {
  try {
    return LOOPBACK_HOSTS.has(new URL(process.env.DATABASE_URL ?? '').hostname);
  } catch {
    return false;
  }
}

/** Test-only: forget the memoised value so a test can vary the environment. */
export function resetEnvCache(): void {
  cached = undefined;
}

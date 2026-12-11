# Deploying Nested Flow to Vercel

**Live at <https://nested-flow.vercel.app>** — Vercel project `nested-flow`,
functions in `sin1` (Singapore), database on Neon (project `rough-voice-18829501`,
`aws-ap-southeast-1`, pooled endpoint).

Verified end to end on 2026-09-25 by a real sign-up through the production
site: the user row was written with an `$argon2id$` hash (so the native module
runs on Vercel), a live session was created, and onboarding wrote its consents,
preferences, starter rules and an `auth.signup.success` audit entry.

The database schema was checked against a database migrated by
`pnpm db:migrate`: identical fingerprint across all 574 columns, indexes,
constraints, triggers and migration records. Future `pnpm db:migrate` runs
against it will see all 9 migrations as applied.

## The build used to fail, and why

The database pool was constructed at module scope. `next build` imports every
route module to read its exported configuration, so that construction ran
during the build — and it calls `getEnv()`:

```
Failed to collect configuration for /api/auth/google/callback
  [cause]: Invalid environment configuration.
    - DATABASE_URL: Invalid input: expected string, received undefined
    - AUTH_SECRET: AUTH_SECRET must be at least 32 characters
```

The build therefore demanded production secrets on a step that never touches a
database. The OAuth callback was simply the first route Next happened to
collect; any of them would have done it.

Two changes fix it, and `tests/unit/build-independence.test.ts` fails if either
is undone:

1. The pool and the Drizzle client are built on first use, not at import time.
2. A blank environment variable is treated as unset. A platform creates
   variables with empty values when you add a key and leave the field blank,
   and `z.default()` only fires on `undefined` — so a blank
   `TRUST_PROXY_HEADERS` failed the enum, and a blank `SESSION_IDLE_HOURS`
   coerced to `0` and failed its bound. That alone would have failed the build
   even with the three required secrets set correctly.

**Check your Vercel project for blank variables.** It currently defines
`DATABASE_URL`, `AUTH_SECRET`, `APP_URL`, `SESSION_ABSOLUTE_DAYS`,
`SESSION_IDLE_HOURS` and `TRUST_PROXY_HEADERS`. Their values are secret and
could not be read from here, but the last three have sensible defaults and are
better deleted than left blank.

---

## 1. What is in the repository

| File             | Purpose                                                                   |
| ---------------- | ------------------------------------------------------------------------- |
| `vercel.json`    | Install and build commands, region, headers for the paths the proxy skips |
| `.vercelignore`  | Keeps tests, docs and fixtures out of the upload                          |
| `next.config.ts` | Marks `@node-rs/argon2` external so the native binary is not bundled      |

### Why the region is `sin1`

Functions run next to the database. The Neon database is in
`aws-ap-southeast-1` (Singapore), so functions run in Singapore too. They were
first set to Mumbai (`bom1`) to be near Indian users, but that put every
database query across the Mumbai–Singapore link, and a page makes several —
the user noticed it as lag switching between tabs. A visitor's one request to
Singapore costs a few tens of milliseconds once; a query across regions costs
it every time. **Keep the functions and the database in the same region.**

Region selection may depend on your Vercel plan. If the deployment is rejected
for that reason, remove the `regions` key and accept the default.

---

## 2. A database, and the one thing that will bite you

Any managed Postgres works — Neon, Supabase, RDS. **Use the pooled connection
string, not the direct one.**

This is the failure mode worth understanding before it happens at 2am. A
long-lived server is one process holding one connection pool. A serverless
platform runs many instances at once, and **each instance opens its own pool**.
With the old hard-coded `max: 10`, ten warm instances would open a hundred
connections and exhaust a default Postgres `max_connections`. Sign-in then
fails for everyone, and the logs blame the database rather than the deployment
shape.

The pool size is now configurable. Behind a transaction-mode pooler set:

```
DATABASE_MAX_CONNECTIONS=1
```

and let the pooler do the multiplexing. Without a pooler, keep it small and
size it deliberately against your database's `max_connections`.

If you later see connection pressure anyway, Vercel documents
`attachDatabasePool` from `@vercel/functions`, which ties pool lifecycle to the
function lifecycle:
<https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package>.
**This is not wired up** — it would add a Vercel-specific dependency to the
database path, and it is not something this build could test.

---

## 3. Environment variables

Set these in Project Settings → Environment Variables.

| Variable                   | Value                             | Notes                                              |
| -------------------------- | --------------------------------- | -------------------------------------------------- |
| `DATABASE_URL`             | Your **pooled** connection string | Required. The process refuses to boot without it   |
| `AUTH_SECRET`              | `openssl rand -base64 48`         | Required, ≥32 chars. **Never reuse the dev value** |
| `APP_URL`                  | `https://your-domain`             | Must be the real HTTPS origin — see below          |
| `DATABASE_MAX_CONNECTIONS` | `1` behind a pooler               | Defaults to 10, which is wrong for serverless      |
| `TRUST_PROXY_HEADERS`      | `true`                            | **Set this on Vercel** — see below                 |

### Live markets: `ALPHA_VANTAGE_API_KEY`

Crypto on Live markets needs nothing. Spot gold and silver, forex, and US and
Indian (BSE) shares need a market-data key:

1. Get a free key at <https://www.alphavantage.co/support/#api-key>.
2. Add `ALPHA_VANTAGE_API_KEY` in Project Settings → Environment Variables
   (Production and Preview), and mark it **Sensitive**.
3. Redeploy (Deployments → ⋯ → Redeploy). Env changes only reach new builds.

The free key allows **25 requests a day and 5 a minute**. The app counts every
request in the database and never goes past `ALPHA_VANTAGE_DAILY_LIMIT` (25) or
`ALPHA_VANTAGE_PER_MINUTE` (5); unset, it spreads the day's requests so a full
list of six refreshes about every six hours, and keeps the last real price on
screen, marked with its time, when the day is spent. On a paid plan set
`ALPHA_VANTAGE_DAILY_LIMIT=0` (no daily cap), `ALPHA_VANTAGE_PER_MINUTE` to the
plan's rate, and `MARKET_POLL_SECONDS=60`.

### `APP_URL` is not cosmetic

Two things switch on it. The session cookie only takes the `__Host-` prefix
when the origin is `https://`, and HSTS is only sent when the build is not in
development. Point it at the real origin or you silently lose both.

### `TRUST_PROXY_HEADERS` must be `true` here

It defaults to `false` on purpose: with no trusted proxy, a caller can forge
`X-Forwarded-For` and walk past per-IP rate limits. Vercel _is_ a trusted proxy
and overwrites that header, so the safe setting flips. Leave it `false` and
every anonymous request shares one rate-limit bucket, which is the degraded
mode the code falls back to — it will not break, it will just throttle real
users together.

---

## 4. Migrations

Vercel does not run them, and they are deliberately not in the build command:
a build runs on every preview deployment, and migrating a production database
from a preview build is how you lose data.

Run them yourself, against production, after provisioning and before the first
real traffic:

```bash
DATABASE_URL='<direct, non-pooled connection string>' pnpm db:migrate
```

Use the **direct** connection string here, not the pooled one. Migrations take
locks and run DDL; transaction-mode poolers handle that badly.

`drizzle-kit` generates forward migrations only. There is no down migration and
no rollback path — see `docs/OPEN-DECISIONS.md` D-15, which is still open.

---

## 5. If the site shows "This page couldn't load"

Open **`/api/health`** on the deployment. It checks the three things behind
nearly every first-deploy failure and says which one it is, by name, without
ever printing a value:

| It says                                        | Meaning and fix                                                                         |
| ---------------------------------------------- | --------------------------------------------------------------------------------------- |
| `environment FAIL invalid or missing: X`       | Every page errors. Set `X` properly in Project Settings, then redeploy.                 |
| `database FAIL ...` with a localhost hint      | `DATABASE_URL` points at `localhost` — on Vercel that is the function, not a database.  |
| `database FAIL connection refused / not found` | The connection string is wrong or the database is not reachable from Vercel.            |
| `migrations FAIL never been run`               | Pages load, but sign-up and sign-in error. Run `pnpm db:migrate` against that database. |
| `status: ok`                                   | Configuration is fine; the fault is elsewhere.                                          |

Which pages break tells you the same thing. A bad environment breaks every
page, the homepage included. A database problem leaves the homepage and the
sign-up form loading, and fails when the form is submitted.

## 6. After the first deploy, check these

Do not assume any of them:

- [ ] `curl -sI https://your-domain` shows `Strict-Transport-Security` and a
      `Content-Security-Policy` with a fresh `nonce-` value on each request.
- [ ] The session cookie is named `__Host-nestedflow_session`. If the prefix is
      missing, `APP_URL` is wrong.
- [ ] Sign-up, sign-in and sign-out work. Sign-up exercises argon2, which is
      the native module most likely to break in a bundled deployment.
- [ ] `/manifest.webmanifest`, `/icon.svg`, `/icons/icon-192.png` and `/sw.js` all return 200.
- [ ] Rate limiting attributes requests to distinct IPs, not one shared bucket.
- [ ] Watch the database connection count under a little concurrent load.

---

## 7. What is still missing

Deploying does not make this launch-ready. From `docs/RELEASE-CHECKLIST.md`,
still outstanding:

- **Password reset needs a verified sending domain.** It is built and live
  behind `EMAIL_TRANSPORT=resend`, but Resend delivers only to the account
  owner until a domain is verified. See _Email_ below.
- **The name is not cleared** — see `docs/NAME-RESEARCH.md`.
- **Legal pages are drafts** and say so on their face.
- **No backups, no monitoring, no external security review.**
- **CI runs on every push** (lint, types, unit and integration tests, build, and the
  browser suite), but no one has to approve a red build before it deploys.

A private staging deployment is reasonable now. A public one is not.

## Email (password reset)

Password reset is offered only when email can reach users. To turn it on:

1. Create a Resend account and an API key: <https://resend.com>.
2. In Vercel set `EMAIL_TRANSPORT=resend`, `RESEND_API_KEY=<key>`, and
   `EMAIL_FROM`, then redeploy.
3. `EMAIL_FROM` decides who can receive mail:
   - `Nested Flow <onboarding@resend.dev>` needs no domain, but Resend delivers
     it **only to the address that owns the Resend account**. Good for proving
     the flow, useless for real users.
   - `Nested Flow <no-reply@your-domain>` reaches everyone, once that domain is
     verified in Resend (SPF and DKIM records). `nested-flow.vercel.app` cannot
     be verified: the DNS belongs to Vercel, not to you.

A delivery failure is recorded in `email_log` with the provider's HTTP status
and never crashes the request. `/api/health` does not check email.

## Push notifications (reminders with the app closed)

Bill reminders, price alerts and the rest can reach a phone's lock screen even
when Nested Flow is closed, through the browsers' own push services. Off until
three variables are set:

1. Make a key pair once, anywhere with Node:
   `npx web-push generate-vapid-keys`. Keep it: a new pair signs every device
   out of notifications.
2. In Vercel set `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` from that pair, and
   `VAPID_SUBJECT` to a way to reach you, as `mailto:you@example.com` or an
   `https://` address. Mark the private key Sensitive. Redeploy.
3. On a phone: open the site, install it (Android: Chrome menu → Install app;
   iPhone: Share → Add to Home Screen, then open it from there), go to
   Settings → Notifications and tap Turn on, then Send a test.

A malformed or missing value never stops the app from starting; push simply
stays off and the settings page says so. `PUSH_TRANSPORT=log` exists for tests
only and must not be set here.

## The daily reminders job

`vercel.json` asks Vercel Cron to call `/api/cron/reminders` once a day (02:30
UTC, 08:00 in India). It sends each bill reminder that is due, as an in-app
notification, a push and, when email is set up, an email, once per due date.
It refuses every call until `CRON_SECRET` is set:

1. Generate a long random value (`openssl rand -hex 32`).
2. Set it as `CRON_SECRET` in Vercel (Sensitive) and redeploy. Vercel sends it
   to the job as `Authorization: Bearer <CRON_SECRET>`.

Without it, reminders still appear whenever someone opens Today; they just do
not arrive on their own.

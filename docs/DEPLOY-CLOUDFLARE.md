# Running on Cloudflare

Everything runs on Cloudflare: the app is a Worker, the database is D1, bill
photos (optional) are in R2, and the daily reminders are a cron trigger.
`wrangler.jsonc` lists all of it.

## What it needs

- **Workers Paid (from $5 a month).** Hashing a password takes roughly a tenth
  of a second of CPU. The free plan allows 10 ms per request, and 50 database
  queries per request.
- **R2, only for bill photos.** Without it the scanner still reads bills and
  keeps no photo. To add it: switch R2 on in the dashboard, run
  `wrangler r2 bucket create nested-flow-bills`, uncomment `r2_buckets` in
  `wrangler.jsonc` and deploy.

## Deploying

From GitHub (every push to the chosen branch goes live): open the Worker
`nested-flow` → Settings → Builds → Connect, choose this repository, with

| Setting        | Value                              |
| -------------- | ---------------------------------- |
| Build command  | `pnpm cf:build`                    |
| Deploy command | `npx opennextjs-cloudflare deploy` |

The key Cloudflare makes for these builds may not change the database. When a
push adds a file to `db/migrations`, run `pnpm db:migrate` first, or give that
key D1 edit rights and put `pnpm db:migrate &&` before the deploy command.

From a computer signed in with `wrangler login`: `pnpm cf:deploy` does it all.

The database changes before the new code goes live, so a migration must also
work with the code that is still running.

## Secrets

Set each once with `wrangler secret put NAME`, or in the dashboard under the
Worker's Settings → Variables and secrets. `.env.example` explains every one.

| Name                                                     | Needed for                              |
| -------------------------------------------------------- | --------------------------------------- |
| `AUTH_SECRET`                                            | Required. `openssl rand -base64 48`     |
| `CRON_SECRET`                                            | Reminder emails. `openssl rand -hex 32` |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Phone notifications                     |
| `EMAIL_TRANSPORT`, `EMAIL_FROM`, `RESEND_API_KEY`        | Real email                              |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`               | Google sign-in; redirect address below  |
| `ALPHA_VANTAGE_API_KEY` or `TWELVE_DATA_API_KEY`         | Gold, forex and share prices            |

Google's redirect address is `${APP_URL}/api/auth/google/callback`. When the
address of the site changes, change `APP_URL` in `wrangler.jsonc` too.

## The address

The site is at `nestedflow.pages.dev`. That is a Cloudflare Pages project with
one file, `cloudflare/pages/_worker.js`, which hands every request to the Worker
through a service binding called `APP`. It only needs deploying again if that
file changes:
`npx wrangler pages deploy cloudflare/pages --project-name nestedflow --branch main`.
The Worker's own `workers.dev` address sends pages to `APP_URL` and still answers
`/api/`, for apps installed before the move.

## Checking and undoing

- `/api/health` says whether the settings, database and migrations are right.
- `wrangler rollback` puts the previous version of the code back. It does not
  undo a migration.
- `wrangler d1 time-travel restore nested-flow --timestamp=…` puts the database
  back to an earlier minute (30 days back on the paid plan, 7 on the free one).
  Everything recorded since is lost.

## On your own computer

`pnpm db:migrate:local`, then `pnpm dev`. That uses a local copy of D1 and R2
(`env.local` in `wrangler.jsonc`) and never touches the live database.

# Deploy TakaFlow to Cloudflare Workers

One Worker serves everything from one address. The web app is served as static files,
which Cloudflare does not count as Worker requests. Only `/api/*`, `/billing/*` and
`/health/*` run the API code in `apps/api/src/worker.ts`. The API reaches Supabase
Postgres through [Hyperdrive](https://developers.cloudflare.com/hyperdrive/), which keeps
the database connections pooled near the database. Workers, Workers Builds and
Hyperdrive all have free plans: Hyperdrive allows 100,000 queries a day there.

The VPS setup in [DEPLOYMENT_RUNBOOK.md](DEPLOYMENT_RUNBOOK.md) still works; nothing
here changes it.

## 1. Database connection (Hyperdrive)

1. The runtime login `takaflow_runtime` must exist (`supabase/ops/runtime-role.sql`) and
   have a password you know. To set a new one, run in Supabase's SQL editor:
   `alter role takaflow_runtime password '…';` with a long random password.
2. In Supabase, open **Connect** and copy the **Session pooler** host and port.
   The user name is `takaflow_runtime.PROJECT_REF`.
3. In Cloudflare, open **Storage & databases → Hyperdrive → Create configuration**.
   Name it `takaflow`, enter the pooler host, port, database `postgres`, that user name
   and password. Turn **caching off**: every query runs inside a transaction and must
   read fresh data.
4. Put the configuration's id into `hyperdrive[0].id` in `wrangler.jsonc`.

## 2. The Worker

1. On GitHub, give the **Cloudflare Workers and Pages** app access to this repository
   (Settings → Applications → Installed GitHub Apps → Configure). Without it, pushes
   do not start builds.
2. In Cloudflare, open **Workers & Pages → Create → Import a repository**, pick
   TakaFlow, keep the name `takaflow` (it must match `wrangler.jsonc`), branch `main`.
   Deploy command `npx wrangler deploy` (it runs `npm run build:cloudflare` itself, so the build command can stay `npm run build`).
3. Under the Worker's **Settings → Variables and secrets**, add the secret
   `PROMO_SECRET` (at least 32 random characters, never changed later). Add the three
   SSLCOMMERZ or the three AI values only when enabling those features.

Public values live in `wrangler.jsonc` (`vars`) and `.env.cloudflare`.
The app's address is `https://takaflow.amarghor.bd` (a Cloudflare custom domain set in
`routes`); `https://takaflow.mohammadabulhayatt.workers.dev` keeps working too. If the address
changes, change `routes` and `vars` and push.

## 3. Supabase Auth

Set **Site URL** to the Worker's address and allow it and `/admin` as redirect URLs.
Configure custom SMTP: Supabase's built-in sender only mails the project's own team, so
customers would get no sign-up codes. The rest of the Auth settings (OTP length, templates,
TOTP) are as in [DEPLOYMENT_RUNBOOK.md](DEPLOYMENT_RUNBOOK.md#1-prepare-supabase).

## 4. Check

`/health/live` and `/health/ready` should both answer `"status":"ok"`. Then sign up with a
real mailbox, add a wallet and an entry, and switch languages.

## Local run

`npm run build:cloudflare && npx wrangler dev` serves the same Worker on port 8787. Point
`hyperdrive[0].localConnectionString` at a local database with the migrations and the
runtime role, and put development values in `.dev.vars` (not committed).

Provider logos: on Workers there is no image library, so the admin page shrinks a logo to
a WebP of at most 128 pixels in the browser and the API only checks it. Browsers that
can't make WebP (older Safari) can't upload logos to the Workers deployment.

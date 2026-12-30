# TakaFlow

Bangladesh-first, BDT-only personal finance for responsive web and bundled Android.
English is the default UI language; Bengali is a first-class, one-click alternative.

## Deploy

Use [the Cloudflare guide](docs/CLOUDFLARE.md) to run TakaFlow on Cloudflare Workers, or the [Coolify deployment runbook](docs/DEPLOYMENT_RUNBOOK.md) to deploy the web
and API containers from Git with a dedicated Supabase project. The [environment template](.env.example)
lists the resource variables. The deployment smoke test runs with `npm run test:release`.

Original handoffs and the reference image remain unchanged. Start with
[foundation review](docs/FOUNDATION_REVIEW.md), [requirements](docs/PRODUCT_REQUIREMENTS.md)
and [implementation plan](docs/IMPLEMENTATION_PLAN.md).

Open the [implementation status](docs/IMPLEMENTATION_STATUS.md) for current features and
verification. Run `npm run dev:local` for the real local application with database and email
verification, or use the standalone gallery for design review.

## Local development

Use Node 24 and npm. Run `npm ci`, `npm run dev`, then open the printed localhost URL.
`npm run check` runs type checking, unit tests and the production build.
`npm run test:db` uses an isolated disposable PostgreSQL Docker container.
`npm run test:ui` captures both locales at mobile/tablet/desktop sizes; requires Chrome
at `/usr/bin/google-chrome` or `CHROME_PATH` pointing to a Chromium browser.
No Supabase account or AI key is needed for the clearly labeled foundation preview.

The local runner generates its own configuration. Never put private keys in `VITE_*`.

## This workspace without host Node

The inspection found Docker but no system Node/npm. For a containerized preview, from this folder:

```sh
docker run --rm -it -u "$(id -u):$(id -g)" \
  -p 127.0.0.1:5173:5173 -v "$PWD:/workspace" -w /workspace \
  node:24.19.0-bookworm-slim npm run dev -- --host 0.0.0.0
```

Install dependencies first with the same volume/user options and `npm ci` if `node_modules` is absent.
The current session also has a temporary toolchain at `/tmp/takaflow-toolchain`; it is not a permanent installation.

## Operator console and subscription design

Open `/admin` on the local Vite server for the super-admin preview. Ten screens cover users,
subscriptions, future plans, access codes, providers, categories, support, audit and platform settings.
The user app shares the browser-local demo catalog and adds category/source creation, provider-based
wallet setup and a My Plan redemption screen. English is default; Bengali is available in both.

Demo changes persist in `takaflow.saas-demo.v1` browser storage; they are fictional, not an admin
authorization or billing system. `TAKAFLOW-FOUNDERS` is a sample code for the sample user. The fixture
clock is explicitly 27 November 2026 for repeatable expiry examples. No real email/payment occurs.
Run `npm run test:saas-ui` for admin/customer interaction checks. See [SaaS review](docs/saas/REVIEW.md).

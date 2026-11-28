# Deploy TakaFlow to a Coolify VPS

The Git-backed Docker Compose deployment runs the TakaFlow web server and API on the VPS.
Supabase provides PostgreSQL and Auth. Use a separate production Supabase project and a
separate staging project for provider and recovery tests. Coolify terminates HTTPS and sends
requests to the `web` service on internal port `8080`. The API is reachable through that web
service on the same public origin.

## 1. Prepare Supabase

1. In a new project, link the repository checkout with the [Supabase CLI](https://supabase.com/docs/reference/cli/introduction). Review the migration list before applying it.

   ```sh
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase db push --dry-run
   supabase db push
   ```

   For an existing project, first inspect the migration history and take a database backup.
   The target database must supply Supabase's Auth schema. The repo's local bootstrap is a
   test fixture. The migration login owns the application schema; keep its credentials outside
   Coolify and outside Git.

2. Connect with `psql` as the database administrator using the project connection and verified TLS.
   Apply [runtime-role.sql](../supabase/ops/runtime-role.sql), then set a strong password using
   the interactive `\password` command.

   ```text
   \i supabase/ops/runtime-role.sql
   \password takaflow_runtime
   ```

   Use this restricted role for `DATABASE_URL`. Use the direct endpoint if the VPS can connect
   to it. For an IPv4-only VPS, use the Supabase session pooler with the project suffix in the
   username (for example, `takaflow_runtime.PROJECT_REF`). The application verifies database TLS
   and the hostname. Supply the issuing CA certificate as a multiline `DATABASE_CA_PEM` when
   required for the chosen endpoint. Keep SSL options out of the app's `DATABASE_URL`. Percent-encode
   special characters in the connection password. [Supabase connection and TLS documentation](https://supabase.com/docs/guides/database/connecting-to-postgres)

3. Set the Auth Site URL to the public web origin and allow the exact web root and `/admin`
   redirect URLs. Enable email confirmation and TOTP enrollment and verification.
   Configure custom SMTP with a verified sender. Set the email OTP length to **6**, expiry to
   **600 seconds**, and resend interval to **60 seconds**. Paste
   [confirmation.html](../supabase/templates/confirmation.html) into **Confirm signup** and
   [recovery.html](../supabase/templates/recovery.html) into **Reset password**.
   Leave SMTP link rewriting disabled for Auth emails.
   [Supabase SMTP configuration](https://supabase.com/docs/guides/auth/auth-smtp)

4. If you enable Google sign-in, configure Google OAuth in Supabase and use the exact provider
   callback from the Supabase dashboard. Use the app's `/privacy` URL in the OAuth application
   configuration. Complete a staging sign-in before enabling the Google button in production.

## 2. Create the Coolify application

1. Add a Git-based application from [the TakaFlow repository](https://github.com/abulhayat-assdi/TakaFlow).
   Use a GitHub App or a repository deploy key for a private repository.
2. Select branch `main`, build pack **Docker Compose**, base directory `/`, and
   Docker Compose location `/compose.yaml`.
3. Point the app domain's DNS at the VPS. In Coolify, add the domain to **web** as
   `https://app.example.com:8080`. The port suffix is the internal routing port. Put
   `https://app.example.com` in `PUBLIC_APP_URL`. Coolify's HTTPS proxy serves visitors on
   the standard HTTPS port. Assign no public domain to the API.
4. Enter the variables from [the environment template](../.env.example) in the Coolify production
   environment. Use the same set of names in staging with staging values.

| Required value | Purpose |
| --- | --- |
| `PUBLIC_APP_URL` | Public HTTPS origin without a trailing slash or internal port suffix |
| `PUBLIC_SUPPORT_EMAIL` | Monitored support address displayed on the public privacy page |
| `SUPABASE_URL` | HTTPS Supabase project origin without a trailing slash |
| `SUPABASE_PUBLISHABLE_KEY` | Browser-safe publishable key or legacy anon JWT |
| `DATABASE_URL` | Restricted runtime connection URL for PostgreSQL |
| `PROMO_SECRET` | Generate with `openssl rand -hex 32` and keep stable across deployments |

Add `DATABASE_CA_PEM` when the database certificate needs a custom CA. `GOOGLE_SIGN_IN_ENABLED`
defaults to false. Keep the three AI variables or the three SSLCOMMERZ variables empty to disable
the corresponding integration. Populate all three values together when enabling either one.
Set payment mode to `sandbox` for the provider rehearsal. The web build receives only public
configuration. Deploy again after changing a web build variable.
[Coolify Docker Compose deployment](https://coolify.io/docs/applications/builds/docker-compose)
[Coolify environment variables](https://coolify.io/docs/applications/configuration/environment-variables)

## 3. Verify before opening to customers

- Confirm the deployed commit in Coolify. Check `/health/live`, `/health/ready`, `/`,
  `/admin` and `/privacy` over the public HTTPS origin. Both health endpoints should report
  `"status":"ok"`. Confirm the intended support address appears in the privacy notice.
- Create a customer with a real mailbox. Verify six-digit confirmation, reset delivery, expired
  link behavior, Bengali and English switches, and a wallet and expense entry.
- Create and verify the owner's production account. From the administrator's `psql` session,
  provision only that verified account.

  ```text
  \set owner_email 'owner@example.com'
  \i supabase/ops/owner.sql
  ```

  Sign in at `/admin`, enroll an authenticator and test a fresh TOTP challenge. Verify a normal
  customer cannot open the console. Test operator-requested password recovery with a test account.
- If enabling paid plans, publish a priced Pro version in staging, then verify the SSLCOMMERZ
  sandbox checkout, verified IPN at `/billing/sslcommerz/ipn`, failed/cancelled returns and
  duplicate callbacks. Confirm the entitlement and payment history, then configure the
  production merchant account and reconcile the first real payment. Plans currently use manual
  renewal. [SSLCOMMERZ integration](https://developer.sslcommerz.com/doc/v4/)
- If enabling AI, check Bengali and English output, consent, failed requests and provider usage
  using staging credentials. The web site can launch with AI and paid checkout disabled.
- Review the public privacy notice and your customer terms for your actual operating entity,
  providers and retention practices. Confirm encrypted database backups and perform a restore
  into an isolated target. Keep the previous application commit available and verify schema
  compatibility before rolling back the application.

## Repeatable local verification

Run `npm run check`, `npm run test:db`, `npm run test:runtime`,
`npm run test:live-ui` and `npm run test:release`. The release smoke test builds and runs the
production Compose definition against a disposable TLS PostgreSQL instance and exercises the
published web routes. It keeps the test database and test credentials isolated.

For real local OTP and TOTP verification, run the local stack with
`TAKAFLOW_LOCAL_ADMIN_PASSWORD_ONLY=0 npm run dev:local`. In a second terminal use
`TAKAFLOW_LOCAL_ADMIN_PASSWORD_ONLY=0 npm run test:local-auth`. These commands use Mailpit
and do not connect to the production database or mail provider.

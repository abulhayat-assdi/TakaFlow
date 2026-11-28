# TakaFlow application runtime

The repository has a local design gallery and an authenticated runtime. The live build uses the
customer workspace at `/` and the MFA-gated operator workspace at `/admin`. The browser and Android
wrapper use the same React client. Sample users and records belong to the gallery.

## Run locally with actual email authentication

Run `npm ci` then `npm run dev:local`. Docker starts a dedicated PostgreSQL, GoTrue and
Mailpit stack bound to loopback. The authenticated app is at `http://127.0.0.1:5174/`.
Use email/password signup and open Mailpit at `http://127.0.0.1:55424`. Enter the six-digit
code on the verification screen. The local code expires after 10 minutes. Resend becomes available
after 60 seconds. A customer who closes the app before verification can sign in again to resume.
Verified customers use email/password on future sign-ins. Signup verification is shared by web and
Android and does not depend on opening a link inside the app.
No real email is sent. Local keys are generated in the ignored `.env.local-runtime` file.
Restarting preserves the database volume. The owner role is opt-in through
`npm run local:owner -- your-email@example.test` after verification.
Local operators can sign in to `/admin` using their verified email and password. Operator
membership, per-action permissions and audit requirements still apply. To test TOTP and
sensitive-action step-up locally, start the stack with
`TAKAFLOW_LOCAL_ADMIN_PASSWORD_ONLY=0 npm run dev:local`.

`npm run test:local-auth` exercises signup, Mailpit confirmation, database profile creation
and operator sign-in on the running local stack with a disposable account. Set
`TAKAFLOW_LOCAL_ADMIN_PASSWORD_ONLY=0` on the test command too when testing actual TOTP.

## Configure a staging instance

1. Apply all `supabase/migrations/` files in chronological order with the migration owner.
   Provision a separate API database login and grant membership in `takaflow_customer`,
   `takaflow_operator` and `takaflow_billing`. Keep it out of the browser. The login needs no table
   ownership, superuser, role administration or bypass-RLS privilege. Use a verified TLS connection.
2. Configure the Supabase redirect allowlist for the public app root, its admin path and
   `com.takaflow.app://auth/callback` if testing Android. Configure Google OAuth, email verification,
   MFA and SMTP. Enable confirmation, set the email OTP length to six digits, and paste
   [the confirmation template](../supabase/templates/confirmation.html) into **Confirm signup**.
   Set the email OTP expiry to 600 seconds and the resend interval to 60 seconds for parity with
   local development. Verify real mail delivery on staging. [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates)
   explains the token variable. Web recovery uses PKCE. For operator-triggered recovery, set the email template to
   link to `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery` and use the fixed app root
   in `AUTH_RECOVERY_URL`. Test both customer- and operator-triggered recovery with that template.
3. Copy `.env.example` to `.env` and fill its values with staging settings. Supply a random
   server-only `PROMO_SECRET` of at least 32 characters. Preserve it across instances and restarts.
4. Start the backend with `npm run api`. For separate local Vite use
   `VITE_API_BASE_URL=http://localhost:3001`. For a same-origin deployment use the included
   `compose.yaml` and expose it through the HTTPS reverse proxy on your hosting platform.
5. After the owner has verified their email, provision their identity out of band in
   `control.operator_memberships`. Enter the real Auth user UUID as a SQL parameter and choose
   role `owner`. The console requires a verified TOTP session. Support, billing, catalog and audit
   roles have narrower server-side permissions.

### Operator sign-in

Use a verified operator account at `/admin`. The first admin visit asks the user to scan the QR
code in an authenticator app and enter its current six-digit TOTP. Future admin sign-ins ask for
a current code from the same app. The GoTrue session has to reach AAL2 and the API independently
checks the assigned operator role. Sensitive actions can require a fresh code. Signup codes arrive
by email and have no effect on the operator role or its authenticator requirement.

The runtime uses Supabase's `getUser(token)` result before accepting the token's MFA claim.
See [Supabase getUser](https://supabase.com/docs/reference/javascript/auth-getuser) and
[PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow).

## Checkout and AI

SSLCOMMERZ starts disabled until server credentials and HTTPS callback URLs are configured.
Use a separate database and merchant credentials for sandbox. Publish a priced Pro version in
the operator console. Set IPN to `/billing/sslcommerz/ipn` and test order validation, exact BDT amount,
risk status and repeated notifications. A valid payment adds 30 days of Pro from the later of
now or the current paid expiry. Complimentary grants have their own expiry. Commercial limits
stay in observe mode. First release uses manual renewal. Refund and dispute reconciliation still
requires merchant operations. See [SSLCOMMERZ integration](https://developer.sslcommerz.com/doc/v4/).

Smart Entry supports text, browser speech recognition and Android system speech recognition where available. Optional
AI assistance accepts a configured OpenAI-compatible endpoint. It sends text only after the user
selects assistance, or monthly totals only after the user requests a summary. Parsed suggestions
must be reviewed before posting. AI configuration is server-only. On-device Bengali recognition
quality requires testing on the target browser and Android devices.

## Android

`npm run android:sync` builds the web runtime and syncs its bundled assets. Use an HTTPS API URL
and allow `https://localhost` in API CORS for the Android WebView. Use JDK 21,
Android SDK 36 and Build Tools 36, then build from `apps/mobile/android` using the Gradle wrapper or Android Studio. The native
Google flow opens the browser and returns via a PKCE callback. Android auth is scoped to the
WebView session. The build exposes payment history and access-code redemption on Android.
Native checkout is deferred until the distribution channel and applicable payment policy are known.

## Verification

`npm run check` covers typechecking, unit tests and the web build.
`npm run test:db` covers migrations and database authorization with a disposable PostgreSQL fixture.
`npm run test:runtime` exercises the actual HTTP handlers and PostgreSQL with test identities and
mocked external provider responses. `npm run test:live-ui` exercises the customer and operator
browser entry points against test responses. External identity, actual payment/AI calls, Android
installation and production operation require a configured environment.

Customers submit an account erasure request in Settings. After the privacy review, an
operator processes the request with `npm run privacy:erase -- <user-uuid>` using the dedicated
`PRIVACY_DATABASE_URL`. Grant that login membership in `takaflow_privacy` only. The command
atomically erases customer and Auth data, detaches billing records, and records an erasure
tombstone for restore procedures. Operator accounts with security history require a supervised
offboarding workflow. Backups and merchant payment records follow their own retention process.

The live HTTPS web build caches the static app shell and keeps account-scoped drafts on the device.
Offline access to the draft screen requires a retained eligible session. The service worker does
not cache user API responses. Reconnection and explicit review are required before posting.

## HTTP entry points

Customer and admin requests use verified Supabase bearer tokens. JSON requests that change state
include an `Idempotency-Key` UUID. Amounts use decimal strings in paisa.

| Endpoint | Purpose |
| --- | --- |
| GET /api/v1/workspace | Customer profile, recent activity, wallets, catalogs, spending and planning data |
| GET /api/v1/transactions | Cursor, type, search and date filters |
| POST /api/v1/ledger | Wallet opening or atomic batch of ledger entries |
| POST /api/v1/workspace | Category, source, budget, goal, recurrence, profile, wallet archive or support operations |
| GET /api/v1/report, /api/v1/breakdown, /api/v1/export | Exact totals, category breakdown and full ledger export |
| POST /api/v1/smart, /api/v1/insight | Reviewable parsed entries and optional aggregate-only AI summary |
| GET /api/v1/access, /api/v1/bills | Effective expiry, checkout availability and payment history |
| POST /api/v1/redeem, /api/v1/checkout | Complimentary access or hosted BDT payment |
| POST /billing/sslcommerz/ipn | Provider-side payment validation |
| GET /api/admin/v1/workspace, /api/admin/v1/users | Role-scoped admin snapshot and filtered user directory |
| POST /api/admin/v1/workspace | Permission-checked operator command with audit |
| GET /health/live, /health/ready | Service liveness and database connectivity |

The schemas in `apps/api/src/ledger.ts`, `customer.ts`, `admin.ts` and `runtime.ts` define
current command payloads. Historical architecture documents include proposed endpoints for later
expansions.

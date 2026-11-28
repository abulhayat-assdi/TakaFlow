# TakaFlow implementation status — 2026-11-28

The authenticated TakaFlow app runs locally at `http://127.0.0.1:5174/`. The authenticated
operator console is at `/admin`, and Mailpit is at `http://127.0.0.1:55424/`. An isolated
Docker stack supplies actual GoTrue and PostgreSQL. Use [runtime setup](RUNTIME.md) to reproduce
the local stack or configure staging. The older gallery remains available as a separate build mode.

| Area | Delivered |
| --- | --- |
| Identity | Email/password signup with a six-digit verification code, email/password login, PKCE recovery and Google integration, operator TOTP and step-up |
| Customer accounting | Wallet providers and opening balances, income, expenses, transfers, adjustments, loan disbursement and repayment, reversals and corrections |
| Planning and reporting | Custom categories and income sources, budgets, goals, user-confirmed recurrences, in-app reminders, paginated history, category breakdown and ledger CSV |
| Smart entry | Editable Bengali/English text and speech input, optional consented AI suggestions and summaries, atomic posting after review |
| Offline | Account-scoped local drafts, a static shell cache in the HTTPS web build and explicit review after reconnection |
| Operator | Account directory, reason-scoped inspection, suspension, recovery requests, bilingual catalogs and sanitized raster logos, support cases, audit and display settings |
| Commerce | Versioned BDT plans, concurrent-safe complimentary redemption, SSLCOMMERZ checkout and validation, payment history and manual 30-day renewal |
| Privacy | Customer erasure request, separate privileged purge command, detached billing records and erasure tombstones |
| Android | Capacitor Android project, bundled web assets, PKCE app callback, Android speech recognition and typed fallback |
| Deployment | Git-backed Coolify Compose setup, production environment template, verified database TLS, private API, schema readiness, Caddy routing and CI checks |

English is the default. Users and operators can switch to Bengali. Accounting is BDT only.
Wallet and AI limits remain in observe mode. Customers can review their own records and payment
state. Operator permissions are enforced by the API. Ledger writes use integer paisa, per-account
serialization, idempotency keys, RLS and balanced entries.

## Verification boundaries

- A local browser completed signup, Mailpit six-digit verification, password recovery, re-login, TOTP
  and operator entry through the actual GoTrue and PostgreSQL stack. The browser also posted a
  Bengali decimal expense and the test confirmed the exact wallet balance directly in PostgreSQL.
- PostgreSQL integration used a restricted API login. It checked cross-account denial, atomic
  posting, concurrent idempotency, reversals, repayment limits, catalog visibility, promotion caps,
  paid-order validation and duplicate notifications, suspension and erasure. Provider responses were
  mocked for payment tests.
- The build and 40 unit tests passed. The live UI suite and both design-gallery suites passed
  across the tested locales and viewports. The production Compose smoke test built both images,
  verified the restricted PostgreSQL login over TLS and checked routing, readiness and caching.
- The live browser suite saved and restored a manual draft while offline, then confirmed that
  posting occurred only after reconnection and explicit submission.
- Android `assembleDebug` passed with JDK 21 and Android SDK/build-tools 36. The signature verified
  and the package ID was `com.takaflow.app`. The [debug APK](../apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk)
  is a local build artifact. Configure public HTTPS Auth/API values and rebuild for device testing.
  Artifact SHA-256 is `2c94dc86df3bae01eec14a184f10e28bb9c4250b0cdfa5a3f506e6dd778cb8cd`.

The [Coolify deployment runbook](DEPLOYMENT_RUNBOOK.md) lists the steps that require the production
domain and provider credentials. External Google OAuth, remote SMTP and operator recovery delivery
need staging configuration.
AI provider quality, actual SSLCOMMERZ sandbox transactions, refund/dispute reconciliation,
Android installation and device QA, release signing, backup/restore and production deployment
remain separate validation or operations work. Native checkout and automatic recurring billing
are outside the current release implementation. The software supports manual renewal.

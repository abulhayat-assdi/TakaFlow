# SaaS foundation review — 2026-11-28

## Delivered

The owner-requested operator console is available locally at `/admin`. It has ten bilingual
screens: overview, users, subscriptions, future plans, access codes, wallet providers, categories,
support, audit and platform settings. The visual language extends Minimal Mint with a dark green
operator sidebar. English remains default; Bengali toggles without discarding application state.

The interactive browser-only demo supports provider creation/edit/archive with raster logo upload,
global category creation/edit/archive, user search/filter/profile inspection, reason-required
read-only financial inspection, simulated reset requests, suspension/reactivation, complimentary
Pro grants, code creation/revocation/redemption, support-case status and audit history.

Customer screens use the same demo catalog. Add Wallet selects an admin-managed provider;
manual expense/income entry selects the appropriate shared/private category. Users can add a private
category inline or from Categories, and add an income source separately from income category.
My Plan demonstrates code redemption and shows complimentary expiry. Future plan prices/AI rules/
wallet counts are configurable, but commercial enforcement remains **observe only**.

All records are fictional. Browser storage is deliberately a demo convenience, not a secure
administrative datastore. Password recovery sends no email. No subscription money is collected,
no customer ledger transaction is committed, and no production user can be administered here.
Demo time is explicitly fixed at 2026-11-27 for repeatable expiry examples.

## Architecture delivered

- [ADR-002](../decisions/ADR-002.md) records the expanded commercial scope and overrides.
- [Architecture](ARCHITECTURE.md) separates customer journals, operator permissions and billing;
  specifies MFA, support-read grants, catalog lifecycle, plan versions, redemption transactions,
  webhook inbox/outbox, revenue semantics, permissions and launch scaling gates.
- [Design/API](DESIGN_AND_API.md) specifies operator/customer screens and future endpoint contracts.
- Migration `202611270002_saas_control_foundation.sql` adds catalog and private control tables,
  owner-scoped income sources, provider/template references, immutable admin audit and a database
  constraint preventing accidental activation of commercial enforcement in this phase.
- Existing scope, architecture, security, API, plan and navigation documents link to this extension.

## Verified

- Strict TypeScript and production build passed; 40 unit tests cover exact money, locale parity,
  catalog isolation, immutable category type, archived providers, complimentary access expiry,
  duplicate/exhausted/revoked codes, observe-mode behavior and account restrictions.
- Disposable PostgreSQL tests passed for both migrations. Customer catalog writes and operator
  self-elevation are denied; private income sources are isolated; archived referenced providers
  remain readable; audit modification and currency/enforcement changes are rejected.
- SaaS browser suite passed: 85 screenshots and 32 page accessibility audits, plus account-inspection
  dialog audit; all reported zero automated WCAG A/AA violations.
- Functional checks passed: admin provider → user wallet; shared category → entry picker;
  private category isolation; Bengali decimal entry; income-source creation; create/redeem code;
  repeat redemption rejected; reason-required inspection; reset simulation; audit and reload;
  dialog Escape/focus restoration; mobile navigation; no overflow across five viewport widths.
- Original user gallery regression passed: 33 screens, two locales, five widths, 198 screenshots,
  six dashboard accessibility audits. These are automated checks, not a full usability certification.
- Representative desktop admin, Bengali mobile admin and customer entry screenshots were visually
  inspected. Fixed the mobile sidebar transition/visibility issue found during inspection.

Evidence: [SaaS browser results](../evidence/saas/checks.json),
[unit/build log](../evidence/saas-build-tests.txt),
[database log](../evidence/saas-database-tests.txt),
[user regression](../evidence/saas-user-regression.txt).

## Remaining production gates

Live operator/customer Supabase Auth, AAL2/permission middleware, role provisioning, audited
support-access grants, real recovery delivery, validated logo storage, catalog commands,
concurrent atomic code redemption, plan/subscription persistence, billing provider integration,
webhook reconciliation and account deletion workflows are not implemented. The health-only API
still exposes no financial or administrative mutation endpoint.

Before commercial launch: complete original financial/AI/offline features, production entitlement
commands, real Android/OAuth tests, provider/billing approval, restore/load/security evidence and
support operations. Do not wire real customer data to this public local-demo admin route.

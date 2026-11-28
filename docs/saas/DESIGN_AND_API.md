# Operator and customer experience

## Admin screen map

Minimal Mint with a dark green operator sidebar, white surfaces, compact readable tables,
separate operator identity, English/Bengali toggle, and persistent local-demo notice.
Desktop: 244px sidebar, 4 KPI cards, main table/chart and activity column. Tablet: condensed
navigation. Phone: collapsible navigation, stacked cards, horizontally contained data tables.
Keyboard/focus, dialog Escape/restore, translated validation and 44px targets are required.

| Screen | Hierarchy / useful actions |
| --- | --- |
| Overview | Signup/paid/complimentary/support KPIs → signup trend → recent users → operational readiness |
| Users | Search + plan/status → profile → subscription/usage → reason-scoped account inspection → reset/suspend |
| Subscriptions | User, access source, status, period → complimentary grants separate from paid revenue |
| Plans & access | Free/Pro → edit labels/prices/future AI policy/quota → observe-mode notice; no active limits |
| Access codes | Active/expired/redemption counts → create bounded-duration Pro code → revoke new redemptions |
| Wallet providers | Cash/mobile/bank catalog → bilingual name/type/initials/logo → edit/archive → user picker |
| Categories | Expense/income toggle → global templates → bilingual create/edit/archive; private categories isolated |
| Support | Cases, severity, user, sync/AI/auth issue → investigate → status update |
| Audit | Actor/time/action/target/reason/result → filter; read-only |
| Platform | BDT display preferences, signup/maintenance proposed controls, security and provider readiness |

Admin preview changes are local simulations with history, never real account actions. Configuration
that requires production systems is marked as unconnected; no fake success for email/payment/reset.

## User changes

Manual Entry: Expense / Income → amount → owned wallet → matching catalog or private category →
inline Add Category → optional income source (salary/sales/client) → date/note → draft preview.
Categories: add at any time; user-created entries private; global templates read-only to customers.
Add Wallet: provider cards with logo/initials and bilingual name → user name → opening amount →
local wallet preview. Catalog provider creation is not a bank integration.
My Plan: current access/source/expiry → code redemption → benefits → observe-mode notice.
Code redemption in this UI only demonstrates the future flow; checkout remains unconnected.

## Contract additions (not live endpoints)

All `/api/admin/v1` calls require verified operator, active permission and AAL2. Mutations require
Idempotency-Key; edits require expected_version; destructive/sensitive actions require reason.

| Method/path | Payload or response |
| --- | --- |
| GET /users | cursor, search, status, plan → bounded redacted profiles |
| GET /users/:id | profile + usage + subscription + support metadata; no password/secrets |
| POST /users/:id/access-grants | case_id, reason, scope → short-lived read grant |
| GET /users/:id/financial-summary | approved grant → read-only owned balances/events; read audited |
| POST /users/:id/password-reset | reason → queued request_id; no token/link/password in response |
| POST /users/:id/status | status, reason, expected_version; last-owner safeguards |
| GET/POST/PATCH /wallet-providers | en/bn name, type, asset_id?, initials, active, expected_version |
| POST /assets | bounded raster file → pending sanitized asset ID; publishing waits for validation |
| GET/POST/PATCH /category-templates | code, kind, en/bn name, icon, active, expected_version |
| GET/POST /plans/:id/versions | price_paisa?, features, wallet_cap?, draft; separate publish with impact preview |
| GET/POST /promotion-codes | plan_version, expiry, grant_days, max_redemptions, campaign; plaintext once |
| POST /promotion-codes/:id/revoke | reason; no retroactive grant revocation |
| POST /users/:id/complimentary-grants | plan_version, valid_until, reason; distinct from subscription billing |
| GET/PATCH /support-cases/:id | assigned_to?, state, expected_version, reason |
| GET /audit-events | cursor, actor, action, target, period; no update/delete |
| GET/PATCH /platform-settings | version, namespaced changes, reason |

Customer endpoints: GET /catalog/providers, GET /catalog/categories?kind; POST /categories;
POST /income-sources; POST /wallets(provider_id?); POST /billing/redeem(code);
GET /billing/access; GET /billing/invoices. Owner comes from verified token, never supplied ID.
Error codes include CODE_UNAVAILABLE, ALREADY_REDEEMED, REVISION_CONFLICT, REASON_REQUIRED,
STEP_UP_REQUIRED, PERMISSION_DENIED. All client messages localized.

## Delivery order

1. This turn: architecture update, operator/user interactive designs, shared demo catalog and tests.
2. Verified operator MFA, permission middleware, audit and support-read boundary; real Auth integration.
3. Catalog APIs and owner-scoped custom category/source commands; upload validation and versioning.
4. Plan versions, grant/redemption transactions and concurrency tests; keep commercial enforcement off.
5. Provider selection and billing webhook/invoice/reconciliation integration.
6. Production privacy/restore/load/device gates, then controlled launch and measured marketing rollout.

# SaaS architecture and operational model

## Boundaries

```mermaid
flowchart LR
 C[Customer web / Android] --> U[User API / verified identity]
 A[Operator console] --> M[Admin API / MFA + permissions]
 U --> E[Effective entitlements / observe mode]
 M --> P[Catalog, plan and promotion commands]
 M --> S[Reason-scoped support read]
 P --> D[(PostgreSQL)]
 E --> D
 S --> D
 B[Verified billing webhooks] --> I[Idempotent event inbox]
 I --> D
 D --> O[Transactional outbox]
 O --> N[Email / notifications]
```

Use separate schemas/modules for control plane, billing, catalog and customer journals. Admin
accounts are still Supabase identities, but role assignments live in a private table writable only
by a trusted administration command. Never use user_metadata for authorization. MFA AAL2 and
recent reauthentication gate sensitive commands. All requests check current membership/suspension,
not only cached JWT role claims. First owner is provisioned out-of-band; no public admin signup.

## Data model and migration sequence

| Entity | Essential constraints / lifecycle |
| --- | --- |
| operator_memberships | user PK, role enum, active, granted_by, version; cannot remove last owner |
| admin_audit_events | append-only actor, action, target, reason, request, timestamp, redacted change metadata |
| support_access_grants | actor/subject, case ID, reason, expiry <=15m, read-only scope; access itself audited |
| wallet_providers | UUID, slug unique, en/bn name, type, verified logo asset, active/version; archive only |
| category_templates | UUID, stable code, income/expense kind immutable, en/bn name, icon, active/version |
| customer categories | existing owner row plus nullable template FK; unique owner/template; copied name overridable |
| customer wallets | existing owner account plus nullable provider FK; provider archive retains historical references |
| income_sources | owned UUID, name, archived; optional source FK on new income events; no cross-user reference |
| plans / plan_versions | stable plan code, version, nullable price until configured, BDT, interval, draft/published |
| plan_entitlements | version/feature unique, AI booleans, nullable wallet cap (unlimited); explicitly versioned |
| billing_subscriptions | owned subscription, provider reference unique, status, period boundaries, plan_version |
| entitlement_grants | user/plan_version, source(comp/code/manual), valid interval, revoked_at; no billing revenue |
| promotion_codes | unique HMAC code digest, display suffix, plan_version, redemption expiry, grant days, cap, status |
| promotion_redemptions | unique code/user and user/request; grant FK, redeemed_at; locked cap consumption |
| invoices / payments / refunds | immutable external identifiers, exact paisa, BDT, explicit states; never personal transactions |
| webhook_inbox | unique provider/event ID; verified signature, payload digest, processed_at; replay/out-of-order safe |
| outbox_jobs | unique idempotency key, attempt count, next attempt, sanitized error, dead-letter state |
| support_cases | owner, reference, category, severity, assigned operator, state, redacted diagnostic events |
| platform_settings | versioned namespaced configuration, optimistic concurrency, change reason |
| campaigns | source/channel/UTM, aggregate consented attribution; no raw transaction content |

This turn adds a deny-by-default catalog/control-plane migration. Billing commands, redemption,
private-read and provider integration schemas need their own integration-tested migration before
exposing any command. The local demo is not the source of truth or a production authorization layer.

## Catalog semantics

Admin creates bilingual labels and provider metadata; valid raster logo uploads are re-encoded,
size-limited and scanned server-side, stored under immutable asset IDs with CSP-safe URLs. No raw
SVG or arbitrary remote URL is accepted. Logo rights/brand usage verified before publishing.
The preview uses clearly labeled initials and supports local raster uploads, not invented bank logos.

Publication feeds the Add Wallet picker. A selected provider creates a customer-owned wallet with
user-controlled name and an explicit opening event. Admin does not pre-fund user accounts.
Income/expense templates are available during entry; custom categories can be created inline or
from a management screen at any time. Custom income sources can be created alongside income.
Archive hides choices for new records while preserving old labels, references and reports. Template
kind and identity are immutable. Rename/version changes do not reclassify historical events.

## Entitlements and subscriptions

`effectiveAccess(user, now)` evaluates verified identity, suspension, platform safety flags, active
subscription, then valid complimentary grants. Access is the union of valid benefits; a complimentary
Pro grant does not replace/cancel a paid subscription or trigger charges. When grants expire, fall
back to an active subscription or Free. Wallet quota reductions never delete wallets or block export;
future enforcement restricts new creation only. Paid expiry transitions through configured grace,
then read/export access remains. Cancel-at-period-end and refunds have separate lifecycle states.

Mode is currently observe. Evaluate proposed policy for telemetry without rejecting valid user
work; UI explicitly labels this. Turning enforcement on requires impact preview, grandfathering,
notice, audited publish, rollout percentage and tested rollback. No numeric caps are selected yet.
AI=false in the Free template describes future policy only. Safety/provider cost circuit breakers
remain operational controls and cannot be bypassed by promotional codes.

Promotion redemption: authenticated verified user → normalize code → HMAC lookup → lock code/user
→ validate active/expiry/cap/eligibility → return prior result for same request → unique code/user
redemption → create entitlement grant → increment count → outbox confirmation → atomic commit.
Same key/different payload gives 409; exhausted/expired/invalid code gives generic localized error.
Rate-limit guesses. Only digest/suffix is retained in production; show plaintext once at issue time.

## Billing

Payment provider is unselected; no fee collection is live. Finalize Bangladesh merchant onboarding,
settlement, refunds and Android distribution billing requirements before implementation. Verify
webhook signatures and authoritative provider state; browser success callbacks never grant access.
Use exact paisa, unique invoice/payment references, reconciliation jobs and failed-webhook replay.
Revenue dashboard distinguishes collected, refunded, outstanding, MRR and complimentary usage.
Never infer cash received from a subscription label. No hardcoded tax/legal assumptions.

## Operator permissions

| Capability | Owner | Support | Catalog manager | Billing manager | Auditor |
| --- | --- | --- | --- | --- | --- |
| User profile/support cases | yes | yes | no | minimal billing fields | read audit only |
| Financial inspection | reason + step-up | approved scoped access | no | no | no |
| Password-reset request | yes | yes | no | no | no |
| Suspend/reactivate | reason + step-up | escalate | no | no | no |
| Catalog publish/archive | yes | no | yes | no | read changes |
| Plan/promo/comp grant | yes | no | no | yes | read changes |
| Operator roles/platform settings | yes | no | no | no | read changes |
| Audit log | all | own actions | own actions | own actions | all |

Account deletion follows existing reauthentication/purge policy; no operator bypass of journal
immutability. Support reads cannot write, impersonate or export bulk financial data. Password
reset uses approved verified email delivery, with cooldown and audit, never a displayed recovery URL.

## Scale and operations

Add indexed keyset user/search histories, bounded support queries, aggregate metrics by period,
provider quotas/circuit breakers, billing reconciliation, job retry/dead-letter tooling, sanitized
error grouping and backup/restore evidence. Include campaign attribution, signup-to-paid conversion,
churn and AI cost per paid user after consented analytics is implemented. Terms/privacy/consent
versions, account export/delete and incident communication belong in the release plan.

Before mass marketing: measure signup/auth/email load, billing webhook bursts, RLS query latency,
concurrent redemption and ledger commits; establish p95 SLOs from measurements. Confirm restore,
rollbacks, support staffing, abuse controls and provider budget alerts. No scale claims from demo counts.

References: [Supabase user metadata](https://supabase.com/docs/guides/auth/managing-user-data),
[MFA](https://supabase.com/docs/guides/auth/auth-mfa),
[recovery link API](https://supabase.com/docs/reference/javascript/auth-admin-generatelink),
[OWASP authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).

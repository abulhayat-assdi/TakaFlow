# Product requirements and acceptance criteria

## Scope and personas

TakaFlow tracks personal BDT finances in Bangladesh. A cash-first mobile user needs quick
Bangla voice/text entry; a salaried user tracks bank/mobile-wallet balances; a desktop
reviewer needs searchable history and export. Every persona can switch English/Bengali.
No real payments, bank sync, multi-currency, organizations, family accounts or iOS release.
All listed v1 features remain required even when implemented in later slices.

## Stories and observable acceptance

| Story / flow | Acceptance |
| --- | --- |
| Sign up, verify, log in, reset or Google login | Verified session belongs to one user; expired links have retry; Android uses tested system-browser callback. |
| First wallet | User confirms type/name/opening balance; one opening event; income unchanged. |
| Manual entry | Localized digits normalize exactly; amount/date/wallet required; server commit precedes success. |
| Smart Entry | Voice or type → editable transcript → parse → editable multi-item review → confirm. Two expenses yield exactly two events atomically. Missing wallet/amount blocks save. |
| Transfer | Distinct owned source/destination; one balanced event; income and expense unchanged. |
| Loan/repayment | Named receivable/payable; principal tracked separately; excess repayment rejected unless explicitly split into interest. |
| Correction | Show original, reversal and replacement; one atomic operation and audit trail. |
| Budgets | Month/category expense total drives warning at configured threshold; reversal reduces usage. |
| Goals | Contributions earmark funds only; transfer is separate; allocations cannot exceed goal constraints. |
| Recurring | Unique rule/date occurrence creates reviewable draft; future intention is never posted automatically. |
| Reports | Paginated source drilldown; exact CSV, safe formula escaping; PDF optional after accessible HTML/CSV. |
| Insights | Deterministic dated metrics separate from generated advice; missing history has no invented forecast. |
| Offline recovery | Draft stays pending after disconnect; reload preserves draft; reconnect verifies user/review before exact-once posting. |
| Language | Default English; one toggle changes visible UI, errors, dates, amounts and aria labels without resetting entered data. Persist choice locally, later in profile. |
| Export/delete | Recent authentication; export owned records; deletion freezes mutations, revokes sessions and purges active data with documented backup expiry. |

## Terms and states

Wallet: manually tracked asset account. Posted event: committed immutable journal with balanced
entries. Draft: proposed local/server data with no balance effect. Transfer: asset reallocation.
Receivable: principal owed to the user. Payable: principal owed by user. Adjustment: explicit
reconciliation against equity with reason. Reversal: exact negation of one event. Savings
allocation: earmark, not expense. Budget: a spending limit, not a ledger account.

Unverified users can access verification/logout, not financial data. Expired sessions retain
account-scoped local drafts but disable server actions. Deleted accounts cannot refresh sessions.
Offline mode exposes clear draft state and cached-data timestamp. No-wallet and no-transaction
states provide contextual first actions. Failures preserve user input and offer an honest retry.

## Scope expansion: operator control and subscriptions

The owner has added a commercial subscription model, super-admin console, global wallet-provider
and category catalogs, customer custom categories/income sources, complimentary access codes,
support investigation and plan configuration. [ADR-002](decisions/ADR-002.md) supersedes the
original subscription exclusion. Personal wallet payments/bank sync remain outside scope.

Commercial limitations remain off. Future Free excludes AI and may cap wallets, but values and
activation require a separate rollout. English/Bengali parity applies to the admin as well as users.
See [SaaS architecture](saas/ARCHITECTURE.md) and [design/API](saas/DESIGN_AND_API.md).

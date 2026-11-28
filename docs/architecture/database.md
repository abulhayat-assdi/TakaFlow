# Database and ledger design

## Core model

```mermaid
erDiagram
 profiles ||--o{ accounts : owns
 profiles ||--o{ categories : owns
 profiles ||--o{ commit_requests : submits
 accounts ||--o| wallets : describes
 commit_requests ||--o{ transactions : commits
 transactions ||--|{ ledger_entries : balances
 accounts ||--o{ ledger_entries : posts
 categories ||--o{ transactions : classifies
 transactions o|--o| transactions : reverses
```

All owned rows include `user_id`. Composite `(user_id,id)` foreign keys prevent cross-owner
references even from privileged insertion mistakes. Core tables: profiles, accounts, wallets,
categories, commit_requests, transactions, ledger_entries, audit_events. Public authenticated
roles have owner-only SELECT and no financial DML. Foundation SQL is a restricted persistence
base, not a completed command API. All entries and events are immutable after posting.

## Accounting convention

Debit positive / credit negative. Entries sum to zero and each event has at least two distinct
accounts. Each event's absolute posting <= 99999999999999 paisa. JSON uses integer strings.

| Event | Positive debit | Negative credit | Income / spending |
| --- | --- | --- | --- |
| Income | wallet | income account | income = negative income-account sum |
| Expense | expense account | wallet | spending = expense-account sum |
| Transfer | destination wallet | source wallet | neither |
| Opening balance | wallet | opening equity | neither |
| Lend principal | loan receivable | wallet | neither |
| Collect principal | wallet | loan receivable | neither |
| Borrow principal | wallet | loan payable | neither |
| Repay principal | loan payable | wallet | neither |
| Adjustment | wallet or reconciliation equity | counterpart | neither; signed and reasoned |
| Reversal | exact negatives of original postings | exact negatives | reverses original economics |

Negative opening balances invert signs. Wallet total = sum of wallet-account entries;
net worth = wallet assets + receivables + signed payables. Display these separately.
Period income = -sum(income account postings); expense = sum(expense account postings);
net flow = income - expense. Reversals inherit original category and carry effective correction
business date; a backdated correction explicitly restates that period. Never silently move dates.

## Command design (next gate)

API accepts semantic events, not arbitrary ledger lines. The command computes the account template.
A batch of 1–50 reviewed entries is all-or-none. Within one DB transaction: verify active user;
lock owner row (consistent lock order); reserve `(user_id,request_key)`; compare canonical payload
hash on retry; validate owned nonarchived wallets/categories/debts; create events and entries;
write sanitized audit; store response; commit. A concurrent same-key request waits then returns
identical response; changed payload with same key returns 409. Transaction failure leaves no
reservation or partial ledger. A lost network response retries the same key. No amount-based dedupe.

Reversal command locks original, checks unique `reverses_id`, copies exact inverse lines and category;
correction adds replacement atomically. This semantic enforcement is a prerequisite to granting
any command. Deferred balance triggers alone do not prove event type semantics or exact reversal.

## Planned entity extensions

| Entity | Ownership, constraints and behavior |
| --- | --- |
| user_preferences | user PK; default-wallet composite FK; locale and notification privacy |
| debts / debt_events | counterparty, receivable/payable account FK; repayments serialize on debt, no excess principal |
| budgets / budget_categories | unique user/month/category; first-of-month date, positive limit; usage derived |
| savings_goals / goal_allocations | positive target, owned wallet/goal FKs, unique request; locked allocation cap; no journal effect |
| recurring_rules / occurrences | validated cadence and Dhaka next date, version; unique rule/date, review-only |
| smart_entry_requests / drafts | owner, expiry, strict payload, revision; raw input opt-in only, drafts expire after 7 days |
| notifications / preferences | owner; unique dedupe key; read timestamp; no sensitive push text |

These extension tables are intentionally deferred to tested feature migrations; no placeholder
JSON tables masquerade as implemented features. Every extension requires owner RLS and composite FKs.

Indexes: owner/date/id keyset history; owner/account postings; owner/category; request uniqueness;
FK-supporting indexes. Validate with representative EXPLAIN ANALYZE before adding speculative indexes.
Use DATE for business date, timestamptz for creation/audit; Asia/Dhaka resolves relative dates.
No mutable cached balances initially. Nightly reconciliation checks event sums and wallet aggregates.
Account deletion uses a separately reviewed privileged purge procedure, never ledger mutation API.

## SaaS migration 202611270002

Adds public wallet_providers/category_templates/income_sources and private control tables for
operator membership, plan versions, observe-only platform configuration and immutable admin audit.
Wallets reference global providers; owned categories reference matching-kind templates; income
events may reference owned sources. Clients read only published catalog plus archived entries
used by their own records. No customer catalog mutation or admin self-elevation privilege is granted.
No admin/billing command or concurrent promotion redemption is implemented by this migration.
[Full extension model](../saas/ARCHITECTURE.md).

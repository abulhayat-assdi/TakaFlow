# Implementation plan and release gates

| Stage | Deliverables | Exit evidence |
| --- | --- | --- |
| A: foundation | audit, decisions, scope, screen specs, ledger/RLS migration, API/security | self-review + SQL integrity/isolation checks; unresolved gates explicit |
| B: visual foundation | tokens, locale helpers, responsive shell/component gallery, screen prototypes | both languages, screenshots 390/768/1440, no overflow 320+, keyboard/contrast checks; owner visual review |
| C1: identity | Supabase email/Google/verify/reset, profiles, PKCE callbacks | real staging Auth and Android callback tests |
| C2: core finance | wallet commands, atomic/idempotent ledger, income/expense/transfer/history/dashboard | semantic, concurrent retry, reversal, RLS, rollback tests |
| C3: planning | budgets, goals, loans/repayment, recurrence, reports/export/notifications | invariant and month-boundary tests; CSV safety |
| C4: Smart Entry | deterministic parser, measured STT/LLM, editable review | 100+ utterance corpus, hard negatives, consent, exact-once batch tests |
| C5: offline/insights | scoped Dexie drafts, reconnection, grounded explanations | cross-account recovery/conflict tests, no silent post |
| C6: release | Capacitor Android, CI, Coolify/VPS, managed Supabase | real device, restore drill, performance/accessibility/security evidence |

File ownership boundaries follow SYSTEM_ARCHITECTURE. No parallel agents required.
Each slice: document contract → implement minimal coherent behavior → run targeted tests →
record actual evidence → advance. Do not label a future slice implemented based on a UI mock.

Definition of Done: correct bilingual behavior, accessible states, strict schemas, owner isolation,
exact money, required tests passing, docs updated, no secrets, reproducible build; release also
requires all original v1 capabilities and operational/device gates. Never hide failed checks.

Risks: Bengali speech quality; Android Google OAuth; exact ledger/reversal/idempotency;
offline conflicts; provider privacy/cost; brand/domain clearance; external credentials; typography
and translation quality. Provider monthly cost model = users × requests/user × tokens or audio
minutes × quoted rates + hosting + storage + backups. No invented fixed bill or free AI claim.

## Updated commercial delivery sequence

The owner added super-admin, catalogs, subscription plans and complimentary codes before full
feature wiring. Implement operator auth/audit and catalog commands alongside C1/C2; introduce
plan-version/grant persistence before AI access checks. Keep commercial enforcement observe.
Complete provider selection, billing webhooks/reconciliation and launch readiness before selling.
[Detailed sequence](saas/DESIGN_AND_API.md).

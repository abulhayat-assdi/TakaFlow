# API v1 and AI boundary

API base `/api/v1`. Bearer JWT required except health. JSON money is a decimal integer string;
BDT only. Dates `YYYY-MM-DD`, UTC timestamps RFC3339. Unknown fields rejected. Owner not in payload.
Error envelope: `{ "error": { "code": "VALIDATION_ERROR", "fields": [{"path":"items.0.amount_paisa","code":"REQUIRED"}], "request_id":"uuid" } }`.
Clients translate codes, not server prose. 400 malformed, 401 session, 403 verification,
404 missing/not-owned, 409 idempotency/revision conflict, 422 semantic invalid, 429 rate limit,
503 provider/unavailable. No stack traces or cross-user existence leakage.

| Method/path | Contract |
| --- | --- |
| GET /wallets | `{items:[{id,name,type,balance_paisa,archived}]}` |
| POST /wallets | name(1–80), type enum, opening_paisa signed string, local_date; Idempotency-Key UUID |
| GET /transactions | limit 1–100 (default 30); opaque cursor(date,id), wallet/type/category/from/to/search; `{items,next_cursor}` |
| POST /transactions | Idempotency-Key; `{intent,amount_paisa,wallet_id,local_date,category_id?,note?}`; 201 event ID |
| POST /transfers | source_wallet_id, destination_wallet_id, amount_paisa, local_date; key required |
| POST /transactions/:id/correct | expected original ID, reason, replacement; atomic reversal/replacement; 409 already reversed |
| POST /smart-entry/parse | `{text,language,source}`; server Dhaka reference date returned with strict draft proposals; no posting |
| PATCH /smart-entry/drafts/:id | expected_revision, editable draft fields; 409 stale revision |
| POST /smart-entry/confirm | Idempotency-Key; `{draft_id,expected_revision,items:[reviewed semantic entries]}`; 201 `{event_ids,status:"posted"}` |
| POST /speech/transcribe | consent flag + capped audio multipart; `{transcript,language,warnings}`; no stored audio |
| GET/POST /budgets | month/category/limit_paisa; PATCH requires revision |
| GET/POST /goals | target_paisa, label; allocation endpoint separate from ledger |
| GET/POST /debts | direction, counterparty, principal; repayment command with key |
| GET/POST /recurring-rules | schedule, semantic draft, revision; occurrences await review |
| GET /reports/summary | inclusive business dates; exact income/expense/wallet totals and source period |
| GET /reports/export | CSV streamed with formula injection defense; no spreadsheet executable content |
| GET /insights | deterministic metrics + optional generated explanation, model/source/date metadata |
| GET/PATCH /preferences | locale, notification controls, default owned wallet, expected_revision |
| POST /account/deletion | recent-auth proof + confirmation; returns deletion task status |

No mutation endpoints are exposed by the current foundation API stub. Full OpenAPI generation
from Zod and endpoint-level integration tests belong to each implementation slice.

## AI workflow

Device recognition requires actual bn-BD capability checks, not browser existence assumptions.
Denied/unsupported/offline always offers typing. Cloud STT is consented and backend-mediated;
provider is unselected until measured on real Android audio (dialects/noise/mixed digits), latency,
per-minute cost and retention terms. Benchmark at least 100 realistic utterances plus hard negatives.

Rules parse narrow explicit patterns; LLM handles complex input as strict proposals only.
Model schema: `{drafts:[{intent,amount_paisa:string|null,local_date:string|null,
wallet_reference:string|null,category_key:string|null,counterparty:string|null,
needs_review:true,warnings:string[]}]}`. No user IDs, wallet UUIDs or SQL in model output.
Normalize Bangla/ASCII digits; reject ambiguity, future plans, missing amount and unclear transfers.
Resolve today/yesterday from server Dhaka date, return reference date; ambiguous day words need review.
Wallet labels map only against owned records; confirmation displays actual selected IDs via labels.
Every edited item revalidates; unresolved warnings block save. All-or-none default, no partial save v1.

Insights receive aggregate metrics only; computations are server SQL/code. Generated prose must
cite supplied period/metric keys and avoid unsupported amounts. UI labels generated advice and
uncertainty separately from deterministic results. No provider enabled in foundation preview.

## Operator and catalog contracts

Additional admin, catalog, billing-access and promotion endpoints are specified in
[SaaS design/API](../saas/DESIGN_AND_API.md). They are not enabled by the current health-only API.
All customer AI calls will evaluate effective access server-side. Commercial policy remains observe;
provider abuse/rate/cost controls still apply.

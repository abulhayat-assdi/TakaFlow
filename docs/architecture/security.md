# Security, privacy and operations

## Trust boundaries

Browser/mobile, transcript and model output are untrusted. API verifies Supabase JWT signature,
issuer, audience and expiry with bounded JWKS refresh; verifies active/verified user for commands.
Database uses RLS plus ownership foreign keys. Service-role or DB credentials never enter web
or APK assets. Anonymous users get no financial access. No generic authenticated ledger INSERT.
Explicit grants and empty search_path for security-definer functions; revoke public execution.
Future command functions need dedicated non-owner backend role and explicit grants, not table DML.

Google uses PKCE through system browser, exact allowlisted redirects and verified app links;
reject open redirects. Access tokens short-lived; web persistence threat reviewed against XSS;
Android tokens use a vetted secure-storage adapter. Do not claim encrypted IndexedDB.
CSP without unsafe inline scripts, HSTS in production, no embedded third-party scripts by default.
Bearer auth API uses strict CORS allowlist; never wildcard credentialed CORS. If cookies are added,
add SameSite and CSRF protection. Passwords belong to Supabase Auth, never application storage.

## Threat and control matrix

| Threat | Control / required proof |
| --- | --- |
| Cross-user ID substitution | Auth-derived identity, RLS, composite FKs; two-user integration tests |
| Duplicate/lost-response submit | owner/key uniqueness, payload hash, transaction-bound response; concurrent test |
| Tampered type/amount | strict schemas + semantic server mapping + balance constraints |
| Prompt injection | model cannot call SQL/tools or determine auth/IDs; validate output as drafts |
| Offline cross-account leak | owner-keyed drafts/cache; hide on logout; explicit device purge choice |
| Secret/log leak | no raw transcript/audio/token/amount logs; bundle and telemetry scan |
| Resource abuse | authenticated parse/transcribe limits, payload caps, provider quota and circuit breaker |

Initial limits to measure: reads 120/min/user, commands 30/min, parse 10/min, speech 5/min;
50 events/batch, transcript 4,000 chars, audio 60s/10MB. Single API in-memory limiter is provisional;
multiple replicas require shared enforcement. Return Retry-After. Redact error details.

## Retention and deletion

Raw audio: stream processing, no application storage. Provider retention must be disclosed and
approved before cloud fallback is enabled. Transcript stays client-side by default; server processing
is ephemeral. Saved structured drafts expire in 7 days unless user retains locally. Sanitized
operational logs 14 days; audit contains event IDs/actions, not notes/transcripts. Financial data
persists until account deletion. Reauthenticate for export/deletion, freeze new commits, revoke
refresh sessions, purge active data and local caches. Backups expire within configured retention;
maintain deletion tombstones so restored backups do not reactivate deleted accounts.

## Backup and release

Proposed RPO <=24h, RTO <=4h, encrypted daily backups retained 30 days; these are targets, not verified
provider promises. Before launch restore into isolated staging, check row counts/ledger sums/RLS,
reapply deletion tombstones, record measured duration and destroy test restore. No production
migration without a verified restore path. Monitor failures/latency/queue age without sensitive data.

## Operator console security extension

Production `/api/admin/v1` requires current private role membership, verified AAL2 MFA, per-action
permission and reason/step-up for sensitive operations. Customer JSON or user_metadata cannot
assign roles. Never expose password/reset token or issue impersonation sessions through support.
Read-only account inspection is scoped, expiring and audited. The demo `/admin` is intentionally
public with fictional browser data; it must not be connected to real accounts without these gates.
Commercial observe mode never relaxes ownership, identity, suspension or abuse protection.
See [permissions and billing controls](../saas/ARCHITECTURE.md).

# Test strategy

Foundation: TypeScript strict check, production build, exact money/locale tests, dictionary parity,
contrast ratios, database migration/ownership/zero-sum/immutability tests, browser screenshots and
language persistence/keyboard/overflow checks. Tests use fictitious data, never a real account.

Before financial API: semantic templates for every event, two-user malicious IDs, unknown enums,
negative/zero/oversized amounts, failed batch rollback, same/different payload concurrent same-key
retries, lost response, reversal once only, corrected aggregates, debt excess repayment and deletion.
SQL tests under stub Auth do not replace real Supabase PostgREST/JWT integration tests.

Before release: screen-reader and 200% zoom; 320/390/768/1024/1440 widths; Android keyboard/safe
areas/secure storage/offline persistence and real speech; STT corpus; API load and query plans;
secret scan, rate limits, backup restoration, export/delete, deployment rollback.
Every unexecuted check is explicitly marked pending in FOUNDATION_REVIEW.

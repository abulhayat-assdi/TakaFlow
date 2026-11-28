# Development guidelines

Read both original handoffs and `docs/FOUNDATION_REVIEW.md` before extending the application.
Owner's current instruction is English-default and complete Bengali support. Code, comments,
documentation and identifiers are English; localized product copy belongs in locale dictionaries.

Use strict TypeScript and shared schemas. API/server modules must never enter browser imports.
Represent paisa with bigint internally and decimal strings on JSON boundaries. Never mutate a
posted event. Implement semantic, ownership-checked commands before exposing financial writes.

The current web entry is an isolated design gallery. Before wiring real features, extract route
modules and shared primitives; do not grow the preview's conditionals into production routing.
Add TanStack Query, Dexie, Supabase Auth and Capacitor only in their tested vertical slices.
New tables require migrations, RLS, composite ownership FKs and two-user tests in the same change.

Run `npm run check`, targeted database/browser tests and record actual evidence. Never claim live
Auth, Android, deployment or restore validation from local mocks. Keep original references intact.
Do not log secrets, raw voice/transcripts or financial notes. No remote publishing without a target
and authorization. No unrelated features or speculative infrastructure.

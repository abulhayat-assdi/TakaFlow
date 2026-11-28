# System architecture

```mermaid
flowchart LR
 W[React web / bundled Capacitor] -->|JWT, HTTPS| A[Hono API]
 W -->|PKCE, refresh| S[Supabase Auth]
 A -->|verified user context| D[(Managed PostgreSQL / RLS)]
 A -->|redacted, consented input| M[STT / structured extraction provider]
 W --> L[(Account-scoped IndexedDB drafts)]
 A --> O[Sanitized logs and health checks]
```

One deployable API, one static web app, one managed database. TanStack Query owns server
cache; Dexie owns offline drafts; local component state owns unfinished form editing.
`apps/web`: routes and composition; `apps/api`: auth, rate limits, commands and orchestration;
`apps/mobile`: Capacitor and Android; `packages/ui`: tokens/primitives; `packages/shared`:
locale/exact math; `packages/schemas`: boundary validation. No frontend import from API code.

Financial commands validate JWT signature/issuer/audience/expiry and verified identity,
resolve owner from trusted token, then perform one database transaction with owner-scoped locks.
Reads use caller JWT so RLS remains active. Never rely on owner IDs supplied in JSON.
Database command functions are not yet implemented or granted by the foundation migration.

Local unit tests have no network dependency. Database integration uses PostgreSQL with a test-only
Auth stub; a real Supabase staging suite remains mandatory. CI builds without production secrets.
Use API health/liveness separately from dependency readiness. Deploy frontend/API independently,
with backward-compatible DB migrations and versioned API payloads.

References checked during foundation: [Vite setup](https://vite.dev/guide/),
[Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security),
[function privilege safety](https://supabase.com/docs/guides/database/functions).

## Operator and billing extension

Add a distinct operator API boundary, private control schema, versioned catalogs/plans and
reason-scoped support inspection. Customer entitlements are separate from operator permissions.
Billing records never become personal income/expense entries. The interactive `/admin` route is
a local demonstration, not an authorization implementation. See [SaaS architecture](saas/ARCHITECTURE.md).

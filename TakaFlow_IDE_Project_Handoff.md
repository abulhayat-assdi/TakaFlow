# TakaFlow — Master Project Handoff & IDE Execution Brief

**Document version:** 1.0  
**Project:** TakaFlow  
**Purpose:** Paste or attach this Markdown file in the **first conversation** with ChatGPT Astra (or another coding agent) inside an IDE. The agent must use this document as the source of product requirements, **first finalize UI/UX and database/system architecture**, then implement the application incrementally.  
**Product stage:** Planning / pre-development. No implementation, tests, deployments, or brand/domain clearances are claimed as completed.

---

## 0. First message to the IDE agent (copy/paste)

> You are the principal product designer, software architect, security engineer, and lead full-stack developer for **TakaFlow**. Read the attached `TakaFlow_IDE_Project_Handoff.md` **in full** before coding. First inspect the current repository and environment. **Do not begin feature development until** you have created and reviewed: (1) product scope and acceptance criteria, (2) complete responsive UI/UX design system and screen-by-screen specification, (3) PostgreSQL data model/migrations/RLS/security policies and financial ledger semantics, (4) API contract and AI voice-to-transaction workflow, (5) architecture decisions, project structure, and an executable phased development plan. Write these artifacts as Markdown and code/schema files under `docs/`, `supabase/`, and relevant project directories. Identify assumptions, technical risks, open decisions, and cost-sensitive dependencies; choose justified defaults if no blocking details are provided. Then establish the project scaffold and implement in vertical slices with tests, presenting the output and checks after each slice. Never claim something is tested or deployed unless it was actually executed and verified. All code must be production-minded, readable, maintainable, secure, and mobile-first. Do not ask me to re-explain requirements already present in this file.

---

## 1. Product vision and non-negotiable decisions

**Name:** TakaFlow (final selected name; do not rename it without explicit instruction).  
**Product:** A **Bangladesh-first**, **BDT-only**, personal money/expense tracking system with a responsive desktop web interface and an installable **Android application** using the same React application codebase via Capacitor.  
**Primary audience:** People who want fast, simple tracking of day-to-day personal cash flow, including users comfortable speaking Bengali instead of typing transactions.  
**Primary language:** Bengali (`bn-BD`); provide English UI as an optional additional language.  
**Primary currency:** Bangladesh Taka (`BDT`, ৳). Do not implement multi-currency.  
**Key differentiator:** **Bengali-first smart transaction entry by voice OR text**, including extracting multiple transactions from one sentence, distinguishing income / expense / internal transfer / loan events, previewing the entries, allowing editing, and saving only after validation and confirmation.  
**Brand direction:** Modern, premium, minimal, trustworthy fintech aesthetic; clean ivory/off-white surfaces, emerald green accent, deep navy or near-black typography, accessible contrast, readable Bengali typography, beautiful mobile screens, and a capable desktop layout. The earlier “TakaFlow” illustrations were **exploratory concepts, not verified screen specifications or finished design files**.

### Explicitly IN scope for the first public release

- Email/password signup and login, email verification, password reset, **Continue with Google**.
- Personal profile and user-specific isolated data (each user has their own logical workspace; no separate physical database per user).
- Dashboard: total balance, total income/expense, trends, recent transactions, breakdowns, balance by wallet.
- Manual income, expense, transfers, and corrections.
- Wallets/accounts: cash, bank, bKash, Nagad, Rocket and custom user-created wallets; **no financial institution/bKash API integration or payment transfer execution**—these are manually tracked accounts.
- Categories, optional custom categories, labels/notes, dates, filters and search.
- Budgets, category limits, spending warnings, savings goals.
- Recurring transactions/rules with explicit behavior for scheduled vs already-posted transactions.
- Debts/loans and repayments tracked distinctly from ordinary income/expense.
- Financial reports and charts; CSV export and PDF export if practical.
- Offline **draft** entry and reliable synchronization.
- In-app notifications and budget reminders; native push notifications only if permissions, platform, and reliable scheduler are ready.
- **AI Financial Insights**, grounded in the user's transaction aggregates, with transparent distinctions between deterministic calculations and generated advice.
- **Bengali voice-to-transaction**, Bengali typed input, English and Banglish mixed input where feasible; editable transcript and editable parsed-entry preview.
- Fully responsive web app suitable for desktop, tablet, and mobile viewport sizes; packaged Android APK/AAB using Capacitor.

### Explicitly OUT of scope

- Multi-currency, family/shared-account management, organization/team tenancy, or global scaling features.
- Banking or mobile financial service integration for automatic real account sync or real transfers.
- Payment gateway, in-app payments, AdSense/ad monetization (not requested).
- iOS release in the initial deployment (design the codebase so an iOS version remains possible later).
- AI automatically writing directly to financial tables without user review and server validation.

**Important conceptual distinction:** Supabase is **managed PostgreSQL plus Auth and related backend services**; it is not a database engine competing with PostgreSQL. Preferred architecture is managed Supabase PostgreSQL/Auth plus API and frontend deployed through GitHub → Coolify → VPS. Self-hosted Supabase is an alternative requiring substantial operational maintenance, **not the default**.

---

## 2. Product principles and user experience requirements

1. **Minimum friction:** Opening the app should immediately show financial status and a prominent add/voice action. Common transactions should take very few taps.
2. **Financial accuracy over AI convenience:** Never invent amounts, wallet IDs, counterparties, or transaction dates. Show unresolved fields and ask for confirmation.
3. **Strong account isolation:** A user sees and manipulates only their own records, enforced in the database and API, not just UI filtering.
4. **Responsive by design:** Mobile uses bottom navigation and prominent smart-entry action; desktop uses a sidebar, grid dashboard, searchable tables and richer analytics.
5. **Offline-safe:** Drafts can be entered offline; do not silently mark server-side posting as successful until an authenticated, validated commit succeeds.
6. **Language first:** Natural Bengali labels, familiar local categories and amounts, mixed Bangla/English/Arabic digits in inputs. Use correct locale/timezone boundaries (`Asia/Dhaka`) for date-based actions.
7. **Performance:** Fast perceived load, optimistic interactions only where safe, local cache, pagination/virtualization for long histories, appropriate indexing, lazy loading and sensible code splitting.
8. **Accessibility:** Touch targets, screen-reader labels, focus states, sufficient contrast, text scaling, reduced motion and readable charts.
9. **Data ownership/privacy:** Account deletion, export, privacy policy, minimal voice-data retention, no AI secrets embedded in mobile assets.
10. **No false “success”:** distinguish draft, pending, requires confirmation, synced, posted, failed and reversed states.

---

## 3. Preferred tech stack (subject to documented architectural verification)

| Layer | Proposed choice | Notes |
|---|---|---|
| Shared web UI | React + TypeScript + Vite | Mobile-first SPA, browser and Capacitor shell share UI |
| Styling | Tailwind CSS + shadcn/ui-compatible components | Accessible, extensible design tokens |
| App packaging | Capacitor (Android first) | Prefer bundled web assets, not a bare remote-site WebView |
| State/data fetching | TanStack Query | Server-state caching and invalidation |
| Local persistence | IndexedDB + Dexie.js | Offline drafts; test actual Android WebView persistence |
| Backend | Node.js + Hono + TypeScript | Private server for orchestration, secure mutation/AI endpoints |
| Schema validation | Zod | Client UX check + authoritative server validation |
| Database | **Supabase PostgreSQL** | Financial data in PostgreSQL; transaction-safe ledger |
| Authentication | Supabase Auth | Email/password and Google OAuth, verified redirects/deep links |
| Authorization | PostgreSQL RLS + API checks | Least privilege, avoid exposing service-role key |
| Charts | Recharts or equivalent lightweight library | Responsive, accessible and lazy loaded |
| Speech-to-text | Native/device recognition where supported | Detect `bn-BD` support; provide typed fallback |
| Cloud STT fallback | Secure backend-mediated transcription provider | Test Bengali accuracy, privacy, rates, and latency before selection |
| AI extraction | LLM with strict JSON/schema output + deterministic rules | Server-side prompts and schema, no LLM SQL/write access |
| Deployment | GitHub + Coolify + VPS | Web + API there, managed Supabase external by default |
| Observability | Structured logs, error tracking and health checks | Never log raw sensitive transaction text by default |
| Testing | Vitest, React Testing Library, Playwright, backend integration tests | Device-level Android tests are mandatory before release |

**Avoid unnecessary architecture:** No microservices, Kubernetes, Redis, background worker, or event bus by default. Add a job runner only when recurring notifications, sync retries and report scheduling show a verified need. An AI API is a costed third-party dependency—not "free AI".

---

## 4. MANDATORY FIRST PHASE — Design & architecture BEFORE feature development

The IDE agent must first deliver the following, in order:

### 4.1 Repository and environment audit

- Inspect existing code, directory structure, Node/package manager versions, Git state, project scripts, connected services, `.env.example`, and deployment configuration.
- If starting from an empty repository, establish sensible package management and TypeScript standards. Do not overwrite existing user files without inspection.
- Record available/missing credentials without printing or committing secrets.

### 4.2 Product requirements & user flows (`docs/PRODUCT_REQUIREMENTS.md`)

- Define personas, first-run onboarding, login flow, create wallet with opening balance, manually add transaction, smart voice entry, AI review/confirm, wallet transfer, loans/repayments, budgets/goals, offline recovery, account deletion.
- Convert requirements into implementable user stories and testable acceptance criteria.
- Define terminology: posted transaction, draft, wallet, internal transfer, loan receivable/payable, budget, savings allocation, adjustment, reversal.
- Specify permissions and behavior for unverified users, expired sessions, deleted accounts, offline sessions, empty state and errors.

### 4.3 UI/UX design system (`docs/UI_UX_DESIGN_SYSTEM.md`)

Produce a complete **screen-by-screen responsive specification BEFORE implementing feature screens**:

- Design tokens: colors (light primary; optional dark mode only after core requirements), typography with correct Bengali font fallback, spacing, radius, shadow, icons, surfaces, gradients, component states, and motion constraints.
- Responsive breakpoints, layout grids and navigation patterns: 360–430px phone, 768px tablet, 1280px+ desktop.
- Shared components: top bar, bottom nav, sidebar, KPI cards, wallet card, filters, transaction row, modal/drawer, date-picker, numeric amount field, charts, editable AI transaction chips, confirmation screen, toast and warning states.
- All screens: Splash/loading, Sign up/Login/Google OAuth, Email Verification, Onboarding, Add Wallet/Opening Balance, Dashboard, Smart Entry (record/type), Transcript Edit, Parsed Transaction Review, Manual Add/Edit, Transactions List/Detail, Wallets/Transfers, Budgets/Goals, Debts & Loans, Reports, AI Insights, Notifications, Profile/Settings, Offline Queue, Error/Empty States.
- Wireframe/page hierarchy + precise mobile vs desktop adaptations. Mobile has bottom tabs for Home, Transactions, prominent Smart Entry, Budget/Reports, More; desktop uses left sidebar and expanded dashboard.
- State design: loading skeleton, no-wallet, no-transaction, permission denied, speech not supported, partial parse, unresolved wallet/date, duplicate request, network loss, save succeeded, retry failed.
- Document content microcopy in Bengali, with clean optional English translations.
- Create visual prototypes/mockups using IDE-supported tooling (HTML/CSS/component previews or a real design tool if connected); **do not claim Figma files or screenshots exist unless actually created and inspected**.
- User review checkpoint: present screen map and tokens to the owner; if unavailable, proceed with documented choices consistent with this brief.

### 4.4 Architecture, data design & security (`docs/SYSTEM_ARCHITECTURE.md`, `docs/DATABASE_SCHEMA.md`, `docs/SECURITY.md`)

- Draw architecture/context and data-flow diagrams (Mermaid is acceptable).
- Document security boundaries: browser/Capacitor → authenticated Hono API → Supabase/PostgreSQL; authorization, Google OAuth callback, mobile deep links and session refresh.
- Design normalized PostgreSQL schema, keys, constraints, indexes, RLS, safe deletion and provenance/audit fields; supply real SQL migrations under `supabase/migrations/`.
- Specify money representation: BDT only, use `BIGINT amount_paisa` or `NUMERIC(18,2)`. Prefer **signed ledger postings in paisa** for exact computation; never JavaScript floating point as authoritative financial value.
- Transaction / ledger model: a group/event (`transactions`) with balanced accounting entries (`ledger_entries`) tied to wallet/account IDs. For income/expense, record economically meaningful inflow/outflow; a transfer between wallets should not count as income or expense. Define treatment of opening balances, liabilities, debts, corrections and reversals; avoid simplistic "one table and subtract values" assumptions.
- Define server-validated atomic commit (`BEGIN/COMMIT` or a secure SQL RPC function) for multi-transaction Smart Entry: all-or-none by default; optionally allow explicitly reviewed partial saves only if designed.
- Define RLS and authorization for **every user-owned table**; child-record ownership verified via parent references. Database constraints must backstop API checks.
- Define idempotency: authenticated user ID + generated request key in a unique constraint, safe retry behavior, and transactionally bound completion record. Do not deduplicate all equal-amount purchases.
- Define optimistic concurrency/edit conflict handling, immutable posted ledger or reversal + corrected replacement, server audit trail, and timezone handling.
- Decide whether monthly budgets and goals are derived from ledger aggregates or have explicit allocation rules; avoid double-counting a transfer as spending.
- Define verified backup/restore drills, encrypted transport, secret/key management and observability.

### 4.5 API contracts & AI design (`docs/API_CONTRACT.md`, `docs/AI_VOICE_ENTRY.md`)

- OpenAPI-style request/response structures, HTTP status codes, validation errors, pagination, filtering, audit behavior and rate limits.
- STT provider selection must evaluate actual Bengali quality on Android and service privacy/cost. Allow manual correction of transcript before parse.
- Define a deterministic parser for narrow safe patterns and an LLM fallback for more complex language; route uncertain cases to review rather than inventing results.
- AI parser only returns **drafts in strict structured JSON**; backend validates before writing. Never accept arbitrary SQL, user IDs or arbitrary wallet IDs from a model.
- Need explicit date resolution, numeral normalization, and multiple-transaction handling. Record original input and transcript only as long as necessary per privacy/retention design.
- Show grouped preview + edit per item + appropriate wallet/date/category + single explicit Save confirmation.
- Document insight-generation grounding: calculate finance metrics with code/SQL, let AI explain them, and show clear disclaimer that generated guidance is advisory, not financial advice.

### 4.6 Execution plan (`docs/IMPLEMENTATION_PLAN.md`)

- Vertical slices, file/module ownership, test strategy, deployability and release gates.
- Provide a prioritized backlog with acceptance checks and an explicit `Definition of Done`.
- Only AFTER producing the preceding artifacts should the agent scaffold/code the application.

---

## 5. Required screen inventory and functional details

### 5.1 Authentication & onboarding

- Email/password account; email verification; reset password; Google OAuth.
- Create profile automatically on first registration; prefer simple `user_id`-based isolation over organization tenancy.
- Guided wallet setup with opening balance; choose default wallet. Opening balance must be booked as an opening-balance ledger event, **not earned income**.
- Initial app preferences: language, notifications, optional PIN/biometric lock only after vetted capability, privacy choices.

### 5.2 Home dashboard

- Current aggregate wallet balance, period income, period expense and net flow (define exact accounting formula).
- Trend chart, category distribution, recent transactions, budget usage, savings progress, easy Smart Entry action.
- Date/period filter; accurate empty-state UX; click through to source entries.
- Balance should be derived or safely materialized from ledger with reconciliation strategy; no independent mutable balances without invariants.

### 5.3 Smart Entry — hero feature

- One-tap microphone + visible typed-entry alternative; allow voice stop/retry and transcript correction.
- Example: "আজ দুপুরে খাবারে ২৫০ টাকা আর রিকশায় ৮০ টাকা খরচ করেছি" → **two separate expense drafts**, `food: ৳250`, `transport: ৳80`.
- Example: "আজ বেতন ২৫ হাজার টাকা এসেছে, বিকাশ থেকে ব্যাংকে ৫ হাজার টাকা পাঠিয়েছি" → **one income event and one internal transfer** (requires known wallet mapping).
- Example: "গতকাল রহিমকে ৫০০ টাকা ধার দিয়েছি" → **loan receivable**, not simply expense.
- Example: "বিকাশে ২০০০ টাকা পাঠিয়েছি" → do **not** assume an internal transfer; clarify recipient and intent.
- Detect plans/future tense ("আগামীকাল খরচ করব") and do not post as completed expense.
- Show AI-derived draft, amount, category, date, selected wallet, warnings and editable controls; **never auto-save without consent**.

### 5.4 Transactions and wallet management

- Search by note/category, filter by type/date/wallet, grouped history, export.
- Support transaction detail, edit/correct with audit-safe semantics, reverse/restore if applicable.
- Wallet creation, archived wallets, transfers and reconciliation. No real payments initiated.

### 5.5 Budgets, savings, recurring, debts

- Category/month budgets with threshold alerts; goals with progress and allocation rules.
- Recurring schedule and review/post policy: never silently post ambiguous or unconfirmed future transaction.
- Lender/borrower labels, outstanding balance and repayments as separate account events.

### 5.6 Reports, AI insights, notifications

- Deterministic totals, category share, weekly/monthly trend and user-selected periods.
- AI insights based on aggregated, permission-checked data; avoid fabricated facts, overconfident predictions and personalized investment claims.
- Budget/recurring reminders and optional notifications with permission and quiet-hour support.

---

## 6. Smart Entry system — detailed flow

```mermaid
flowchart TD
  A[Voice or typed text] --> B{Voice?}
  B -- Yes --> C[Device/native Bengali STT]
  C --> D{Recognition available and acceptable?}
  D -- No --> E[Consent-based secure cloud STT fallback]
  D -- Yes --> F[Editable transcript]
  E --> F
  B -- No --> F
  F --> G[Normalize numerals, dates, locale]
  G --> H[Rules for clear simple statements]
  H --> I{Ambiguous or multiple intents?}
  I -- Yes --> J[LLM structured extraction]
  I -- No --> K[Structured drafts]
  J --> K
  K --> L[Zod and server business validation]
  L --> M[User reviews/edits draft entries]
  M --> N{Explicit confirmation?}
  N -- No --> O[Discard or save pending draft]
  N -- Yes --> P[Authenticated atomic ledger commit]
  P --> Q[Invalidate/refetch dashboard and reports]
```

### 6.1 Recognition and normalization

- Support Bengali digits `০১২৩৪৫৬৭৮৯`, western digits, and mixed forms; examples `দুইশ`, `আড়াইশ`, `সাড়ে তিন হাজার`, `১.৫ হাজার` require explicit tests and conservative fallback.
- Handle local expressions, Banglish (`ajke 250 taka nasta`) and code-switching; do not assume flawless speech recognition.
- Use trusted server clock and `Asia/Dhaka` context for “আজ”, “গতকাল”, “পরশু” and day-of-week; if ambiguous, ask for date.
- Do not use transcript's language to infer a different currency: BDT only.
- Recognize events as `income | expense | transfer | debt_disbursement | debt_repayment | opening_balance | adjustment` (final canonical enum to be established in schema).

### 6.2 Structured draft contract (illustrative, not the final DB schema)

```json
{
  "request_id": "client-generated-idempotency-key",
  "source": "voice",
  "language": "bn-BD",
  "transcript": "আজ নাস্তায় ১৫০ টাকা আর রিকশায় ৬০ টাকা দিয়েছি",
  "drafts": [
    {
      "intent": "expense",
      "amount_paisa": 15000,
      "currency": "BDT",
      "category_key": "food",
      "description": "নাস্তা",
      "local_date": "<resolve-at-runtime>",
      "wallet_reference": null,
      "needs_review": true,
      "warnings": ["wallet_unresolved"]
    },
    {
      "intent": "expense",
      "amount_paisa": 6000,
      "currency": "BDT",
      "category_key": "transport",
      "description": "রিকশা ভাড়া",
      "local_date": "<resolve-at-runtime>",
      "wallet_reference": null,
      "needs_review": true,
      "warnings": ["wallet_unresolved"]
    }
  ]
}
```

**Important:** Above is a **product-level illustrative contract**. Do not allow LLM to author `user_id`, database primary keys, authorization decisions, or wallet ownership. Resolve trusted IDs server-side. Model-returned `amount_paisa` must pass exact numeric/range checks. Implement exact typed JSON Schema and Zod contracts later.

### 6.3 Error and ambiguity behavior

- No microphone permission → display permission instructions and text input.
- Bengali speech not supported on device → offer backend STT only with user consent and cost controls.
- Low-confidence transcript → require edit before parse/confirm.
- Missing amount → no save; request explicit number.
- Missing wallet → select saved default or ask user; never hallucinate wallet.
- Compound sentence → produce separate, individually editable draft entries.
- Contradictory amounts / negative/zero/implausible values → do not silently correct; ask user.
- Timeout/rate limit → preserve draft locally, show retriable state.
- Duplicate submit due to retry → idempotent response, single DB commit.
- Offline draft → queue as `pending`; once online, parse/review/confirm before post.

---

## 7. Suggested data entities (refine before SQL migration)

- `profiles` — `user_id (auth.users)`, display name, language, timezone, timestamps.
- `user_preferences` — default wallet, budget alerts, privacy preferences, notification controls.
- `wallets` — owner ID, type, display name, status, optional metadata; avoid storing external provider credentials.
- `categories` — system/global presets and user-defined entries with ownership/visibility rules.
- `transactions` — event group, ownership, intent, description, effective date, status, audit metadata, idempotency reference.
- `ledger_entries` — signed posting amounts in paisa, wallet/account reference, transaction foreign key. Specify debit/credit conventions rigorously.
- `debts` / `debt_events` — receivable/payable records, counterparty label, settlements.
- `budgets` and `budget_categories` — period/category limits, thresholds.
- `savings_goals` and optionally `goal_allocations` — clear semantics of contributions vs wallet movement.
- `recurring_rules` and `recurring_occurrences` — schedule and posting review.
- `smart_entry_requests` — request key, source, status, retry metadata, redacted errors.
- `smart_entry_drafts` — parsed proposed transactions, validation warnings, expiration/retention.
- `notification_preferences` and optional `notifications` — in-app status/reminders.
- `audit_events` — relevant financial mutations (redacted, owner-scoped, immutable where applicable).

**Database architecture checkpoint:** Verify transaction/event + ledger invariant mathematically, including income, expense, transfer, debt issuance, repayment, opening balance, reversal/correction and reconciliation. If double-entry bookkeeping is chosen, explicitly define balancing counter-accounts and enforce zero-sum per event; otherwise do not incorrectly label a single-wallet signed-entry model "double entry". Prefer accurate simplicity over fake accounting sophistication.

**Security checkpoint:** Table ownership, policies, FK-based row isolation, safe RPC function privileges, API JWT verification, indexes on `user_id`, `(user_id, date)`, `(user_id, wallet_id, date)` as justified by `EXPLAIN ANALYZE`, and an auditable migrations workflow.

---

## 8. API contract starting point

All endpoints should be namespaced/versioned; final names may change after architecture review.

| Method | Path | Responsibility |
|---|---|---|
| POST | `/api/v1/speech/transcribe` | Authorized audio transcription request (cloud fallback only) |
| POST | `/api/v1/smart-entry/parse` | Typed/transcribed input → draft proposals |
| PATCH | `/api/v1/smart-entry/drafts/:id` | Edit server-side draft, revalidate |
| POST | `/api/v1/smart-entry/confirm` | Authenticated, idempotent atomic save |
| GET | `/api/v1/transactions` | Filtered/paginated history |
| POST | `/api/v1/transactions` | Manual validated entry |
| GET/POST | `/api/v1/wallets` | Wallet list/create |
| POST | `/api/v1/transfers` | Wallet transfer as one event |
| GET/POST | `/api/v1/budgets` | Budgets and thresholds |
| GET | `/api/v1/reports/summary` | Aggregates, date-filtered |
| GET | `/api/v1/insights` | Computed metrics + optional AI explanation |

Define exact methods/bodies/error codes, authorization and rate limiting. Keep API keys server-side only. Use request IDs for tracing without logging raw speech/financial content by default.

---

## 9. Repository organization

```text
takaflow/
├── apps/
│   ├── web/                 # React + Vite + shared app UI
│   ├── mobile/              # Capacitor Android integration/build scripts
│   └── api/                 # Hono + TypeScript API
├── packages/
│   ├── ui/                  # Shared UI primitives and theme
│   ├── schemas/             # Zod schemas, API contracts
│   └── shared/              # Shared domain helpers/types
├── supabase/
│   ├── migrations/          # Versioned SQL migrations
│   ├── seed.sql             # Safe local seed data only
│   └── tests/               # SQL/RLS policy tests
├── docs/
│   ├── PRODUCT_REQUIREMENTS.md
│   ├── UI_UX_DESIGN_SYSTEM.md
│   ├── SYSTEM_ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   ├── SECURITY.md
│   ├── API_CONTRACT.md
│   ├── AI_VOICE_ENTRY.md
│   ├── IMPLEMENTATION_PLAN.md
│   ├── TEST_PLAN.md
│   └── DEPLOYMENT_RUNBOOK.md
├── .env.example             # Placeholder names only
├── .gitignore
├── package.json
├── README.md
└── ...
```

Agent may adapt folder placement to framework conventions but document deviations and preserve separation of trusted server logic and untrusted client code.

---

## 10. Incremental implementation sequence (after design & architecture sign-off)

**Milestone 0 — Foundation & decisions:** Repository audit, product flows, design system, schema/RLS, architecture diagrams, API contracts, backlog. **No feature coding before completing this gate.**

**Milestone 1 — Core usable app:** Monorepo bootstrap; responsive shell/components; Supabase Auth (email + Google); profiles; wallets/opening balances; manual income/expense; trustworthy transaction ledger; transaction list; dashboard. Add unit, integration and RLS tests.

**Milestone 2 — Full personal finance features:** Transfers, categories, filters/search, budgets, goals, debts/loans/repayments, recurring rules, reports/charts, export, alerts and empty/error states. Test all balance invariants.

**Milestone 3 — AI Smart Entry:** Voice permissions + device recognition; cloud fallback; transcript review; Bengali number/date normalization; rule parser; strict LLM output; validation; multi-draft preview/edit; atomic confirmation. Test with a curated Bangla/Banglish utterance corpus and hard negatives.

**Milestone 4 — AI Insights & offline:** SQL-derived metrics, safe grounded advice, offline drafts and retry queue, notifications; test state convergence and conflicts.

**Milestone 5 — Production readiness:** Web accessibility/performance, security review, load checks, device-level Android tests, backup/restore drill, GitHub CI, Coolify deploy web/API, Supabase production setup, signed Android AAB/APK procedure, release checklist.

**Scope note:** The owner wants both the earlier Phase 1 and Phase 2 features **plus AI Insights and Smart Voice Entry in the first release**. These milestones are development order—not separate commercial launches that omit those features.

---

## 11. Testing and quality requirements

### Functional/financial invariants

- Two valid expenses in one utterance create **exactly two** separate entries after confirmation.
- Internal wallet transfer changes each wallet balance but leaves total balance and expense/income totals unchanged.
- Loan disbursement and repayment are not mistaken for ordinary spending or salary.
- Opening balance does not inflate current month's income.
- Failed multi-item transaction submission leaves **no partial committed ledger events**.
- Repeated API call with same idempotency key returns prior result, not duplicate entries.
- Transaction edits/reversals preserve a recoverable audit trail and correct derived balances.
- User A cannot read/change User B records, even by manipulating client IDs or calling API directly.
- Offline draft recovery never silently posts an unreviewed transaction.

### Language and AI testing

Create a corpus of at least 100 realistic utterances, expand over time, and test:

- Bengali numerals, transliterated Banglish, mixed English, decimals, thousand/lakh expressions, corrections and self-interruptions.
- Income vs expense vs transfer vs debt vs future intention.
- Multiple transactions, unsupported categories, wallet ambiguity, missing date, inaccurate STT.
- Inputs trying to override system instructions (prompt injection) or extract another user's data.
- Confidence calibration: safe fallback to confirmation if not clear.

### Nonfunctional release targets (aspirational, must be measured)

- Core dashboard interaction feels fast on a representative low/mid-range Android phone and ordinary network.
- No duplicate committed financial events after retries.
- No known cross-user data access paths.
- Measured P95 API latency targets to be established with real device and backend tests; do not promise specific latency without measurement.
- Good accessibility and keyboard navigation; responsive at defined breakpoints.
- Every critical flow has automated tests; launch requires real Android build/device verification.

---

## 12. Deployment and operational considerations

- **Code:** GitHub repository; protected main branch or reviewed PR flow if team size permits.
- **Deployment:** Coolify on VPS builds/deploys React static frontend and Hono API over HTTPS with environment-separated secrets and health checks. Choose correct SPA fallback routing.
- **Database/Auth:** Prefer managed Supabase with PostgreSQL. Configure network restrictions where feasible, region decision based on Bangladesh latency and data handling, scheduled backups and tested restore instructions.
- **OAuth:** Configure Google Cloud OAuth consent, web callback URLs, Android Capacitor redirects/deep links; do not assume login works inside embedded WebView without testing provider restrictions.
- **Android:** Capacitor bundles static assets; point to secured API; configure microphone permission, app links, privacy policy, signed build pipeline, Play Store requirements, and test on physical devices.
- **Secrets:** `.env.example` only placeholder values; keys live in Coolify/Supabase CI secrets, never repository/mobile JS bundles.
- **Data privacy:** Clear user consent for cloud voice fallback; private transaction processing; user export/delete; minimal audio retention; redact sensitive logs.
- **Costs:** Estimate Supabase plan, VPS, STT API, LLM usage, backups and domain **after** identifying real anticipated user count and per-user usage. Provide scenarios, not invented fixed bills.

---

## 13. Critical decisions and caution flags

1. **Supabase vs PostgreSQL:** Use Supabase **on top of** PostgreSQL; not either/or.
2. **APK approach:** Do **not** ship a fragile full-screen remote URL wrapper as the default. Use Capacitor with bundled React assets and server API. Web remains separately deployable for desktop and mobile browsers.
3. **Brand uniqueness:** TakaFlow is the confirmed product name for this project, but **domain, trademark and app-store name availability have not been verified in this handoff**. Check before commercial release.
4. **AI quality:** Schema compliance ≠ correct financial interpretation. Always validate, preview and confirm.
5. **Financial integrity:** Avoid JS floating-point money values and simplistic mutable balances.
6. **Multitenancy:** Single PostgreSQL DB, per-user ownership/RLS. Family organizations or multi-workspace tenancy **not** required.
7. **Bangladesh-only scope:** BDT and Bangla-first; do not add multi-currency/global scaling just because a library supports them.
8. **Auth:** Google sign-in and any email-based sign-in must be properly tested in real Android builds and browser.
9. **Offline:** Local draft queue ≠ confirmed server-side financial posting.
10. **Design first:** UI/UX system and DB architecture should be coherent, documented and reviewed **before** implementation.

---

## 14. What the IDE agent must report first

In its **first substantive response**, after reading this file and inspecting the repo, the IDE agent must provide:

1. **Understanding of TakaFlow** in a short requirements summary, with explicit in/out-of-scope.
2. **Repository audit**: what's present, what's missing, and actual tools/frameworks available.
3. **Concrete Phase 0 tasks and artifacts** with file paths.
4. **UI design plan**: sitemap, responsive navigation, design tokens, highest-priority screens and states.
5. **Database/system design plan**: entities, financial accounting model, RLS, atomic transactions and AI review flow.
6. **Risk list**: Bengali STT quality, Google OAuth in Android, financial correctness, offline sync, third-party AI/privacy/cost and name availability.
7. **Next immediate action**: start writing actual docs/diagrams/schema specifications; do not stop at generic recommendations.

After architectural outputs exist, conduct a self-review, fix contradictions and only then proceed with build steps and implementation. Clearly label **Implemented / Tested / Untested / Blocked** in development reports.

---

## 15. Definition of Done for TakaFlow v1

A version is not release-ready until:

- User can sign up through email and Google, verify identity, log in and recover account.
- Wallets work with opening balances, transfers, income, expenses, loans and repayments with reconciled totals.
- Budget, goals, recurring rules, reporting, notifications and AI insights are functional.
- Bengali voice/text Smart Entry recognizes representative utterances, produces editable multi-entry drafts, validates them and saves exactly once after confirmation.
- Mobile web, desktop web and actual Android Capacitor build have been tested.
- Offline draft queue reconciles safely when connection returns.
- RLS, authorization, rate limits, backups and account privacy controls have been tested.
- GitHub/Coolify web/API deployment and Supabase production migration process are documented and verified.
- UX assets, architecture diagrams, setup instructions, environment variables and operational runbooks are committed.

**Final instruction to the IDE agent:** Build **TakaFlow**, not a generic expense-tracker template. Start with authoritative design and financial database architecture; proceed to implementation only after these are coherent and testable. When forced to choose, prioritize data correctness, Bengali voice usability, privacy, responsive UX and maintainability over unnecessary feature complexity.

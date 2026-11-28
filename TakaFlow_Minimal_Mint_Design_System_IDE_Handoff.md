# TakaFlow — Final UI/UX Design System & IDE Handoff

**Design direction:** Design 03 — Minimal Mint (selected by product owner)  
**Version:** 1.0 · **Status:** Design specification / implementation handoff (not implemented or user-tested)  
**Product:** Bangladesh-first, BDT-only personal finance app · Bengali-first · responsive web + Android via Capacitor  
**Companion specification:** `TakaFlow_IDE_Project_Handoff.md` (product/architecture master brief). This document takes precedence **only for visual/UI-specific decisions**; it does not override scope, financial safety, or security requirements.  
**Visual reference:** `a_large_clean_ui_ux_design_board_for_takaflow_p.png` (Design 03 — Minimal Mint). Reference is conceptual: **do not copy literal text, icons, mathematical values, or garbled Bangla; rebuild with correct content and real components.**

---

## 0. First instruction to IDE coding agent

> Act as principal product designer and frontend architect for **TakaFlow**. Read this entire file and `TakaFlow_IDE_Project_Handoff.md` before implementation. **Do not start feature development yet.** Inspect the repository and the selected Design 03 reference image if present. First produce `docs/design/` artifacts: visual design principles, token definitions, full screen inventory and responsive wireframes, navigation map, component contracts, accessibility checklist, interaction states, and implementation acceptance criteria. In parallel, define and review PostgreSQL data model, ledger invariants, RLS, API contract, and voice-entry validation per the master brief. Produce a clearly reviewed architecture decision record and state any unresolved issues. Next implement *only the reusable UI foundation* (Tailwind design tokens, typography, primitives, app shell, demo data, responsive views, Storybook or equivalent component previews) and validate its appearance at mobile/tablet/desktop sizes before connecting production financial mutations. After the design foundation and database architecture pass review, develop vertical slices with automated tests. Do not claim prototype screenshots, successful tests, security, performance, or deployment unless verified. Keep all labels accurate in Bengali, with English optional. Never use sample mock monetary values as real persisted data.

## 1. Product and design philosophy

**Brand:** TakaFlow · optional slogan `আপনার টাকা, আপনার নিয়ন্ত্রণে` / `Your Money. Your Control.`  
**Visual character:** calm, clear, confident, approachable, minimal. No neon, glassmorphism, busy gradients, excessive shadows or gamified financial alerts. **Light mode is canonical.** Dark mode is not required for initial design implementation; architecture should support it without delaying release.  
**Primary interaction:** 1-tap access to Smart Entry, followed by editable AI output and explicit confirmation. Every other interface prioritizes at-a-glance financial clarity.  
**Supported surfaces:** 360–430 px Android phones; small mobile down to 320 px gracefully; tablet 768–1023 px; laptop/desktop 1024–1920+ px.  
**Language:** `bn-BD` default; `en` optional. Use `Asia/Dhaka`, BDT (৳) and real locale formatting. Do not translate financial concepts ambiguously.

### North-star usability principles

1. Critical amounts visible within first viewport; money and dates unambiguous.
2. Expense, income and transfer use **distinct labels and icons**, not color alone.
3. The user always knows the selected wallet, transaction date and save state.
4. Accessible contrast and generous tap targets are more important than visual fidelity to AI illustration.
5. Mobile and desktop share component logic and data, but **use purpose-built responsive layouts**, not shrunk desktop tables.
6. Draft/processing/confirmed/failed/offline are visually and verbally different states.

---

## 2. Final visual tokens

All HEX values below are **product implementation decisions**, not extracted/validated from the generated reference image. Use CSS custom properties and Tailwind semantic aliases. Avoid raw hex values inside feature components.

### 2.1 Color tokens — light theme

| Semantic token | HEX | Usage |
|---|---|---|
| `--bg` | `#F8FAF8` | overall app background |
| `--surface` | `#FFFFFF` | card, modal, navigation |
| `--surface-muted` | `#F0F7F3` | soft panels, hover surfaces |
| `--surface-mint` | `#E2F5E9` | selected tabs, noncritical highlights |
| `--primary` | `#087F5B` | primary CTA, active nav, prominent amounts |
| `--primary-hover` | `#066849` | hover state |
| `--primary-active` | `#04563D` | pressed state |
| `--primary-foreground` | `#FFFFFF` | text on primary |
| `--text` | `#172B28` | principal text |
| `--text-secondary` | `#526660` | secondary text |
| `--text-muted` | `#687B75` | tertiary/supporting text |
| `--border` | `#DFE9E3` | card outlines, dividers |
| `--focus-ring` | `#0A8261` | accessible focus indicator |
| `--income` | `#087F5B` | income labels and icon |
| `--expense` | `#B42335` | negative cash flow text |
| `--expense-soft` | `#FDECEF` | expense badge background |
| `--info` | `#175CD3` | neutral information |
| `--info-soft` | `#EAF2FF` | informational panel |
| `--warning` | `#9A5600` | approaching budget limit |
| `--warning-soft` | `#FFF3D6` | warning panel |
| `--danger` | `#B42335` | destructive actions/error |
| `--danger-soft` | `#FDECEF` | destructive/error panel |

**Contrast gate:** validate WCAG 2.2 AA for each real text/background pair using a contrast test; **never assume these combinations automatically pass**. For charts, supplement color with labels, symbols or patterns. Balance is neutral; spending is not necessarily “bad”.

### 2.2 Data visualization palette

`chart-1 #087F5B` · `chart-2 #F2A93B` · `chart-3 #4779D8` · `chart-4 #9774D6` · `chart-5 #DE745A` · `chart-6 #4BACA4`. Use the same category-to-color mapping across charts, legends and reports. Ensure perceptible difference and text alternatives; never present critical information solely as a donut.

### 2.3 CSS design-token starter

```css
:root {
  --bg: #F8FAF8;
  --surface: #FFFFFF;
  --surface-muted: #F0F7F3;
  --surface-mint: #E2F5E9;
  --primary: #087F5B;
  --primary-hover: #066849;
  --primary-active: #04563D;
  --primary-foreground: #FFFFFF;
  --text: #172B28;
  --text-secondary: #526660;
  --text-muted: #687B75;
  --border: #DFE9E3;
  --focus-ring: #0A8261;
  --income: #087F5B;
  --expense: #B42335;
  --expense-soft: #FDECEF;
  --info: #175CD3;
  --info-soft: #EAF2FF;
  --warning: #9A5600;
  --warning-soft: #FFF3D6;
  --danger: #B42335;
  --danger-soft: #FDECEF;
  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 16px;
  --radius-xl: 20px;
  --shadow-card: 0 2px 12px rgba(23, 43, 40, .045);
}
```

Ensure shadcn/ui semantic aliases map to the chosen token model (including foreground, popover, ring, destructive, muted, input, chart colors), adapting HSL/OKLCH syntax only if your actual Tailwind/shadcn version requires it.

### 2.4 Typography

- **Bengali:** `Noto Sans Bengali` (self-host WOFF2 with licensing observed), fallback `Hind Siliguri`, sans-serif. **English/numbers:** `Inter`, fallback system-ui. Prefer a single consistent visible type system; verify Bengali numeral alignment with English numerals.
- Main UI text: **14–16 px**, line-height **1.5–1.65** for Bangla. Dense tables can use 13–14 px at desktop **only if readable**; mobile text should not shrink below 14 px for core content.
- Display balance: desktop 32–36 px/700, mobile 28–32 px/700; card amount 20–24 px/700.
- Page H1: mobile 22–24 px/700, desktop 26–30 px/700; H2 18–22 px/600; H3 16–18 px/600.
- Captions 12–13 px/500; don't use captions for form values or essential content.
- Currency values: tabular numerals, consistent minus sign, clear grouping; numeric strings with `font-variant-numeric: tabular-nums`; prevent awkward currency line wraps.
- Font loading: `font-display: swap`; measured bundle impact; sensible local fallback. Avoid loading five font families.

### 2.5 Spacing, radius, elevation and icons

- Spacing grid: base 4 px. Scale: `4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 48 / 64`.
- Card padding: mobile 16 px, desktop 20–24 px. Card gap 12–16 px; screen section gap mobile 20–24 px, desktop 24–32 px.
- Page gutters: 16 px (320–599), 20–24 px (600–1023), 24–32 px (1024+). Desktop content max-width ~1440 px.
- Corners: field/button 12 px, cards 16 px, hero / large panels 20 px, modal 20 px, pill 999 px.
- Shadow: single restrained card shadow, with thin border. No big blurry shadows on every element.
- Icons: **Lucide** 20 px standard, 24 px primary action, 16 px dense metadata. Consistent 1.75–2 px stroke. Primary actions have text labels where space allows.
- Minimum interactive touch targets: **44×44 px** (prefer 48×48 px). Keyboard focus clearly visible.
- Motion: 120–200 ms for hover/expand; respect `prefers-reduced-motion`; never animate money changes in a way that misrepresents values.

---

## 3. Responsive layout specification

| Viewport | Shell | Layout | Primary navigation |
|---|---|---|---|
| `320–599px` | compact header, vertical scroll | one-column cards; small 2-column KPI cards only if readable | fixed bottom navigation + center Smart Entry |
| `600–767px` | expanded mobile/tablet | two-column cards where appropriate | bottom navigation |
| `768–1023px` | tablet app shell | 2-column KPI / charts, wider lists | collapsed/rail sidebar or adaptive nav |
| `1024–1439px` | desktop | sidebar 224–240 px + responsive 12-column content grid | persistent left sidebar |
| `1440px+` | wide desktop | max content width ~1440 px; 3–4 KPI columns | persistent sidebar |

### Mobile shell

- **Top app bar:** TakaFlow logo/wordmark, optionally greeting and period selection; notification/profile actions. Don't waste vertical space on repeated titles.
- **Bottom navigation:** Home, Transactions, **Smart Entry (prominent FAB)**, Budgets, More. The More page provides Wallets, Goals, Loans, Reports, AI Insights, Settings. If research shows frequent wallet usage, test swapping Budgets and Wallets; **do not overload bottom bar with 7–10 items**.
- Fixed bottom nav must respect `env(safe-area-inset-bottom)` on Android edge-to-edge / device cutouts. Reserve scroll padding under list content.
- Forms use full-height mobile sheet when complex; simple filters use bottom sheet. Keyboard appearance must not cover buttons.

### Desktop shell

- Left sidebar (224–240 px) grouping: Overview; Money (Transactions, Wallets, Smart Entry); Planning (Budgets, Goals, Loans); Intelligence (Reports, AI Insights); Settings.
- Top bar: page title, date range, notifications, user menu, always-present `+ Smart Entry` CTA.
- Main region: 12-column responsive grid, 24 px gutters; KPI row; monthly chart + category distribution; wallets + recent transactions; right AI Insights panel only if space allows.
- Tables should be actual accessible HTML tables on desktop; on phone convert to content-rich transaction list cards.

### Structure by screen

1. **Dashboard:** greeting → available/total balance hero → income/expense KPI cards → monthly trends → spending categories → wallets → recent transactions → optional AI insight. If values differ due to liabilities/pending entries, label precisely.
2. **Smart Entry:** two modes, Voice and Type; live or editable transcript → AI parsing → *review editable cards* → wallet/date confirmation → save status. Voice permissions, loading, errors and fallback must be designed.
3. **Transactions:** search, period, type/category/wallet filters, list/table, sort, edit and detail. Include posted/pending/reversed states.
4. **Wallets:** account summary, wallet cards, add/edit wallet, opening balance, transfer flow; distinguish tracking transfer from sending money.
5. **Budgets:** monthly budget summary, category limit cards, spending progress with accessible labels, warning at threshold, date period.
6. **Savings Goals:** goal overview, target amount, contributed amount, milestone and progress; define whether goal moves real wallet money or merely earmarks it.
7. **Debts & Loans:** lent/borrowed/owed states, repayment history and separate balance semantics.
8. **Reports:** period picker, income/expense comparison, categories, export CSV and PDF, empty-data state.
9. **AI Insights:** deterministic calculation and generated explanation clearly distinguished; explainability/source date, non-prescriptive wording, no invented savings numbers.
10. **Settings:** profile, language, currency display (BDT only), date/time preferences, notifications, privacy, export, account deletion, logout.
11. **Auth/Onboarding:** email login/signup, continue with Google, verification, password recovery, first-wallet setup with initial amount; skip optional prompts safely.

---

## 4. Reusable component specification

| Component | Variants/states | Behavior and requirements |
|---|---|---|
| `AppShell` | mobile/tablet/desktop | adaptive navigation, safe areas, skip link, responsive sidebar |
| `PageHeader` | compact/regular | title, contextual actions, sticky only when useful |
| `PrimaryButton` | primary, secondary, outline, ghost, destructive | disabled, loading, keyboard-focus, accessible label |
| `IconButton` | sm/md | tooltip for desktop, aria-label, ≥44 px tap area on mobile |
| `StatCard` | balance, income, expense, savings | currency formatting, privacy mask, trend period and sign |
| `WalletCard` | cash/bKash/Nagad/bank/custom | available balance, icon, action menu, error state |
| `TransactionRow` | expense/income/transfer/loan | amount, time, wallet, category, status, tap-to-detail |
| `TransactionReviewCard` | valid/needs-edit/invalid | individually editable description/category/amount/date/wallet |
| `VoiceRecorder` | idle/permission/recording/processing/error | recording state visible; stop/cancel; no fake animated playback |
| `AmountInput` | positive/negative/readonly | localized digits accepted, canonical BDT minor units stored, validation |
| `DatePicker` | single/range | explicit timezone and readable date format |
| `CategoryPicker` | predefined/custom | accessible searchable popover or mobile sheet |
| `BudgetProgress` | normal/warning/exceeded | exact numeric label in addition to visual progress |
| `GoalCard` | active/completed/paused | target, contribution, progress text and CTA |
| `InsightCard` | informational/actionable | source period, uncertainty, user control, no false guarantees |
| `ChartCard` | bar/line/donut | legend, title, unit, loading/empty state and table alternative |
| `Modal`/`Sheet` | mobile/desktop | focus trap, escape/back close, restore focus, scroll containment |
| `Toast` | success/error/info | only after actual server result for financial changes |
| `EmptyState` | contextual | explain what is missing and offer first action |
| `Skeleton` | list/card/chart | stable dimensions and reduced-motion support |
| `OfflineStatus` | online/queued/syncing/conflict/failed | accurate sync language; offline draft ≠ posted transaction |

### Data and localization helpers

- `formatMoney(amountMinor: bigint|string, locale='bn-BD')` produces displayed BDT consistently; ensure JS number precision limitations are not crossed.
- `formatTransactionDate(isoDate, timezone='Asia/Dhaka')`; transaction date is a business date, not accidentally shifted by UTC conversion.
- `parseLocalizedAmount(text)` normalizes Bangla and ASCII digits, grouping separators and currency symbol, but rejects ambiguous values; round-trip validation mandatory.
- Central dictionary under `src/i18n/{bn,en}.json`. Avoid hardcoded Bengali strings dispersed throughout components.
- Semantic labels: `আয়`, `খরচ`, `স্থানান্তর`, `ধার দেওয়া`, `ধার নেওয়া`, `ফেরত`, `খসড়া`, `যাচাই প্রয়োজন`, `সংরক্ষিত`, `সিঙ্ক হচ্ছে`, `ব্যর্থ`.

---

## 5. Interaction contracts and key flows

### 5.1 First run

Splash/loading → Welcome → email / Google auth → verification (if needed) → first wallet choice (Cash by default but user confirms) → optional opening balance → Dashboard → quick guided Smart Entry prompt. Do not force voice microphone permission during onboarding; request permission in context.

### 5.2 Smart Entry (signature feature)

`idle → recording OR typing → transcriptEditable → parsing → reviewRequired → validating → committing → posted` with separate `permissionDenied`, `networkUnavailable`, `needsClarification`, `commitFailed`, and `canceled` states.

- Voice button and editable text entry on same screen; speech-to-text runs on supported device, fallback backend service after consent; typed entry always available.
- Transcript must be visible and editable before parsing/commit.
- One spoken sentence can yield multiple draft records; each editable and removable independently.
- Extract amount/type/date/category; **never fabricate a wallet or loan counterparty**. Ambiguity triggers clarification.
- Default safety: explicit review then save. Do not show success until backend transaction commit verified.
- Use unique idempotency key, duplicate-request detection and atomic batch DB mutation. On retry, show safe status.
- User can inspect and correct mistakes, including Bengali number and ৫০০ vs ৫০০০ cases.
- Recording state: obvious recording indicator, stop button, microphone privacy text, audio-not-stored default.
- Offline: allow typed/transcribed **draft** queue; do not treat queued items as posted ledger records.

### 5.3 Financial consistency contract

- Money storage as integer minor units or PostgreSQL `NUMERIC` with explicit rounding/scale; never IEEE floating point ledger arithmetic.
- User ownership enforced via Auth and PostgreSQL RLS **plus** server checks.
- Internal wallet transfer never counts as income or spending. Loans/repayments have separate accounting semantics; resolve ledger model in architecture review.
- Balance calculation from a tested ledger/source of truth; ensure reversals, edits, imports, adjustments and pending entries never silently double-count.
- Never use optimistic *posted* state for unresolved financial writes.

---

## 6. Screens to deliver as design artifacts before production coding

**Produce for each screen:** low-fidelity annotated wireframe, high-fidelity light mode mock, breakpoints (390×844, 768×1024, 1440×900), user flow, data dependencies, empty/loading/error/permission/offline states, reusable component map, and accessibility notes.

| Priority | Screens |
|---|---|
| P0 | Auth, Dashboard, Smart Entry (voice + text), Transaction Review, Transaction List/Detail, Wallets, Add/Edit Transaction |
| P1 | Budget, Goals, Loans, Reports, AI Insights, Onboarding, Settings |
| P1 states | Empty Wallet, No Transactions, STT Error, AI Ambiguous, Offline Draft, Sync Conflict, Session Expired, Delete Confirmation |

**Preview data:** use deterministic fictitious Bangladesh-based demo data with correct arithmetic: e.g. Cash ৳12,500, bKash ৳8,250, Nagad ৳6,000, Bank ৳22,000 → combined balance ৳48,750. Demo aggregates must balance internally. No real user data.

**Prototype demonstrations:**
1. First-time user creates Cash wallet, adds 2 expenses by text, sees updated balance.
2. User speaks “আজ নাস্তা ১৫০ টাকা আর রিকশা ভাড়া ৬০ টাকা দিয়েছি”, sees 2 review cards, chooses wallet, confirms once.
3. User logs in on desktop and searches the same transactions.
4. User tries adding transfer from bKash to Bank; reports exclude internal transfer from income/expense.
5. Offline draft reconnects, validates, confirms and posts without duplicates.

---

## 7. Design/architecture deliverables and review gates

### Gate A — Discover and document (NO feature implementation)

- [ ] Inspect workspace, tools, image availability and existing repo; do not overwrite existing work blindly.
- [ ] Read master project brief and this document; record conflicts/assumptions in `docs/decisions/ADR-001.md`.
- [ ] Produce `docs/design/foundation.md` (principles, tokens, typography, spacing, a11y).
- [ ] Produce `docs/design/navigation-and-responsive.md` and `docs/design/screen-inventory.md`.
- [ ] Produce `docs/design/components.md` with component props/variants/states.
- [ ] Produce `docs/design/flows.md` (onboarding, manual transaction, AI voice entry, transfer, offline sync).
- [ ] Produce `docs/architecture/database.md` with ERD, ledger invariants, constraints, indexes, migrations plan.
- [ ] Produce `docs/architecture/security.md` with Supabase RLS strategy, auth, secret isolation, privacy and backups.
- [ ] Produce `docs/architecture/api-and-ai.md` with typed API payloads, AI schema, validation and retries.
- [ ] Produce `docs/plan.md` with delivery stages, risks and test gates.
- [ ] Self-review accessibility and ambiguous money semantics before coding.

### Gate B — Visual foundation only

- [ ] Scaffold React + TypeScript + Vite + Tailwind + accessible component library.
- [ ] Implement semantic design tokens (CSS variables), typography, responsive AppShell, icons and locale formatting.
- [ ] Build components in isolation with mock deterministic data and state demos.
- [ ] Capture actual UI screenshots at 390×844, 768×1024, 1440×900 and visually compare to reference. **Screenshots are required evidence, not assumed.**
- [ ] Verify key interactions by keyboard and touch emulation; run contrast/focus checks.
- [ ] Present Gate B output for owner review before full app wiring if review workflow is available; otherwise continue with documented decisions and record the tradeoffs.

### Gate C — Core vertical slices, then AI

- [ ] Supabase Auth (email/Google) with verified redirects.
- [ ] RLS migrations, test users, wallet/ledger architecture, transactional API and invariant tests.
- [ ] Dashboard + Wallets + Manual Transactions + Reconciliation.
- [ ] Budgets, goals, debts, recurring rules, reports.
- [ ] Voice STT + typed AI entry → strict draft schema → review → safe commit.
- [ ] Offline drafts/sync, privacy controls, analytics and insight explanations.
- [ ] Responsive regressions, Android Capacitor packaging, end-to-end flows and deployment via GitHub/Coolify/VPS.

### Ship/no-ship quality criteria

1. Screens readable and functional at 320, 390, 768, 1024, 1440 px; no horizontal overflow or covered primary CTA.
2. Contrast verified; focus visible; labels and errors understandable in Bengali; keyboard and touch accessible.
3. Ledger invariant tests pass, including transfers, edit, reversal, loan/repayment, concurrency, and duplicate retries.
4. User A cannot read/write User B data through API, RLS or maliciously modified payloads.
5. No save-success toast before confirmed database commit; offline pending clearly labeled.
6. Voice entry failure still allows typed entry. Multi-expense parsing tested with varied Bengali dialects and numeral formats.
7. No secret keys in Vite bundle or Android APK; sensitive raw audio not retained by default.
8. Performance budgets established by real measurement (not asserted): first meaningful render, interaction latency, script bundle size, query timings and voice-to-preview latency.
9. Production backup and restore tested; error telemetry sanitized.

---

## 8. Suggested repository layout

```text
takaflow/
  apps/
    web/                  # React/Vite web application
    mobile/               # Capacitor Android wrapper/config
    api/                  # Hono authenticated API
  packages/
    ui/                   # design tokens, reusable components
    schemas/              # Zod and shared DTOs
    shared/               # i18n, money/date functions, shared types
  supabase/
    migrations/           # schema, RLS, indexes, transactional functions
    tests/                # ownership and ledger verification
  docs/
    design/               # design system and screen specs
    architecture/         # data, security, APIs, STT/AI
    decisions/            # ADRs
    plan.md
  tests/
  README.md
```

Adjust paths to actual repo conventions, but preserve separation of UI, API, shared schemas and secure financial persistence.

---

## 9. Implementation brief — what NOT to do

- Do **not** blindly recreate the AI-generated reference as a screenshot-style UI; build real semantic components.
- Do **not** skip architecture to build a flashy Dashboard with dummy financial calculations.
- Do **not** default to a remote WebView that requires internet for every UI action; use bundled Capacitor web assets for Android and connected backend services.
- Do **not** expose Supabase service role credentials to frontend, log private inputs, or trust user IDs supplied by clients.
- Do **not** claim “AI accuracy 99%” or “super-fast” without benchmarks and labeled test data.
- Do **not** implement unrelated multi-currency, family accounts, payment gateway, open banking or global organization tenancy.
- Do **not** confuse TakaFlow wallets with real bank integration or actual fund transfer execution.
- Do **not** produce a beautiful UI that cannot be operated with screen reader, keyboard or large text.

---

## 10. Definition of completion for this handoff

This design handoff is ready for IDE execution when it is saved in the repo alongside the master project handoff and reference design image. **It is not a finished Figma design, a validated usability study, or a working application.** The IDE agent must turn it into working design tokens, responsive component previews, detailed screen specs, approved database architecture and verified implementation in that order.

**Final design choice:** Minimal Mint light-first aesthetic; warm white / mint surfaces, trustworthy emerald actions, spacious cards, accurate Bangla typography, Mobile Smart Entry FAB, desktop analytical sidebar, accessible predictable financial interactions.

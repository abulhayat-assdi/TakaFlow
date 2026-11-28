# Minimal Mint foundation

Use the supplied design handoff's semantic palette. Canonical machine-readable source:
`packages/ui/src/tokens.css`. Warm white background, quiet white cards, emerald action,
mint selected surfaces, navy-green text. No excessive shadows or ornamental gradients.

Typography: self-hosted Inter and Noto Sans Bengali with packaged font licenses;
14–16px body, 1.6 line height; 24/28px headings; 32/36px primary balance;
tabular money. Fallback system-ui and Bengali-capable sans-serif.
Spacing uses 4/8/12/16/20/24/32/40/48/64px. Controls 12px radius, cards 16px,
hero/dialog 20px. Touch targets at least 44px, preferably 48px.

Essential copy uses text/secondary; muted token is decorative until its actual pair passes AA.
Borders alone are not a sufficient input affordance: field labels, clear outlines and focus rings
are required. Income/expense/transfer use text plus icon, never color alone. Charts require
numeric/table alternatives. All dialogs restore focus, trap tab and support Escape.
Motion 120–200ms, disabled for reduced motion. No artificial recording animation.

English default `en-BD`; Bengali `bn-BD`. Explicit language toggle uses the target language name.
Persist choice without clearing form state; update document `lang`. Translate navigation,
empty/error/success/loading copy, input hints, chart summaries and accessible names.
User-entered notes and wallet names are preserved, not machine-translated. BDT only.

Measured correction: primary #087F5B on mint #E2F5E9 is 4.40:1, below 4.5:1 for small text.
Use `--on-mint: #066849` for selected navigation/status/tab text; primary button fill stays unchanged.

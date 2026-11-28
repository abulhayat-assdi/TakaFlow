# User flows

```mermaid
flowchart LR
 A[Welcome] --> B[Email or Google authentication]
 B --> C[Verification]
 C --> D[Confirm wallet and opening balance]
 D --> E[Dashboard]
 E --> F[Manual entry or Smart Entry]
 F --> G[Editable review]
 G --> H[Authenticated atomic commit]
 H --> E
```

Manual: type → validate amount/date/wallet → review → commit → refetch balances.
Voice: permission → record/stop → editable transcript → parse → resolve every warning →
review → explicit save → committing → posted. Denial/unsupported always exposes typing.
Transfer: select two different owned wallets → amount/date → review tracking-only wording → commit.
Correction: original detail → reason → replacement review → atomic reversal + replacement.
Offline: account-scoped draft → network reconnect → reauthenticate → revalidate → confirm →
submit with same idempotency key → fetch prior result on lost response → clear local draft.
Never retry under a different signed-in user. Conflicts preserve both proposed and server versions.
Deletion: settings → export offered → recent auth → explicit confirmation → freeze/revoke/purge.

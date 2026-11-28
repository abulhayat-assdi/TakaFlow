# Component contracts

All strings come from locale dictionaries; components accept typed props, no database clients.

| Component | Essential props | States and interaction |
| --- | --- | --- |
| AppShell | locale, navigation, activeRoute, children | mobile/rail/sidebar; skip link and landmark navigation |
| Button | variant, busy, disabled, onClick | primary/secondary/destructive; spinner + text; 44px target |
| StatCard | label, paisa, kind, period | balance/income/expense; mask toggle; exact amount |
| WalletCard | name, type, balance, archived | tracked balance; archive warning, no payment claim |
| TransactionRow | event, status, onOpen | income/expense/transfer/loan/reversed; accessible summary |
| ReviewCard | draft, errors, onChange, onRemove | unresolved/valid/invalid; no hidden defaults |
| AmountInput | value:string, error, onChange | Bengali/ASCII normalization; blur errors, preserve original input |
| DatePicker | date/range, onChange | business dates, labeled timezone, keyboard selection |
| CategoryPicker | options, selected | searchable combobox; touch sheet |
| VoiceRecorder | state, transcript, onStop | permission/recording/processing/error; typed fallback |
| BudgetProgress / GoalCard | amount, limit, label | numeric percentage and status, no color-only meaning |
| ChartCard | title, series, table | loading/empty/error; textual/table alternative |
| Dialog / Sheet | title, open, onClose | focus trap, Escape, restored focus, scroll containment |
| Toast / OfflineStatus | status, message | live region; posted success only after verified commit |
| EmptyState / Skeleton | title, action | stable geometry, reduced motion |

Foundation preview uses basic semantic controls. Complex primitives must use a vetted accessible
implementation (Radix/shadcn-compatible) and pass keyboard tests when their slice is implemented.

# Navigation and responsive layout

| Width | Layout |
| --- | --- |
| 320–599 | 16px gutters, one-column cards, 5-item bottom navigation |
| 600–767 | 24px gutters, optional two-column summary, bottom navigation |
| 768–1023 | 80px navigation rail, two-column panels, labels available accessibly |
| 1024–1439 | 240px sidebar, 24px gutters, 12-column content grid |
| 1440+ | Sidebar plus centered content capped at 1440px |

Mobile: Home / Transactions / Smart Entry / Budgets / More. More includes Wallets, Goals,
Loans, Reports, Insights, Notifications, Offline Queue, Settings. Desktop groups Overview;
Money (Transactions, Wallets, Smart Entry); Planning (Budgets, Goals, Loans); Intelligence
(Reports, Insights); Settings. Auth uses a centered form with no signed-in navigation.

Header: contextual title, period, locale toggle, profile/notifications. Primary Smart Entry
remains reachable. Bottom navigation adds safe-area padding; content reserves its full height.
Complex forms use full-height mobile sheets; desktop dialogs have bounded readable widths.
No horizontal overflow at 320px or 200% zoom. Keyboard opening must not hide form submission.

## Operator and catalog navigation

`/admin` contains ten operator screens with a dedicated dark-green sidebar; under 768px it becomes
a closed-by-default drawer. Customer More/Settings adds Categories and My Plan; manual entry offers
expense/income catalogs, inline category creation and income-source selection. Provider selection
drives Add Wallet. Admin preview is linked explicitly from the gallery banner.
[Expanded screen map](../saas/DESIGN_AND_API.md).

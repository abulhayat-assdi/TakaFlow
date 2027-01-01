export type Category = {
  id: string;
  name: string;
  kind: 'income' | 'expense';
  name_en?: string;
  name_bn?: string;
};
export type Catalog = {
  id: string;
  code: string;
  name_en: string;
  name_bn: string;
  kind: 'cash' | 'mobile' | 'bank' | 'income' | 'expense';
  active: boolean;
  version: number;
  logo?: string;
};
export type EventRow = {
  id: string;
  intent: string;
  date: string;
  note: string;
  amount: string;
  reverses_id: string | null;
  reversed?: boolean;
};
export type Wallet = {
  id: string;
  name: string;
  balance: string;
  archived: boolean;
  provider_id: string | null;
  type: string;
  card_last_four: string | null;
  mobile_number: string | null;
  opening?: string;
  opening_date?: string | null;
};
export type Workspace = {
  decimals: boolean;
  profile: {
    display_name: string;
    locale: 'en' | 'bn';
    contact_email: string;
    deletion_requested_at: string | null;
  };
  wallets: Wallet[];
  categories: Category[];
  providers: Catalog[];
  sources: { id: string; name: string }[];
  transactions: EventRow[];
  debts: { id: string; name: string; kind: string; balance: string }[];
  budgets: {
    id: string;
    category_id: string;
    month: string;
    limit_paisa: string;
    spent: string;
  }[];
  goals: {
    id: string;
    name: string;
    target_paisa: string;
    allocated_paisa: string;
  }[];
  recurring: {
    id: string;
    label: string;
    next_date: string;
    cadence: string;
    active: boolean;
    draft: { amount: string; intent: string };
  }[];
  cases: { id: string; subject: string; resolved: boolean }[];
  monthly: { income: string; expense: string };
  monthlyBreakdown: {
    id: string | null;
    name: string | null;
    name_en?: string | null;
    name_bn?: string | null;
    total: string;
  }[];
};

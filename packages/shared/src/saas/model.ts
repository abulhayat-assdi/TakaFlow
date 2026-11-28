export type Language = 'en' | 'bn';
export type LocalizedName = Record<Language, string>;
export type ProviderKind = 'cash' | 'mobile' | 'bank';
export type CategoryKind = 'income' | 'expense';
export interface Provider {
  id: string;
  name: LocalizedName;
  kind: ProviderKind;
  initials: string;
  logo: string | null;
  active: boolean;
}
export interface Category {
  id: string;
  name: LocalizedName;
  kind: CategoryKind;
  ownerId: string | null;
  active: boolean;
}
export interface IncomeSource {
  id: string;
  ownerId: string;
  name: string;
}
export interface DemoWallet {
  id: string;
  ownerId: string;
  providerId: string;
  name: LocalizedName;
  openingPaisa: string;
}
export interface Plan {
  id: 'free' | 'pro';
  name: LocalizedName;
  pricePaisa: string | null;
  ai: boolean;
  walletLimit: number | null;
}
export interface DemoUser {
  id: string;
  name: string;
  email: string;
  city: LocalizedName;
  joined: string;
  status: 'active' | 'suspended';
  planId: 'free' | 'pro';
  paidMonthlyPaisa: string;
  verified: boolean;
}
export interface AccessCode {
  id: string;
  code: string;
  planId: 'pro';
  expiresAt: string;
  durationDays: number;
  maxUses: number;
  redeemedBy: string[];
  active: boolean;
}
export interface Grant {
  id: string;
  userId: string;
  planId: 'pro';
  source: 'code' | 'manual';
  codeId: string | null;
  startsAt: string;
  expiresAt: string;
}
export interface Ticket {
  id: string;
  userId: string;
  topic: 'sync' | 'login' | 'ai';
  priority: 'normal' | 'high';
  status: 'open' | 'resolved';
  createdAt: string;
}
export interface AuditEvent {
  actorId: string;
  id: string;
  action: string;
  target: string;
  reason: string;
  at: string;
}
export interface DemoState {
  version: 1;
  users: DemoUser[];
  providers: Provider[];
  categories: Category[];
  sources: IncomeSource[];
  wallets: DemoWallet[];
  plans: Plan[];
  codes: AccessCode[];
  grants: Grant[];
  tickets: Ticket[];
  audits: AuditEvent[];
  settings: { decimals: boolean; enforcement: 'observe' };
}
export const DEMO_USER_ID = 'u-1001';
export const DEMO_NOW = '2026-11-27T12:00:00.000Z';
export const normalizeCode = (value: string) => value.trim().toUpperCase();
export function effectivePlan(
  state: DemoState,
  userId: string,
  now = DEMO_NOW,
): 'free' | 'pro' {
  const user = state.users.find((u) => u.id === userId);
  if (!user || user.status !== 'active') return 'free';
  return user.planId === 'pro' ||
    state.grants.some(
      (g) => g.userId === userId && g.startsAt <= now && g.expiresAt > now,
    )
    ? 'pro'
    : 'free';
}
export function canUseFeature(
  state: DemoState,
  userId: string,
  feature: 'ai' | 'createWallet',
  now = DEMO_NOW,
): boolean {
  const user = state.users.find((u) => u.id === userId);
  if (!user || user.status !== 'active' || !user.verified) return false;
  if (state.settings.enforcement === 'observe') return true;
  const plan = state.plans.find(
    (p) => p.id === effectivePlan(state, userId, now),
  );
  if (feature === 'ai') return plan?.ai ?? false;
  return (
    plan?.walletLimit === null ||
    state.wallets.filter((w) => w.ownerId === userId).length <
      (plan?.walletLimit ?? 0)
  );
}
export const availableCategories = (
  state: DemoState,
  userId: string,
  kind: CategoryKind,
) =>
  state.categories.filter(
    (c) =>
      c.active &&
      c.kind === kind &&
      (c.ownerId === null || c.ownerId === userId),
  );

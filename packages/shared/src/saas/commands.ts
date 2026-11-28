import { z } from 'zod';
import { MAX_PAISA } from '../money';
import {
  normalizeCode,
  type DemoState,
  type Provider,
  type Category,
  type Plan,
} from './model';
const nameSchema = z.object({
  en: z.string().trim().min(1).max(80),
  bn: z.string().trim().min(1).max(80),
});
export const providerInputSchema = z.object({
  name: nameSchema,
  kind: z.enum(['cash', 'mobile', 'bank']),
  initials: z.string().trim().min(1).max(4),
  logo: z
    .string()
    .max(400000)
    .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/)
    .nullable(),
});
const canonicalPaisa = z
  .string()
  .regex(/^(0|[1-9]\d{0,13})$/)
  .refine((v) => /^\d+$/.test(v) && BigInt(v) <= MAX_PAISA);
export const planInputSchema = z.object({
  name: nameSchema,
  pricePaisa: canonicalPaisa.nullable(),
  ai: z.boolean(),
  walletLimit: z.number().int().min(1).max(10000).nullable(),
});
export type DemoAction =
  | { type: 'provider.save'; provider: Provider }
  | {
      type: 'category.save';
      category: Category;
      actor: 'admin' | 'customer';
      userId: string;
    }
  | { type: 'source.add'; userId: string; name: string }
  | {
      type: 'wallet.add';
      userId: string;
      providerId: string;
      name: string;
      openingPaisa: string;
    }
  | { type: 'plan.save'; plan: Plan }
  | {
      type: 'code.create';
      code: string;
      expiresAt: string;
      durationDays: number;
      maxUses: number;
    }
  | { type: 'code.revoke'; id: string }
  | { type: 'code.redeem'; code: string; userId: string }
  | {
      type: 'user.status';
      id: string;
      status: 'active' | 'suspended';
      reason: string;
    }
  | { type: 'user.inspect' | 'user.reset'; id: string; reason: string }
  | { type: 'grant.add'; userId: string; days: number; reason: string }
  | { type: 'ticket.status'; id: string; status: 'open' | 'resolved' }
  | { type: 'settings.save'; decimals: boolean };
/** Pure local-demo transition. Not a production auth, billing or persistence implementation. */
export function applyDemoAction(
  current: DemoState,
  action: DemoAction,
  now: string,
  id: string,
): DemoState {
  const s = structuredClone(current);
  let target = '';
  let reason = 'Local preview change';
  const fail = (code: string): never => {
    throw new Error(code);
  };
  const requireUser = (userId: string) => {
    const u = s.users.find((u) => u.id === userId);
    if (!u) return fail('NOT_FOUND');
    return u;
  };
  const reasonRequired = (value: string) => {
    if (value.trim().length < 8 || value.length > 500) fail('REASON_REQUIRED');
    return value.trim();
  };
  switch (action.type) {
    case 'provider.save': {
      const parsed = providerInputSchema.safeParse(action.provider);
      if (!parsed.success) fail('INVALID_FIELDS');
      const old = s.providers.find((p) => p.id === action.provider.id);
      if (old && old.kind !== action.provider.kind) fail('IMMUTABLE_KIND');
      if (
        s.providers.some(
          (p) =>
            p.id !== action.provider.id &&
            p.name.en.toLowerCase() ===
              action.provider.name.en.trim().toLowerCase(),
        )
      )
        fail('DUPLICATE_NAME');
      s.providers = s.providers
        .filter((p) => p.id !== action.provider.id)
        .concat({ ...action.provider, ...parsed.data });
      target = action.provider.name.en;
      break;
    }
    case 'category.save': {
      const old = s.categories.find((c) => c.id === action.category.id);
      if (action.actor === 'customer') {
        const user = requireUser(action.userId);
        if (user.status !== 'active' || !user.verified)
          fail('ACCOUNT_UNAVAILABLE');
      }
      if (
        action.actor === 'customer' &&
        (action.category.ownerId !== action.userId ||
          (old && old.ownerId !== action.userId))
      )
        fail('PERMISSION_DENIED');
      if (action.actor === 'admin' && action.category.ownerId !== null)
        fail('PERMISSION_DENIED');
      if (
        old &&
        (old.kind !== action.category.kind ||
          old.ownerId !== action.category.ownerId)
      )
        fail('IMMUTABLE_KIND');
      if (!nameSchema.safeParse(action.category.name).success)
        fail('INVALID_FIELDS');
      if (
        s.categories.some(
          (c) =>
            c.id !== action.category.id &&
            c.ownerId === action.category.ownerId &&
            c.kind === action.category.kind &&
            c.name.en.trim().toLowerCase() ===
              action.category.name.en.trim().toLowerCase(),
        )
      )
        fail('DUPLICATE_NAME');
      s.categories = s.categories
        .filter((c) => c.id !== action.category.id)
        .concat({
          ...action.category,
          name: {
            en: action.category.name.en.trim(),
            bn: action.category.name.bn.trim(),
          },
        });
      target = action.category.name.en;
      break;
    }
    case 'source.add': {
      const u = requireUser(action.userId);
      if (u.status !== 'active') fail('ACCOUNT_UNAVAILABLE');
      if (!action.name.trim() || action.name.length > 80)
        fail('INVALID_FIELDS');
      if (
        s.sources.some(
          (x) =>
            x.ownerId === action.userId &&
            x.name.toLowerCase() === action.name.trim().toLowerCase(),
        )
      )
        fail('DUPLICATE_NAME');
      s.sources.push({ id, ownerId: action.userId, name: action.name.trim() });
      target = action.name.trim();
      break;
    }
    case 'wallet.add': {
      const u = requireUser(action.userId);
      if (u.status !== 'active' || !u.verified) fail('ACCOUNT_UNAVAILABLE');
      if (!s.providers.some((p) => p.id === action.providerId && p.active))
        fail('PROVIDER_UNAVAILABLE');
      if (
        !action.name.trim() ||
        action.name.length > 80 ||
        !canonicalPaisa.safeParse(action.openingPaisa).success
      )
        fail('INVALID_FIELDS');
      s.wallets.push({
        id,
        ownerId: action.userId,
        providerId: action.providerId,
        name: { en: action.name.trim(), bn: action.name.trim() },
        openingPaisa: action.openingPaisa,
      });
      target = action.name.trim();
      break;
    }
    case 'plan.save': {
      if (!planInputSchema.safeParse(action.plan).success)
        fail('INVALID_FIELDS');
      if (action.plan.id === 'free' && action.plan.pricePaisa !== '0')
        fail('INVALID_FIELDS');
      s.plans = s.plans.map((p) => (p.id === action.plan.id ? action.plan : p));
      target = action.plan.id;
      break;
    }
    case 'code.create': {
      const code = normalizeCode(action.code);
      if (
        !/^[A-Z0-9-]{6,32}$/.test(code) ||
        !Number.isInteger(action.durationDays) ||
        action.durationDays < 1 ||
        action.durationDays > 366 ||
        !Number.isInteger(action.maxUses) ||
        action.maxUses < 1 ||
        action.maxUses > 100000 ||
        !Number.isFinite(Date.parse(action.expiresAt)) ||
        action.expiresAt <= now
      )
        fail('INVALID_FIELDS');
      if (s.codes.some((c) => c.code === code)) fail('DUPLICATE_CODE');
      s.codes.unshift({
        id,
        code,
        planId: 'pro',
        expiresAt: action.expiresAt,
        durationDays: action.durationDays,
        maxUses: action.maxUses,
        redeemedBy: [],
        active: true,
      });
      target = code;
      break;
    }
    case 'code.revoke': {
      const code = s.codes.find((c) => c.id === action.id);
      if (!code) fail('NOT_FOUND');
      else {
        code.active = false;
        target = code.code;
      }
      break;
    }
    case 'code.redeem': {
      const user = requireUser(action.userId);
      if (!user.verified || user.status !== 'active')
        fail('ACCOUNT_UNAVAILABLE');
      const code = s.codes.find((c) => c.code === normalizeCode(action.code));
      if (!code || !code.active || code.expiresAt <= now)
        fail('CODE_UNAVAILABLE');
      if (code!.redeemedBy.includes(action.userId)) fail('ALREADY_REDEEMED');
      if (code!.redeemedBy.length >= code!.maxUses) fail('CODE_UNAVAILABLE');
      code!.redeemedBy.push(action.userId);
      s.grants.push({
        id,
        userId: action.userId,
        planId: 'pro',
        source: 'code',
        codeId: code!.id,
        startsAt: now,
        expiresAt: new Date(
          Date.parse(now) + code!.durationDays * 86400000,
        ).toISOString(),
      });
      target = action.userId;
      break;
    }
    case 'user.status': {
      const user = requireUser(action.id);
      reason = reasonRequired(action.reason);
      user.status = action.status;
      target = user.id;
      break;
    }
    case 'user.inspect':
    case 'user.reset': {
      requireUser(action.id);
      reason = reasonRequired(action.reason);
      target = action.id;
      break;
    }
    case 'grant.add': {
      requireUser(action.userId);
      reason = reasonRequired(action.reason);
      if (
        !Number.isInteger(action.days) ||
        action.days < 1 ||
        action.days > 366
      )
        fail('INVALID_FIELDS');
      s.grants.push({
        id,
        userId: action.userId,
        planId: 'pro',
        source: 'manual',
        codeId: null,
        startsAt: now,
        expiresAt: new Date(
          Date.parse(now) + action.days * 86400000,
        ).toISOString(),
      });
      target = action.userId;
      break;
    }
    case 'ticket.status': {
      const ticket = s.tickets.find((t) => t.id === action.id);
      if (!ticket) fail('NOT_FOUND');
      else ticket.status = action.status;
      target = action.id;
      break;
    }
    case 'settings.save':
      s.settings.decimals = action.decimals;
      target = 'BDT display';
      break;
  }
  const actorId =
    ('userId' in action &&
      ['source.add', 'wallet.add', 'code.redeem'].includes(action.type)) ||
    (action.type === 'category.save' && action.actor === 'customer')
      ? 'userId' in action
        ? action.userId
        : 'operator'
      : 'operator';
  s.audits.unshift({
    actorId,
    id: `audit-${id}`,
    action: action.type,
    target,
    reason,
    at: now,
  });
  return s;
}

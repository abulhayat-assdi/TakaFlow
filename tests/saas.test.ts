import { describe, expect, it } from 'vitest';
import { initialState } from '../apps/web/src/demo/seed';
import {
  applyDemoAction,
  providerInputSchema,
  type DemoAction,
} from '../packages/shared/src/saas/commands';
import {
  availableCategories,
  canUseFeature,
  effectivePlan,
  DEMO_USER_ID,
  DEMO_NOW,
} from '../packages/shared/src/saas/model';
import en from '../packages/shared/src/i18n/saas-en.json';
import bn from '../packages/shared/src/i18n/saas-bn.json';
const apply = (action: DemoAction, state = initialState()) =>
  applyDemoAction(state, action, DEMO_NOW, 'test-id');
describe('catalog and private customer data', () => {
  it('publishes provider to the shared catalog without creating a wallet', () => {
    const state = apply({
      type: 'provider.save',
      provider: {
        id: 'new-bank',
        name: { en: 'Example Bank', bn: 'নমুনা ব্যাংক' },
        kind: 'bank',
        initials: 'EB',
        logo: null,
        active: true,
      },
    });
    expect(state.providers.some((p) => p.id === 'new-bank')).toBe(true);
    expect(state.wallets).toHaveLength(4);
  });
  it('requires owned private categories and isolates them from other customers', () => {
    const state = apply({
      type: 'category.save',
      category: {
        id: 'private',
        name: { en: 'Tuition', bn: 'শিক্ষা' },
        kind: 'expense',
        ownerId: DEMO_USER_ID,
        active: true,
      },
      actor: 'customer',
      userId: DEMO_USER_ID,
    });
    expect(
      availableCategories(state, DEMO_USER_ID, 'expense').some(
        (c) => c.id === 'private',
      ),
    ).toBe(true);
    expect(
      availableCategories(state, 'u-1002', 'expense').some(
        (c) => c.id === 'private',
      ),
    ).toBe(false);
    expect(() =>
      apply(
        {
          type: 'category.save',
          category: state.categories.find((c) => c.id === 'private')!,
          actor: 'customer',
          userId: 'u-1002',
        },
        state,
      ),
    ).toThrow('PERMISSION_DENIED');
  });
  it('does not let customers change shared categories', () => {
    expect(() =>
      apply({
        type: 'category.save',
        category: initialState().categories[0]!,
        actor: 'customer',
        userId: DEMO_USER_ID,
      }),
    ).toThrow('PERMISSION_DENIED');
  });
  it('retains wallets after provider archive, rejects new wallets from archived provider', () => {
    const state = apply({
      type: 'provider.save',
      provider: { ...initialState().providers[0]!, active: false },
    });
    expect(state.wallets).toHaveLength(4);
    expect(() =>
      apply(
        {
          type: 'wallet.add',
          userId: DEMO_USER_ID,
          providerId: 'cash',
          name: 'Cash 2',
          openingPaisa: '0',
        },
        state,
      ),
    ).toThrow('PROVIDER_UNAVAILABLE');
  });
  it('keeps income/expense classification stable', () => {
    const category = initialState().categories[0]!;
    expect(() =>
      apply({
        type: 'category.save',
        category: { ...category, kind: 'income' },
        actor: 'admin',
        userId: 'operator',
      }),
    ).toThrow('IMMUTABLE_KIND');
    expect(
      availableCategories(initialState(), DEMO_USER_ID, 'income').every(
        (c) => c.kind === 'income',
      ),
    ).toBe(true);
  });
  it('rejects remote URLs and SVG logos in the demo boundary', () => {
    const provider = initialState().providers[0]!;
    expect(
      providerInputSchema.safeParse({
        ...provider,
        logo: 'https://example.test/logo.svg',
      }).success,
    ).toBe(false);
    expect(
      providerInputSchema.safeParse({
        ...provider,
        logo: 'data:image/svg+xml;base64,PHN2Zz4=',
      }).success,
    ).toBe(false);
  });
});
describe('complimentary access', () => {
  it('normalizes a code, creates Pro access, leaves billing unchanged, and audits', () => {
    const state = apply({
      type: 'code.redeem',
      code: ' takaflow-founders ',
      userId: DEMO_USER_ID,
    });
    expect(effectivePlan(state, DEMO_USER_ID)).toBe('pro');
    expect(state.users[0]?.paidMonthlyPaisa).toBe('0');
    expect(state.audits[0]?.action).toBe('code.redeem');
    expect(initialState().codes[0]?.redeemedBy).toHaveLength(1);
  });
  it('prevents repeat use by the same user', () => {
    const action = {
      type: 'code.redeem' as const,
      code: 'TAKAFLOW-FOUNDERS',
      userId: DEMO_USER_ID,
    };
    expect(() => apply(action, apply(action))).toThrow('ALREADY_REDEEMED');
  });
  it.each(['expired', 'exhausted', 'disabled'])(
    'rejects %s codes without partial changes',
    (reason) => {
      const state = initialState();
      const code = state.codes[0]!;
      if (reason === 'expired') code.expiresAt = '2026-11-01T00:00:00Z';
      if (reason === 'exhausted') code.maxUses = 1;
      if (reason === 'disabled') code.active = false;
      const before = structuredClone(state);
      expect(() =>
        apply(
          { type: 'code.redeem', code: code.code, userId: DEMO_USER_ID },
          state,
        ),
      ).toThrow('CODE_UNAVAILABLE');
      expect(state).toEqual(before);
    },
  );
  it('revoking a code does not retroactively revoke a valid grant', () => {
    const state = apply({ type: 'code.revoke', id: 'c-founder' });
    expect(effectivePlan(state, 'u-1003')).toBe('pro');
  });
  it('falls back after a grant expires', () => {
    const state = apply({
      type: 'code.redeem',
      code: 'TAKAFLOW-FOUNDERS',
      userId: DEMO_USER_ID,
    });
    expect(effectivePlan(state, DEMO_USER_ID, '2027-12-01T00:00:00.000Z')).toBe(
      'free',
    );
  });
  it('does not enforce future Free AI or wallet rules in observe mode', () => {
    const state = initialState();
    state.plans[0]!.walletLimit = 1;
    expect(canUseFeature(state, DEMO_USER_ID, 'ai')).toBe(true);
    expect(canUseFeature(state, DEMO_USER_ID, 'createWallet')).toBe(true);
  });
  it('does not bypass account security when commercial limits are off', () => {
    expect(canUseFeature(initialState(), 'u-1004', 'ai')).toBe(false);
    expect(canUseFeature(initialState(), 'u-1006', 'createWallet')).toBe(false);
    expect(() =>
      apply({
        type: 'code.redeem',
        code: 'TAKAFLOW-FOUNDERS',
        userId: 'u-1006',
      }),
    ).toThrow('ACCOUNT_UNAVAILABLE');
  });
  it('requires a reason for inspection and reset, and does not expose a password', () => {
    expect(() =>
      apply({ type: 'user.inspect', id: DEMO_USER_ID, reason: '' }),
    ).toThrow('REASON_REQUIRED');
    const state = apply({
      type: 'user.reset',
      id: DEMO_USER_ID,
      reason: 'Support case TF-1042',
    });
    expect(state.audits[0]?.reason).toContain('TF-1042');
    expect(state.users[0]).not.toHaveProperty('password');
  });
});
it('covers every SaaS string in both languages', () => {
  expect(Object.keys(en).sort()).toEqual(Object.keys(bn).sort());
  for (const v of Object.values(bn)) expect(v.trim()).not.toBe('');
});

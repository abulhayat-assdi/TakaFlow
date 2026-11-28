import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  formatMoney,
  parseAmount,
  formatBusinessDate,
} from '../packages/shared/src/money';
import {
  manualEntrySchema,
  modelResponseSchema,
  transferSchema,
} from '../packages/schemas/src';
import en from '../packages/shared/src/i18n/en.json';
import bn from '../packages/shared/src/i18n/bn.json';
import { app } from '../apps/api/src/app';

describe('exact BDT amounts', () => {
  it.each(['২৫০.৫০', '250.50', '৳ ২৫০.৫০', '২50.5'])('normalizes %s', (v) =>
    expect(parseAmount(v)).toBe(25050n),
  );
  it.each(['1,23,456.78', '123,456.78'])('accepts validated grouping %s', (v) =>
    expect(parseAmount(v)).toBe(12345678n),
  );
  it.each([
    '0',
    '-1',
    '1.005',
    '1e3',
    '1,2',
    '1.2.3',
    'NaN',
    'Infinity',
    '১০ টাকা',
    '1000000000000',
  ])('rejects %s', (v) => expect(() => parseAmount(v)).toThrow());
  it('formats aggregate amounts beyond Number safety without rounding', () => {
    expect(formatMoney('900719925474099312')).toBe('৳9,007,199,254,740,993.12');
    expect(formatMoney('-15001', 'bn')).toBe('−৳১৫০.০১');
  });
  it('keeps exact sample totals', () => {
    expect(1250000n + 825000n + 600000n + 2200000n).toBe(4875000n);
    expect(4000000n + 1000000n - 125000n).toBe(4875000n);
  });
  it('validates business dates without rollover', () => {
    expect(() => formatBusinessDate('2026-02-29', 'en')).toThrow();
    expect(formatBusinessDate('2026-11-27', 'en')).toContain('27');
  });
});
it('has complete locale key parity', () => {
  expect(Object.keys(en).sort()).toEqual(Object.keys(bn).sort());
  for (const value of Object.values(bn))
    expect(value.trim().length).toBeGreaterThan(0);
});
it('rejects injected identity and imprecise JSON money', () => {
  const base = {
    intent: 'expense',
    amount_paisa: '15000',
    wallet_id: '10000000-0000-4000-8000-000000000001',
    category_id: '10000000-0000-4000-8000-000000000002',
    local_date: '2026-11-27',
  };
  expect(manualEntrySchema.safeParse(base).success).toBe(true);
  expect(
    manualEntrySchema.safeParse({ ...base, user_id: 'attacker' }).success,
  ).toBe(false);
  expect(
    manualEntrySchema.safeParse({ ...base, amount_paisa: 15000 }).success,
  ).toBe(false);
  expect(
    manualEntrySchema.safeParse({ ...base, amount_paisa: 'invalid' }).success,
  ).toBe(false);
  expect(
    transferSchema.safeParse({
      source_wallet_id: base.wallet_id,
      destination_wallet_id: base.wallet_id,
      amount_paisa: '1',
      local_date: base.local_date,
    }).success,
  ).toBe(false);
  expect(
    modelResponseSchema.safeParse({ drafts: [], sql: 'delete from users' })
      .success,
  ).toBe(false);
});
it('exposes only a health endpoint during foundation', async () => {
  expect((await app.request('/health/live')).status).toBe(200);
  expect(
    (await app.request('/api/v1/transactions', { method: 'POST' })).status,
  ).toBe(404);
});
it('passes AA contrast on actual essential text pairs', () => {
  const css = readFileSync('packages/ui/src/tokens.css', 'utf8');
  const token = (name: string) => {
    const v = css.match(new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})`))?.[1];
    if (!v) throw new Error(name);
    return v;
  };
  const luminance = (hex: string) => {
    const rgb = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return rgb[0]! * 0.2126 + rgb[1]! * 0.7152 + rgb[2]! * 0.0722;
  };
  for (const [fg, bg] of [
    ['text', 'bg'],
    ['text-secondary', 'surface'],
    ['text-secondary', 'surface-mint'],
    ['on-mint', 'surface-mint'],
    ['primary-foreground', 'primary'],
    ['expense', 'expense-soft'],
    ['warning', 'warning-soft'],
    ['info', 'info-soft'],
  ]) {
    const a = luminance(token(fg!)),
      b = luminance(token(bg!));
    expect(
      (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
      `${fg}/${bg}`,
    ).toBeGreaterThanOrEqual(4.5);
  }
});

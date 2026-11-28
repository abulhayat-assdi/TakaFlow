export type Locale = 'en' | 'bn';
export const MAX_PAISA = 99_999_999_999_999n;
const bnDigits = '০১২৩৪৫৬৭৮৯';
export function normalizeDigits(value: string): string {
  return value.replace(/[০-৯]/g, (digit) => String(bnDigits.indexOf(digit)));
}
/** Accept ungrouped, western or South Asian grouped decimal BDT; never silently round. */
export function parseAmount(value: string): bigint {
  const input = normalizeDigits(value.trim()).replace(/^৳\s*/, '');
  if (
    !/^(?:\d+|[1-9]\d{0,2}(?:,\d{3})+|[1-9]\d?(?:,\d{2})*,\d{3})(?:\.\d{1,2})?$/.test(
      input,
    )
  ) {
    throw new Error('INVALID_AMOUNT');
  }
  const [whole = '', fraction = ''] = input.replaceAll(',', '').split('.');
  const paisa = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  if (paisa <= 0n || paisa > MAX_PAISA) throw new Error('AMOUNT_OUT_OF_RANGE');
  return paisa;
}
export function formatMoney(
  value: bigint | string,
  locale: Locale = 'en',
): string {
  if (typeof value === 'string' && !/^-?\d+$/.test(value))
    throw new Error('INVALID_PAISA');
  const paisa = BigInt(value);
  const absolute = paisa < 0n ? -paisa : paisa;
  const whole = new Intl.NumberFormat(
    locale === 'bn' ? 'bn-BD' : 'en-BD',
  ).format(absolute / 100n);
  const fraction = String(absolute % 100n).padStart(2, '0');
  const digits =
    locale === 'bn'
      ? fraction.replace(/\d/g, (digit) => bnDigits[Number(digit)]!)
      : fraction;
  return `${paisa < 0n ? '−' : ''}৳${whole}.${digits}`;
}
export function formatBusinessDate(value: string, locale: Locale): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('INVALID_DATE');
  const date = new Date(`${value}T00:00:00Z`);
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  )
    throw new Error('INVALID_DATE');
  return new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-BD', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

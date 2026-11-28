import { z } from 'zod';
import { MAX_PAISA } from '../../shared/src/money';
export const paisaSchema = z
  .string()
  .regex(/^[1-9]\d{0,13}$/)
  .refine((v) => /^[1-9]\d{0,13}$/.test(v) && BigInt(v) <= MAX_PAISA);
export const businessDateSchema = z.iso.date();
export const manualEntrySchema = z.strictObject({
  intent: z.enum(['income', 'expense']),
  amount_paisa: paisaSchema,
  wallet_id: z.uuid(),
  category_id: z.uuid(),
  local_date: businessDateSchema,
  note: z.string().max(1000).default(''),
});
export const transferSchema = z
  .strictObject({
    source_wallet_id: z.uuid(),
    destination_wallet_id: z.uuid(),
    amount_paisa: paisaSchema,
    local_date: businessDateSchema,
  })
  .refine((v) => v.source_wallet_id !== v.destination_wallet_id, {
    message: 'DISTINCT_WALLETS_REQUIRED',
  });
export const modelDraftSchema = z.strictObject({
  intent: z.enum([
    'income',
    'expense',
    'transfer',
    'lend',
    'collect',
    'borrow',
    'repay',
    'unknown',
  ]),
  amount_paisa: paisaSchema.nullable(),
  local_date: businessDateSchema.nullable(),
  wallet_reference: z.string().max(80).nullable(),
  category_key: z.string().max(80).nullable(),
  counterparty: z.string().max(80).nullable(),
  needs_review: z.literal(true),
  warnings: z.array(z.string().max(80)).max(20),
});
export const modelResponseSchema = z.strictObject({
  drafts: z.array(modelDraftSchema).min(1).max(50),
});

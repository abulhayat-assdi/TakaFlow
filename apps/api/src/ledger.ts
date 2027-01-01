import { randomUUID, createHash } from 'node:crypto';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { normalizeDigits } from '../../../packages/shared/src/money';
import {
  businessDateSchema,
  paisaSchema,
} from '../../../packages/schemas/src/index';

export class ApiError extends Error {
  constructor(
    public code: string,
    public status: 400 | 401 | 403 | 404 | 409 | 422 | 429 | 503 = 422,
  ) {
    super(code);
  }
}
export const label = z.string().trim().min(1).max(80);
export const walletDetails = {
  cardLastFour: z
    .string()
    .trim()
    .max(4)
    .transform(normalizeDigits)
    .pipe(z.string().regex(/^[0-9]{4}$/))
    .optional(),
  mobileNumber: z
    .string()
    .trim()
    .max(24)
    .transform((value) =>
      normalizeDigits(value)
        .replace(/[ ()-]/g, '')
        .replace(/^(?:\+880|880)/, '0'),
    )
    .pipe(z.string().regex(/^01[0-9]{9}$/))
    .optional(),
};

export async function saveWalletDetails(
  db: PoolClient,
  user: string,
  wallet: string,
  provider: { kind: string; code: string },
  {
    cardLastFour,
    mobileNumber,
  }: { cardLastFour?: string; mobileNumber?: string },
) {
  if (provider.code === 'bkash' && !mobileNumber)
    throw new ApiError('BKASH_NUMBER_REQUIRED');
  if (
    (cardLastFour && provider.kind !== 'bank') ||
    (mobileNumber && provider.kind !== 'mobile')
  )
    throw new ApiError('INVALID_FIELDS');

  if (!cardLastFour && !mobileNumber) {
    await db.query(
      'delete from public.wallet_details where user_id=$1 and wallet_id=$2',
      [user, wallet],
    );
    return;
  }

  await db.query(
    `insert into public.wallet_details(user_id,wallet_id,card_last_four,mobile_number) values($1,$2,$3,$4)
    on conflict(wallet_id) do update set card_last_four=excluded.card_last_four,mobile_number=excluded.mobile_number`,
    [user, wallet, cardLastFour ?? null, mobileNumber ?? null],
  );
}
const signed = z.string().regex(/^(0|-?[1-9]\d{0,13})$/);
const common = {
  date: businessDateSchema,
  note: z.string().trim().max(1000).default(''),
};
const entry = z.discriminatedUnion('intent', [
  z.strictObject({
    intent: z.literal('income'),
    ...common,
    wallet: z.uuid(),
    category: z.uuid(),
    source: z.uuid().optional(),
    amount: paisaSchema,
  }),
  z.strictObject({
    intent: z.literal('expense'),
    ...common,
    wallet: z.uuid(),
    category: z.uuid(),
    source: z.uuid().optional(),
    amount: paisaSchema,
  }),
  z.strictObject({
    intent: z.literal('transfer'),
    ...common,
    wallet: z.uuid(),
    destination: z.uuid(),
    amount: paisaSchema,
  }),
  z.strictObject({
    intent: z.literal('adjustment'),
    ...common,
    wallet: z.uuid(),
    amount: signed,
  }),
  z.strictObject({
    intent: z.literal('lend'),
    ...common,
    wallet: z.uuid(),
    counterparty: label,
    amount: paisaSchema,
  }),
  z.strictObject({
    intent: z.literal('borrow'),
    ...common,
    wallet: z.uuid(),
    counterparty: label,
    amount: paisaSchema,
  }),
  z.strictObject({
    intent: z.literal('collect'),
    ...common,
    wallet: z.uuid(),
    debt: z.uuid(),
    amount: paisaSchema,
  }),
  z.strictObject({
    intent: z.literal('repay'),
    ...common,
    wallet: z.uuid(),
    debt: z.uuid(),
    amount: paisaSchema,
  }),
  z.strictObject({ intent: z.literal('reverse'), ...common, event: z.uuid() }),
]);
export const command = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('wallet'),
    name: label,
    provider: z.uuid(),
    ...walletDetails,
    opening: signed,
    date: businessDateSchema,
  }),
  z.strictObject({
    type: z.literal('entries'),
    items: z.array(entry).min(1).max(50),
  }),
  z.strictObject({
    type: z.literal('opening'),
    wallet: z.uuid(),
    opening: signed,
    date: businessDateSchema,
  }),
]);
type Entry = z.infer<typeof entry>;
type Posting = [account: string, amount: string];

async function addAccount(
  db: PoolClient,
  user: string,
  kind: string,
  name: string,
) {
  const id = randomUUID();
  await db.query(
    'insert into public.accounts(id,user_id,kind,name) values($1,$2,$3,$4)',
    [id, user, kind, name],
  );
  return id;
}
async function counter(db: PoolClient, user: string, kind: string) {
  return (
    ((
      await db.query(
        'select id from public.accounts where user_id=$1 and kind=$2 and not archived order by id limit 1',
        [user, kind],
      )
    ).rows[0]?.id as string | undefined) ??
    (await addAccount(db, user, kind, kind))
  );
}
async function ownedWallet(db: PoolClient, user: string, id: string) {
  const row = await db.query(
    'select 1 from public.wallets w join public.accounts a using(id,user_id) where w.user_id=$1 and w.id=$2 and not a.archived',
    [user, id],
  );
  if (!row.rowCount) throw new ApiError('WALLET_UNAVAILABLE', 404);
}
async function append(
  db: PoolClient,
  user: string,
  request: string,
  id: string,
  data: {
    intent: string;
    date: string;
    note: string;
    category?: string;
    incomeSource?: string;
    reverses?: string;
  },
  lines: Posting[],
) {
  await db.query(
    `insert into public.transactions(id,user_id,request_id,intent,local_date,category_id,note,source,reverses_id,income_source_id)
 values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      id,
      user,
      request,
      data.intent,
      data.date,
      data.category,
      data.note,
      data.reverses ? 'correction' : 'manual',
      data.reverses,
      data.incomeSource,
    ],
  );
  for (const [account, amount] of lines)
    await db.query(
      'insert into public.ledger_entries(user_id,transaction_id,account_id,amount_paisa) values($1,$2,$3,$4)',
      [user, id, account, amount],
    );
  await db.query(
    'insert into public.audit_events(user_id,transaction_id,action) values($1,$2,$3)',
    [user, id, data.reverses ? 'reversed' : 'posted'],
  );
}
/**
 * Sets a wallet's opening balance to a new amount. The ledger is never edited in
 * place: the old opening entry is reversed and a new one is posted, so the
 * history still shows what was first typed and when it was changed.
 */
async function changeOpening(
  db: PoolClient,
  user: string,
  request: string,
  payload: { wallet: string; opening: string; date: string },
) {
  await ownedWallet(db, user, payload.wallet);
  const live = (
    await db.query(
      `select t.id,t.local_date::text date,l.amount_paisa::text amount from public.transactions t
       join public.ledger_entries l on (l.user_id,l.transaction_id)=(t.user_id,t.id)
       where t.user_id=$1 and l.account_id=$2 and t.intent='opening_balance'
       and not exists(select 1 from public.transactions r where r.user_id=t.user_id and r.reverses_id=t.id)`,
      [user, payload.wallet],
    )
  ).rows as { id: string; date: string; amount: string }[];
  const current = live.reduce((sum, row) => sum + BigInt(row.amount), 0n);
  const date = live[0]?.date ?? payload.date;
  if (
    current === BigInt(payload.opening) &&
    (!live[0] || date === payload.date)
  )
    return;
  for (const row of live) {
    const lines = (
      await db.query(
        'select account_id,(-amount_paisa)::text amount from public.ledger_entries where user_id=$1 and transaction_id=$2',
        [user, row.id],
      )
    ).rows as { account_id: string; amount: string }[];
    await append(
      db,
      user,
      request,
      randomUUID(),
      {
        intent: 'reversal',
        date: row.date,
        note: 'Opening balance changed',
        reverses: row.id,
      },
      lines.map((l) => [l.account_id, l.amount]),
    );
  }
  if (payload.opening !== '0')
    await append(
      db,
      user,
      request,
      randomUUID(),
      { intent: 'opening_balance', date: payload.date, note: '' },
      [
        [payload.wallet, payload.opening],
        [
          await counter(db, user, 'equity'),
          (-BigInt(payload.opening)).toString(),
        ],
      ],
    );
}
async function post(
  db: PoolClient,
  user: string,
  request: string,
  id: string,
  item: Entry,
) {
  if (item.intent === 'reverse') {
    if (!item.note) throw new ApiError('REASON_REQUIRED');
    const original = (
      await db.query(
        'select * from public.transactions where user_id=$1 and id=$2',
        [user, item.event],
      )
    ).rows[0];
    if (!original || original.intent === 'reversal')
      throw new ApiError('NOT_FOUND', 404);
    if (
      (
        await db.query(
          'select 1 from public.transactions where user_id=$1 and reverses_id=$2',
          [user, item.event],
        )
      ).rowCount
    )
      throw new ApiError('ALREADY_REVERSED', 409);
    const lines = (
      await db.query(
        'select l.account_id,(-l.amount_paisa)::text amount,a.kind from public.ledger_entries l join public.accounts a on (a.user_id,a.id)=(l.user_id,l.account_id) where l.user_id=$1 and l.transaction_id=$2',
        [user, item.event],
      )
    ).rows;
    for (const line of lines.filter((l) =>
      ['receivable', 'payable'].includes(l.kind),
    )) {
      const balance =
        BigInt(
          (
            await db.query(
              'select coalesce(sum(amount_paisa),0)::text value from public.ledger_entries where user_id=$1 and account_id=$2',
              [user, line.account_id],
            )
          ).rows[0].value,
        ) + BigInt(line.amount);
      if (line.kind === 'receivable' ? balance < 0n : balance > 0n)
        throw new ApiError('DEBT_BALANCE');
    }
    await append(
      db,
      user,
      request,
      id,
      {
        intent: 'reversal',
        date: item.date,
        note: item.note,
        category: original.category_id,
        incomeSource: original.income_source_id,
        reverses: item.event,
      },
      lines.map((l) => [l.account_id, l.amount]),
    );
    return;
  }
  await ownedWallet(db, user, item.wallet);
  const amount = BigInt(item.amount);
  let other: string;
  let walletAmount: bigint;
  let category: string | undefined;
  let incomeSource: string | undefined;
  switch (item.intent) {
    case 'income':
    case 'expense':
      if (item.source && item.intent !== 'income')
        throw new ApiError('INVALID_FIELDS');
      category = item.category;
      if (
        !(
          await db.query(
            'select 1 from public.categories c left join public.category_templates t on t.id=c.template_id where c.user_id=$1 and c.id=$2 and c.kind=$3 and (c.template_id is null or t.active)',
            [user, category, item.intent],
          )
        ).rowCount
      )
        throw new ApiError('CATEGORY_UNAVAILABLE', 404);
      if (
        item.source &&
        !(
          await db.query(
            'select 1 from public.income_sources where user_id=$1 and id=$2 and not archived',
            [user, item.source],
          )
        ).rowCount
      )
        throw new ApiError('NOT_FOUND', 404);
      incomeSource = item.source;
      other = await counter(db, user, item.intent);
      walletAmount = item.intent === 'income' ? amount : -amount;
      break;
    case 'transfer':
      if (item.wallet === item.destination)
        throw new ApiError('DISTINCT_WALLETS_REQUIRED');
      await ownedWallet(db, user, item.destination);
      other = item.destination;
      walletAmount = -amount;
      break;
    case 'adjustment':
      if (!item.note || amount === 0n) throw new ApiError('REASON_REQUIRED');
      other = await counter(db, user, 'equity');
      walletAmount = amount;
      break;
    case 'lend':
    case 'borrow':
      other = await addAccount(
        db,
        user,
        item.intent === 'lend' ? 'receivable' : 'payable',
        item.counterparty,
      );
      walletAmount = item.intent === 'lend' ? -amount : amount;
      break;
    case 'collect':
    case 'repay': {
      const debt = (
        await db.query(
          `select a.id,abs(coalesce(sum(l.amount_paisa),0))::text balance from public.accounts a
   left join public.ledger_entries l on (l.user_id,l.account_id)=(a.user_id,a.id)
   where a.user_id=$1 and a.id=$2 and a.kind=$3 group by a.id`,
          [
            user,
            item.debt,
            item.intent === 'collect' ? 'receivable' : 'payable',
          ],
        )
      ).rows[0];
      if (!debt || BigInt(debt.balance) < amount)
        throw new ApiError('DEBT_BALANCE');
      other = debt.id;
      walletAmount = item.intent === 'collect' ? amount : -amount;
      break;
    }
  }
  await append(db, user, request, id, { ...item, category, incomeSource }, [
    [item.wallet, walletAmount.toString()],
    [other, (-walletAmount).toString()],
  ]);
}
export async function commit(
  db: PoolClient,
  user: string,
  key: string,
  payload: z.infer<typeof command>,
) {
  const hash = createHash('sha256')
    .update(JSON.stringify(payload))
    .digest('hex');
  const old = (
    await db.query(
      'select response,payload_hash from public.commit_requests where user_id=$1 and request_key=$2',
      [user, key],
    )
  ).rows[0];
  if (old) {
    if (old.payload_hash !== hash)
      throw new ApiError('IDEMPOTENCY_CONFLICT', 409);
    return old.response as { ids: string[]; wallet?: string };
  }
  const request = randomUUID();
  const ids = Array.from(
    {
      length:
        payload.type === 'entries'
          ? payload.items.length
          : payload.type === 'opening'
            ? 0
            : Number(payload.opening !== '0'),
    },
    randomUUID,
  );
  const response = {
    ids,
    ...(payload.type === 'wallet' ? { wallet: randomUUID() } : {}),
  };
  await db.query(
    'insert into public.commit_requests(id,user_id,request_key,payload_hash,response) values($1,$2,$3,$4,$5)',
    [request, user, key, hash, response],
  );
  if (payload.type === 'entries') {
    for (const [index, item] of payload.items.entries())
      await post(db, user, request, ids[index]!, item);
  } else if (payload.type === 'opening') {
    await changeOpening(db, user, request, payload);
  } else {
    const p = (
      await db.query(
        'select code,kind from public.wallet_providers where id=$1 and active',
        [payload.provider],
      )
    ).rows[0];
    if (!p) throw new ApiError('PROVIDER_UNAVAILABLE', 404);
    const wallet = response.wallet!;
    const type = ['cash', 'bkash', 'nagad', 'rocket'].includes(p.code)
      ? p.code
      : p.kind === 'bank'
        ? 'bank'
        : 'custom';
    await db.query(
      "insert into public.accounts(id,user_id,kind,name) values($1,$2,'wallet',$3)",
      [wallet, user, payload.name],
    );
    await db.query(
      'insert into public.wallets(id,user_id,type,provider_id) values($1,$2,$3,$4)',
      [wallet, user, type, payload.provider],
    );
    if (payload.cardLastFour || payload.mobileNumber || p.code === 'bkash')
      await saveWalletDetails(db, user, wallet, p, payload);
    if (ids[0])
      await append(
        db,
        user,
        request,
        ids[0],
        { intent: 'opening_balance', date: payload.date, note: '' },
        [
          [wallet, payload.opening],
          [
            await counter(db, user, 'equity'),
            (-BigInt(payload.opening)).toString(),
          ],
        ],
      );
  }
  return response;
}

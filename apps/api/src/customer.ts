import { createHash } from 'node:crypto';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import {
  ApiError,
  command,
  commit,
  label,
  saveWalletDetails,
  walletDetails,
} from './ledger';
import {
  paisaSchema,
  businessDateSchema,
} from '../../../packages/schemas/src/index';
const categoryKind = z.enum(['income', 'expense']);
export const day = () =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Dhaka',
    dateStyle: 'short',
  }).format(new Date());
export async function loadFinance(db: PoolClient, user: string) {
  await db.query(
    `insert into public.categories(user_id,key,name,kind,template_id)
 select $1,'template-'||id,name_en,kind,id from public.category_templates where active
 on conflict(user_id,key) do nothing`,
    [user],
  );
  const owned = async (sql: string) => (await db.query(sql, [user])).rows;
  const [
    profile,
    wallets,
    transactions,
    categories,
    sources,
    debts,
    budgets,
    goals,
    recurring,
    cases,
  ] = [
    await owned(
      'select display_name,locale,contact_email,deletion_requested_at from public.profiles where user_id=$1',
    ),
    await owned(`select a.id,a.name,w.provider_id,w.type,a.archived,d.card_last_four,d.mobile_number,coalesce(sum(l.amount_paisa),0)::text balance,
  coalesce(sum(l.amount_paisa) filter(where t.intent='opening_balance' and not exists(
    select 1 from public.transactions r where r.user_id=t.user_id and r.reverses_id=t.id)),0)::text opening,
  (select min(t2.local_date)::text from public.transactions t2 join public.ledger_entries l2 on (l2.user_id,l2.transaction_id)=(t2.user_id,t2.id)
    where l2.user_id=a.user_id and l2.account_id=a.id and t2.intent='opening_balance'
    and not exists(select 1 from public.transactions r2 where r2.user_id=t2.user_id and r2.reverses_id=t2.id)) opening_date
  from public.wallets w
  join public.accounts a using(id,user_id) left join public.ledger_entries l on (a.user_id,a.id)=(l.user_id,l.account_id)
  left join public.transactions t on (t.user_id,t.id)=(l.user_id,l.transaction_id)
  left join public.wallet_details d on (d.user_id,d.wallet_id)=(w.user_id,w.id)
  where a.user_id=$1 group by a.id,w.id,d.wallet_id order by a.name,a.id`),
    await history(db, user, { limit: 20 }),
    await owned(`select c.id,c.name,c.kind,c.template_id,t.name_en,t.name_bn from public.categories c left join public.category_templates t on c.template_id=t.id
  where c.user_id=$1 and (t.active or c.template_id is null) order by c.name`),
    await owned(
      'select id,name from public.income_sources where user_id=$1 and not archived order by name',
    ),
    await owned(`select a.id,a.name,a.kind,abs(coalesce(sum(l.amount_paisa),0))::text balance from public.accounts a left join public.ledger_entries l
  on (a.user_id,a.id)=(l.user_id,l.account_id) where a.user_id=$1 and a.kind in ('receivable','payable') group by a.id order by a.name`),
    await owned(`select b.id,b.category_id,b.month::text,b.limit_paisa::text,
  coalesce((select sum(l.amount_paisa) from public.transactions t join public.ledger_entries l on (t.user_id,t.id)=(l.user_id,l.transaction_id)
  join public.accounts a on (a.user_id,a.id)=(l.user_id,l.account_id) where t.user_id=b.user_id and t.category_id=b.category_id and a.kind='expense'
  and t.local_date>=b.month and t.local_date<b.month+interval '1 month'),0)::text spent
  from public.budgets b where b.user_id=$1 order by b.month desc limit 100`),
    await owned(
      'select id,name,target_paisa::text,allocated_paisa::text from public.goals where user_id=$1 order by name',
    ),
    await owned(
      'select id,label,next_date::text,cadence,draft,active from public.recurring_rules where user_id=$1 order by next_date',
    ),
    await owned(
      'select id,subject,resolved,created_at from public.support_cases where user_id=$1 order by created_at desc limit 100',
    ),
  ];
  const providers = (
    await db.query(
      "select id,code,name_en,name_bn,kind,active,encode(logo_webp,'base64') logo from public.wallet_providers where active or id in (select provider_id from public.wallets where user_id=$1) order by name_en",
      [user],
    )
  ).rows;
  const asOf = day();
  const monthStart = asOf.slice(0, 7) + '-01';
  const monthly = await report(db, user, monthStart, asOf);
  const monthlyBreakdown = await breakdown(db, user, monthStart, asOf);
  const decimals = (
    await db.query('select public.takaflow_decimal_display() value')
  ).rows[0].value;
  return {
    decimals,
    profile: profile[0],
    wallets,
    transactions,
    categories,
    sources,
    debts,
    budgets,
    goals,
    recurring,
    cases,
    providers,
    monthly,
    monthlyBreakdown,
  };
}
export async function history(
  db: PoolClient,
  user: string,
  input: {
    limit: number;
    beforeDate?: string;
    beforeId?: string;
    query?: string;
    intent?: string;
    from?: string;
    to?: string;
  },
) {
  return (
    await db.query(
      `select t.id,t.intent,t.category_id,t.local_date::text date,t.note,t.reverses_id,
 exists(select 1 from public.transactions r where r.user_id=t.user_id and r.reverses_id=t.id) reversed,
 coalesce(sum(l.amount_paisa) filter(where a.kind='wallet' and l.amount_paisa>0),sum(l.amount_paisa) filter(where a.kind='wallet'),0)::text amount
 from public.transactions t join public.ledger_entries l on (t.user_id,t.id)=(l.user_id,l.transaction_id)
 join public.accounts a on (a.user_id,a.id)=(l.user_id,l.account_id)
 left join public.categories c on (c.user_id,c.id)=(t.user_id,t.category_id)
 where t.user_id=$1 and ($2::date is null or (t.local_date,t.id)<($2,$3::uuid))
 and not (t.intent='opening_balance' and exists(select 1 from public.transactions r where r.user_id=t.user_id and r.reverses_id=t.id))
 and not (t.intent='reversal' and exists(select 1 from public.transactions o where o.user_id=t.user_id and o.id=t.reverses_id and o.intent='opening_balance'))
 and ($4::text is null or strpos(lower(t.note),lower($4))>0 or strpos(lower(c.name),lower($4))>0)
 and ($5::text is null or t.intent=$5) and ($6::date is null or t.local_date>=$6)
 and ($7::date is null or t.local_date<=$7)
 group by t.id order by t.local_date desc,t.id desc limit $8`,
      [
        user,
        input.beforeDate,
        input.beforeId,
        input.query,
        input.intent,
        input.from,
        input.to,
        input.limit,
      ],
    )
  ).rows;
}
export async function breakdown(
  db: PoolClient,
  user: string,
  from: string,
  to: string,
) {
  if (from > to) throw new ApiError('INVALID_FIELDS');
  const rows = (
    await db.query(
      `select t.category_id id,c.name,ct.name_en,ct.name_bn,sum(l.amount_paisa)::text total
 from public.transactions t join public.ledger_entries l on (l.user_id,l.transaction_id)=(t.user_id,t.id)
 join public.accounts a on (a.user_id,a.id)=(l.user_id,l.account_id)
 left join public.categories c on (c.user_id,c.id)=(t.user_id,t.category_id)
 left join public.category_templates ct on ct.id=c.template_id
 where t.user_id=$1 and t.local_date between $2 and $3 and a.kind='expense'
 group by t.category_id,c.name,ct.name_en,ct.name_bn
 having sum(l.amount_paisa)<>0 order by sum(l.amount_paisa) desc limit 100`,
      [user, from, to],
    )
  ).rows;
  return rows;
}
export async function report(
  db: PoolClient,
  user: string,
  from: string,
  to: string,
) {
  if (from > to) throw new ApiError('INVALID_FIELDS');
  return (
    await db.query(
      `select coalesce(sum(-l.amount_paisa) filter(where a.kind='income'),0)::text income,
 coalesce(sum(l.amount_paisa) filter(where a.kind='expense'),0)::text expense
 from public.transactions t join public.ledger_entries l on (t.user_id,t.id)=(l.user_id,l.transaction_id)
 join public.accounts a on (a.user_id,a.id)=(l.user_id,l.account_id)
 where t.user_id=$1 and t.local_date between $2 and $3`,
      [user, from, to],
    )
  ).rows[0];
}
const recurringDraft = z.strictObject({
  intent: categoryKind,
  wallet: z.uuid(),
  category: z.uuid(),
  amount: paisaSchema,
  note: z.string().trim().max(1000).default(''),
});
export const mutation = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('category'),
    name: label,
    kind: categoryKind,
  }),
  z.strictObject({ type: z.literal('incomeSource'), name: label }),
  z.strictObject({
    type: z.literal('budget'),
    category: z.uuid(),
    month: z.iso.date(),
    amount: paisaSchema,
  }),
  z.strictObject({ type: z.literal('goal'), name: label, amount: paisaSchema }),
  z.strictObject({
    type: z.literal('allocate'),
    id: z.uuid(),
    amount: paisaSchema,
  }),
  z.strictObject({
    type: z.literal('recurring'),
    name: label,
    date: businessDateSchema,
    cadence: z.enum(['weekly', 'monthly']),
    draft: recurringDraft,
  }),
  z.strictObject({
    type: z.literal('postRecurring'),
    id: z.uuid(),
    date: businessDateSchema,
  }),
  z.strictObject({ type: z.literal('stopRecurring'), id: z.uuid() }),
  z.strictObject({
    type: z.literal('support'),
    name: label,
    message: z.string().trim().min(1).max(1000),
  }),
  z.strictObject({
    type: z.literal('deletionRequest'),
    confirm: z.literal(true),
  }),
  z.strictObject({
    type: z.literal('profile'),
    name: label,
    locale: z.enum(['en', 'bn']),
  }),
  z.strictObject({
    type: z.literal('walletDetails'),
    id: z.uuid(),
    name: label,
    provider: z.uuid().optional(),
    ...walletDetails,
  }),
  z.strictObject({
    type: z.literal('archiveWallet'),
    id: z.uuid(),
    archived: z.boolean(),
  }),
]);
export async function mutate(
  db: PoolClient,
  user: string,
  input: z.infer<typeof mutation>,
  key: string,
) {
  const hash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
  const existing = (
    await db.query(
      'select payload_hash,response from public.workspace_requests where user_id=$1 and request_key=$2',
      [user, key],
    )
  ).rows[0];
  if (existing) {
    if (existing.payload_hash !== hash)
      throw new ApiError('IDEMPOTENCY_CONFLICT', 409);
    return existing.response;
  }
  const response = await applyMutation(db, user, input, key);
  await db.query(
    'insert into public.workspace_requests(user_id,request_key,payload_hash,response) values($1,$2,$3,$4)',
    [user, key, hash, response],
  );
  return response;
}
async function applyMutation(
  db: PoolClient,
  user: string,
  input: z.infer<typeof mutation>,
  key: string,
) {
  switch (input.type) {
    case 'category':
      return (
        await db.query(
          'insert into public.categories(user_id,key,name,kind) values($1,gen_random_uuid()::text,$2,$3) returning id',
          [user, input.name, input.kind],
        )
      ).rows[0];
    case 'incomeSource':
      return (
        await db.query(
          'insert into public.income_sources(user_id,name) values($1,$2) returning id',
          [user, input.name],
        )
      ).rows[0];
    case 'budget':
      if (
        !input.month.endsWith('-01') ||
        !(
          await db.query(
            "select 1 from public.categories where id=$1 and user_id=$2 and kind='expense'",
            [input.category, user],
          )
        ).rowCount
      )
        throw new ApiError('INVALID_FIELDS');
      await db.query(
        'insert into public.budgets(user_id,category_id,month,limit_paisa) values($1,$2,$3,$4) on conflict(user_id,category_id,month) do update set limit_paisa=excluded.limit_paisa',
        [user, input.category, input.month, input.amount],
      );
      break;
    case 'goal':
      await db.query(
        'insert into public.goals(user_id,name,target_paisa) values($1,$2,$3)',
        [user, input.name, input.amount],
      );
      break;
    case 'allocate':
      if (
        !(
          await db.query(
            'update public.goals set allocated_paisa=allocated_paisa+$3::bigint where id=$1 and user_id=$2 and target_paisa-allocated_paisa >= $3::bigint',
            [input.id, user, input.amount],
          )
        ).rowCount
      )
        throw new ApiError('GOAL_LIMIT');
      break;
    case 'recurring':
      if (
        !(
          await db.query(
            'select 1 from public.categories where id=$1 and user_id=$2 and kind=$3',
            [input.draft.category, user, input.draft.intent],
          )
        ).rowCount ||
        !(
          await db.query(
            'select 1 from public.wallets where id=$1 and user_id=$2',
            [input.draft.wallet, user],
          )
        ).rowCount
      )
        throw new ApiError('INVALID_FIELDS');
      await db.query(
        'insert into public.recurring_rules(user_id,label,next_date,cadence,draft) values($1,$2,$3,$4,$5)',
        [user, input.name, input.date, input.cadence, input.draft],
      );
      break;
    case 'postRecurring': {
      const rule = (
        await db.query(
          'select *, next_date::text date from public.recurring_rules where user_id=$1 and id=$2 and active',
          [user, input.id],
        )
      ).rows[0];
      if (!rule || input.date > day()) throw new ApiError('NOT_FOUND', 404);
      const payload = command.parse({
        type: 'entries',
        items: [{ ...rule.draft, date: input.date }],
      });
      if (rule.date !== input.date) {
        if (
          (
            await db.query(
              'select 1 from public.commit_requests where user_id=$1 and request_key=$2',
              [user, key],
            )
          ).rowCount
        )
          return commit(db, user, key, payload);
        throw new ApiError('REVISION_CONFLICT', 409);
      }
      const result = await commit(db, user, key, payload);
      await db.query(
        "update public.recurring_rules set next_date=next_date+case cadence when 'weekly' then interval '7 days' else interval '1 month' end where user_id=$1 and id=$2",
        [user, input.id],
      );
      return result;
    }
    case 'stopRecurring':
      await db.query(
        'update public.recurring_rules set active=false where user_id=$1 and id=$2',
        [user, input.id],
      );
      break;
    case 'support':
      await db.query(
        'insert into public.support_cases(user_id,subject,message) values($1,$2,$3)',
        [user, input.name, input.message],
      );
      break;
    case 'deletionRequest':
      await db.query(
        'update public.profiles set deletion_requested_at=coalesce(deletion_requested_at,now()) where user_id=$1',
        [user],
      );
      break;
    case 'profile':
      await db.query(
        'update public.profiles set display_name=$2,locale=$3 where user_id=$1',
        [user, input.name, input.locale],
      );
      break;
    case 'walletDetails': {
      const wallet = (
        await db.query(
          `select coalesce(p.kind,case when w.type='bank' then 'bank'
            when w.type in ('bkash','nagad','rocket') then 'mobile' else 'cash' end) kind,
            coalesce(p.code,w.type) code
            from public.wallets w left join public.wallet_providers p on p.id=w.provider_id
            where w.user_id=$1 and w.id=$2`,
          [user, input.id],
        )
      ).rows[0];
      if (!wallet) throw new ApiError('NOT_FOUND', 404);
      let target: { kind: string; code: string } = wallet;
      if (input.provider) {
        // A wallet saved under the wrong bank or mobile service can be moved to the right one.
        const p = (
          await db.query(
            'select code,kind from public.wallet_providers where id=$1 and active',
            [input.provider],
          )
        ).rows[0] as { code: string; kind: string } | undefined;
        if (!p) throw new ApiError('PROVIDER_UNAVAILABLE', 404);
        const type = ['cash', 'bkash', 'nagad', 'rocket'].includes(p.code)
          ? p.code
          : p.kind === 'bank'
            ? 'bank'
            : 'custom';
        await db.query(
          'update public.wallets set provider_id=$3,type=$4 where user_id=$1 and id=$2',
          [user, input.id, input.provider, type],
        );
        target = p;
      }
      await saveWalletDetails(db, user, input.id, target, input);
      await db.query(
        "update public.accounts set name=$3 where user_id=$1 and id=$2 and kind='wallet'",
        [user, input.id, input.name],
      );
      break;
    }
    case 'archiveWallet':
      if (
        input.archived &&
        !(
          await db.query(
            "select a.id from public.accounts a left join public.ledger_entries l on (a.user_id,a.id)=(l.user_id,l.account_id) where a.user_id=$1 and a.id=$2 and a.kind='wallet' group by a.id having coalesce(sum(l.amount_paisa),0)=0",
            [user, input.id],
          )
        ).rowCount
      )
        throw new ApiError('WALLET_NOT_EMPTY');
      await db.query(
        "update public.accounts set archived=$3 where user_id=$1 and id=$2 and kind='wallet'",
        [user, input.id, input.archived],
      );
      break;
  }
  return { ok: true };
}
export async function exportLedger(db: PoolClient, user: string) {
  return (
    await db.query(
      `select t.id,t.local_date::text date,t.intent,t.note,a.name account,l.amount_paisa::text amount
 from public.transactions t join public.ledger_entries l on (t.user_id,t.id)=(l.user_id,l.transaction_id)
 join public.accounts a on (a.user_id,a.id)=(l.user_id,l.account_id) where t.user_id=$1 order by t.local_date desc,t.id,l.id`,
      [user],
    )
  ).rows;
}

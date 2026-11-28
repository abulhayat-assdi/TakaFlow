import sharp from 'sharp';
import { createHmac } from 'node:crypto';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { label, ApiError } from './ledger';
const reason = z.string().trim().min(8).max(500);
const catalog = {
  id: z.uuid().optional(),
  version: z.number().int().positive().optional(),
  code: z.string().regex(/^[a-z][a-z0-9_-]{1,63}$/),
  en: label,
  bn: label,
  active: z.boolean(),
};
export const promotion = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9-]{6,32}$/);
export function digest(code: string) {
  const secret = process.env.PROMO_SECRET;
  if (!secret || secret.length < 32)
    throw new ApiError('SERVICE_UNAVAILABLE', 503);
  return createHmac('sha256', secret).update(code).digest('hex');
}
export const adminCommand = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('provider'),
    ...catalog,
    logo: z
      .string()
      .max(100000)
      .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/)
      .nullable()
      .optional(),
    kind: z.enum(['cash', 'mobile', 'bank']),
  }),
  z.strictObject({
    type: z.literal('category'),
    ...catalog,
    kind: z.enum(['income', 'expense']),
  }),
  z.strictObject({
    type: z.literal('suspend'),
    id: z.uuid(),
    suspended: z.boolean(),
    reason,
  }),
  z.strictObject({ type: z.literal('inspect'), id: z.uuid(), reason }),
  z.strictObject({ type: z.literal('reset'), id: z.uuid(), reason }),
  z.strictObject({
    type: z.literal('resolve'),
    id: z.uuid(),
    resolved: z.boolean(),
    reason,
  }),
  z.strictObject({
    type: z.literal('code'),
    code: promotion,
    expiry: z.iso.datetime(),
    days: z.number().int().min(1).max(366),
    cap: z.number().int().min(1).max(100000),
    reason,
  }),
  z.strictObject({ type: z.literal('disableCode'), id: z.uuid(), reason }),
  z.strictObject({
    type: z.literal('grant'),
    id: z.uuid(),
    days: z.number().int().min(1).max(366),
    reason,
  }),
  z.strictObject({
    type: z.literal('plan'),
    plan: z.enum(['free', 'pro']),
    ai: z.boolean(),
    walletCap: z.number().int().positive().nullable(),
    version: z.number().int().positive(),
    published: z.boolean(),
    price: z
      .string()
      .regex(/^(0|[1-9]\d{0,13})$/)
      .nullable(),
    reason,
  }),
  z.strictObject({
    type: z.literal('settings'),
    version: z.number().int().positive(),
    decimals: z.boolean(),
    reason,
  }),
]);
type Command = z.infer<typeof adminCommand>;
const permissions: Record<string, string[]> = {
  provider: ['catalog'],
  category: ['catalog'],
  suspend: [],
  inspect: [],
  reset: ['support'],
  resolve: ['support'],
  code: ['billing'],
  disableCode: ['billing'],
  grant: ['billing'],
  plan: ['billing'],
  settings: [],
};
export async function role(db: PoolClient, id: string) {
  const member = (
    await db.query(
      'select m.role from control.operator_memberships m left join public.profiles p on p.user_id=m.user_id where m.user_id=$1 and m.active and not coalesce(p.suspended,false)',
      [id],
    )
  ).rows[0];
  if (!member) throw new ApiError('PERMISSION_DENIED', 403);
  return member.role as string;
}
export async function listUsers(
  db: PoolClient,
  actor: string,
  filters: {
    query?: string;
    status?: 'active' | 'suspended';
    cursor?: string;
    limit: number;
  },
) {
  const access = await role(db, actor);
  if (!['owner', 'support'].includes(access))
    throw new ApiError('PERMISSION_DENIED', 403);
  return (
    await db.query(
      `select user_id id,display_name,contact_email,email_verified,deletion_requested_at,suspended,created_at
 from public.profiles where ($1::text is null or strpos(lower(display_name),lower($1))>0 or strpos(lower(contact_email),lower($1))>0)
 and ($2::boolean is null or suspended=$2)
 and ($3::uuid is null or (created_at,user_id)<(select created_at,user_id from public.profiles where user_id=$3))
 order by created_at desc,user_id desc limit $4`,
      [
        filters.query,
        filters.status === undefined ? null : filters.status === 'suspended',
        filters.cursor,
        filters.limit,
      ],
    )
  ).rows;
}
export async function loadAdmin(db: PoolClient, actor: string) {
  const access = await role(db, actor);
  const owner = access === 'owner';
  const query = async (sql: string) => (await db.query(sql)).rows;
  const [
    users,
    providers,
    categories,
    plans,
    codes,
    grants,
    cases,
    audit,
    settings,
    bills,
  ] = [
    owner || access === 'support'
      ? await query(
          'select user_id id,display_name,contact_email,email_verified,deletion_requested_at,suspended,created_at from public.profiles order by created_at desc limit 200',
        )
      : [],
    owner || access === 'catalog'
      ? await query(
          "select id,code,name_en,name_bn,kind,active,version,encode(logo_webp,'base64') logo from public.wallet_providers order by name_en",
        )
      : [],
    owner || access === 'catalog'
      ? await query('select * from public.category_templates order by name_en')
      : [],
    owner || access === 'billing'
      ? await query(
          'select distinct on(plan_code) *,price_paisa::text from control.plan_versions order by plan_code,version desc',
        )
      : [],
    owner || access === 'billing'
      ? await query(
          'select p.id,p.suffix,p.expires_at,p.duration_days,p.max_uses,p.active,(select count(*)::int from control.entitlement_grants g where g.code_id=p.id) uses from control.promotion_codes p order by p.expires_at desc limit 200',
        )
      : [],
    owner || access === 'billing'
      ? await query(
          'select id,user_id,code_id,starts_at,expires_at from control.entitlement_grants order by starts_at desc limit 200',
        )
      : [],
    owner || access === 'support'
      ? await query(
          'select * from public.support_cases order by created_at desc limit 200',
        )
      : [],
    owner || access === 'auditor'
      ? await query(
          'select * from control.admin_audit_events order by created_at desc,id desc limit 200',
        )
      : (
          await db.query(
            'select * from control.admin_audit_events where actor_id=$1 order by created_at desc,id desc limit 200',
            [actor],
          )
        ).rows,
    owner ? await query('select * from control.platform_configuration') : [],
    owner || access === 'billing'
      ? await query(
          'select id,user_id,status,amount_paisa::text,created_at,expires_at from control.billing_orders order by created_at desc limit 200',
        )
      : [],
  ];
  const metrics = owner
    ? (
        await query(`select
      (select count(*)::int from public.profiles) users,
      (select count(distinct user_id)::int from control.billing_orders where status='paid' and expires_at>now()) paid,
      (select count(distinct user_id)::int from control.entitlement_grants where starts_at<=now() and expires_at>now()) grants,
      (select count(*)::int from public.support_cases where not resolved) cases`)
      )[0]
    : undefined;
  return {
    role: access,
    metrics,
    users,
    providers,
    categories,
    plans,
    codes,
    grants,
    cases,
    audit,
    bills,
    settings: settings[0],
  };
}
export async function adminMutate(
  db: PoolClient,
  actor: string,
  key: string,
  input: Command,
) {
  const r = await role(db, actor);
  if (r !== 'owner' && !permissions[input.type]?.includes(r))
    throw new ApiError('PERMISSION_DENIED', 403);
  await db.query('select pg_advisory_xact_lock(hashtextextended($1,3))', [
    actor,
  ]);
  if (
    (
      await db.query(
        'select 1 from control.admin_audit_events where actor_id=$1 and request_id=$2',
        [actor, key],
      )
    ).rowCount
  )
    throw new ApiError('IDEMPOTENCY_CONFLICT', 409);
  let target = 'id' in input ? input.id : undefined;
  let result: object = { ok: true };
  switch (input.type) {
    case 'provider':
    case 'category': {
      const table =
        input.type === 'provider'
          ? 'public.wallet_providers'
          : 'public.category_templates';
      const values = [input.code, input.en, input.bn, input.active, input.kind];
      const rows = input.id
        ? await db.query(
            `update ${table} set name_en=$2,name_bn=$3,active=$4,version=version+1 where id=$6 and code=$1 and kind=$5 and version=$7 returning id`,
            [...values, input.id, input.version],
          )
        : await db.query(
            `insert into ${table}(code,name_en,name_bn,active,kind) values($1,$2,$3,$4,$5) returning id`,
            values,
          );
      if (!rows.rowCount) throw new ApiError('REVISION_CONFLICT', 409);
      target = rows.rows[0].id;
      if (input.type === 'provider' && input.logo !== undefined) {
        let bytes: Buffer | null = null;
        if (input.logo) {
          try {
            const image = sharp(
              Buffer.from(input.logo.split(',')[1] ?? '', 'base64'),
              { limitInputPixels: 4_000_000, failOn: 'error' },
            );
            if (
              !['png', 'jpeg', 'webp'].includes(
                (await image.metadata()).format ?? '',
              )
            )
              throw new Error();
            bytes = await image
              .resize(128, 128, { fit: 'inside', withoutEnlargement: true })
              .webp({ quality: 75 })
              .toBuffer();
            if (bytes.length > 25600) throw new Error();
          } catch {
            throw new ApiError('INVALID_FIELDS');
          }
        }
        await db.query(
          'update public.wallet_providers set logo_webp=$2 where id=$1',
          [target, bytes],
        );
      }
      break;
    }
    case 'suspend':
      await db.query('select pg_advisory_xact_lock(hashtextextended($1,0))', [
        input.id,
      ]);
      if (
        input.id === actor ||
        (
          await db.query(
            'select 1 from control.operator_memberships where user_id=$1 and active',
            [input.id],
          )
        ).rowCount
      )
        throw new ApiError('PERMISSION_DENIED', 403);
      if (
        !(
          await db.query(
            'update public.profiles set suspended=$2 where user_id=$1',
            [input.id, input.suspended],
          )
        ).rowCount
      )
        throw new ApiError('NOT_FOUND', 404);
      break;
    case 'inspect': {
      const profile = (
        await db.query(
          'select user_id, display_name,contact_email,created_at,suspended from public.profiles where user_id=$1',
          [input.id],
        )
      ).rows[0];
      if (!profile) throw new ApiError('NOT_FOUND', 404);
      const wallets = (
        await db.query(
          `select a.id,a.name,coalesce(sum(l.amount_paisa),0)::text balance from public.accounts a
    left join public.ledger_entries l on (l.user_id,l.account_id)=(a.user_id,a.id) where a.user_id=$1 and a.kind='wallet' group by a.id`,
          [input.id],
        )
      ).rows;
      const events = (
        await db.query(
          'select id,intent,local_date::text date from public.transactions where user_id=$1 order by local_date desc,created_at desc limit 30',
          [input.id],
        )
      ).rows;
      result = { profile, wallets, events };
      break;
    }
    case 'reset': {
      const email = (
        await db.query(
          'select contact_email from public.profiles where user_id=$1 and email_verified',
          [input.id],
        )
      ).rows[0]?.contact_email;
      if (!email) throw new ApiError('NOT_FOUND', 404);
      await db.query('select pg_advisory_xact_lock(hashtextextended($1,1))', [
        input.id,
      ]);
      if (
        (
          await db.query(
            "select 1 from control.reset_requests where user_id=$1 and created_at>now()-interval '5 minutes'",
            [input.id],
          )
        ).rowCount
      )
        throw new ApiError('RATE_LIMIT', 429);
      const row = (
        await db.query(
          'insert into control.reset_requests(actor_id,user_id) values($1,$2) returning id',
          [actor, input.id],
        )
      ).rows[0];
      result = { resetId: row.id, email };
      break;
    }
    case 'resolve':
      if (
        !(
          await db.query(
            'update public.support_cases set resolved=$2 where id=$1',
            [input.id, input.resolved],
          )
        ).rowCount
      )
        throw new ApiError('NOT_FOUND', 404);
      break;
    case 'code':
      if (Date.parse(input.expiry) <= Date.now())
        throw new ApiError('INVALID_FIELDS');
      target = (
        await db.query(
          'insert into control.promotion_codes(digest,suffix,expires_at,duration_days,max_uses) values($1,$2,$3,$4,$5) returning id',
          [
            digest(input.code),
            input.code.slice(-4),
            input.expiry,
            input.days,
            input.cap,
          ],
        )
      ).rows[0].id;
      break;
    case 'disableCode':
      await db.query(
        'update control.promotion_codes set active=false where id=$1',
        [input.id],
      );
      break;
    case 'grant':
      await db.query(
        'insert into control.entitlement_grants(user_id,expires_at) values($1,now()+make_interval(days=>$2))',
        [input.id, input.days],
      );
      break;
    case 'plan':
      if (
        (input.plan === 'free' && input.price !== '0') ||
        (input.plan === 'pro' &&
          input.published &&
          (!input.price || input.price === '0'))
      )
        throw new ApiError('INVALID_FIELDS');
      await db.query('select pg_advisory_xact_lock(hashtextextended($1,2))', [
        input.plan,
      ]);
      const current = (
        await db.query(
          'select max(version) version from control.plan_versions where plan_code=$1',
          [input.plan],
        )
      ).rows[0].version;
      if (current !== input.version)
        throw new ApiError('REVISION_CONFLICT', 409);
      await db.query(
        'insert into control.plan_versions(plan_code,version,ai_enabled,wallet_cap,price_paisa,published) values($1,$2,$3,$4,$5,$6)',
        [
          input.plan,
          current + 1,
          input.ai,
          input.walletCap,
          input.price,
          input.published,
        ],
      );
      break;
    case 'settings':
      if (
        !(
          await db.query(
            'update control.platform_configuration set show_whole_decimals=$1,version=version+1 where version=$2',
            [input.decimals, input.version],
          )
        ).rowCount
      )
        throw new ApiError('REVISION_CONFLICT', 409);
      break;
  }
  await db.query(
    'insert into control.admin_audit_events(actor_id,action,target_id,reason,request_id) values($1,$2,$3,$4,$5)',
    [
      actor,
      input.type,
      target,
      'reason' in input ? input.reason : 'Catalog update',
      key,
    ],
  );
  return result;
}

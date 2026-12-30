import { Client, Pool, type PoolClient } from 'pg';
import { ApiError } from './ledger';
const connectionString = process.env.DATABASE_URL;
const production = process.env.NODE_ENV === 'production';
const ca = process.env.DATABASE_CA_PEM?.trim();
if (production && connectionString) {
  const url = URL.parse(connectionString);
  if (
    !url ||
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    [...url.searchParams.keys()].some(
      (key) => /^ssl/i.test(key) || key === 'uselibpqcompat',
    )
  )
    throw new Error(
      'Use a PostgreSQL DATABASE_URL without SSL options in production.',
    );
}
export const pool = new Pool({
  connectionString,
  ...(production || ca
    ? { ssl: { rejectUnauthorized: true, ...(ca ? { ca } : {}) } }
    : {}),
  max: 10,
  connectionTimeoutMillis: 5000,
});
// On Cloudflare Workers a socket can't outlive the request that opened it, so each
// request opens one connection through Hyperdrive, which keeps the real pool.
let connect = () => pool.connect();
let perRequest = false;
export function connectEachRequest(connectionString: string) {
  if (perRequest) return;
  perRequest = true;
  connect = async () => {
    const client = new Client({ connectionString });
    await client.connect();
    return Object.assign(client, {
      release: () => void client.end().catch(() => undefined),
    }) as unknown as PoolClient;
  };
}
export const databaseConfigured = () => perRequest || Boolean(connectionString);
export type Identity = {
  id: string;
  email: string;
  name: string;
  aal2: boolean;
  mfaAt?: number;
};
export async function transaction<T>(
  role: 'customer' | 'operator' | 'billing',
  identity: Identity,
  fn: (db: PoolClient) => Promise<T>,
) {
  const db = await connect();
  try {
    await db.query('begin');
    await db.query('set local role takaflow_' + role);
    await db.query(
      "select set_config('request.jwt.claim.sub',$1,true), set_config('request.jwt.claims',$2,true), set_config('statement_timeout','10000',true)",
      [identity.id, JSON.stringify({ sub: identity.id })],
    );
    if (role === 'customer') {
      await db.query('select pg_advisory_xact_lock(hashtextextended($1,0))', [
        identity.id,
      ]);
      await db.query(
        'insert into public.profiles(user_id,display_name,contact_email) values($1,$2,$3) on conflict(user_id) do nothing',
        [identity.id, identity.name, identity.email],
      );
      if (
        (
          await db.query(
            'select suspended from public.profiles where user_id=$1',
            [identity.id],
          )
        ).rows[0]?.suspended
      )
        throw new ApiError('ACCOUNT_UNAVAILABLE', 403);
      await db.query(
        'update public.profiles set contact_email=$2 where user_id=$1 and contact_email is distinct from $2',
        [identity.id, identity.email],
      );
    }
    const result = await fn(db);
    await db.query('commit');
    return result;
  } catch (error) {
    await db.query('rollback');
    throw error;
  } finally {
    db.release();
  }
}

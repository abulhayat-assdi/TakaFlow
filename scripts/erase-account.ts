import { Pool } from 'pg';
import { z } from 'zod';
const subject = z.uuid().parse(process.argv[2]);
const connectionString = process.env.PRIVACY_DATABASE_URL;
if (!connectionString)
  throw new Error('Configure the dedicated PRIVACY_DATABASE_URL');
const pool = new Pool({
  connectionString,
  max: 1,
  connectionTimeoutMillis: 5000,
});
const client = await pool.connect();
try {
  await client.query('begin');
  await client.query('set local role takaflow_privacy');
  const result = await client.query(
    'select public.takaflow_erase_account($1) erased',
    [subject],
  );
  await client.query('commit');
  if (!result.rows[0]?.erased) {
    console.error(
      'Erasure requires an existing request and a customer without operator history.',
    );
    process.exitCode = 1;
  } else console.log('Account erasure recorded.');
} catch {
  await client.query('rollback');
  console.error('Account erasure failed and was rolled back.');
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}

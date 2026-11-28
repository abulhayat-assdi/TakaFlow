import { randomBytes, createHmac } from 'node:crypto';
import { writeFileSync } from 'node:fs';
const db = randomBytes(24).toString('hex');
const runtime = randomBytes(24).toString('hex');
const secret = randomBytes(32).toString('hex');
const header = Buffer.from(
  JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
).toString('base64url');
const body = Buffer.from(
  JSON.stringify({
    role: 'anon',
    iss: 'takaflow-local',
    exp: Math.floor(Date.now() / 1000) + 31536000,
  }),
).toString('base64url');
const jwt =
  header +
  '.' +
  body +
  '.' +
  createHmac('sha256', secret)
    .update(header + '.' + body)
    .digest('base64url');
try {
  writeFileSync(
    '.env.local-runtime',
    [
      'VITE_APP_MODE=live',
      'VITE_SUPABASE_URL=http://127.0.0.1:5174',
      'VITE_SUPABASE_PUBLISHABLE_KEY=' + jwt,
      'SUPABASE_URL=http://127.0.0.1:5174',
      'SUPABASE_PUBLISHABLE_KEY=' + jwt,
      'PORT=55423',
      'ALLOWED_ORIGINS=http://127.0.0.1:5174,http://localhost:5174',
      'AUTH_RECOVERY_URL=http://127.0.0.1:5174/',
      'DATABASE_URL=postgresql://takaflow_runtime:' +
        runtime +
        '@127.0.0.1:55422/postgres',
      'PROMO_SECRET=' + randomBytes(32).toString('hex'),
      'LOCAL_DB_PASSWORD=' + db,
      'LOCAL_RUNTIME_PASSWORD=' + runtime,
      'LOCAL_JWT_SECRET=' + secret,
      '',
    ].join('\n'),
    { mode: 0o600, flag: 'wx' },
  );
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
}

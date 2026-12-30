import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import { createClient } from '@supabase/supabase-js';
import { app as health } from './app';
import { databaseConfigured, transaction, type Identity } from './db';
import { ApiError, command, commit } from './ledger';
import {
  day,
  breakdown,
  history,
  exportLedger,
  loadFinance,
  mutate,
  mutation,
  report,
} from './customer';
import {
  adminCommand,
  adminMutate,
  digest,
  loadAdmin,
  listUsers,
  promotion,
} from './admin';
import {
  startCheckout,
  confirmPayment,
  returnToApp,
  billingEnabled,
} from './billing';
import { explain, suggest } from './assistant';
import { parseSmart } from './smart';

export function createRuntime(
  identify: (token: string) => Promise<Identity>,
  sendRecovery?: (email: string) => Promise<void>,
  { requireAdminMfa = true }: { requireAdminMfa?: boolean } = {},
) {
  const app = new Hono<{ Variables: { identity: Identity } }>();
  const origins = (
    process.env.ALLOWED_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173'
  )
    .split(',')
    .map((s) => s.trim());
  app.use(
    '/api/*',
    cors({
      origin: (origin) => (origins.includes(origin) ? origin : null),
      allowHeaders: ['Authorization', 'Content-Type', 'Idempotency-Key'],
      allowMethods: ['GET', 'POST', 'OPTIONS'],
    }),
  );
  app.use(
    '/api/*',
    bodyLimit({
      maxSize: 128 * 1024,
      onError: () => {
        throw new ApiError('INVALID_FIELDS', 400);
      },
    }),
  );
  app.use('/api/*', async (c, next) => {
    c.header('Cache-Control', 'private, no-store');
    const token = c.req.header('Authorization');
    if (!token?.startsWith('Bearer '))
      throw new ApiError('SIGN_IN_REQUIRED', 401);
    const identity = await identify(token.slice(7));
    if (
      requireAdminMfa &&
      c.req.path.startsWith('/api/admin/') &&
      !identity.aal2
    )
      throw new ApiError('MFA_REQUIRED', 403);
    c.set('identity', identity);
    await next();
  });
  const json = async (req: { json: () => Promise<unknown> }) => {
    try {
      return await req.json();
    } catch {
      throw new ApiError('INVALID_FIELDS', 400);
    }
  };
  const key = (value: string | undefined) => z.uuid().parse(value);
  app.get('/api/v1/workspace', async (c) =>
    c.json(
      await transaction('customer', c.var.identity, (db) =>
        loadFinance(db, c.var.identity.id),
      ),
    ),
  );
  app.post('/api/v1/ledger', async (c) => {
    const payload = command.parse(await json(c.req));
    const id = key(c.req.header('Idempotency-Key'));
    return c.json(
      await transaction('customer', c.var.identity, (db) =>
        commit(db, c.var.identity.id, id, payload),
      ),
    );
  });
  app.post('/api/v1/workspace', async (c) => {
    const payload = mutation.parse(await json(c.req));
    const id = key(c.req.header('Idempotency-Key'));
    return c.json(
      await transaction('customer', c.var.identity, (db) =>
        mutate(db, c.var.identity.id, payload, id),
      ),
    );
  });
  app.get('/api/v1/transactions', async (c) => {
    const filters = z
      .object({
        limit: z.coerce.number().int().min(1).max(100).default(30),
        beforeDate: z.iso.date().optional(),
        beforeId: z.uuid().optional(),
        query: z.string().trim().max(80).optional(),
        intent: z.string().max(32).optional(),
        from: z.iso.date().optional(),
        to: z.iso.date().optional(),
      })
      .refine(
        (v) =>
          Boolean(v.beforeDate) === Boolean(v.beforeId) &&
          (!v.from || !v.to || v.from <= v.to),
      )
      .parse(c.req.query());
    return c.json(
      await transaction('customer', c.var.identity, (db) =>
        history(db, c.var.identity.id, filters),
      ),
    );
  });
  app.get('/api/v1/report', async (c) => {
    const from = z.iso.date().parse(c.req.query('from'));
    const to = z.iso.date().parse(c.req.query('to'));
    return c.json(
      await transaction('customer', c.var.identity, (db) =>
        report(db, c.var.identity.id, from, to),
      ),
    );
  });
  app.get('/api/v1/breakdown', async (c) => {
    const from = z.iso.date().parse(c.req.query('from'));
    const to = z.iso.date().parse(c.req.query('to'));
    return c.json(
      await transaction('customer', c.var.identity, (db) =>
        breakdown(db, c.var.identity.id, from, to),
      ),
    );
  });
  app.get('/api/v1/export', async (c) =>
    c.json(
      await transaction('customer', c.var.identity, (db) =>
        exportLedger(db, c.var.identity.id),
      ),
    ),
  );
  app.post('/api/v1/smart', async (c) => {
    const input = z
      .strictObject({
        text: z.string().trim().min(1).max(4000),
        assistant: z.boolean().optional(),
      })
      .parse(await json(c.req));
    await transaction('customer', c.var.identity, async () => null);
    if (input.assistant) limitAI(c.var.identity.id);
    return c.json({
      items: input.assistant
        ? await suggest(input.text)
        : parseSmart(input.text),
      date: day(),
    });
  });
  const aiLimit = new Map<string, number>();
  function limitAI(id: string) {
    const now = Date.now();
    if (aiLimit.size >= 1000)
      for (const [key, until] of aiLimit) if (until <= now) aiLimit.delete(key);
    if ((aiLimit.get(id) ?? 0) > now || aiLimit.size >= 10000)
      throw new ApiError('RATE_LIMIT', 429);
    aiLimit.set(id, now + 5000);
  }
  app.post('/api/v1/insight', async (c) => {
    const input = z
      .strictObject({ locale: z.enum(['en', 'bn']) })
      .parse(await json(c.req));
    const to = day();
    const totals = await transaction('customer', c.var.identity, (db) =>
      report(db, c.var.identity.id, to.slice(0, 7) + '-01', to),
    );
    limitAI(c.var.identity.id);
    return c.json(await explain(totals, input.locale));
  });
  app.get('/api/v1/bills', async (c) =>
    c.json(
      await transaction(
        'customer',
        c.var.identity,
        async (db) =>
          (await db.query('select * from public.takaflow_bills()')).rows,
      ),
    ),
  );
  app.post('/api/v1/checkout', async (c) => {
    const customer = z
      .strictObject({
        name: z.string().trim().min(1).max(50),
        phone: z.string().regex(/^01[3-9]\d{8}$/),
        address: z.string().trim().min(4).max(50),
        city: z.string().trim().min(2).max(50),
      })
      .parse(await json(c.req));
    return c.json(
      await startCheckout(
        c.var.identity,
        key(c.req.header('Idempotency-Key')),
        customer,
      ),
    );
  });
  app.use(
    '/billing/*',
    bodyLimit({
      maxSize: 16384,
      onError: () => {
        throw new ApiError('INVALID_FIELDS', 400);
      },
    }),
  );
  app.post('/billing/sslcommerz/ipn', async (c) => {
    const data = await c.req.parseBody();
    await confirmPayment(
      z
        .string()
        .regex(/^[A-Za-z0-9_-]{8,100}$/)
        .parse(data.val_id),
    );
    return c.text('OK');
  });
  app.post('/billing/sslcommerz/return', (c) => c.redirect(returnToApp(), 303));
  app.get('/billing/sslcommerz/return', (c) => c.redirect(returnToApp(), 303));
  app.get('/api/v1/access', async (c) =>
    c.json(
      await transaction('customer', c.var.identity, async (db) => {
        const access = (
          await db.query('select * from public.takaflow_access()')
        ).rows[0];
        const plan = (
          await db.query('select public.takaflow_pro_price() price')
        ).rows[0];
        return {
          ...access,
          checkout: billingEnabled() && Boolean(plan.price),
          price: plan.price,
        };
      }),
    ),
  );
  const attempts = new Map<string, { until: number; count: number }>();
  app.post('/api/v1/redeem', async (c) => {
    const now = Date.now();
    if (attempts.size >= 1000)
      for (const [id, value] of attempts)
        if (value.until <= now) attempts.delete(id);
    const previous = attempts.get(c.var.identity.id);
    if (previous && previous.until > now && previous.count >= 8)
      throw new ApiError('RATE_LIMIT', 429);
    if (!previous && attempts.size >= 10000)
      throw new ApiError('RATE_LIMIT', 429);
    attempts.set(
      c.var.identity.id,
      previous && previous.until > now
        ? { ...previous, count: previous.count + 1 }
        : { until: now + 60000, count: 1 },
    );
    const { code } = z
      .strictObject({ code: promotion })
      .parse(await json(c.req));
    const result = await transaction(
      'customer',
      c.var.identity,
      async (db) =>
        (
          await db.query('select public.takaflow_redeem($1) expiry', [
            digest(code),
          ])
        ).rows[0]?.expiry,
    );
    if (!result) throw new ApiError('CODE_UNAVAILABLE', 422);
    return c.json({ expires_at: result });
  });
  app.get('/api/admin/v1/users', async (c) => {
    const filter = z
      .object({
        query: z.string().trim().max(80).optional(),
        status: z.enum(['active', 'suspended']).optional(),
        cursor: z.uuid().optional(),
        limit: z.coerce.number().int().min(1).max(100).default(50),
      })
      .parse(c.req.query());
    return c.json(
      await transaction('operator', c.var.identity, (db) =>
        listUsers(db, c.var.identity.id, filter),
      ),
    );
  });
  app.get('/api/admin/v1/workspace', async (c) =>
    c.json(
      await transaction('operator', c.var.identity, (db) =>
        loadAdmin(db, c.var.identity.id),
      ),
    ),
  );
  app.post('/api/admin/v1/workspace', async (c) => {
    const payload = adminCommand.parse(await json(c.req));
    const id = key(c.req.header('Idempotency-Key'));
    if (
      requireAdminMfa &&
      ['inspect', 'suspend', 'reset', 'settings', 'grant', 'plan'].includes(
        payload.type,
      ) &&
      (!c.var.identity.mfaAt ||
        Math.abs(Date.now() - c.var.identity.mfaAt * 1000) > 20 * 60 * 1000)
    )
      throw new ApiError('STEP_UP_REQUIRED', 403);
    if (payload.type === 'reset' && !sendRecovery)
      throw new ApiError('SERVICE_UNAVAILABLE', 503);
    const result = await transaction('operator', c.var.identity, (db) =>
      adminMutate(db, c.var.identity.id, id, payload),
    );
    if (payload.type === 'reset' && 'resetId' in result && 'email' in result) {
      let sent = false;
      try {
        await sendRecovery!(String(result.email));
        sent = true;
      } catch {
        /* Request status records delivery submission failure. */
      }
      await transaction('operator', c.var.identity, async (db) => {
        await db.query(
          'update control.reset_requests set status=$2 where id=$1',
          [result.resetId, sent ? 'sent' : 'failed'],
        );
      });
      if (!sent) throw new ApiError('SERVICE_UNAVAILABLE', 503);
      return c.json({ ok: true });
    }
    return c.json(result);
  });
  app.get('/health/live', (c) =>
    c.json({ status: 'ok', stage: 'application' }),
  );
  app.get('/health/ready', async (c) => {
    await transaction(
      'operator',
      { id: '', email: '', name: '', aal2: false },
      async (db) => {
        await db.query('select id from control.billing_orders limit 0');
        await db.query(
          'select user_id from control.operator_memberships limit 0',
        );
        const {
          rows: [check],
        } = await db.query(`
          select pg_has_role(session_user, 'takaflow_customer', 'MEMBER')
             and pg_has_role(session_user, 'takaflow_billing', 'MEMBER')
             and has_table_privilege('takaflow_customer', 'public.wallet_details', 'SELECT')
             and has_function_privilege('takaflow_billing',
                 'public.takaflow_bill_confirm(text,bigint,text)', 'EXECUTE') ready
        `);
        if (!check?.ready) throw new ApiError('SERVICE_UNAVAILABLE', 503);
      },
    );
    return c.json({ status: 'ok' });
  });
  app.route('/', health);
  app.onError((err, c) => {
    if (err instanceof ApiError)
      return c.json({ error: { code: err.code } }, err.status);
    if (err instanceof z.ZodError)
      return c.json({ error: { code: 'INVALID_FIELDS' } }, 422);
    if ('code' in err && err.code === '23505')
      return c.json({ error: { code: 'REVISION_CONFLICT' } }, 409);
    console.error(
      'TakaFlow request failed',
      c.req.method,
      err.name,
      'code' in err ? err.code : 'unknown',
    );
    return c.json({ error: { code: 'SERVICE_UNAVAILABLE' } }, 503);
  });
  return app;
}
export function configuredRuntime() {
  const url = process.env.SUPABASE_URL;
  const publicKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publicKey || !databaseConfigured())
    throw new Error(
      'Configure SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and the database',
    );
  if (process.env.NODE_ENV === 'production') {
    const site = process.env.PUBLIC_APP_URL;
    const siteUrl = URL.parse(site ?? '');
    const authUrl = URL.parse(url);
    if (
      !siteUrl ||
      siteUrl.protocol !== 'https:' ||
      site !== siteUrl.origin ||
      !authUrl ||
      authUrl.protocol !== 'https:' ||
      url !== authUrl.origin
    )
      throw new Error(
        'Set PUBLIC_APP_URL and SUPABASE_URL to HTTPS origins without trailing slashes.',
      );
    // Without a PROMO_SECRET, promotion codes answer "service unavailable" and the
    // rest of the app works, so a first deployment can start without it.
    const promo = process.env.PROMO_SECRET?.length ?? 0;
    if (promo > 0 && promo < 32)
      throw new Error('Set a stable PROMO_SECRET of at least 32 characters.');
    const billing = [
      process.env.SSLCOMMERZ_MODE,
      process.env.SSLCOMMERZ_STORE_ID,
      process.env.SSLCOMMERZ_STORE_PASSWORD,
    ];
    if (
      billing.some(Boolean) &&
      (!billing.every(Boolean) ||
        !['sandbox', 'live'].includes(billing[0] ?? ''))
    )
      throw new Error(
        'Configure all SSLCOMMERZ settings with sandbox or live mode, or leave them blank.',
      );
    const ai = [
      process.env.AI_COMPLETIONS_URL,
      process.env.AI_MODEL,
      process.env.AI_PROVIDER_API_KEY,
    ];
    if (
      ai.some(Boolean) &&
      (!ai.every(Boolean) || URL.parse(ai[0] ?? '')?.protocol !== 'https:')
    )
      throw new Error(
        'Configure the HTTPS AI endpoint, model and key together, or leave them blank.',
      );
  }
  const auth = () =>
    createClient(url, publicKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  const identify = async (token: string) => {
    const client = auth();
    const { data, error } = await client.auth.getUser(token);
    const user = data.user;
    if (
      error ||
      !user ||
      !user.email ||
      !user.email_confirmed_at ||
      user.is_anonymous
    )
      throw new ApiError('SIGN_IN_REQUIRED', 401);
    // getUser has authenticated the exact JWT. Use its AAL claim only after verification.
    let claims: { aal?: string; amr?: { method: string; timestamp: number }[] };
    try {
      claims = JSON.parse(
        Buffer.from(token.split('.')[1] ?? '', 'base64url').toString(),
      );
    } catch {
      throw new ApiError('SIGN_IN_REQUIRED', 401);
    }
    return {
      id: user.id,
      email: user.email,
      name: String(user.user_metadata?.display_name ?? '').slice(0, 80),
      aal2: claims.aal === 'aal2',
      mfaAt: Math.max(
        0,
        ...(claims.amr ?? [])
          .filter((f) => f.method === 'totp')
          .map((f) => f.timestamp),
      ),
    };
  };
  const redirect = process.env.AUTH_RECOVERY_URL;
  return createRuntime(
    identify,
    redirect
      ? async (email) => {
          // Use the configured Auth email template and fixed callback. Never return a recovery token to an operator.
          const response = await auth().auth.resetPasswordForEmail(email, {
            redirectTo: redirect,
          });
          if (response.error) throw response.error;
        }
      : undefined,
    {
      requireAdminMfa: !(
        process.env.TAKAFLOW_LOCAL_ADMIN_PASSWORD_ONLY === '1' &&
        process.env.NODE_ENV !== 'production' &&
        process.env.HOST === '127.0.0.1' &&
        url === 'http://127.0.0.1:5174'
      ),
    },
  );
}

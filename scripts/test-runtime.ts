import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRuntime } from '../apps/api/src/runtime';
import { Pool } from 'pg';
import sharp from 'sharp';
import { pool } from '../apps/api/src/db';
import { ApiError } from '../apps/api/src/ledger';

const setup = new Pool({
  connectionString: process.env.TEST_ADMIN_DATABASE_URL,
});
const a = randomUUID(),
  b = randomUUID();
const identify = async (token: string) => {
  const id =
    token === 'a' || token === 'operator' || token === 'operator-stale'
      ? a
      : token === 'b'
        ? b
        : null;
  if (!id) throw new ApiError('SIGN_IN_REQUIRED', 401);
  return {
    id,
    email: token + '@example.test',
    name: token,
    aal2: token === 'operator' || token === 'operator-stale',
    mfaAt: token === 'operator' ? Math.floor(Date.now() / 1000) : undefined,
  };
};
const app = createRuntime(identify);
const localApp = createRuntime(identify, undefined, { requireAdminMfa: false });
type Json = Record<string, any>;
async function call(
  path: string,
  token: string,
  body?: unknown,
  key = randomUUID(),
  runtime = app,
) {
  const response = await runtime.request(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
      'Idempotency-Key': key,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: response.status, data: (await response.json()) as Json };
}
const ledger = '/api/v1/ledger',
  workspace = '/api/v1/workspace',
  admin = '/api/admin/v1/workspace';
const date = '2026-11-27';
try {
  await setup.query('insert into auth.users(id) values($1),($2)', [a, b]);
  await setup.query(
    "insert into control.operator_memberships(user_id,role) values($1,'owner')",
    [a],
  );
  assert.equal((await call(workspace, 'unknown')).status, 401);
  assert.equal((await call(admin, 'a')).data.error.code, 'MFA_REQUIRED');
  assert.equal(
    (await call(admin, 'b', undefined, undefined, localApp)).data.error.code,
    'PERMISSION_DENIED',
  );
  const first = await call(workspace, 'a');
  assert.equal(first.status, 200, JSON.stringify(first.data));
  const provider = first.data.providers[0].id as string;
  const expense = first.data.categories.find((x: Json) => x.kind === 'expense')
    .id as string;
  const create = (opening: string) => ({
    type: 'wallet',
    provider,
    name: 'Checking',
    opening,
    date,
  });
  const requestID = randomUUID();
  const retries = await Promise.all([
    call(ledger, 'a', create('100000'), requestID),
    call(ledger, 'a', create('100000'), requestID),
  ]);
  assert.equal(retries[0].status, 200, JSON.stringify(retries[0].data));
  assert.deepEqual(retries[0], retries[1]);
  assert.equal(
    (await call(ledger, 'a', create('100001'), requestID)).status,
    409,
  );
  const wallet = retries[0].data.wallet as string;
  const second = await call(ledger, 'a', create('0'));
  assert.equal(second.status, 200);
  const transfer = {
    intent: 'transfer',
    wallet,
    destination: second.data.wallet,
    amount: '15000',
    date,
  };
  assert.equal(
    (await call(ledger, 'a', { type: 'entries', items: [transfer] })).status,
    200,
  );
  assert.equal(
    (await call(ledger, 'b', { type: 'entries', items: [transfer] })).status,
    404,
  );
  const entry = {
    intent: 'expense',
    wallet,
    category: expense,
    amount: '2500',
    date,
  };
  const incomplete = await call(ledger, 'a', {
    type: 'entries',
    items: [entry, { ...entry, wallet: randomUUID() }],
  });
  assert.equal(incomplete.status, 404);
  assert.equal((await call(workspace, 'a')).data.transactions.length, 2);
  const posted = await call(ledger, 'a', { type: 'entries', items: [entry] });
  assert.equal(posted.status, 200);
  const reversal = {
    intent: 'reverse',
    event: posted.data.ids[0],
    date,
    note: 'Correct test amount',
  };
  assert.equal(
    (
      await call(ledger, 'a', {
        type: 'entries',
        items: [reversal, { ...entry, amount: '5000' }],
      })
    ).status,
    200,
  );
  assert.equal(
    (await call(ledger, 'a', { type: 'entries', items: [reversal] })).status,
    409,
  );
  const stats = await call('/api/v1/report?from=2026-11-01&to=2026-11-30', 'a');
  assert.deepEqual(stats.data, { income: '0', expense: '5000' });
  const loan = await call(ledger, 'a', {
    type: 'entries',
    items: [
      { intent: 'lend', wallet, counterparty: 'Friend', amount: '500', date },
    ],
  });
  assert.equal(loan.status, 200);
  const debt = (await call(workspace, 'a')).data.debts[0].id;
  assert.equal(
    (
      await call(ledger, 'a', {
        type: 'entries',
        items: [{ intent: 'collect', wallet, debt, amount: '501', date }],
      })
    ).status,
    422,
  );
  assert.equal(
    (
      await call(ledger, 'a', {
        type: 'entries',
        items: [{ intent: 'collect', wallet, debt, amount: '500', date }],
      })
    ).status,
    200,
  );
  assert.equal((await call(workspace, 'b')).data.wallets.length, 0);
  const logo = await sharp({
    create: { width: 32, height: 32, channels: 3, background: '#08765a' },
  })
    .png()
    .toBuffer();
  const bankProvider = {
    type: 'provider',
    code: 'integration-bank',
    kind: 'bank',
    en: 'Integration bank',
    bn: 'ব্যাংক',
    active: true,
  };
  const catalog = await call(admin, 'operator', {
    ...bankProvider,
    logo: 'data:image/png;base64,' + logo.toString('base64'),
  });
  assert.equal(catalog.status, 200);
  const bankDirectory = (await call(workspace, 'b')).data.providers;
  const bank = bankDirectory.find((x: Json) => x.code === 'integration-bank');
  const bkash = bankDirectory.find((x: Json) => x.code === 'bkash');
  const nagad = bankDirectory.find((x: Json) => x.code === 'nagad');
  assert.equal(
    (await sharp(Buffer.from(bank.logo, 'base64')).metadata()).format,
    'webp',
  );
  const bankWallet = {
    ...create('0'),
    provider: bank.id,
    name: 'Joint bank account',
  };
  const firstBank = await call(ledger, 'b', {
    ...bankWallet,
    cardLastFour: '০১২৩',
  });
  const secondBank = await call(ledger, 'b', {
    ...bankWallet,
    name: 'Personal bank account',
  });
  assert.equal(firstBank.status, 200, JSON.stringify(firstBank.data));
  assert.equal(secondBank.status, 200, JSON.stringify(secondBank.data));
  assert.notEqual(firstBank.data.wallet, secondBank.data.wallet);
  assert.equal(
    (await call(ledger, 'b', { ...bankWallet, cardLastFour: '0123456789' }))
      .status,
    422,
  );
  assert.equal(
    (await call(ledger, 'b', { ...bankWallet, mobileNumber: '01700001234' }))
      .status,
    422,
  );
  assert.equal(
    (await call(ledger, 'b', { ...create('0'), provider: bkash.id })).data.error
      .code,
    'BKASH_NUMBER_REQUIRED',
  );
  const mobileWallet = await call(ledger, 'b', {
    ...create('0'),
    provider: bkash.id,
    name: 'Personal bKash',
    mobileNumber: '+৮৮০ ১৭০০-০০১২৩৪',
  });
  assert.equal(mobileWallet.status, 200, JSON.stringify(mobileWallet.data));
  assert.equal(
    (await call(ledger, 'b', { ...create('0'), provider: nagad.id })).status,
    200,
  );
  const savedWallets = (await call(workspace, 'b')).data.wallets;
  assert.equal(
    savedWallets.find((x: Json) => x.id === firstBank.data.wallet)
      .card_last_four,
    '0123',
  );
  assert.equal(
    savedWallets.find((x: Json) => x.id === secondBank.data.wallet)
      .card_last_four,
    null,
  );
  assert.equal(
    savedWallets.find((x: Json) => x.id === mobileWallet.data.wallet)
      .mobile_number,
    '01700001234',
  );
  const editBank = {
    type: 'walletDetails',
    id: firstBank.data.wallet,
    name: 'New bank name',
  };
  assert.equal((await call(workspace, 'a', editBank)).status, 404);
  assert.equal((await call(workspace, 'b', editBank)).status, 200);
  const edited = (await call(workspace, 'b')).data.wallets.find(
    (x: Json) => x.id === firstBank.data.wallet,
  );
  assert.equal(edited.name, editBank.name);
  assert.equal(edited.card_last_four, null);
  assert.equal(
    (
      await setup.query(
        "select has_table_privilege('takaflow_operator','public.wallet_details','SELECT') as allowed",
      )
    ).rows[0].allowed,
    false,
  );
  const code = {
    type: 'code',
    code: 'TEST-PRO-ACCESS',
    expiry: new Date(Date.now() + 86400000).toISOString(),
    days: 30,
    cap: 1,
    reason: 'Integration test',
  };
  assert.equal((await call(admin, 'operator', code)).status, 200);
  const redemption = await Promise.all(
    ['a', 'b'].map((token) =>
      call('/api/v1/redeem', token, { code: code.code }),
    ),
  );
  assert.deepEqual(redemption.map((x) => x.status).sort(), [200, 422]);
  const plan = await call(admin, 'operator', {
    type: 'plan',
    plan: 'pro',
    version: 1,
    price: '19900',
    published: true,
    ai: true,
    walletCap: null,
    reason: 'Publish test checkout',
  });
  assert.equal(plan.status, 200, JSON.stringify(plan.data));
  Object.assign(process.env, {
    SSLCOMMERZ_STORE_ID: 'fixture',
    SSLCOMMERZ_STORE_PASSWORD: 'fixture',
    SSLCOMMERZ_MODE: 'sandbox',
    PUBLIC_APP_URL: 'https://takaflow.example.test',
    PUBLIC_API_URL: 'https://takaflow.example.test',
  });
  const originalFetch = globalThis.fetch;
  let reference = '';
  let amount = '200.00';
  let risk = '0';
  let initiations = 0;
  try {
    globalThis.fetch = async (input, options) => {
      const url = new URL(String(input));
      assert.equal(url.host, 'sandbox.sslcommerz.com');
      if (url.pathname.includes('gwprocess')) {
        initiations++;
        const body = options?.body as URLSearchParams;
        reference = body.get('tran_id')!;
        assert.match(reference, /^[a-f0-9]{30}$/);
        assert.equal(body.get('total_amount'), '199.00');
        return Response.json({
          status: 'SUCCESS',
          GatewayPageURL: 'https://sandbox.sslcommerz.com/checkout/fixture',
        });
      }
      return Response.json({
        status: 'VALIDATED',
        tran_id: reference,
        val_id: 'payment-reference',
        currency: 'BDT',
        currency_type: 'BDT',
        amount,
        currency_amount: amount,
        risk_level: risk,
      });
    };
    const id = randomUUID(),
      buyer = {
        name: 'Customer',
        phone: '01712345678',
        address: 'Test address',
        city: 'Dhaka',
      };
    assert.equal((await call('/api/v1/checkout', 'b', buyer, id)).status, 200);
    assert.equal((await call('/api/v1/checkout', 'b', buyer, id)).status, 200);
    assert.equal(initiations, 1);
    const ipn = () =>
      app.request('/billing/sslcommerz/ipn', {
        method: 'POST',
        body: new URLSearchParams({ val_id: 'payment-reference' }),
      });
    assert.equal((await ipn()).status, 422);
    amount = '199.00';
    risk = '1';
    assert.equal((await ipn()).status, 422);
    risk = '0';
    assert.equal((await ipn()).status, 200);
    const bills = (await call('/api/v1/bills', 'b')).data as unknown as {
      status: string;
      expires_at: string;
    }[];
    assert.equal(bills[0]?.status, 'paid');
    assert.equal((await ipn()).status, 200);
    assert.deepEqual((await call('/api/v1/bills', 'b')).data, bills);
    assert.equal(
      ((await call('/api/v1/bills', 'a')).data as unknown[]).length,
      0,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.equal((await call(ledger, 'b', create('125000'))).status, 200);
  assert.equal(
    (await call(workspace, 'b', { type: 'deletionRequest', confirm: true }))
      .status,
    200,
  );
  const inspect = {
    type: 'inspect',
    id: a,
    reason: 'Integration test',
  };
  assert.equal(
    (await call(admin, 'operator-stale', inspect)).data.error.code,
    'STEP_UP_REQUIRED',
  );
  const localInspection = await call(admin, 'a', inspect, undefined, localApp);
  assert.equal(localInspection.status, 200);
  assert.equal(localInspection.data.wallets.length, 2);
  const subject = await call(admin, 'operator', inspect);
  assert.equal(subject.status, 200);
  assert.equal(subject.data.wallets.length, 2);
  assert.equal(
    (
      await call(admin, 'operator', {
        type: 'suspend',
        id: b,
        suspended: true,
        reason: 'Integration test',
      })
    ).status,
    200,
  );
  assert.equal((await call(workspace, 'b')).status, 403);
  const hidden = await pool.query(
    "select has_function_privilege('takaflow_operator','public.takaflow_erase_account(uuid)','EXECUTE') allowed",
  );
  assert.equal(hidden.rows[0].allowed, false);
  assert.equal(
    (await setup.query('select public.takaflow_erase_account($1) erased', [a]))
      .rows[0].erased,
    false,
  );
  assert.equal(
    (await setup.query('select public.takaflow_erase_account($1) erased', [b]))
      .rows[0].erased,
    true,
  );
  assert.equal(
    (await setup.query('select public.takaflow_erase_account($1) erased', [b]))
      .rows[0].erased,
    true,
  );
  assert.equal(
    (await setup.query('select 1 from auth.users where id=$1', [b])).rowCount,
    0,
  );
  assert.equal(
    (
      await setup.query(
        'select 1 from public.wallet_details where user_id=$1',
        [b],
      )
    ).rowCount,
    0,
  );
  assert.equal(
    (
      await setup.query(
        "select 1 from control.billing_orders where status='paid' and user_id is null",
      )
    ).rowCount,
    1,
  );
  console.log(
    'PASS: PostgreSQL-backed API authorization, atomic entries, concurrent retry, reversal, loan limits, operator catalog, promotion cap, payment validation, suspension and privacy erasure.',
  );
} finally {
  await pool.end();
  await setup.end();
}

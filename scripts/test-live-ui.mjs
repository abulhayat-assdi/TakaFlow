import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const origin = 'http://127.0.0.1:5180';
const server = spawn(
  process.execPath,
  [
    'node_modules/vite/bin/vite.js',
    'apps/web',
    '--host',
    '127.0.0.1',
    '--port',
    '5180',
    '--strictPort',
  ],
  {
    stdio: 'ignore',
    env: {
      ...process.env,
      VITE_APP_MODE: 'live',
      VITE_SUPABASE_URL: 'https://auth.example.test',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'fixture-key',
      VITE_API_BASE_URL: '',
    },
  },
);
let browser;
const id = '9710b705-825c-4d81-9b6d-2c7c75baa001';
const provider = '9710b705-825c-4d81-9b6d-2c7c75baa002';
const category = '9710b705-825c-4d81-9b6d-2c7c75baa003';
const wallet = '9710b705-825c-4d81-9b6d-2c7c75baa004';
const user = {
  id,
  email: 'customer@example.test',
  user_metadata: {},
  app_metadata: {},
  aud: 'authenticated',
  created_at: '2026-11-27T00:00:00Z',
};
const now = Math.floor(Date.now() / 1000);
const token =
  [
    { alg: 'HS256', typ: 'JWT' },
    {
      sub: id,
      aal: 'aal2',
      amr: [{ method: 'totp', timestamp: now }],
      exp: now + 3600,
    },
  ]
    .map((x) => Buffer.from(JSON.stringify(x)).toString('base64url'))
    .join('.') + '.fixture';
const session = {
  access_token: token,
  refresh_token: 'fixture-refresh-token',
  expires_in: 3600,
  expires_at: now + 3600,
  token_type: 'bearer',
  user,
};
try {
  let ready = false;
  for (let n = 0; n < 100; n++) {
    try {
      if ((await fetch(origin)).ok) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert(ready);
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
    args: ['--no-sandbox'],
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  let lastEntry;
  let signedIn = false;
  const wallets = [];
  const transactions = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('https://auth.example.test/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/token')) {
      signedIn = true;
      return route.fulfill({ json: session });
    }
    return route.fulfill({ json: { user } });
  });
  await page.route(origin + '/api/**', (route) => {
    assert(signedIn);
    assert.equal(route.request().headers().authorization, 'Bearer ' + token);
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/admin/v1/workspace')
      return route.fulfill({
        json: {
          role: 'owner',
          users: [
            {
              ...user,
              display_name: 'Ayesha',
              contact_email: user.email,
              email_verified: true,
            },
          ],
          categories: [],
          providers: [],
          plans: [],
          codes: [],
          grants: [],
          cases: [],
          audit: [],
          bills: [],
        },
      });
    if (path === '/api/v1/ledger') {
      const data = route.request().postDataJSON();
      assert.match(
        route.request().headers()['idempotency-key'],
        /^[a-f0-9-]{36}$/,
      );
      if (data.type === 'wallet')
        wallets.push({
          id: wallet,
          name: data.name,
          balance: data.opening,
          provider_id: provider,
          archived: false,
        });
      if (data.type === 'entries') {
        lastEntry = data.items[0];
        transactions.push({
          id: crypto.randomUUID(),
          intent: lastEntry.intent,
          date: lastEntry.date,
          note: lastEntry.note,
          amount: '-' + lastEntry.amount,
        });
      }
      return route.fulfill({ json: { ids: [] } });
    }
    assert.equal(path, '/api/v1/workspace');
    return route.fulfill({
      json: {
        decimals: true,
        profile: {
          display_name: 'Ayesha',
          locale: 'en',
          contact_email: user.email,
        },
        wallets,
        transactions,
        categories: [{ id: category, kind: 'expense', name: 'Food' }],
        sources: [],
        debts: [],
        budgets: [],
        goals: [],
        recurring: [],
        cases: [],
        providers: [{ id: provider, name_en: 'Cash', name_bn: 'নগদ' }],
        monthly: { income: '0', expense: transactions.length ? '25050' : '0' },
      },
    });
  });
  await page.goto(origin);
  await page.getByRole('textbox', { name: 'Email' }).fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill('fixture-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: 'Add a wallet', exact: true }).click();
  await page.getByLabel('Your wallet name').fill('Cash home');
  await page.getByLabel('Opening balance (BDT)').fill('১০০০');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('Cash home', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Manual entry', exact: true }).click();
  await page.locator('select[name=wallet]').selectOption(wallet);
  await page.locator('select[name=category]').selectOption(category);
  await page.getByLabel('Amount (BDT)').fill('২৫০.৫০');
  await page.getByLabel('Note', { exact: true }).fill('Lunch');
  await page.context().setOffline(true);
  await page.getByRole('button', { name: 'Keep draft on this device' }).click();
  await page
    .getByText('Draft saved on this device.', { exact: false })
    .waitFor();
  await page.getByLabel('Amount (BDT)').fill('999');
  await page.getByRole('button', { name: 'Restore local draft' }).click();
  assert.equal(await page.getByLabel('Amount (BDT)').inputValue(), '২৫০.৫০');
  assert.equal(transactions.length, 0);
  await page.context().setOffline(false);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('Saved.', { exact: true }).waitFor();
  assert.equal(lastEntry.amount, '25050');
  await page.getByRole('button', { name: 'বাংলা', exact: true }).click();
  await page.getByRole('button', { name: 'লেনদেন', exact: true }).click();
  await page.getByText('Lunch', { exact: false }).waitFor();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    assert(
      await page.evaluate(() => {
        const nav = document.querySelector('.live-nav');
        return (
          document.documentElement.scrollWidth <= innerWidth &&
          nav &&
          nav.scrollWidth <= nav.clientWidth
        );
      }),
      `Customer layout clips navigation at ${width}px`,
    );
  }
  await page.goto(origin + '/admin');
  await page
    .getByRole('heading', { name: 'সুপার অ্যাডমিন', exact: true })
    .waitFor();
  await page.getByText(user.email, { exact: false }).waitFor();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `Admin layout overflows at ${width}px`,
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    'PASS: authenticated live UI, wallet creation, Bengali amount, offline draft and ledger history, locale and operator entry.',
  );
} finally {
  await browser?.close();
  server.kill('SIGTERM');
}

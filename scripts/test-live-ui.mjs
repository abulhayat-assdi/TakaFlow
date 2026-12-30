import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import sharp from 'sharp';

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
const bank = '9710b705-825c-4d81-9b6d-2c7c75baa005';
const logo = sharp({
  create: { width: 24, height: 24, channels: 3, background: '#21718b' },
});
const png = await logo.clone().png().toBuffer();
const webp = await logo.webp().toBuffer();
const providers = [
  {
    id: provider,
    code: 'cash',
    name_en: 'Cash',
    name_bn: 'নগদ',
    kind: 'cash',
    active: true,
  },
  {
    id: '9710b705-825c-4d81-9b6d-2c7c75baa006',
    code: 'bkash',
    name_en: 'bKash',
    name_bn: 'বিকাশ',
    kind: 'mobile',
    active: true,
  },
  {
    id: '9710b705-825c-4d81-9b6d-2c7c75baa007',
    code: 'nagad',
    name_en: 'Nagad',
    name_bn: 'নগদ',
    kind: 'mobile',
    active: true,
  },
  {
    id: bank,
    code: 'first-bank',
    name_en: 'First Bank',
    name_bn: 'প্রথম ব্যাংক',
    kind: 'bank',
    active: true,
  },
];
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
  await page.addInitScript(() => {
    window.SpeechRecognition = class {
      start() {
        queueMicrotask(() => {
          this.onresult({ results: [[{ transcript: 'I spent 50 taka' }]] });
          this.onend();
        });
      }
      abort() {
        this.onend?.();
      }
    };
  });
  const canWebp = await page.evaluate(() =>
    document
      .createElement('canvas')
      .toDataURL('image/webp')
      .startsWith('data:image/webp'),
  );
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
    if (path === '/api/admin/v1/workspace') {
      if (route.request().method() === 'POST') {
        const data = route.request().postDataJSON();
        assert.equal(data.kind, 'bank');
        // The browser shrinks the upload to a WebP of at most 128 pixels.
        // (Browsers without a WebP encoder send the original file instead.)
        assert.match(
          data.logo,
          canWebp ? /^data:image\/webp;base64,/ : /^data:image\/png;base64,/,
        );
        assert(Buffer.from(data.logo.split(',')[1], 'base64').length <= 25600);
        providers.push({
          id: crypto.randomUUID(),
          code: data.code,
          name_en: data.en,
          name_bn: data.bn,
          kind: data.kind,
          active: data.active,
          version: 1,
          logo: webp.toString('base64'),
        });
        return route.fulfill({ json: { ok: true } });
      }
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
          providers,
          plans: [],
          codes: [],
          grants: [],
          cases: [],
          audit: [],
          bills: [],
        },
      });
    }
    if (path === '/api/v1/smart') {
      assert.equal(route.request().postDataJSON().text, 'I spent 50 taka');
      return route.fulfill({
        json: {
          date: '2026-12-30',
          items: [{ note: 'spent', amount: '5000', intent: 'expense' }],
        },
      });
    }
    if (path === '/api/v1/ledger') {
      const data = route.request().postDataJSON();
      assert.match(
        route.request().headers()['idempotency-key'],
        /^[a-f0-9-]{36}$/,
      );
      if (data.type === 'wallet')
        wallets.push({
          id: wallets.length ? crypto.randomUUID() : wallet,
          name: data.name,
          balance: data.opening,
          provider_id: data.provider,
          archived: false,
          mobile_number: data.mobileNumber ?? null,
          card_last_four:
            data.cardLastFour?.replace(/[০-৯]/g, (digit) =>
              String('০১২৩৪৫৬৭৮৯'.indexOf(digit)),
            ) ?? null,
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
        providers,
        monthly: { income: '0', expense: transactions.length ? '25050' : '0' },
        monthlyBreakdown: transactions.length
          ? [{ id: category, name: 'Food', name_bn: 'খাবার', total: '25050' }]
          : [],
      },
    });
  });
  await page.goto(origin + '/privacy');
  await page
    .getByRole('heading', { name: 'Privacy & data', exact: true })
    .waitFor();
  await page.getByRole('button', { name: 'বাংলা', exact: true }).click();
  await page
    .getByRole('heading', { name: 'গোপনীয়তা ও তথ্য', exact: true })
    .waitFor();
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await page.goto(origin);
  await page.getByRole('textbox', { name: 'Email' }).fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill('fixture-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  const bottom = page.locator('.live-mobile-nav');
  await page.getByRole('heading', { name: /Ayesha/ }).waitFor();
  await page.setViewportSize({ width: 358, height: 624 });
  assert.deepEqual(await bottom.getByRole('button').allTextContents(), [
    'Home',
    'Ledger',
    'Speak',
    'Reports',
    'Wallets',
  ]);
  assert(await page.locator('.live-nav').isHidden());
  await page.getByRole('button', { name: 'Hide balance' }).click();
  await page.getByRole('button', { name: 'Show balance' }).click();
  await bottom.getByRole('button', { name: 'Speak' }).click();
  await page
    .getByRole('heading', { name: 'Check before saving', exact: true })
    .waitFor();
  assert.equal(
    await page.locator('.tf-review-item input[inputmode=decimal]').inputValue(),
    '50',
  );
  assert(
    await page.getByRole('button', { name: /^Save to ledger/ }).isDisabled(),
    'An entry without a wallet must not be saved',
  );
  await bottom.getByRole('button', { name: 'Home', exact: true }).click();
  await page.getByRole('button', { name: 'Add wallet', exact: true }).click();
  await page.getByLabel('Your wallet name').fill('Cash home');
  await page.getByLabel('Opening balance (BDT)').fill('১০০০');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('Cash home', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'More', exact: true }).click();
  const more = page.getByRole('dialog', { name: 'More' });
  await more.getByRole('button', { name: /^Budget/ }).waitFor();
  await more.getByRole('button', { name: 'Sign out', exact: true }).waitFor();
  await more.getByRole('button', { name: 'Manual entry', exact: true }).click();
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
  await bottom.getByRole('button', { name: 'Home', exact: true }).click();
  const chart = page.getByRole('region', { name: 'This month’s spending' });
  await chart.getByText('100%', { exact: true }).waitFor();
  // Scrolled to the end, the last section must clear the tab bar.
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  assert(
    await page.evaluate(
      () =>
        document.querySelector('.customer-spending').getBoundingClientRect()
          .bottom <=
        document.querySelector('.live-mobile-nav').getBoundingClientRect().top,
    ),
  );
  await page.getByRole('button', { name: 'বাংলা', exact: true }).click();
  await bottom.getByRole('button', { name: 'খাতা', exact: true }).click();
  await page.getByText('Lunch', { exact: false }).waitFor();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    assert(
      await page.evaluate(() => {
        const nav = document.querySelector(
          innerWidth < 768 ? '.live-mobile-nav' : '.live-nav',
        );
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
  await page.getByRole('button', { name: 'English', exact: true }).click();
  const providerNav = page.getByRole('button', {
    name: 'Wallet providers',
    exact: true,
  });
  const idleStyle = await providerNav.evaluate(
    (button) => getComputedStyle(button).backgroundColor,
  );
  await providerNav.hover();
  await page.waitForFunction((idle) => {
    const hovered = document.querySelector('.live-admin-nav button:hover');
    return hovered && getComputedStyle(hovered).backgroundColor !== idle;
  }, idleStyle);
  await providerNav.click();
  assert.equal(await providerNav.getAttribute('aria-pressed'), 'true');
  const form = page
    .locator('form')
    .filter({ has: page.getByRole('heading', { name: 'Add provider' }) });
  await form.getByLabel('Code', { exact: true }).fill('second-bank');
  await form.getByLabel('English name').fill('Second Bank');
  await form.getByLabel('Bengali name').fill('দ্বিতীয় ব্যাংক');
  await form.getByLabel('Type').selectOption('bank');
  await form
    .getByLabel('Provider logo')
    .setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: png });
  await form.locator('img').waitFor();
  await form.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('heading', { name: 'Second Bank' }).waitFor();
  await page.getByRole('button', { name: 'Bank', exact: true }).click();
  assert.equal(
    await page.getByRole('heading', { name: 'Cash', exact: true }).count(),
    0,
  );
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `Provider editor overflows at ${width}px`,
    );
  }
  await page.goto(origin);
  await page.getByRole('button', { name: 'Wallets', exact: true }).click();
  await page.getByRole('button', { name: 'Bank', exact: true }).click();
  const bankSearch = page.getByLabel('Search providers');
  await bankSearch.fill('Second');
  assert.equal(
    await page.getByRole('radio', { name: 'First Bank' }).count(),
    0,
  );
  await page.getByRole('radio', { name: 'Second Bank' }).check();
  assert.equal(
    await page
      .locator('.provider-choice:has(input:checked) img')
      .evaluate((image) => image.decode().then(() => image.naturalWidth)),
    24,
  );
  await page.getByLabel('Your wallet name').fill('Personal bank');
  await page.getByLabel('Card’s last 4 digits (optional)').fill('০১২৩');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('•••• 0123', { exact: true }).waitFor();
  await page.getByLabel('Your wallet name').fill('Joint bank');
  await page.getByLabel('Card’s last 4 digits (optional)').fill('');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('Joint bank', { exact: true }).waitFor();
  await page
    .getByRole('button', { name: 'Mobile wallet', exact: true })
    .click();
  await page.getByRole('radio', { name: 'bKash' }).check();
  await page.getByLabel('Your wallet name').fill('Personal bKash');
  const bkash = page.getByLabel('bKash number');
  assert(await bkash.evaluate((input) => input.required));
  await bkash.fill('01700004321');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('•••• 4321', { exact: true }).waitFor();
  await page.getByRole('radio', { name: 'Nagad' }).check();
  const nagad = page.getByLabel('Nagad number (optional)');
  assert.equal(await nagad.inputValue(), '');
  assert.equal(await nagad.evaluate((input) => input.required), false);
  await page.getByLabel('Your wallet name').fill('Personal Nagad');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('Personal Nagad', { exact: true }).waitFor();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `Wallet editor overflows at ${width}px`,
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    'PASS: bilingual customer and admin UI, responsive navigation, wallet entry, offline drafts, provider logo upload and selection, and two accounts at the same bank.',
  );
} finally {
  await browser?.close();
  server.kill('SIGTERM');
}

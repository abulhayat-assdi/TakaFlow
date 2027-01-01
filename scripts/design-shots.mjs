// Takes screenshots of every customer screen with sample data (full) and a new
// account (empty), on a phone and a desktop. API calls are answered here, so no
// database or auth server is needed. Usage: node scripts/design-shots.mjs OUTDIR [label]
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const out = process.argv[2] || '/tmp/shots';
const only = process.argv[3] || '';
// THEME=dark takes the same pictures in dark mode.
const theme = process.env.THEME || 'light';
const { parseSmart } = await import('../apps/api/src/smart.ts').catch(() => ({ parseSmart: null }));
mkdirSync(out, { recursive: true });
const port = 5191;
const origin = 'http://127.0.0.1:' + port;
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'apps/web', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
  stdio: 'ignore',
  env: { ...process.env, VITE_APP_MODE: 'live', VITE_SUPABASE_URL: 'https://auth.example.test', VITE_SUPABASE_PUBLISHABLE_KEY: 'fixture-key', VITE_API_BASE_URL: '' },
});
const uid = (n) => '9710b705-825c-4d81-9b6d-2c7c75ba' + String(n).padStart(4, '0');
const user = { id: uid(1), email: 'hayat@example.test', user_metadata: {}, app_metadata: {}, aud: 'authenticated', created_at: '2026-11-27T00:00:00Z' };
const now = Math.floor(Date.now() / 1000);
const token = [{ alg: 'HS256', typ: 'JWT' }, { sub: user.id, aal: 'aal2', amr: [{ method: 'password', timestamp: now }], exp: now + 3600 }]
  .map((x) => Buffer.from(JSON.stringify(x)).toString('base64url')).join('.') + '.fixture';
const session = { access_token: token, refresh_token: 'r', expires_in: 3600, expires_at: now + 3600, token_type: 'bearer', user };

const providers = [
  ['cash', 'Cash', 'নগদ টাকা', 'cash'], ['bkash', 'bKash', 'বিকাশ', 'mobile'], ['nagad', 'Nagad', 'নগদ', 'mobile'],
  ['rocket', 'Rocket', 'রকেট', 'mobile'], ['dbbl', 'Dutch-Bangla Bank', 'ডাচ-বাংলা ব্যাংক', 'bank'], ['city', 'City Bank', 'সিটি ব্যাংক', 'bank'],
].map(([code, en, bn, kind], i) => ({ id: uid(100 + i), code, name_en: en, name_bn: bn, kind, active: true, version: 1 }));
const cats = [
  ['Food', 'খাবার', 'expense'], ['Transport', 'যাতায়াত', 'expense'], ['Bills', 'বিল', 'expense'], ['Rent', 'বাসা ভাড়া', 'expense'],
  ['Shopping', 'কেনাকাটা', 'expense'], ['Health', 'চিকিৎসা', 'expense'], ['Salary', 'বেতন', 'income'], ['Business', 'ব্যবসা', 'income'],
].map(([en, bn, kind], i) => ({ id: uid(200 + i), name: en, name_en: en, name_bn: bn, kind }));
const d = (n) => { const x = new Date(Date.now() + 6 * 3600e3 - n * 86400e3); return x.toISOString().slice(0, 10); };
const tx = [
  [0, 'expense', 'নাস্তা', 15000], [0, 'expense', 'রিকশা ভাড়া', 6000], [0, 'expense', 'কাঁচাবাজার', 89000], [0, 'expense', 'বিদ্যুৎ বিল', 120000],
  [1, 'income', 'ফ্রিল্যান্স পেমেন্ট', 1500000], [1, 'expense', 'দুপুরের খাবার', 22000], [1, 'transfer', 'বিকাশে টাকা পাঠানো', 500000],
  [2, 'expense', 'ইন্টারনেট বিল', 100000], [2, 'expense', 'ওষুধ', 45000], [3, 'expense', 'বাসা ভাড়া', 1200000], [4, 'income', 'বেতন', 4000000],
  [5, 'expense', 'কাপড় কেনা', 240000], [6, 'expense', 'উবার', 35000],
].map(([n, intent, note, paisa], i) => ({ id: uid(300 + i), intent, date: d(n), note, amount: (intent === 'income' ? '' : '-') + paisa, reverses_id: null }));
const full = {
  decimals: false,
  profile: { display_name: 'আবুল হায়াত', locale: 'bn', contact_email: user.email, deletion_requested_at: null },
  wallets: [
    { id: uid(400), name: 'হাতের টাকা', balance: '1250000', archived: false, provider_id: providers[0].id, type: 'cash', card_last_four: null, mobile_number: null },
    { id: uid(401), name: 'বিকাশ', balance: '825000', archived: false, provider_id: providers[1].id, type: 'mobile', card_last_four: null, mobile_number: '01711000000', opening: '500000', opening_date: '2026-12-01' },
    { id: uid(402), name: 'নগদ', balance: '310000', archived: false, provider_id: providers[2].id, type: 'mobile', card_last_four: null, mobile_number: '01811000000' },
    { id: uid(403), name: 'ডাচ-বাংলা', balance: '2200000', archived: false, provider_id: providers[4].id, type: 'bank', card_last_four: '4821', mobile_number: null },
  ],
  categories: cats, providers, sources: [], transactions: tx,
  debts: [{ id: uid(500), name: 'করিম ভাই', kind: 'lent', balance: '500000' }, { id: uid(501), name: 'রহিম', kind: 'borrowed', balance: '200000' }],
  budgets: [
    { id: uid(600), category_id: cats[0].id, month: d(0).slice(0, 7) + '-01', limit_paisa: '1000000', spent: '984000' },
    { id: uid(601), category_id: cats[1].id, month: d(0).slice(0, 7) + '-01', limit_paisa: '250000', spent: '282000' },
    { id: uid(602), category_id: cats[2].id, month: d(0).slice(0, 7) + '-01', limit_paisa: '400000', spent: '304000' },
  ],
  goals: [{ id: uid(700), name: 'ঈদের কেনাকাটা', target_paisa: '3000000', allocated_paisa: '1800000' }, { id: uid(701), name: 'জরুরি তহবিল', target_paisa: '10000000', allocated_paisa: '2500000' }],
  recurring: [
    { id: uid(800), label: 'বাসা ভাড়া', next_date: d(-1), cadence: 'monthly', active: true, draft: { amount: '1200000', intent: 'expense' } },
    { id: uid(801), label: 'ইন্টারনেট বিল', next_date: d(-5), cadence: 'monthly', active: true, draft: { amount: '100000', intent: 'expense' } },
  ],
  cases: [],
  monthly: { income: '5500000', expense: '3010000' },
  monthlyBreakdown: [
    { id: cats[3].id, name: 'Rent', name_en: 'Rent', name_bn: 'বাসা ভাড়া', total: '1200000' },
    { id: cats[0].id, name: 'Food', name_en: 'Food', name_bn: 'খাবার', total: '984000' },
    { id: cats[2].id, name: 'Bills', name_en: 'Bills', name_bn: 'বিল', total: '304000' },
    { id: cats[1].id, name: 'Transport', name_en: 'Transport', name_bn: 'যাতায়াত', total: '282000' },
    { id: cats[4].id, name: 'Shopping', name_en: 'Shopping', name_bn: 'কেনাকাটা', total: '240000' },
  ],
};
const empty = { ...full, profile: { ...full.profile, display_name: 'Abul Hayat', locale: 'en' }, wallets: [], transactions: [], debts: [], budgets: [], goals: [], recurring: [], monthly: { income: '0', expense: '0' }, monthlyBreakdown: [] };

async function shotListen(page, path) {
  if (await page.locator('.tf-listen').count()) {
    await page.screenshot({ path });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    if (await page.locator('.tf-listen').count()) await page.locator('.tf-listen button').last().click({ force: true });
    await page.waitForTimeout(300);
  }
}
async function shoot(browser, data, name, viewport) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: viewport.width < 600 ? 2 : 1 });
  page.on('pageerror', (e) => console.error(name, 'pageerror', e.message));
  await page.addInitScript((s) => {
    localStorage.setItem('takaflow.locale', s.locale);
    localStorage.setItem('takaflow.theme', s.theme);
  }, { locale: data.profile.locale, theme });
  await page.route('https://auth.example.test/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({ json: path.endsWith('/token') ? session : { user } });
  });
  await page.route(origin + '/api/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/v1/smart' && parseSmart) {
      const body = route.request().postDataJSON() ?? {};
      return route.fulfill({ json: { items: parseSmart(String(body.text ?? '')), date: new Date().toISOString().slice(0, 10) } });
    }
    const json = {
      '/api/v1/workspace': data, '/api/v1/transactions': data.transactions, '/api/v1/breakdown': data.monthlyBreakdown,
      '/api/v1/report': data.monthly, '/api/v1/access': { expires_at: null, checkout: true, price: '19900' }, '/api/v1/bills': [],
    }[path];
    return route.fulfill({ json: json ?? {} });
  });
  await page.goto(origin);
  await page.getByRole('textbox', { name: /Email|ইমেইল/ }).fill(user.email);
  await page.locator('input[type=password]').first().fill('fixture-password');
  await page.locator('.auth-submit').first().click();
  await page.waitForTimeout(1500);
  const desktop = viewport.width >= 900;
  // On a phone the fixed tab bar would float in the middle of a full-page
  // picture, so the full-page shots hide it and one screen-sized shot keeps it.
  const style = desktop ? undefined : '.live-mobile-nav{display:none!important}';
  const shot = (file) => page.screenshot({ path: `${out}/${name}-${file}.png`, fullPage: true, style });
  if (!desktop) await page.screenshot({ path: `${out}/${name}-00-home-screen.png` });
  await shot('00-home');
  if (!desktop) {
    await page.locator('.tf-more-button').click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${out}/${name}-00-menu.png` });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }
  const tabs = await page.locator('.live-nav button').count();
  for (let i = 1; i < tabs; i++) {
    const b = page.locator('.live-nav button').nth(i);
    const label = ((await b.textContent()) || 'tab' + i).trim().replace(/\s+/g, '-').toLowerCase();
    if (/sign|লগ/.test(label)) continue;
    await b.evaluate((el) => el.click());
    await page.waitForTimeout(600);
    await shotListen(page, `${out}/${name}-${String(i).padStart(2, '0')}-listening.png`);
    await page.evaluate(() => { window.scrollTo(0, 0); (document.activeElement)?.blur?.(); });
    await shot(`${String(i).padStart(2, '0')}-${label}`);
    const gear = page.locator('.tf-wallets .wallet-card-actions button').nth(1);
    if (await gear.count()) {
      await gear.click();
      await page.waitForTimeout(500);
      await page.evaluate(() => { window.scrollTo(0, 0); document.activeElement?.blur?.(); });
      await shot(`${String(i).padStart(2, '0')}-wallet-settings`);
    }
    const tip = page.locator('.tf-voice-tips button').nth(1);
    if (await tip.count()) {
      await tip.click();
      await page.waitForTimeout(700);
      await shot(`${String(i).padStart(2, '0')}-review`);
    }
  }
  await page.close();
}
try {
  for (let n = 0; n < 150; n++) { try { if ((await fetch(origin)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/tmp/chromium', args: ['--no-sandbox', '--no-zygote', '--disable-gpu'] });
  for (const [data, label] of [[full, 'full'], [empty, 'empty']]) {
    if (only && only !== label) continue;
    if (!process.env.PHONE_WIDTH) await shoot(browser, data, `${theme === "dark" ? "dark-" : ""}${label}-desktop`, { width: 1440, height: 900 });
    await shoot(browser, data, `${theme === "dark" ? "dark-" : ""}${label}-phone`, { width: Number(process.env.PHONE_WIDTH || 390), height: 844 });
  }
  await browser.close();
} finally { server.kill(); }

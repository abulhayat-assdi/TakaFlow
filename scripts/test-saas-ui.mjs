import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const output = process.env.TAKAFLOW_UI_EVIDENCE_DIR ?? 'docs/evidence/saas';
await mkdir(output, { recursive: true });
const server = spawn(
  process.execPath,
  [
    'node_modules/vite/bin/vite.js',
    'apps/web',
    '--host',
    '127.0.0.1',
    '--port',
    '5179',
    '--strictPort',
  ],
  { stdio: 'pipe' },
);
let browser;
const audits = [];
const errors = [];
let captures = 0;
const routes = [
  'overview',
  'users',
  'subscriptions',
  'plans',
  'codes',
  'providers',
  'categories',
  'support',
  'audit',
  'platform',
];
try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch('http://127.0.0.1:5179')).ok) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  assert(ready);
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox'],
  });
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(60_000);
  async function selectLocale(locale) {
    const toggle = page.getByTestId('locale-toggle');
    await toggle.waitFor();
    if ((await toggle.getAttribute('lang')) === locale) await toggle.click();
    await page.waitForFunction(
      (expected) => document.documentElement.lang === expected,
      locale,
    );
  }
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://127.0.0.1:5179/admin');
  await page.evaluate(() => {
    localStorage.clear();
  });
  await page.reload();
  for (const locale of ['en', 'bn']) {
    await selectLocale(locale);
    for (const [width, height] of [
      [390, 844],
      [768, 1024],
      [1440, 1000],
    ]) {
      await page.setViewportSize({ width, height });
      for (const route of routes) {
        await page.goto(`http://127.0.0.1:5179/admin#${route}`);
        await page.getByTestId('locale-toggle').waitFor();
        await page.evaluate(() => document.fonts.ready);
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          `${route}/${locale}/${width}: overflow`,
        );
        await page.screenshot({
          path: `${output}/admin-${route}-${locale}-${width}.png`,
          fullPage: true,
        });
        captures++;
        if (width === 1440 || route === 'overview') {
          const report = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
            .analyze();
          audits.push({
            screen: route,
            locale,
            width,
            violations: report.violations.map((v) => ({
              id: v.id,
              nodes: v.nodes.map((n) => ({
                target: n.target,
                summary: n.failureSummary,
              })),
            })),
          });
          assert.equal(
            report.violations.length,
            0,
            JSON.stringify(audits.at(-1)),
          );
        }
      }
      await page.goto('http://127.0.0.1:5179');
      for (const screen of ['manual', 'newWallet', 'categories', 'myPlan']) {
        await page.locator('.preview-banner select').selectOption(screen);
        await page.getByTestId('locale-toggle').waitFor();
        await page.evaluate(() => document.fonts.ready);
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          `customer ${screen}/${locale}/${width}: overflow`,
        );
        await page.screenshot({
          path: `${output}/customer-${screen}-${locale}-${width}.png`,
          fullPage: true,
        });
        captures++;
        if (width === 1440) {
          const report = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
            .analyze();
          audits.push({
            screen: `customer-${screen}`,
            locale,
            width,
            violations: report.violations.map((v) => ({
              id: v.id,
              nodes: v.nodes.map((n) => n.target),
            })),
          });
          assert.equal(
            report.violations.length,
            0,
            JSON.stringify(audits.at(-1)),
          );
        }
      }
      await page.goto('http://127.0.0.1:5179/admin');
    }
  }
  // Functional flows use English so selectors are deterministic.
  await page.setViewportSize({ width: 1440, height: 1000 });
  await selectLocale('en');
  await page.goto('http://127.0.0.1:5179/admin#providers');
  await page.getByRole('button', { name: 'Add provider', exact: true }).click();
  await page.getByLabel('English name', { exact: true }).fill('Example Bank');
  await page.getByLabel('Bengali name', { exact: true }).fill('নমুনা ব্যাংক');
  await page.getByLabel('Fallback initials').fill('EB');
  await page
    .getByRole('button', { name: 'Save in preview', exact: true })
    .click();
  assert.equal(
    await page
      .locator('.catalog-card h2')
      .filter({ hasText: 'Example Bank' })
      .count(),
    1,
  );
  await page.goto('http://127.0.0.1:5179');
  await page.locator('.preview-banner select').selectOption('newWallet');
  await page.getByRole('button', { name: 'Example Bank', exact: true }).click();
  await page.getByLabel('Your wallet name').fill('My example account');
  await page.getByLabel('Opening balance (BDT)').fill('৫০০');
  await page
    .getByRole('button', { name: 'Add to preview', exact: true })
    .click();
  await page.locator('.preview-banner select').selectOption('wallets');
  assert.equal(
    await page.getByText('My example account', { exact: true }).count(),
    1,
  );
  await page.goto('http://127.0.0.1:5179/admin#categories');
  await page.getByRole('button', { name: 'Add category', exact: true }).click();
  await page.getByLabel('English name', { exact: true }).fill('Learning');
  await page.getByLabel('Bengali name', { exact: true }).fill('শেখা');
  await page
    .getByRole('button', { name: 'Save in preview', exact: true })
    .click();
  await page.goto('http://127.0.0.1:5179');
  await page.locator('.preview-banner select').selectOption('manual');
  assert.equal(
    await page.locator('option').filter({ hasText: 'Learning' }).count(),
    1,
  );
  await page.getByRole('button', { name: 'Add category', exact: true }).click();
  await page
    .getByLabel('English name', { exact: true })
    .fill('Private tuition');
  await page.getByLabel('Bengali name', { exact: true }).fill('ব্যক্তিগত শিক্ষা');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Add category', exact: true })
    .click();
  await page.getByLabel('Amount (BDT)', { exact: true }).fill('২৫০.৫০');
  await page.getByRole('button', { name: 'Review draft', exact: true }).click();
  assert.equal(await page.getByText('৳250.50', { exact: true }).count(), 1);
  assert.equal(
    await page.getByText('Private tuition', { exact: true }).count(),
    1,
  );
  await page.getByRole('button', { name: 'Back to editing' }).click();
  await page.getByRole('button', { name: 'Income', exact: true }).click();
  assert.equal(
    await page.locator('option').filter({ hasText: 'Private tuition' }).count(),
    0,
  );
  assert.equal(
    await page.locator('option').filter({ hasText: 'Sales' }).count(),
    1,
  );
  await page
    .getByRole('button', { name: 'Add income source', exact: true })
    .click();
  await page
    .getByLabel('Employer, client or sales channel')
    .fill('My online shop');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Add income source', exact: true })
    .click();
  assert.equal(
    await page.locator('option').filter({ hasText: 'My online shop' }).count(),
    1,
  );
  await page.goto('http://127.0.0.1:5179/admin#categories');
  assert.equal(
    await page.getByText('Private tuition', { exact: true }).count(),
    0,
  );
  await page.goto('http://127.0.0.1:5179/admin#codes');
  await page
    .getByRole('button', { name: 'Create access code', exact: true })
    .click();
  await page.getByLabel('Code', { exact: true }).fill('FRIENDS-PRO');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Create access code', exact: true })
    .click();
  await page.goto('http://127.0.0.1:5179');
  await page.locator('.preview-banner select').selectOption('myPlan');
  await page.getByLabel('Code', { exact: true }).fill('FRIENDS-PRO');
  await page.getByRole('button', { name: 'Apply code', exact: true }).click();
  assert.equal(await page.locator('.customer-access h3').textContent(), 'Pro');
  await page.getByRole('button', { name: 'Apply code', exact: true }).click();
  assert.equal(
    await page.getByRole('alert').textContent(),
    'You have already used this code.',
  );
  await page.goto('http://127.0.0.1:5179/admin#users');
  await page
    .getByRole('button', { name: 'View account Ayesha Rahman', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Inspect account contents', exact: true })
    .click();
  assert.equal(
    await page.getByRole('alert').textContent(),
    'Add a reason of at least 8 characters.',
  );
  await page
    .getByLabel('Reason or support case')
    .fill('Investigate support case TF-1042');
  await page
    .getByRole('button', { name: 'Inspect account contents', exact: true })
    .click();
  assert.equal(
    await page
      .getByRole('heading', { name: 'Read-only account inspection' })
      .count(),
    1,
  );
  await page
    .getByRole('button', { name: 'Preview password reset', exact: true })
    .click();
  assert(
    (await page.getByRole('status').textContent()).includes(
      'No email was sent',
    ),
  );
  await page.screenshot({
    path: `${output}/admin-user-inspection-en-1440.png`,
    fullPage: true,
  });
  captures++;
  const dialogReport = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  assert.equal(
    dialogReport.violations.length,
    0,
    JSON.stringify(
      dialogReport.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => n.target),
      })),
    ),
  );
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('dialog').count(), 0);
  assert(
    (await page.locator(':focus').getAttribute('aria-label')).includes(
      'Ayesha',
    ),
  );
  await page.goto('http://127.0.0.1:5179/admin#audit');
  assert.equal(
    await page.getByText('Reset request previewed', { exact: true }).count(),
    1,
  );
  // State survives reload and observe mode remains off after changes.
  await page.reload();
  await page.getByText('Reset request previewed', { exact: true }).waitFor();
  assert.equal(
    await page.getByText('Reset request previewed', { exact: true }).count(),
    1,
  );
  const local = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('takaflow.saas-demo.v1')),
  );
  assert.equal(local.settings.enforcement, 'observe');
  assert.equal(
    local.codes.find((c) => c.code === 'FRIENDS-PRO').redeemedBy.length,
    1,
  );
  // Narrow viewports and touch navigation.
  for (const locale of ['en', 'bn']) {
    await selectLocale(locale);
    for (const width of [320, 1024]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of routes) {
        await page.goto(`http://127.0.0.1:5179/admin#${route}`);
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          `${route}/${locale}/${width}: overflow`,
        );
      }
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'মেনু খুলুন' }).click();
  assert(
    await page
      .locator('.admin-sidebar')
      .evaluate((el) => el.getBoundingClientRect().x >= -1),
  );
  await page.getByRole('button', { name: 'ব্যবহারকারী', exact: true }).click();
  assert.equal(await page.locator('.admin-sidebar.is-open').count(), 0);
  assert.deepEqual(errors, []);
  await writeFile(
    `${output}/checks.json`,
    JSON.stringify(
      {
        captures,
        audits,
        flows: [
          'provider publication → user picker → wallet creation',
          'global category → user expense picker',
          'private category isolation + exact Bengali decimal draft',
          'income categories and income source creation',
          'promotion creation → Pro redemption → duplicate rejection',
          'reason-required inspection + reset request preview + audit',
          'dialog Escape + focus restore',
          'reload persistence',
          'commercial limits remain observe',
          'five viewport widths in both locales',
          'mobile navigation',
        ],
      },
      null,
      2,
    ) + '\n',
  );
  console.log(
    `PASS: ${captures} screenshots, ${audits.length} accessibility audits and all SaaS interaction flows.`,
  );
} finally {
  await browser?.close();
  server.kill('SIGTERM');
}

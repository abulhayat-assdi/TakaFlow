import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const output =
  process.env.TAKAFLOW_UI_EVIDENCE_DIR ?? 'docs/evidence/screenshots';
await mkdir(output, { recursive: true });
const server = spawn(
  process.execPath,
  [
    'node_modules/vite/bin/vite.js',
    'apps/web',
    '--host',
    '127.0.0.1',
    '--port',
    '5178',
    '--strictPort',
  ],
  { stdio: 'pipe' },
);
let browser;
const errors = [];
const results = [];
try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch('http://127.0.0.1:5178')).ok) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  assert(ready, 'Preview server did not become ready');
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox'],
  });
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://127.0.0.1:5178');
  await page.getByTestId('locale-toggle').waitFor();
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  await page.keyboard.press('Tab');
  assert.equal(await page.locator(':focus').getAttribute('href'), '#main');
  await page.getByTestId('locale-toggle').click();
  assert.equal(await page.locator('html').getAttribute('lang'), 'bn');
  await page.reload();
  await page.waitForFunction(() => document.documentElement.lang === 'bn');
  assert.equal(await page.locator('html').getAttribute('lang'), 'bn');
  await page.getByTestId('locale-toggle').click();
  const screens = await page
    .locator('.preview-banner option')
    .evaluateAll((options) => options.map((o) => o.value));
  for (const locale of ['en', 'bn']) {
    if ((await page.locator('html').getAttribute('lang')) !== locale)
      await page.getByTestId('locale-toggle').click();
    for (const [width, height] of [
      [390, 844],
      [768, 1024],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height });
      for (const screen of screens) {
        await page.locator('.preview-banner select').selectOption(screen);
        await page.evaluate(() => document.fonts.ready);
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          `${screen}/${locale}/${width} overflow`,
        );
        await page.screenshot({
          path: `${output}/${screen}-${locale}-${width}.png`,
          fullPage: true,
        });
      }
      await page.locator('.preview-banner select').selectOption('overview');
      const audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze();
      results.push({
        locale,
        width,
        screens: screens.length,
        violations: audit.violations.map((v) => ({
          id: v.id,
          description: v.description,
          nodes: v.nodes.map((n) => n.target),
        })),
      });
      assert.equal(audit.violations.length, 0, JSON.stringify(results.at(-1)));
    }
    for (const width of [320, 1024]) {
      await page.setViewportSize({ width, height: 900 });
      for (const screen of screens) {
        await page.locator('.preview-banner select').selectOption(screen);
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          `${screen}/${locale}/${width} overflow`,
        );
      }
    }
  }
  // Language switching must preserve typed input.
  await page.locator('.preview-banner select').selectOption('smart');
  await page.locator('textarea').fill('আমার নাস্তা ১৫০ টাকা');
  await page.getByTestId('locale-toggle').click();
  assert.equal(
    await page.locator('textarea').inputValue(),
    'আমার নাস্তা ১৫০ টাকা',
  );
  assert.deepEqual(errors, []);
  await writeFile(
    'docs/evidence/browser-checks.json',
    JSON.stringify(
      {
        checks: [
          'default English',
          'locale toggle and reload persistence',
          'input preserved across toggle',
          'keyboard skip link',
          'all preview screens: no overflow at 320/390/768/1024/1440',
          'screenshots at 390/768/1440 in both locales',
          'overview axe WCAG A/AA',
          'no browser errors',
        ],
        results,
      },
      null,
      2,
    ) + '\n',
  );
  console.log(
    `PASS: ${screens.length} screens, two locales, five widths; ${screens.length * 6} screenshots; six axe audits.`,
  );
} finally {
  await browser?.close();
  server.kill('SIGTERM');
}

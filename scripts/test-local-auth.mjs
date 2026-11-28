import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

const origin = 'http://127.0.0.1:5174';
const mail = 'http://127.0.0.1:55424';
const passwordOnly =
  (process.env.TAKAFLOW_LOCAL_ADMIN_PASSWORD_ONLY ?? '1') === '1';
const email = 'test-' + randomUUID() + '@example.test';
const password = 'TakaFlow-Fixture-' + randomUUID();
const sql = (query) =>
  execFileSync(
    'docker',
    [
      'exec',
      '-i',
      'takaflow-local-db-1',
      'psql',
      '-U',
      'postgres',
      '-At',
      '-v',
      'ON_ERROR_STOP=1',
    ],
    { input: query, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] },
  ).trim();
function otp(secret) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0,
    buffer = 0;
  const bytes = [];
  for (const char of secret.trim().toUpperCase().replace(/=+$/, '')) {
    const value = alphabet.indexOf(char);
    assert(value >= 0);
    buffer = (buffer << 5) | value;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >>> bits) & 255);
    }
  }
  const time = Buffer.alloc(8);
  time.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const hash = createHmac('sha1', Buffer.from(bytes)).update(time).digest();
  const offset = hash.at(-1) & 15;
  return String((hash.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(
    6,
    '0',
  );
}
async function readMessage(emailPart, excludeId) {
  let message;
  for (let i = 0; i < 40; i++) {
    const response = await fetch(mail + '/api/v1/messages').then((r) =>
      r.json(),
    );
    message = response.messages.find(
      (x) =>
        x.ID !== excludeId &&
        x.To.some((t) => t.Address === email) &&
        x.Subject.includes(emailPart),
    );
    if (message) break;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  assert(message, 'Expected verification email in Mailpit');
  const details = await fetch(mail + '/api/v1/message/' + message.ID).then(
    (r) => r.json(),
  );
  return { ...details, messageId: message.ID };
}
async function verifyRecoveryLink(page) {
  const result = await readMessage('Reset');
  const verification = (result.HTML ?? '')
    .match(/href="([^"]*token_hash=[^"]+)"/)?.[1]
    ?.replaceAll('&amp;', '&');
  assert(verification, 'Missing verification URL');
  const link = new URL(verification);
  assert.equal(link.origin, origin);
  assert.equal(link.searchParams.get('type'), 'recovery');
  await page.goto(link.href);
}
let browser;
let id;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
    args: ['--no-sandbox'],
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(15000);
  await page.goto(origin);
  await page
    .getByRole('button', { name: 'Create an account', exact: true })
    .click();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Name', { exact: true }).fill('Local verification');
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page
    .getByRole('button', { name: 'Create an account', exact: true })
    .click();
  await page.getByRole('heading', { name: 'Verify your email' }).waitFor();
  id = sql("select id from auth.users where email='" + email + "';");
  assert.match(id, /^[a-f0-9-]{36}$/);
  const confirmation = await readMessage('TakaFlow verification code');
  const code = confirmation.HTML?.match(
    /id="confirmation-code"[^>]*>\s*([0-9]{6})\s*</,
  )?.[1];
  assert(code, 'Expected a six-digit code in the confirmation email');
  assert(
    !confirmation.HTML?.includes('/auth/v1/verify'),
    'Signup email must use a code',
  );
  assert(await page.getByRole('button', { name: 'Resend code' }).isDisabled());
  await page
    .getByLabel('Six-digit code')
    .fill(code === '000000' ? '111111' : '000000');
  await page.getByRole('button', { name: 'Verify code', exact: true }).click();
  await page
    .getByText('This code is invalid or expired.', { exact: false })
    .waitFor();
  assert.equal(
    sql(
      "select email_verified from public.profiles where user_id='" + id + "';",
    ),
    'f',
  );
  // A customer can resume verification after reopening the app.
  await page.reload();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('heading', { name: 'Verify your email' }).waitFor();
  // Advance this disposable account's send timestamp so the resend uses the real provider without waiting a minute.
  sql(
    "update auth.users set confirmation_sent_at=now()-interval '2 minutes' where id='" +
      id +
      "';",
  );
  await page.getByRole('button', { name: 'Resend code' }).click();
  const resent = await readMessage(
    'TakaFlow verification code',
    confirmation.messageId,
  );
  const resentCode = resent.HTML?.match(
    /id="confirmation-code"[^>]*>\s*([0-9]{6})\s*</,
  )?.[1];
  assert(resentCode);
  await page
    .getByLabel('Six-digit code')
    .fill(resentCode.replace(/\d/g, (digit) => '০১২৩৪৫৬৭৮৯'[Number(digit)]));
  await page.getByRole('button', { name: 'Verify code', exact: true }).click();
  await page.getByRole('heading', { name: /Local verification/ }).waitFor();
  assert.equal(
    sql(
      "select email_verified from public.profiles where user_id='" + id + "';",
    ),
    't',
  );
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page
    .getByRole('button', { name: 'Forgot password?', exact: true })
    .click();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page
    .getByRole('button', { name: 'Send recovery email', exact: true })
    .click();
  await page.getByText('Check your email to continue.').waitFor();
  await verifyRecoveryLink(page);
  await page
    .getByLabel('New password', { exact: true })
    .and(page.locator('input'))
    .fill(password + '-updated');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('heading', { name: /Local verification/ }).waitFor();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page
    .getByLabel('Password', { exact: true })
    .fill(password + '-updated');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('heading', { name: /Local verification/ }).waitFor();
  await page.getByRole('button', { name: 'Add a wallet', exact: true }).click();
  await page.getByLabel('Your wallet name').fill('Local test wallet');
  await page.getByLabel('Opening balance (BDT)').fill('১০০০');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('Local test wallet', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Manual entry', exact: true }).click();
  await page
    .locator('select[name=wallet]')
    .selectOption({ label: 'Local test wallet' });
  await page
    .locator('select[name=category]')
    .selectOption({ label: 'Food & groceries' });
  await page.getByLabel('Amount (BDT)').fill('২৫০.৫০');
  await page.getByLabel('Note', { exact: true }).fill('Local fixture expense');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('Saved.', { exact: true }).waitFor();
  assert.equal(
    sql(
      "select sum(l.amount_paisa) from public.ledger_entries l join public.accounts a on a.id=l.account_id where a.kind='wallet' and a.user_id='" +
        id +
        "';",
    ),
    '74950',
  );
  if (passwordOnly) {
    await page.goto(origin + '/admin');
    await page.getByText('This account does not have access.').waitFor();
  }
  sql(
    "insert into control.operator_memberships(user_id,role) values('" +
      id +
      "','owner');",
  );
  await page.goto(origin + '/admin');
  if (!passwordOnly) {
    await page
      .getByRole('button', { name: 'Set up authenticator', exact: true })
      .click();
    const abandonedSecret = await page.locator('.live-auth code').textContent();
    await page.reload();
    await page
      .getByRole('button', { name: 'Set up authenticator', exact: true })
      .click();
    const secret = await page.locator('.live-auth code').textContent();
    assert.notEqual(
      secret,
      abandonedSecret,
      'Expected a new MFA setup QR code',
    );
    await page
      .getByLabel('Six-digit code')
      .fill(otp(secret) === '000000' ? '111111' : '000000');
    await page
      .getByRole('button', { name: 'Verify code', exact: true })
      .click();
    await page.getByRole('alert').waitFor();
    await page.getByLabel('Six-digit code').fill(otp(secret));
    await page
      .getByRole('button', { name: 'Verify code', exact: true })
      .click();
  }
  await page
    .getByRole('heading', { name: 'Super admin', exact: true })
    .waitFor();
  await page.getByText(email, { exact: false }).waitFor();
  await page
    .locator('.live-header')
    .getByRole('button', { name: 'Sign out', exact: true })
    .click();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page
    .getByLabel('Password', { exact: true })
    .fill(password + '-updated');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  if (passwordOnly) {
    await page
      .getByRole('heading', { name: 'Super admin', exact: true })
      .waitFor();
    assert.equal(
      sql("select count(*) from auth.mfa_factors where user_id='" + id + "';"),
      '0',
    );
  } else {
    await page
      .getByRole('heading', { name: 'Authenticator verification' })
      .waitFor();
    await page.getByLabel('Six-digit code').waitFor();
    assert.equal(
      await page
        .getByRole('button', { name: 'Set up authenticator', exact: true })
        .count(),
      0,
    );
    assert.equal(
      await page
        .getByRole('heading', { name: 'Super admin', exact: true })
        .count(),
      0,
    );
  }
  console.log(
    'PASS: local email verification, recovery and customer account flows.',
    passwordOnly
      ? 'Password-only admin sign-in succeeded and customer access was denied.'
      : 'Interrupted MFA enrollment restarted and a fresh admin login required MFA.',
  );
} finally {
  await browser?.close();
  if (id) {
    const exists = sql(
      "select count(*) from auth.users where id='" + id + "';",
    );
    if (exists === '1') {
      sql(
        "begin; delete from control.operator_memberships where user_id='" +
          id +
          "'; update public.profiles set deletion_requested_at=now() where user_id='" +
          id +
          "'; select public.takaflow_erase_account('" +
          id +
          "'); commit;",
      );
    }
  }
}

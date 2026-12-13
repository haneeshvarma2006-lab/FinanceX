import { expect, test, type Page } from '@playwright/test';
import { resetRateLimits } from './fixtures';

/**
 * End-to-end coverage of the money-handling workflows, driven through the real
 * UI against the production build. These assert the arithmetic a user actually
 * sees, not just what the service layer returns.
 */

test.beforeEach(resetRateLimits);

const PASSWORD = 'a sufficiently long passphrase';

async function register(page: Page, label: string) {
  const email = `e2e-${label}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;

  await page.goto('/sign-up');
  await page.getByLabel('Name').fill('Workflow Tester');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByLabel('Date of birth').fill('1990-01-01');
  await page.getByLabel(/accept the terms/i).check();
  await page.getByRole('button', { name: /create account/i }).click();
  // The first sign-up after the server starts also warms the password hasher.
  await expect(page).toHaveURL(/\/today$/, { timeout: 15_000 });

  return email;
}

test('age gate refuses an underage sign-up', async ({ page }) => {
  await page.goto('/sign-up');
  await page.getByLabel('Name').fill('Too Young');
  await page.getByLabel('Email').fill(`young-${Date.now()}@example.com`);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByLabel('Date of birth').fill('2015-01-01');
  await page.getByLabel(/accept the terms/i).check();
  await page.getByRole('button', { name: /create account/i }).click();

  await expect(page.getByText(/need to be 18 or over/i)).toBeVisible();
  await expect(page).toHaveURL(/\/sign-up$/);
});

test('sign-up requires accepting the terms', async ({ page }) => {
  await page.goto('/sign-up');
  await page.getByLabel('Name').fill('No Consent');
  await page.getByLabel('Email').fill(`noconsent-${Date.now()}@example.com`);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByLabel('Date of birth').fill('1990-01-01');
  // Terms box deliberately left unticked.
  await page.getByRole('button', { name: /create account/i }).click();

  await expect(page.getByText(/accept the terms/i).first()).toBeVisible();
  await expect(page).toHaveURL(/\/sign-up$/);
});

test('records income, expense and a transfer with correct totals', async ({ page }) => {
  await register(page, 'finance');
  await page.goto('/finance');

  // Two accounts.
  for (const name of ['Current', 'Savings']) {
    await page.getByRole('button', { name: 'New account' }).click();
    await page.getByLabel('Name').fill(name);
    await page.getByRole('button', { name: /add account/i }).click();
    await expect(page.getByText('Account added')).toBeVisible();
  }

  // Income of 85,000.
  await page.getByRole('button', { name: 'Add transaction' }).click();
  await page.getByLabel('Description').first().fill('Salary');
  await page.getByLabel('Type').selectOption('income');
  await page.getByLabel('Amount').first().fill('85000.00');
  await page.getByRole('button', { name: /record transaction/i }).click();
  await expect(page.getByText('Transaction recorded')).toBeVisible();

  // Expense of 5,000.
  await page.getByRole('button', { name: 'Add transaction' }).click();
  await page.getByLabel('Description').first().fill('Groceries');
  await page.getByLabel('Type').selectOption('expense');
  await page.getByLabel('Amount').first().fill('5000.00');
  await page.getByRole('button', { name: /record transaction/i }).click();
  await expect(page.getByText('Transaction recorded')).toBeVisible();

  // A transfer of 20,000 between the user's own accounts.
  await page.getByRole('button', { name: 'Move money' }).click();
  await page.getByLabel('From').selectOption({ index: 0 });
  await page.getByLabel('To').selectOption({ index: 1 });
  await page.getByLabel('Amount').last().fill('20000.00');
  await page.getByRole('button', { name: /record transfer/i }).click();
  await expect(page.getByText('Transfer recorded')).toBeVisible();

  // The decisive assertion: the transfer must not inflate either total.
  const income = page.locator('text=Income this month').locator('..');
  const spent = page.locator('text=Spent this month').locator('..');

  await expect(income).toContainText('85,000.00');
  await expect(spent).toContainText('5,000.00');
  await expect(spent).not.toContainText('25,000');
  await expect(income).not.toContainText('105,000');

  // Total balance is unchanged by the transfer: 85,000 - 5,000 = 80,000.
  await expect(page.locator('text=Total balance').locator('..')).toContainText('80,000.00');
});

test('rejects an amount with impossible precision', async ({ page }) => {
  await register(page, 'precision');
  await page.goto('/finance');

  await page.getByRole('button', { name: 'New account' }).click();

  await page.getByLabel('Name').fill('Wallet');
  await page.getByRole('button', { name: /add account/i }).click();
  await expect(page.getByText('Account added')).toBeVisible();

  await page.getByRole('button', { name: 'Add transaction' }).click();

  await page.getByLabel('Description').first().fill('Too precise');
  await page.getByLabel('Amount').first().fill('10.5678');
  await page.getByRole('button', { name: /record transaction/i }).click();

  await expect(page.getByText(/at most 2 decimal place/i)).toBeVisible();
});

test('journals a trade and derives P&L from its fills', async ({ page }) => {
  await register(page, 'trading');
  await page.goto('/trading');

  await page.getByRole('button', { name: 'New trading account' }).click();
  await page.getByLabel('Name').fill('Main');
  await page.getByLabel('Starting balance').fill('100000.00');
  await page.getByRole('button', { name: /add trading account/i }).click();
  await expect(page.getByText('Trading account added')).toBeVisible();

  await page.getByRole('button', { name: 'New trade' }).click();
  await page.getByLabel('Symbol').fill('INFY');
  await page.getByRole('button', { name: /log trade/i }).click();
  await expect(page.getByText(/trade created/i)).toBeVisible();

  // Open: buy 100 @ 250.
  await page.getByRole('group').filter({ hasText: 'Journal' }).first().click();
  await page.getByLabel('Quantity').fill('100');
  await page.getByLabel('Price').fill('250');
  await page.getByRole('button', { name: /add execution/i }).click();
  await expect(page.getByText('Execution recorded')).toBeVisible();

  // Close: sell 100 @ 275 → ₹2,500 realised.
  await page.getByRole('group').filter({ hasText: 'Journal' }).first().click();
  await page.getByLabel('Side').selectOption('sell');
  await page.getByLabel('Quantity').fill('100');
  await page.getByLabel('Price').fill('275');
  await page.getByRole('button', { name: /add execution/i }).click();
  await expect(page.getByText('Execution recorded')).toBeVisible();

  await expect(page.getByText('closed').first()).toBeVisible();
  await expect(page.locator('text=Realised P&L').locator('..')).toContainText('2,500.00');
  await expect(page.locator('text=Win rate').locator('..')).toContainText('100%');

  // This financial year counts it, and its CSV is ready for a CA.
  const year = page.getByRole('region', { name: 'Financial year' });
  await expect(year.getByRole('row', { name: /Equity, intraday/ })).toContainText('2,500.00');
  const href = await year.getByRole('link', { name: /as CSV$/ }).getAttribute('href');
  const csv = await (await page.request.get(href!)).text();
  expect(csv).toContain(',INFY,"Equity, intraday",long,100,250,275,0.00,2500.00,INR');

  // Journal it: how it felt, in one tap, and what happened.
  await page.getByRole('button', { name: 'FOMO', exact: true }).click();
  await page.getByLabel('Notes').fill('Chased the breakout after missing the first move.');
  await page.getByRole('button', { name: /add to journal/i }).click();
  await expect(page.getByText('Added to the journal')).toBeVisible();
  await expect(page.getByText('Chased the breakout after missing the first move.')).toBeVisible();
  // The psychology panel now knows what FOMO did on this trade.
  await expect(page.getByText('What each feeling you tagged has cost or earned.')).toBeVisible();
});

test('shows the trading disclosure prominently', async ({ page }) => {
  await register(page, 'disclosure');
  await page.goto('/trading');

  await expect(page.getByText(/every figure here is yours/i)).toBeVisible();
  await expect(
    page.getByText(/past performance does not indicate future performance/i),
  ).toBeVisible();
  await expect(page.getByText(/connects to no broker/i)).toBeVisible();
});

test('email preferences default marketing to off and can be changed', async ({ page }) => {
  await register(page, 'email');
  await page.goto('/settings/email');

  const marketing = page.getByLabel('Tips and offers');
  await expect(marketing).not.toBeChecked();

  const essential = page.getByText('Always on').first();
  await expect(essential).toBeVisible();

  await marketing.check();
  await page.getByRole('button', { name: /save/i }).last().click();
  await expect(page.getByText('Saved').first()).toBeVisible();

  await page.reload();
  await expect(page.getByLabel('Tips and offers')).toBeChecked();
});

test('lists and revokes sessions', async ({ page }) => {
  await register(page, 'sessions');
  await page.goto('/settings/security');

  await expect(page.getByText(/where you are signed in/i)).toBeVisible();
  await expect(page.getByRole('button', { name: /^sign out$/i }).first()).toBeVisible();
});

test('exports account data as JSON without credentials', async ({ page }) => {
  const email = await register(page, 'export');

  const response = await page.request.get('/api/account/export');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-disposition']).toContain('attachment');

  const body = await response.json();
  expect(body.profile.email).toBe(email);
  // A credential must never appear in an export the user may email to themselves.
  expect(JSON.stringify(body)).not.toContain('argon2');
  expect(JSON.stringify(body)).not.toContain('passwordHash');
});

test('refuses the export when signed out', async ({ page }) => {
  const response = await page.request.get('/api/account/export');
  expect(response.status()).toBe(401);
});

test('google routes fail honestly when not configured', async ({ page }) => {
  // No GOOGLE_CLIENT_ID is set for E2E, so this must say so rather than
  // redirecting to a broken Google page.
  await page.goto('/api/auth/google');
  await expect(page).toHaveURL(/error=google_unavailable/);
  await expect(page.getByText(/not configured on this deployment/i)).toBeVisible();
});

test('legal pages are reachable and state their limits', async ({ page }) => {
  await page.goto('/legal/terms');
  await expect(page.getByRole('heading', { name: /terms of use/i })).toBeVisible();
  await expect(page.getByText(/not reviewed by a lawyer/i)).toBeVisible();
  await expect(page.getByText(/not financial, investment or tax advice/i)).toBeVisible();

  await page.goto('/legal/privacy');
  await expect(page.getByRole('heading', { name: /privacy notice/i })).toBeVisible();
  await expect(page.getByText(/no independent security audit/i)).toBeVisible();
});

test('imports a bank statement CSV once, previewing every row first', async ({ page }) => {
  await register(page, 'statement');
  await page.goto('/finance');
  await page.getByRole('button', { name: 'New account' }).click();
  await page.getByLabel('Name').fill('HDFC Savings');
  await page.getByRole('button', { name: /add account/i }).click();
  await expect(page.getByText('Account added')).toBeVisible();

  await page.getByRole('link', { name: 'Import statement' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Import a statement');

  const csv = [
    'HDFC BANK Ltd.,,,,,,',
    'Date,Narration,Chq./Ref.No.,Value Dt,Withdrawal Amt.,Deposit Amt.,Closing Balance',
    '01/10/26,SALARY OCT,R1,01/10/26,,"85,000.00","85,000.00"',
    '03/10/26,UPI-SWIGGY,R2,03/10/26,450.00,,"84,550.00"',
    '05/10/26,ELECTRICITY,R3,05/10/26,"1,200.00",,"83,350.00"',
  ].join('\n');
  const file = { name: 'oct.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) };

  await page.getByLabel('Statement file (PDF or CSV)').setInputFiles(file);
  await expect(page.getByText('oct.csv · 3 rows')).toBeVisible();
  await expect(page.getByLabel('Money out column')).toHaveValue('4');
  await expect(page.getByLabel('Money in column')).toHaveValue('5');

  await page.getByRole('button', { name: 'Preview 3 transactions' }).click();
  await expect(page.getByText('3 of 3 ticked')).toBeVisible();
  await expect(page.getByText('+₹83,350.00')).toBeVisible();

  await page.getByRole('button', { name: 'Import 3 transactions' }).click();
  await expect(page.getByRole('status')).toContainText('Imported 3 transactions into HDFC Savings');

  // The same file again: every row is recognised and nothing can be re-added.
  await page.getByRole('button', { name: 'Import another' }).click();
  await page.getByLabel('Statement file (PDF or CSV)').setInputFiles(file);
  await page.getByRole('button', { name: 'Preview 3 transactions' }).click();
  await expect(page.getByText('0 of 3 ticked')).toBeVisible();
  await expect(page.getByText('Imported before')).toHaveCount(3);
  await expect(page.getByRole('button', { name: 'Import 0 transactions' })).toBeDisabled();

  // Saved under the tidied name, in the category guessed for it.
  await page.goto('/finance');
  await expect(page.getByText('Swiggy', { exact: true }).first()).toBeVisible();
});

test('scans a bill photo on the device and adds it as an expense once', async ({
  page,
  browser,
}) => {
  test.setTimeout(150_000);
  await register(page, 'scan');
  await page.goto('/finance');
  await page.getByRole('button', { name: 'New account' }).click();
  await page.getByLabel('Name').fill('HDFC Savings');
  await page.getByRole('button', { name: /add account/i }).click();
  await expect(page.getByText('Account added')).toBeVisible();

  // A restaurant bill, rendered and photographed in the browser itself.
  const bill = await page.context().newPage();
  await bill.setViewportSize({ width: 420, height: 640 });
  await bill.setContent(`
    <body style="margin:0;background:#f4f1ea;font:20px/1.5 'Courier New',monospace;color:#222">
      <div style="padding:28px">
        <div style="text-align:center;font-weight:bold;font-size:24px">SPICE GARDEN</div>
        <div style="text-align:center">MG Road, Bengaluru</div>
        <div>Date: 11/10/2026  Time: 21:42</div>
        <div>Paneer Tikka        320.00</div>
        <div>Butter Naan         240.00</div>
        <div>Sub Total         1,560.00</div>
        <div>CGST 2.5%            39.00</div>
        <div>SGST 2.5%            39.00</div>
        <div style="font-weight:bold">Grand Total   Rs. 1,638.00</div>
        <div style="text-align:center">Thank you</div>
      </div>
    </body>`);
  const photo = await bill.screenshot({ type: 'png' });
  await bill.close();

  await page.getByRole('link', { name: 'Scan a bill' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Scan a bill');
  await page.locator('input[type=file]').last().setInputFiles({
    name: 'bill.png',
    mimeType: 'image/png',
    buffer: photo,
  });

  // Read on the device: Tesseract runs in the browser, under the app's CSP.
  await expect(page.getByLabel('Amount')).toHaveValue('1638.00', { timeout: 90_000 });
  await expect(page.getByLabel('Date')).toHaveValue('2026-10-11');
  await expect(page.getByLabel('Description')).toHaveValue(/spice garden/i);
  await expect(page.getByLabel('Keep the photo with the expense')).toBeChecked();
  await page.getByRole('button', { name: 'Add expense' }).click();
  await expect(page.getByText('Expense added with its bill photo')).toBeVisible();

  // The same bill again is recognised as already recorded.
  await page.locator('input[type=file]').last().setInputFiles({
    name: 'bill.png',
    mimeType: 'image/png',
    buffer: photo,
  });
  await expect(page.getByText('This looks already recorded')).toBeVisible({ timeout: 90_000 });
  await expect(page.getByRole('button', { name: 'Add expense' })).toBeDisabled();

  // The kept photo hangs off the expense and lives in the Bills gallery. The
  // bill is dated 11 October, so it is looked up by name rather than under
  // "this month", which moves on.
  await page.goto('/finance/transactions?q=spice');
  await expect(page.getByRole('link', { name: /bill photo for spice garden/i })).toBeVisible();
  await page.goto('/finance');
  await page.getByRole('link', { name: 'Bills', exact: true }).click();
  await page.getByRole('link', { name: /bill from spice garden/i }).click();
  await expect(page).toHaveURL(/\/finance\/bills\/[\w-]+$/);
  const url = new URL(page.url());
  const photoUrl = `/api/bills/${url.pathname.split('/').pop()}`;

  // Only its owner can open it — re-encoded as JPEG on the device.
  const own = await page.request.get(photoUrl);
  expect(own.status()).toBe(200);
  expect(own.headers()['content-type']).toBe('image/jpeg');
  expect([...(await own.body()).subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);

  const stranger = await browser.newContext();
  const other = await stranger.newPage();
  expect((await other.request.get(photoUrl)).status()).toBe(401);
  await register(other, 'scan-stranger');
  expect((await other.request.get(photoUrl)).status()).toBe(404);
  await stranger.close();

  // Deleting the photo keeps the expense.
  await page.getByRole('button', { name: 'Delete photo' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page).toHaveURL(/\/finance\/bills$/);
  await expect(page.getByText('No bills kept yet')).toBeVisible();
  expect((await page.request.get(photoUrl)).status()).toBe(404);
  await page.goto('/finance');
  await expect(page.getByText('Spice Garden').first()).toBeVisible();
});

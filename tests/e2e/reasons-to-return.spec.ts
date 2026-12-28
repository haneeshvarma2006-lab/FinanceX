import { expect, test, type Page } from '@playwright/test';
import { resetRateLimits } from './fixtures';

/** "Can I buy it?", left today, splitting with friends and the month's story, as people use them. */

test.beforeEach(resetRateLimits);

async function register(page: Page, label: string) {
  await page.goto('/sign-up');
  await page.getByLabel('Name').fill('Asha Tester');
  await page.getByLabel('Email').fill(`e2e-${label}-${Date.now()}@example.com`);
  await page.getByLabel('Password').fill('a sufficiently long passphrase');
  await page.getByLabel('Date of birth').fill('1990-01-01');
  await page.getByLabel(/accept the terms/i).check();
  await page.getByRole('button', { name: /create account/i }).click();
  await expect(page).toHaveURL(/\/today$/, { timeout: 15_000 });
}

test('a visitor gets an answer on the front page without an account', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('What does it cost?').fill('2499');
  await page.getByLabel('Money you have').fill('30000');
  await expect(page.getByText('Yes, you can.')).toBeVisible();
  await page.getByLabel('Bills to pay first').fill('29000');
  await expect(page.getByText('Not now.')).toBeVisible();
});

test('today says what is left, and the numbers behind it can be put right', async ({ page }) => {
  await register(page, 'left');
  await page.goto('/finance');
  await page.getByRole('button', { name: 'New account' }).click();
  await page.getByLabel('Name').fill('HDFC');
  await page.getByRole('button', { name: /add account/i }).click();
  await expect(page.getByText('Account added')).toBeVisible();

  await page.goto('/finance/set-right');
  await page.getByLabel(/HDFC has now/).fill('30000');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Your numbers are counted again')).toBeVisible();

  await page.goto('/today');
  await expect(page.getByText('₹1,000', { exact: false }).first()).toBeVisible();
  await expect(page.getByText('left today')).toBeVisible();
  await expect(page.getByText('Counted for the next 30 days.')).toBeVisible();
  await page.getByRole('link', { name: 'Set your payday' }).click();
  await page.getByLabel(/What day of the month/).fill('1');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Your numbers are counted again')).toBeVisible();
  await page.goto('/today');
  await expect(page.getByText(/days? to payday/)).toBeVisible();

  await page.getByRole('link', { name: 'Can I buy it?' }).click();
  await page.getByLabel('What does it cost?').fill('99000');
  await expect(page.getByText('Not now.')).toBeVisible();
  await page.getByRole('button', { name: 'Ask me again in 3 days' }).click();
  await expect(page.getByText('On your task list for that day.')).toBeVisible();
});

test('a friend sees their share on a link and says they paid', async ({ page, browser }) => {
  await register(page, 'split');
  await page.goto('/finance/friends');
  await page.getByRole('button', { name: 'Split a bill' }).click();
  await page.getByLabel('The whole amount').fill('900');
  await page.getByLabel('With whom?').fill('Meera, Dev');
  await page.getByLabel('What for? (optional)').fill('Dinner');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.goto('/finance/friends');
  await page.getByLabel('Your UPI ID (optional)').fill('asha@okbank');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible();

  await page.getByRole('button', { name: 'Send Meera a link' }).click();
  const message = await page.getByText(/^Hi Meera, ₹300 for Dinner/).innerText();
  const link = /\/s\/[\w-]+/.exec(message)![0];

  // Somebody else's browser, signed in to nothing.
  const friend = await (await browser.newContext()).newPage();
  await friend.goto(link);
  await expect(friend.getByRole('heading', { level: 1 })).toHaveText('Meera, your share with Asha');
  await expect(friend.getByText('asha@okbank')).toBeVisible();
  await expect(friend.getByText('Dev')).toHaveCount(0);
  await friend.getByRole('button', { name: 'I have paid' }).click();
  await expect(friend.getByText('Asha has been told that you paid.')).toBeVisible();
  await friend.goto(`${link}x`);
  await expect(friend.getByRole('heading', { level: 1 })).toHaveText('This link has run out');

  await page.reload();
  await expect(page.getByText('says it is paid')).toBeVisible();
  await page.getByRole('button', { name: 'Mark paid: Meera, Dinner' }).click();
  await friend.goto(link);
  await expect(friend.getByRole('heading', { level: 1 })).toHaveText('All square');
});

test('the month is told as a story that a tap moves on', async ({ page }) => {
  await register(page, 'story');
  await page.goto('/story');
  await expect(page.getByText('Nothing to tell yet')).toBeVisible();

  await page.goto('/tasks');
  await page.getByLabel('What needs doing?').fill('Pay rent');
  await page.getByRole('button', { name: /add task/i }).click();
  await page.getByRole('button', { name: /mark complete/i }).click();
  await expect(page.getByText('No open tasks')).toBeVisible();
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  await page.goto(`/story?month=${today.slice(0, 7)}`);
  const story = page.getByRole('dialog', { name: 'Your month as a story' });
  await expect(story).toBeVisible();
  await story.getByRole('button', { name: 'Next' }).click();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/today$/);
});

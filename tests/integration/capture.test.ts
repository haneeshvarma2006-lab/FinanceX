import { beforeEach, describe, expect, it } from 'vitest';
import { query, reset } from '../db';
import { POST } from '@/app/api/capture/[key]/route';
import * as identity from '@/modules/identity/service';
import { signUpSchema } from '@/modules/identity/validators';
import * as repo from '@/modules/finance/repository';
import * as finance from '@/modules/finance/service';
import { statementImportSchema } from '@/modules/finance/validators';

/** Payments a phone reports: saved once, to the right account, and only with a live key. */

async function makeUser(email: string) {
  const result = await identity.signUp(
    signUpSchema.parse({
      email,
      password: 'a sufficiently long passphrase',
      dateOfBirth: '1990-01-01',
      acceptedTerms: true,
      displayName: 'Phone',
      timezone: 'Asia/Kolkata',
    }),
    { ip: '203.0.113.95', userAgent: 'vitest' },
  );
  if (!result.ok) throw new Error('setup failed');
  return result.user;
}

const makeAccount = (userId: string, currency = 'INR') =>
  repo.insertAccount(userId, { name: 'HDFC', kind: 'bank', currency, openingBalanceMinor: 0n });

async function turnOn(userId: string, accountId: string): Promise<string> {
  const key = await finance.turnOnCapture(userId, accountId);
  if (!key.ok) throw new Error(key.error.message);
  return key.value;
}

const SMS = 'Sent Rs.250.00\nFrom HDFC Bank A/C *1234\nTo SWIGGY\nOn 23/12/26\nRef 612345678901';
const APP = 'You paid ₹250 to Swiggy';
const saved = (userId: string) => repo.listTransactions(userId, { limit: 20 });

describe('payments from a phone', () => {
  beforeEach(reset);

  it('saves the payment, sorted, on the day it is for the person', async () => {
    const user = await makeUser('phone@example.com');
    await query('update users set timezone = ? where id = ?', ['Asia/Kolkata', user.id]);
    const account = await makeAccount(user.id);
    const key = await turnOn(user.id, account.id);

    // 00:30 on the 24th in India.
    const now = new Date('2026-12-23T19:00:00Z');
    expect(await finance.captureAlert(key, SMS, now)).toEqual({ ok: true, value: 'saved' });

    const [row, ...rest] = await saved(user.id);
    expect(rest).toEqual([]);
    expect(row).toMatchObject({
      accountId: account.id,
      amountMinor: -25000n,
      kind: 'expense',
      description: 'Swiggy',
      occurredOn: '2026-12-24',
      notes: null,
    });
    const food = (await repo.listCategories(user.id)).find((c) => c.id === row!.categoryId);
    expect(food?.name).toBe('Food');
    expect((await repo.listCaptureKeys(user.id)).get(account.id)).toEqual(now);
  });

  it('counts one payment once, however many messages report it, even at the same moment', async () => {
    const user = await makeUser('twice@example.com');
    const key = await turnOn(user.id, (await makeAccount(user.id)).id);

    await Promise.all([finance.captureAlert(key, SMS), finance.captureAlert(key, APP)]);
    expect(await finance.captureAlert(key, SMS)).toEqual({ ok: true, value: 'already saved' });
    expect(await saved(user.id)).toHaveLength(1);

    // A different bank reference is a different payment, however alike.
    const second = SMS.replace('612345678901', '612345678902');
    const later = new Date(Date.now() + 6 * 60_000);
    expect(await finance.captureAlert(key, second, later)).toEqual({ ok: true, value: 'saved' });
    // And the same amount another time is a new payment.
    expect(await finance.captureAlert(key, APP, new Date(Date.now() + 60 * 60_000))).toEqual({
      ok: true,
      value: 'saved',
    });
  });

  it('is offered as a duplicate when the statement comes', async () => {
    const user = await makeUser('statement@example.com');
    const account = await makeAccount(user.id);
    await finance.captureAlert(await turnOn(user.id, account.id), SMS);
    const [row] = await saved(user.id);
    const preview = await finance.previewImport(
      user.id,
      statementImportSchema.parse({
        accountId: account.id,
        rows: [
          {
            occurredOn: row!.occurredOn,
            amountMinor: '-25000',
            description: 'UPI-SWIGGY',
            selected: true,
          },
        ],
      }),
    );
    expect(preview).toEqual({ ok: true, value: ['possible-duplicate'] });
  });

  it('answers the phone over HTTP, as plain text or JSON, and refuses a wrong key', async () => {
    const user = await makeUser('http@example.com');
    const key = await turnOn(user.id, (await makeAccount(user.id)).id);
    const send = (k: string, body: string) =>
      POST(new Request('http://localhost/api/capture/x', { method: 'POST', body }), {
        params: Promise.resolve({ key: k }),
      });

    const wrong = await send('not-a-key', SMS);
    expect(wrong.status).toBe(404);
    const json = await send(key, JSON.stringify({ text: SMS }));
    expect([json.status, await json.json()]).toEqual([200, { result: 'saved' }]);
    expect((await saved(user.id))[0]).toMatchObject({ description: 'Swiggy' });
    const otp = await send(key, '482913 is the OTP for Rs 500 at AMAZON');
    expect([otp.status, await otp.json()]).toEqual([200, { result: 'not a payment' }]);
  });

  it('stops when turned off or replaced, and belongs to one person', async () => {
    const user = await makeUser('owner@example.com');
    const other = await makeUser('other@example.com');
    const account = await makeAccount(user.id);
    const first = await turnOn(user.id, account.id);

    expect(await finance.turnOnCapture(other.id, account.id)).toMatchObject({ ok: false });
    await repo.deleteCaptureKey(other.id, account.id);
    expect((await finance.captureAlert(first, SMS)).ok).toBe(true);

    const second = await turnOn(user.id, account.id);
    expect(await finance.captureAlert(first, APP)).toMatchObject({ ok: false });
    await repo.deleteCaptureKey(user.id, account.id);
    expect(await finance.captureAlert(second, APP)).toMatchObject({ ok: false });

    const dollars = await repo.insertAccount(other.id, {
      name: 'US',
      kind: 'bank',
      currency: 'USD',
      openingBalanceMinor: 0n,
    });
    expect(await finance.turnOnCapture(other.id, dollars.id)).toMatchObject({ ok: false });
  });
});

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

    // 00:30 on the 24th in India, and a message that names no day.
    const now = new Date('2026-12-23T19:00:00Z');
    expect(await finance.captureAlert(key, APP, now)).toEqual({ ok: true, value: 'saved' });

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

  it('tells a shop from a friend when both go by a name', async () => {
    const user = await makeUser('names@example.com');
    const key = await turnOn(user.id, (await makeAccount(user.id)).id);
    const paid = async (message: string) => {
      expect(await finance.captureAlert(key, message)).toEqual({ ok: true, value: 'saved' });
      const [names, rows] = [await repo.listCategories(user.id), await saved(user.id)];
      return (name: string) =>
        names.find(
          (c) =>
            c.id === rows.find((r) => r.description === name && r.kind === 'expense')?.categoryId,
        )?.name;
    };
    const shop = 'Rs 40.00 debited from A/c XX1234 to Q412345678@ybl on 23-12-26. UPI 612345678911';
    expect((await paid(shop))('Shop 5678')).toBe('Local shops');
    await paid('Meera Rao paid you ₹30');
    expect((await paid('You paid ₹60 to Meera Rao'))('Meera Rao')).toBe('Friends & family');
    expect((await paid('You paid ₹70 to Dev Nair'))('Dev Nair')).toBeUndefined();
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

  it('counts a payment once when its message is read days later, before or after the statement', async () => {
    const user = await makeUser('late@example.com');
    const account = await makeAccount(user.id);
    const key = await turnOn(user.id, account.id);
    const read = (text: string, at: string) => finance.captureAlert(key, text, new Date(at));
    const got = (day: number) =>
      `Rs.20.00 credited to A/c XX1234 on ${day}-12-26 from VPA gita@okaxis (UPI 6123456789${day})`;
    const line = (occurredOn: string) => ({
      occurredOn,
      amountMinor: '2000',
      description: 'UPI-GITA',
      selected: true,
    });
    const input = statementImportSchema.parse({
      accountId: account.id,
      // The bank posted the 21st's money on the 22nd, beside the 22nd's own.
      rows: [line('2026-12-19'), line('2026-12-22'), line('2026-12-22'), line('2026-12-25')],
    });

    await read(got(21), '2026-12-28T06:00:00Z');
    await read(got(22), '2026-12-28T06:10:00Z');
    expect((await saved(user.id)).map((t) => [t.occurredOn, t.amountMinor])).toEqual([
      ['2026-12-22', 2000n],
      ['2026-12-21', 2000n],
    ]);
    expect(await finance.previewImport(user.id, input)).toEqual({
      ok: true,
      value: ['new', 'possible-duplicate', 'possible-duplicate', 'new'],
    });

    const rows = input.rows.map((r, i) => ({ ...r, selected: i === 0 || i === 3 }));
    await finance.importStatement(user.id, { ...input, rows });
    expect(await read(got(25), '2026-12-28T06:20:00Z')).toEqual({
      ok: true,
      value: 'already saved',
    });
    expect(await read(got(26), '2026-12-28T06:30:00Z')).toEqual({ ok: true, value: 'saved' });
    expect(await saved(user.id)).toHaveLength(5);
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

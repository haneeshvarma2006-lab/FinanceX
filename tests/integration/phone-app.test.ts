import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reset } from '../db';
import * as account from '@/app/api/v1/account/route';
import * as accounts from '@/app/api/v1/accounts/route';
import * as capture from '@/app/api/v1/accounts/[id]/capture/route';
import * as goal from '@/app/api/v1/goals/[id]/route';
import * as goals from '@/app/api/v1/goals/route';
import * as signUp from '@/app/api/v1/auth/sign-up/route';
import * as task from '@/app/api/v1/tasks/[id]/route';
import * as tasks from '@/app/api/v1/tasks/route';
import * as trade from '@/app/api/v1/trades/[id]/route';
import * as trades from '@/app/api/v1/trades/route';
import * as tradingAccounts from '@/app/api/v1/trading-accounts/route';
import * as transaction from '@/app/api/v1/transactions/[id]/route';
import * as transactions from '@/app/api/v1/transactions/route';
import { POST as sendAlert } from '@/app/api/capture/[key]/route';

vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'user-agent': 'vitest' }),
  cookies: async () => ({ get: () => undefined }),
}));

/** What the phone app asks of the server that the website does another way (apps/mobile). */

type Route = (
  request: Request,
  context: { params: Promise<Record<string, string>> },
) => Promise<Response>;

const PASSWORD = 'a sufficiently long passphrase';
const person = (email: string) => ({
  email,
  password: PASSWORD,
  displayName: 'Phone',
  dateOfBirth: '1990-01-01',
  acceptedTerms: true,
});

async function call(route: Route, token: string | null, body?: unknown, id = '') {
  const response = await route(
    new Request('http://localhost/api', {
      method: 'POST',
      headers: token ? { authorization: `Bearer ${token}` } : {},
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id }) },
  );
  return { status: response.status, data: await response.json() };
}

async function join(email: string): Promise<string> {
  const { status, data } = await call(signUp.POST as Route, null, person(email));
  expect(status).toBe(201);
  return data.token;
}

const bank = { name: 'HDFC', kind: 'bank', currency: 'INR', openingBalance: '1000' };
const list = async (token: string) =>
  (await transactions
    .GET(new Request('http://localhost/api', { headers: { authorization: `Bearer ${token}` } }), {
      params: Promise.resolve({}),
    })
    .then((r) => r.json())) as { items: { id: string; categoryId: string | null }[] };

describe('what the phone app needs', () => {
  beforeEach(reset);

  it('signs up with the same checks as the website', async () => {
    const post = signUp.POST as Route;
    await join('a@example.com');
    expect((await call(post, null, person('a@example.com'))).data.error.field).toBe('email');
    expect(
      (await call(post, null, { ...person('b@example.com'), dateOfBirth: '2020-01-01' })).status,
    ).toBe(403);
    expect(
      (await call(post, null, { ...person('b@example.com'), acceptedTerms: false })).status,
    ).toBe(422);
  });

  it('adds an account, files a payment under a new category, then moves and deletes it', async () => {
    const token = await join('a@example.com');
    const { data: account } = await call(accounts.POST, token, bank);
    expect((await call(accounts.POST, token, bank)).data.error.field).toBe('name');

    const paid = await call(transactions.POST, token, {
      accountId: account.id,
      kind: 'expense',
      amount: '250.50',
      description: 'Swiggy',
      occurredOn: '2026-12-24',
      category: 'Snacks',
    });
    expect(paid.data.amountMinor).toBe('-25050');

    const { data: shown } = await call(accounts.GET, token);
    expect(shown.accounts[0].balanceMinor).toBe('74950');
    expect(shown.categories).toEqual([{ id: paid.data.categoryId, name: 'Snacks' }]);
    expect(shown.spendingNames[0]).toBe('Snacks');

    await call(transaction.PATCH, token, { category: null }, paid.data.id);
    expect((await list(token)).items[0]!.categoryId).toBeNull();
    expect((await call(transaction.DELETE, token, undefined, paid.data.id)).status).toBe(200);
    expect((await list(token)).items).toEqual([]);
  });

  it('gives an address that saves payments until it is turned off', async () => {
    const token = await join('a@example.com');
    const { data: account } = await call(accounts.POST, token, bank);
    const { data } = await call(capture.POST, token, undefined, account.id);
    const key = data.address.split('/').pop() as string;
    const send = () =>
      sendAlert(
        new Request('http://localhost/api', {
          method: 'POST',
          body: 'Sent Rs.250.00\nFrom HDFC Bank A/C *1234\nTo SWIGGY',
        }),
        { params: Promise.resolve({ key }) },
      );
    expect((await send()).status).toBe(200);
    expect((await call(accounts.GET, token)).data.accounts[0]).toMatchObject({ tracked: true });
    expect((await list(token)).items).toHaveLength(1);

    await call(capture.DELETE, token, undefined, account.id);
    expect((await send()).status).toBe(404);
  });

  it('saves a trade with its first fill together, or not at all', async () => {
    const token = await join('a@example.com');
    const { data: broker } = await call(tradingAccounts.POST, token, {
      name: 'Zerodha',
      currency: 'INR',
    });
    const trade = { tradingAccountId: broker.id, symbol: 'reliance', direction: 'long' };
    const entry = { quantity: '10', price: '1400.5', executedAt: '2026-12-24T05:00:00.000Z' };

    expect(
      (await call(trades.POST, token, { ...trade, entry: { ...entry, quantity: '0' } })).status,
    ).toBe(422);
    expect((await call(trades.GET, token)).data.items).toEqual([]);

    const { data: opened } = await call(trades.POST, token, { ...trade, entry });
    expect(opened).toMatchObject({ symbol: 'RELIANCE', status: 'open' });
  });

  it('shows a goal that follows an account at its real balance, and deletes it', async () => {
    const [mine, theirs] = [await join('a@example.com'), await join('b@example.com')];
    const { data: account } = await call(accounts.POST, mine, bank);
    const { data: made } = await call(goals.POST, mine, {
      title: 'New phone',
      source: 'account',
      accountId: account.id,
      targetValue: '4000',
    });

    const { data } = await call(goals.GET, mine);
    expect(data).toMatchObject([
      { percent: 25, currentLabel: '₹1,000.00', targetLabel: '₹4,000.00', goal: { id: made.id } },
    ]);

    expect((await call(goal.DELETE, theirs, undefined, made.id)).status).toBe(404);
    expect((await call(goal.DELETE, mine, undefined, made.id)).status).toBe(200);
    expect((await call(goals.GET, mine)).data).toEqual([]);
  });

  it('keeps one person out of another’s things', async () => {
    const [mine, theirs] = [await join('a@example.com'), await join('b@example.com')];
    const { data: account } = await call(accounts.POST, mine, bank);
    const { data: note } = await call(tasks.POST, mine, { title: 'Private' });
    const { data: broker } = await call(tradingAccounts.POST, mine, {
      name: 'Zerodha',
      currency: 'INR',
    });
    const { data: kept } = await call(trades.POST, mine, {
      tradingAccountId: broker.id,
      symbol: 'TCS',
      direction: 'long',
    });

    expect((await call(capture.POST, theirs, undefined, account.id)).status).toBe(404);
    expect((await call(task.DELETE, theirs, undefined, note.id)).status).toBe(404);
    expect((await call(trade.DELETE, theirs, undefined, kept.id)).status).toBe(404);
    expect((await call(accounts.GET, theirs)).data.accounts).toEqual([]);
  });

  it('deletes the account only with the right password', async () => {
    const token = await join('a@example.com');
    expect((await call(account.DELETE, token, { password: 'wrong' })).status).toBe(409);
    expect((await call(accounts.GET, token)).status).toBe(200);
    expect((await call(account.DELETE, token, { password: PASSWORD })).status).toBe(200);
    expect((await call(accounts.GET, token)).status).toBe(403);
  });
});

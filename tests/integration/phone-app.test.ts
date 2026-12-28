import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reset } from '../db';
import * as account from '@/app/api/v1/account/route';
import * as accounts from '@/app/api/v1/accounts/route';
import * as capture from '@/app/api/v1/accounts/[id]/capture/route';
import * as budget from '@/app/api/v1/budgets/[id]/route';
import * as budgets from '@/app/api/v1/budgets/route';
import * as goal from '@/app/api/v1/goals/[id]/route';
import * as goals from '@/app/api/v1/goals/route';
import * as habit from '@/app/api/v1/habits/[id]/route';
import * as habits from '@/app/api/v1/habits/route';
import * as note from '@/app/api/v1/notes/[id]/route';
import * as notes from '@/app/api/v1/notes/route';
import * as imports from '@/app/api/v1/imports/route';
import * as preview from '@/app/api/v1/imports/preview/route';
import * as bill from '@/app/api/v1/recurring/[id]/route';
import * as pay from '@/app/api/v1/recurring/[id]/pay/route';
import * as bills from '@/app/api/v1/recurring/route';
import * as transfers from '@/app/api/v1/transfers/route';
import * as signUp from '@/app/api/v1/auth/sign-up/route';
import * as task from '@/app/api/v1/tasks/[id]/route';
import * as tasks from '@/app/api/v1/tasks/route';
import * as trade from '@/app/api/v1/trades/[id]/route';
import * as trades from '@/app/api/v1/trades/route';
import * as spending from '@/app/api/v1/spending/route';
import * as unsorted from '@/app/api/v1/unsorted/route';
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

  it('sets a limit, spends against it, changes it, and takes it away', async () => {
    const token = await join('budget@example.com');
    const { data: account } = await call(accounts.POST as Route, token, bank);
    await call(budgets.POST as Route, token, { category: 'Food', amount: '500' });
    await call(transactions.POST as Route, token, {
      accountId: account.id,
      kind: 'expense',
      amount: '120.50',
      description: 'Tea',
      occurredOn: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }),
      category: 'food',
    });
    await call(budgets.POST as Route, token, { category: 'food', amount: '600' });

    const { data } = await call(budgets.GET as Route, token, undefined);
    expect(data).toMatchObject([
      { category: 'Food', currency: 'INR', limitMinor: '60000', spentMinor: '12050' },
    ]);
    const other = await join('not-budget@example.com');
    expect((await call(budget.DELETE as Route, other, undefined, data[0].id)).status).toBe(404);
    expect((await call(budget.DELETE as Route, token, undefined, data[0].id)).status).toBe(200);
  });

  it('pays a bill once however often it is tapped, and moves it to the next month', async () => {
    const token = await join('bills@example.com');
    const { data: account } = await call(accounts.POST as Route, token, bank);
    await call(bills.POST as Route, token, {
      name: 'Rent',
      amount: '300',
      cadence: 'monthly',
      nextDueOn: '2026-01-31',
      accountId: account.id,
      category: 'Rent',
    });
    const { data } = await call(bills.GET as Route, token, undefined);
    expect(data).toMatchObject([{ name: 'Rent', amountMinor: '30000', nextDueOn: '2026-01-31' }]);

    const other = await join('not-bills@example.com');
    const tap = (who: string) =>
      call(pay.POST as Route, who, { dueOn: '2026-01-31' }, data[0].id).then((r) => r.status);
    expect(await tap(other)).toBe(404);
    expect(await tap(token)).toBe(200);
    expect(await tap(token)).toBe(409);

    expect((await call(bills.GET as Route, token, undefined)).data[0].nextDueOn).toBe('2026-02-28');
    expect((await list(token)).items).toMatchObject([
      { description: 'Rent', amountMinor: '-30000' },
    ]);
    expect((await call(bill.DELETE as Route, other, undefined, data[0].id)).status).toBe(404);
    expect((await call(bill.DELETE as Route, token, undefined, data[0].id)).status).toBe(200);
  });

  it('imports a statement once, and knows next time how a place was filed', async () => {
    const token = await join('import@example.com');
    const { data: account } = await call(accounts.POST as Route, token, bank);
    const row = (day: number, amountMinor: string, more = {}) => ({
      occurredOn: `2026-10-${String(day).padStart(2, '0')}`,
      amountMinor,
      description: 'Ravi Kumar',
      narration: 'UPI-RAVI KUMAR-RAVI@OKSBI-SBIN0001234'.padEnd(400, 'X'),
      ...more,
    });
    const file = {
      accountId: account.id,
      rows: [
        row(1, '-7500', { category: 'Rent' }),
        row(2, '500000'),
        row(3, '-1', { selected: false }),
      ],
    };
    expect((await call(preview.POST as Route, token, file)).data).toEqual({
      statuses: ['new', 'new', 'new'],
      known: {},
    });
    expect((await call(imports.POST as Route, token, file)).data).toEqual({
      inserted: 2,
      skipped: 0,
    });
    expect((await call(preview.POST as Route, token, file)).data).toEqual({
      statuses: ['already-imported', 'already-imported', 'new'],
      known: { ravikumar: 'Rent' },
    });
    expect((await call(imports.POST as Route, token, file)).data).toMatchObject({ inserted: 0 });

    // A long file is more than other requests may send.
    const long = { ...file, rows: Array.from({ length: 1000 }, (_, i) => row((i % 28) + 1, '-5')) };
    expect(JSON.stringify(long).length).toBeGreaterThan(400_000);
    expect((await call(preview.POST as Route, token, long)).status).toBe(200);

    const stranger = await join('import-stranger@example.com');
    expect((await call(preview.POST as Route, stranger, file)).status).toBe(404);
    expect((await call(imports.POST as Route, stranger, file)).status).toBe(404);
    expect((await call(imports.POST as Route, null, file)).status).toBe(403);
  });

  it('moves money between two accounts without losing any', async () => {
    const token = await join('transfer@example.com');
    const { data: from } = await call(accounts.POST as Route, token, bank);
    const { data: to } = await call(accounts.POST as Route, token, { ...bank, name: 'Cash' });
    const move = (toAccountId: string) =>
      call(transfers.POST as Route, token, {
        fromAccountId: from.id,
        toAccountId,
        amount: '250',
        occurredOn: '2026-12-24',
      });
    expect((await move(from.id)).status).toBe(422);
    expect((await move(to.id)).status).toBe(200);

    const { data } = await call(accounts.GET as Route, token, undefined);
    const left = Object.fromEntries(
      data.accounts.map((a: { name: string; balanceMinor: string }) => [a.name, a.balanceMinor]),
    );
    expect(left).toEqual({ HDFC: '75000', Cash: '125000' });
  });

  it('finds payments, sums a month, and files everything paid to one place at once', async () => {
    const [token, other] = [await join('sort@example.com'), await join('not-sort@example.com')];
    const get = async (route: Route, query: string, who = token) => {
      const url = `http://localhost/api?${query}`;
      const headers = { authorization: `Bearer ${who}` };
      return (await route(new Request(url, { headers }), { params: Promise.resolve({}) })).json();
    };
    const pay = (who: string, accountId: string, description: string, occurredOn: string) =>
      call(transactions.POST as Route, who, {
        accountId,
        kind: 'expense',
        amount: '10',
        description,
        occurredOn,
      });
    const { data: mine } = await call(accounts.POST as Route, token, bank);
    const { data: theirs } = await call(accounts.POST as Route, other, bank);
    await pay(token, mine.id, 'Ravi Mart Stores', '2026-12-02');
    await pay(token, mine.id, 'RAVI MART STOR', '2026-12-02');
    await pay(token, mine.id, 'Ravi Mart Stores', '2026-11-30');
    await pay(token, mine.id, 'Asha', '2026-12-05');
    await pay(other, theirs.id, 'Ravi Mart Stores', '2026-12-02');

    const all = transactions.GET as Route;
    expect(await get(all, 'q=ravi&direction=out')).toMatchObject({
      total: 3,
      totals: [{ currency: 'INR', outMinor: '3000', inMinor: '0' }],
    });
    expect((await get(all, 'direction=in')).total).toBe(0);
    expect((await get(all, 'category=none&month=2026-12&pageSize=1')).total).toBe(3);

    expect(await get(unsorted.GET as Route, '')).toEqual([
      {
        key: 'ravimartstor',
        name: 'Ravi Mart Stores',
        count: 3,
        spentMinor: '3000',
        guess: 'Groceries',
      },
      { key: 'asha', name: 'Asha', count: 1, spentMinor: '1000', guess: null },
    ]);
    // Someone who pays back is a friend, not a shop.
    await call(transactions.POST as Route, token, {
      accountId: mine.id,
      kind: 'income',
      amount: '5',
      description: 'ASHA',
      occurredOn: '2026-12-06',
    });
    expect((await get(unsorted.GET as Route, ''))[1].guess).toBe('Friends & family');
    const file = (key: string) =>
      call(unsorted.POST as Route, token, { key, category: 'Groceries' });
    expect((await file('ravi%')).status).toBe(422);
    expect((await file('ravimartstor')).data).toEqual({ changed: 3, category: 'Groceries' });
    expect((await file('ravimartstor')).status).toBe(404);

    const { id } = (await call(accounts.GET as Route, token)).data.categories[0];
    expect(await get(spending.GET as Route, 'month=2026-12')).toEqual({
      spentMinor: '3000',
      categories: [
        { id, name: 'Groceries', spentMinor: '2000' },
        { id: 'none', name: 'No category', spentMinor: '1000' },
      ],
      places: [
        { name: 'Ravi Mart Stores', category: 'Groceries', count: 2, spentMinor: '2000' },
        { name: 'Asha', category: null, count: 1, spentMinor: '1000' },
      ],
      days: [
        { day: '2026-12-02', spentMinor: '2000' },
        { day: '2026-12-05', spentMinor: '1000' },
      ],
    });
    // One place holds every spelling of its name, and only those.
    const inPlace = 'from=2026-12-01&to=2026-12-31&place=';
    expect((await get(all, `${inPlace}Ravi%20Mart%20Stores`)).total).toBe(2);
    expect((await get(all, `${inPlace}Nobody`)).total).toBe(0);
    // Nobody else's payments moved.
    expect((await get(unsorted.GET as Route, '', other))[0].count).toBe(1);
  });

  it('takes a habit off the list, for its owner only', async () => {
    const token = await join('habit@example.com');
    const other = await join('not-habit@example.com');
    const { data: made } = await call(habits.POST as Route, token, { name: 'Walk' });
    expect((await call(habit.DELETE as Route, other, undefined, made.id)).status).toBe(404);
    expect((await call(habit.DELETE as Route, token, undefined, made.id)).status).toBe(200);
    expect((await call(habits.GET as Route, token, undefined)).data).toEqual([]);
  });

  it('writes, changes, pins and deletes a note', async () => {
    const token = await join('notes@example.com');
    const { data: made } = await call(notes.POST as Route, token, { title: 'Trip', body: 'Pack' });
    const other = await join('not-notes@example.com');
    expect((await call(note.PATCH as Route, other, { body: 'Mine' }, made.id)).status).toBe(404);
    expect((await call(note.PATCH as Route, token, { body: ' ' }, made.id)).status).toBe(422);
    await call(note.PATCH as Route, token, { body: 'Pack light', pinned: true }, made.id);

    const { data } = await call(notes.GET as Route, token, undefined);
    expect(data).toMatchObject([{ title: 'Trip', body: 'Pack light', pinned: true }]);
    expect((await call(notes.GET as Route, other, undefined)).data).toEqual([]);
    expect((await call(note.DELETE as Route, token, undefined, made.id)).status).toBe(200);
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

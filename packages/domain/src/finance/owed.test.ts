import { describe, expect, it } from 'vitest';
import { reminder, samePerson, settledBy, type Owed } from './owed';

const owed = (id: string, person: string, amountMinor: bigint, createdOn = '2026-12-01'): Owed => ({
  id,
  person,
  amountMinor,
  currency: 'INR',
  createdOn,
});
const paid = (name: string, amountMinor: bigint, day = '2026-12-05') => ({
  name,
  amountMinor,
  currency: 'INR',
  day,
});
const ids = (list: Owed[]) => list.map((o) => o.id);

describe('samePerson', () => {
  it('reads a first name, a full one and one the bank cut short', () => {
    expect(samePerson('Meera', 'MEERA RAO')).toBe(true);
    expect(samePerson('Meera Rao', 'MEERA R')).toBe(true);
    expect(samePerson('Meera Rao', 'MEERA SHAH')).toBe(false);
    expect(samePerson('Meera', 'MEERABAI STORES')).toBe(false);
    expect(samePerson('', 'MEERA RAO')).toBe(false);
  });
});

describe('settledBy', () => {
  it('ticks the exact amount, or everything when it adds up', () => {
    const open = [owed('a', 'Meera', 30_000n), owed('b', 'Meera', 12_000n)];
    expect(ids(settledBy(paid('MEERA RAO', 12_000n), open))).toEqual(['b']);
    expect(ids(settledBy(paid('MEERA RAO', 42_000n), open))).toEqual(['a', 'b']);
    expect(settledBy(paid('MEERA RAO', 20_000n), open)).toEqual([]);
  });

  it('leaves it alone when two people could have paid', () => {
    const open = [owed('a', 'Meera', 30_000n), owed('b', 'Meera Rao', 30_000n)];
    expect(settledBy(paid('MEERA RAO', 30_000n), open)).toEqual([]);
  });

  it('keeps apart who owes whom, other currencies, and payments from before', () => {
    const open = [owed('mine', 'Dev', -5_000n)];
    expect(settledBy(paid('DEV NAIR', 5_000n), open)).toEqual([]);
    expect(ids(settledBy(paid('DEV NAIR', -5_000n), open))).toEqual(['mine']);
    expect(settledBy({ ...paid('DEV NAIR', -5_000n), currency: 'USD' }, open)).toEqual([]);
    expect(settledBy(paid('DEV NAIR', -5_000n, '2026-11-30'), open)).toEqual([]);
  });
});

it('writes a reminder with what it is for', () => {
  const about = {
    totalMinor: 42_000n,
    currency: 'INR' as const,
    link: 'https://example.com/s/abc',
  };
  expect(reminder({ ...about, person: 'Meera Rao', notes: ['Dinner', 'Cab'] })).toMatch(
    /^Hi Meera, ₹420 for Dinner, Cab is still open/,
  );
  expect(reminder({ ...about, person: 'Dev', notes: [] })).toMatch(/^Hi Dev, ₹420 is still open/);
});

import { describe, expect, it } from 'vitest';
import { buyAdvice, canBuy, typedAmount, leftText } from './can-buy';

describe('canBuy', () => {
  const room = { freeMinor: 300_000n, days: 10, usualPerDayMinor: 20_000n };

  it('says yes while the days after still cover an ordinary day', () => {
    expect(canBuy(100_000n, room)).toEqual({
      verdict: 'yes',
      leftMinor: 200_000n,
      perDayMinor: 20_000n,
    });
  });

  it('says tight one paisa a day below that, and no once bills are touched', () => {
    expect(canBuy(100_010n, room).verdict).toBe('tight');
    expect(canBuy(300_000n, room).verdict).toBe('tight');
    expect(canBuy(300_001n, room)).toEqual({ verdict: 'no', leftMinor: -1n, perDayMinor: 0n });
    expect(canBuy(1n, { ...room, freeMinor: -500n }).verdict).toBe('no');
  });

  it('goes by half of what is free before it knows an ordinary day', () => {
    const fresh = { ...room, usualPerDayMinor: null };
    expect(canBuy(150_000n, fresh).verdict).toBe('yes');
    expect(canBuy(150_001n, fresh).verdict).toBe('tight');
  });

  it('puts the answer in words', () => {
    const zomato = { name: 'Zomato', averageMinor: 25_000n };
    expect(buyAdvice(100_000n, room, 'INR', zomato)).toMatchObject({
      title: 'Yes, you can.',
      text: 'You would have ₹200 a day left for 10 days. A normal day costs you ₹200.',
      same: 'That is about 4 of your Zomato payments.',
    });
    expect(buyAdvice(350_050n, room, 'INR').text).toBe('You would be ₹500 short.');
    expect(buyAdvice(1n, { ...room, freeMinor: 0n }, 'INR').text).toMatch(/spoken for/);
  });

  it('reads what is typed, half-typed or not', () => {
    expect(typedAmount('1,999', 'INR')).toBe(199_900n);
    expect(['', '.', '-5', 'abc'].map((t) => typedAmount(t, 'INR'))).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });
});

describe('leftText', () => {
  const ahead = {
    leftTodayMinor: 42_000n,
    tomorrowMinor: 40_000n,
    billsMinor: 900_000n,
    until: '2026-11-01',
    payday: 1,
    payer: null,
  };
  it('says what is left, and what tomorrow brings once today is spent', () => {
    expect(leftText(ahead, 'INR', '2026-10-24')).toBe('8 days to payday. ₹9,000 kept for bills.');
    expect(leftText({ ...ahead, leftTodayMinor: 0n }, 'INR', '2026-10-31')).toBe(
      "Today's share is spent. ₹400 a day from tomorrow. 1 day to payday.",
    );
    expect(
      leftText(
        { ...ahead, leftTodayMinor: 0n, tomorrowMinor: 0n, payday: null },
        'INR',
        '2026-10-24',
      ),
    ).toBe('Your bills need all of it. Counted for the next 30 days.');
  });
});

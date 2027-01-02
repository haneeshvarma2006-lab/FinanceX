import { describe, expect, it } from 'vitest';
import { buyAdvice, canBuy, leftText, todayFigure, typedAmount } from './can-buy';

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

  it('does not call a day on almost nothing a yes', () => {
    const lean = { freeMinor: 300_000n, days: 20, usualPerDayMinor: null, leftTodayMinor: 0n };
    expect(buyAdvice(20_000n, lean, 'INR')).toMatchObject({ verdict: 'tight' });
    const fine = buyAdvice(20_000n, { ...lean, freeMinor: 900_000n }, 'INR');
    expect(fine.verdict).toBe('yes');
    expect(fine.text).toMatch(/spent today's part/);
  });

  it('never shows ₹0 to someone with money left', () => {
    expect(todayFigure({ leftTodayMinor: 5n, tomorrowMinor: 9n }).minor).toBe(5n);
    expect(todayFigure({ leftTodayMinor: 0n, tomorrowMinor: 9n })).toEqual({
      minor: 9n,
      label: 'a day from tomorrow',
    });
    expect(todayFigure({ leftTodayMinor: 0n, tomorrowMinor: 0n }).label).toBe('left today');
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
      "You have spent today's part. 1 day to payday. ₹9,000 kept for bills.",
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

import { describe, expect, it } from 'vitest';
import { barColor, dark, light } from '@nestedflow/tokens';
import {
  budgetText,
  budgetsText,
  noteLines,
  spentPercent,
  dayAfter,
  plainNumber,
  shortDay,
  toIsoDate,
  typedDate,
  goalText,
  isRealDay,
  monthsAfter,
} from '../../apps/mobile/src/format';
import { toRgb } from '../../apps/mobile/src/oklch';
import { spending } from '../../apps/mobile/src/spending';

/** The phone app's own small helpers (apps/mobile/src). */

const hex = (rgba: string) =>
  `#${rgba
    .match(/\d+/g)!
    .slice(0, 3)
    .map((n) => Number(n).toString(16).padStart(2, '0'))
    .join('')}`;

describe('phone app helpers', () => {
  it('turns the shared colours into ones a phone can show', () => {
    expect(hex(toRgb(light.surfaceBase))).toBe(barColor.light);
    expect(hex(toRgb(dark.surfaceBase))).toBe(barColor.dark);
    expect(toRgb('oklch(1 0 0)')).toBe('rgba(255, 255, 255, 1)');
    expect(toRgb(light.accentSoft)).toMatch(/, 0\.08\)$/);
  });

  it('reads and writes days', () => {
    expect(typedDate('2412199')).toBe('24/12/199');
    expect(toIsoDate('24/12/1999')).toBe('1999-12-24');
    expect(toIsoDate('24/12/19')).toBe('24/12/19');
    expect(isRealDay('29/02/2008')).toBe(true);
    expect(isRealDay('01/44/2007')).toBe(false);
    expect(isRealDay('30/02/2007')).toBe(false);
    expect(isRealDay('01/04/20')).toBe(false);
    expect(dayAfter('2026-12-31', 1)).toBe('2027-01-01');
    expect(shortDay('2026-12-23', '2026-12-24')).toBe('Yesterday');
    expect(shortDay('2025-10-17', '2026-12-24')).toBe('17 Oct 2025');
  });

  it('drops empty decimals from quantities', () => {
    expect(['10.00000000', '12.50', '100', '0.00100000'].map(plainNumber)).toEqual([
      '10',
      '12.5',
      '100',
      '0.001',
    ]);
  });

  it('adds up where the money went, only for days it has in full', () => {
    const pay = (occurredOn: string, amountMinor: string, categoryId: string, currency = 'INR') =>
      ({ kind: 'expense', occurredOn, amountMinor, categoryId, currency }) as const;
    const category = new Map([...'abcdef'].map((id) => [id, id.toUpperCase()]));
    const of = (payments: Parameters<typeof spending>[0]['payments'], hasOlder: boolean) =>
      spending({ payments, hasOlder, category, currency: 'INR', today: '2026-12-24' });

    const payments = [
      pay('2026-12-24', '-10050', 'a'),
      { ...pay('2026-12-24', '900000', 'a'), kind: 'income' as const },
      pay('2026-12-23', '-9999', 'b', 'USD'),
      pay('2026-12-22', '-50', 'a'),
      pay('2026-12-20', '-700', 'b'),
    ];
    expect(of(payments, true)).toEqual({
      from: '2026-12-21',
      total: 10100n,
      rows: [['A', 10100n]],
      skipped: true,
    });
    expect(of(payments, false)).toMatchObject({ from: '2026-11-25', total: 10800n });

    const six = [...'abcdef'].map((id, i) => pay('2026-12-24', `-${600 - i * 100}`, id));
    expect(of(six, false).rows.slice(3)).toEqual([
      ['D', 300n],
      ['Everything else', 300n],
    ]);
    expect(of(six.slice(0, 5), false).rows).toHaveLength(5);
  });

  it('says how far a goal is, and never lands in the wrong month', () => {
    const goal = { currentLabel: '3', targetLabel: '12', daysRemaining: 1, offTrack: true };
    expect(goalText(goal, 'books')).toBe('3 of 12 books, 1 day left, behind');
    expect(goalText({ ...goal, daysRemaining: -2 })).toBe('3 of 12, past its date');
    expect(
      goalText({
        currentLabel: 'Not yet',
        targetLabel: 'Done',
        daysRemaining: null,
        offTrack: false,
      }),
    ).toBe('Not yet');
    expect(monthsAfter('2026-08-31', 6)).toBe('2027-02-28');
    expect(monthsAfter('2026-12-24', 1)).toBe('2027-01-24');
  });

  it('says what is left of a limit, and what a note is about', () => {
    const food = { limitMinor: '60000', spentMinor: '12050', currency: 'INR' };
    expect(budgetText(food)).toBe('₹479.50 left of ₹600.00');
    expect(spentPercent(food)).toBe(20);
    expect(budgetText({ ...food, spentMinor: '60100' })).toBe('Over by ₹1.00');
    expect(budgetsText([food, { ...food, spentMinor: '60001' }])).toBe(
      '1 over the limit this month',
    );
    expect(noteLines({ title: null, body: '\n Milk \n\nEggs' })).toEqual({
      title: 'Milk',
      detail: 'Eggs',
    });
    expect(noteLines({ title: 'Trip', body: '' })).toEqual({ title: 'Trip', detail: '' });
    expect(noteLines({ title: null, body: '' }).title).toBe('Handwritten page');
  });
});

import { describe, expect, it } from 'vitest';
import { barColor, dark, light } from '@nestedflow/tokens';
import {
  dayAfter,
  plainNumber,
  shortDay,
  toIsoDate,
  typedDate,
} from '../../apps/mobile/src/format';
import { toRgb } from '../../apps/mobile/src/oklch';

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
});

import { describe, expect, it } from 'vitest';
import { exact, fixedDecimal } from './columns';

describe('money', () => {
  it('refuses an amount SQLite could not give back exactly', () => {
    expect(exact(9_007_199_254_740_991n)).toBe(9_007_199_254_740_991);
    expect(() => exact(9_007_199_254_740_993n)).toThrow(RangeError);
  });
});

describe('fixedDecimal', () => {
  it.each([
    ['1.5', 8, '1.50000000'],
    ['-0.1', 2, '-0.10'],
    ['.5', 2, '0.50'],
    ['12345678901234567.12345678', 8, '12345678901234567.12345678'],
    ['0.000000005', 8, '0.00000001'],
    ['0.999999999', 8, '1.00000000'],
    ['-0.001', 2, '0.00'],
    ['1e-7', 8, '0.00000010'],
    ['7', 0, '7'],
  ])('%s at %i places is %s', (value, scale, expected) => {
    expect(fixedDecimal(value, scale)).toBe(expected);
  });

  it.each(['', '.', 'abc', 'NaN', 'Infinity', '1,000'])('refuses %j', (value) => {
    expect(() => fixedDecimal(value, 8)).toThrow(RangeError);
  });
});

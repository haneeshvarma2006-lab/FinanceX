import { describe, expect, it } from 'vitest';
import { brandLook, contrast, sliceAt, wheelOf } from './wheel';

const row = (name: string, spentMinor: bigint) => ({ id: name, name, spentMinor });

describe('the spending wheel', () => {
  it('goes round once, with the small ones together', () => {
    const slices = wheelOf(
      [900, 700, 500, 300, 200, 100, 50, 25].map((n) => row(`P${n}`, BigInt(n))),
    );
    expect(slices).toHaveLength(7);
    expect(slices.at(-1)).toMatchObject({ name: 'Everything else', spentMinor: 75n });
    expect(slices.at(-1)!.from + slices.at(-1)!.share).toBeCloseTo(1, 4);
    expect(new Set(slices.map((s) => s.look.light.fill)).size).toBe(7);
  });

  it('gives a person no colour that looks like a brand beside them', () => {
    const warm = ['Amazon', 'Swiggy', 'Blinkit'].map((name) => row(name, 9n));
    const [, , , person] = wheelOf([...warm, row('Meera Rao', 1n)]);
    expect(['#f47230', '#f2a600']).not.toContain(person!.look.light.fill);
  });

  it('keeps the name of a single one left over, and leaves out what cost nothing', () => {
    expect(wheelOf([7, 6, 5, 4, 3, 2, 1, 0].map((n) => row(`P${n}`, BigInt(n)))).at(-1)!.name).toBe(
      'P1',
    );
    expect(wheelOf([])).toEqual([]);
  });

  it('knows the slice under the finger', () => {
    const slices = wheelOf([row('Zomato', 50n), row('Swiggy', 25n), row('Uber', 25n)]);
    expect(sliceAt(slices, 1, 0)?.name).toBe('Zomato');
    expect(sliceAt(slices, -1, 1)?.name).toBe('Swiggy');
    expect(sliceAt(slices, -1, -1)?.name).toBe('Uber');
  });

  it('shows brands in their colours, as words that can be read in both themes', () => {
    expect(brandLook('Zomato')?.light.fill).toBe('#e23744');
    expect(brandLook('ZOMATO ONLINE ORDER')?.light.fill).toBe('#e23744');
    expect(brandLook('Sharma Sweets')).toBeUndefined();
    for (const name of ['Zomato', 'Blinkit', 'Uber', 'Ola', 'IRCTC']) {
      const { light, dark } = brandLook(name)!;
      expect(contrast(light.word, '#ffffff')).toBeGreaterThanOrEqual(4.5);
      expect(contrast(dark.word, '#1c1e24')).toBeGreaterThanOrEqual(4.5);
      expect(contrast(light.ink, light.fill)).toBeGreaterThanOrEqual(3);
      expect(contrast(dark.ink, dark.fill)).toBeGreaterThanOrEqual(3);
    }
  });
});

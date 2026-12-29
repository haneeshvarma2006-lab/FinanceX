import { expect, it } from 'vitest';
import { placesIn, reviewPayments } from './review';
import { sampleStatement } from './sample';

it('is read whole, with one person left to sort', () => {
  for (const today of ['2026-12-29', '2027-03-05']) {
    const { body, mapping } = sampleStatement(today);
    const { payments, unread } = reviewPayments(body, mapping, 'INR', {}, new Map());
    expect(unread).toEqual([]);
    expect(payments).toHaveLength(16);
    expect(payments.every((p) => p.occurredOn < today)).toBe(true);
    expect(payments[0]).toMatchObject({ amountMinor: 4_800_000n });
    const places = placesIn(payments);
    expect(places.filter((p) => p.category === null).map((p) => p.name)).toEqual(['Asha Sample']);
    expect(places.find((p) => p.name === 'Zomato')).toMatchObject({ count: 3, category: 'Food' });
  }
});

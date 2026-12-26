import { describe, expect, it } from 'vitest';
import { importRows, placesIn, reviewPayments, understandTable } from './review';
import { tableFromCsv } from './statement';

const table = understandTable(
  tableFromCsv(
    `My Bank,,\nDate,Narration,Withdrawal,Deposit\n` +
      `01/10/2026,UPI-SWIGGY-SWIGGY8@YBL-YESB0YBLUPI-412345678901,250.00,\n` +
      `02/10/2026,UPI-SWIGGY-SWIGGY8@YBL-YESB0YBLUPI-412345678902,100.00,\n` +
      `03/10/2026,UPI-RAVI KUMAR-RAVI@OKSBI-SBIN0001234-412345678903,75.00,\n` +
      `04/10/2026,NEFT SALARY ACME,,5000.00\n` +
      `Total,,425.00,5000.00\n`,
  ),
  'csv',
)!;
const review = (known = {}, chosen = new Map<string, string | null>()) =>
  reviewPayments(table.body, table.mapping, 'INR', known, chosen);

describe('reviewPayments', () => {
  it('files a place by this choice, then the last one, then a guess', () => {
    const { payments, unread } = review();
    expect(payments.map((p) => [p.name, p.category])).toEqual([
      ['Swiggy', 'Food'],
      ['Swiggy', 'Food'],
      ['Ravi Kumar', null],
      [expect.any(String), null],
    ]);
    expect(unread).toHaveLength(1); // The totals line has no date.

    const { key } = payments[0]!;
    expect(review({ [key]: 'Treats' }).payments[0]).toMatchObject({ category: 'Treats' });
    const picked = review({ [key]: 'Treats' }, new Map([[key, null]])).payments;
    expect(picked[1]).toMatchObject({ category: null, source: 'yours' });
  });

  it('lists each place once, unsorted first, and sends every row', () => {
    const { payments } = review();
    expect(placesIn(payments).map((p) => [p.name, p.count, p.spentMinor])).toEqual([
      ['Ravi Kumar', 1, 7500n],
      ['Swiggy', 2, 35000n],
    ]);
    expect(importRows(payments, (i) => i !== 0).map((r) => [r.amountMinor, r.selected])).toEqual([
      ['-25000', false],
      ['-10000', true],
      ['-7500', true],
      ['500000', true],
    ]);
  });
});

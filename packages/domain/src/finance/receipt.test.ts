import { describe, expect, it } from 'vitest';
import { readReceipt, textFromPhoto } from './receipt';

/**
 * Bill text in the shapes Tesseract returns for common Indian receipts.
 * Synthetic: written to the layout of each kind of bill, not copied from a
 * real one. Real-photo accuracy is measured separately, on real bills.
 */

const TODAY = '2026-10-12';
const read = (text: string) => readReceipt(text, 'INR', TODAY);

describe('readReceipt', () => {
  it('reads a restaurant bill: grand total over subtotal, tax and savings', () => {
    const guess = read(`
      SPICE GARDEN RESTAURANT
      12, MG Road, Bengaluru 560001
      GSTIN: 29ABCDE1234F1Z5
      Ph: 9876543210
      Bill No: 4521   Date: 11/10/2026  Time: 21:42
      Table: 7
      Paneer Tikka        1   320.00
      Butter Naan         4   240.00
      Sub Total               1,560.00
      CGST 2.5%                  39.00
      SGST 2.5%                  39.00
      Round Off                   0.00
      Grand Total         Rs. 1,638.00
      Thank you! Visit again
    `);
    expect(guess).toMatchObject({
      total: '1638.00',
      totalMinor: 163800n,
      confidence: 'high',
      date: '2026-10-11',
      merchant: 'Spice Garden Restaurant',
      categoryHint: 'Food',
    });
  });

  it('reads a fuel pump slip with the amount on its own label', () => {
    const guess = read(`
      INDIAN OIL
      COCO NH-44 SERVICE STATION
      Receipt No: 000231
      Date: 05-10-26 Time: 08:15
      Product: PETROL
      Rate (Rs/L): 102.86
      Volume (L): 4.86
      Amount: 500.00
      Vehicle No: KA01AB1234
    `);
    expect(guess).toMatchObject({
      total: '500.00',
      date: '2026-10-05',
      merchant: 'Indian Oil',
      categoryHint: 'Fuel',
    });
  });

  it('reads a quick-commerce invoice, ignoring "you saved" and item totals', () => {
    const guess = read(`
      Tax Invoice
      blinkit
      Order ID: 2861574409123
      Invoice Date: 12-Oct-2026
      Total Items 6
      Item Total ₹ 486
      You saved ₹ 64
      Delivery charge ₹ 0
      Bill Amount ₹ 422
    `);
    expect(guess).toMatchObject({
      total: '422.00',
      confidence: 'high',
      date: '2026-10-12',
      merchant: 'Blinkit',
      categoryHint: 'Groceries',
    });
  });

  it('reads a marketplace invoice with the figure on the line after its label', () => {
    const guess = read(`
      amazon.in
      Tax Invoice/Bill of Supply/Cash Memo
      Order Date: Oct 8, 2026
      Invoice Number: IN-BLR8-1234567
      Total Amount
      ₹ 2,499.00
      Amount in Words: Two Thousand Four Hundred Ninety-nine only
    `);
    expect(guess).toMatchObject({
      total: '2499.00',
      date: '2026-10-08',
      merchant: 'Amazon',
      categoryHint: 'Shopping',
    });
  });

  it('reads a hotel folio with Indian digit grouping', () => {
    const guess = read(`
      HOTEL SEA BREEZE
      Guest Folio
      Check-in 03/10/2026  Check-out 05/10/2026
      Room Charges 2 nights        9,000.00
      Food & Beverage             1,250.00
      Total                      10,250.00
      GST 12%                     1,230.00
      Net Payable              11,480.00
    `);
    expect(guess).toMatchObject({ total: '11480.00', date: '2026-10-03', categoryHint: 'Travel' });
  });

  it('falls back to a rupee-marked amount, and admits when it found nothing', () => {
    expect(read(`Chai Point\nMasala chai ₹ 40\n₹ 60`)).toMatchObject({
      total: '60.00',
      confidence: 'low',
      merchant: 'Chai Point',
    });
    const blank = read(`smudged photo\nnothing legible 12 34`);
    expect(blank).toMatchObject({ total: null, totalMinor: null, confidence: 'none' });
  });

  it('takes the amount in words over tax rates and blurred figures', () => {
    const invoice = (total: string, words: string) =>
      read(`
        amazon.in Tax Invoice/Bill of Supply/Cash Memo
        Sold By: More Retail Private Limited
        Order Date: 08.10.2026
        Description Unit Price Qty Net Amount Tax Rate Tax Type Tax Amount Total Amount
        1 Bread 200g t25.00 1 t25.00 0% IGST to.00 t25.00
        2 Chips 30.5g(28+2.5g) t9.52 1 t9.52 2.5% CGST t0.24 t10.00
        2.5% SGST t0.24
        TOTAL: ${total}
        Amount in Words:
        ${words}
      `);
    expect(invoice('t0.48 to1oo', 'Thirty Five only')).toMatchObject({
      total: '35.00',
      confidence: 'medium',
      merchant: 'Amazon',
    });
    expect(invoice('₹0.48 ₹35.00', 'Thirty-Five only')).toMatchObject({
      total: '35.00',
      confidence: 'high',
    });
    // Words that cannot all be read are not used.
    expect(invoice('₹0.48 ₹35.00', 'Thrty Fve only')).toMatchObject({ total: '35.00' });
  });

  it.each([
    ['Rupees One Lakh Two Thousand Three Hundred Forty Five Only', '102345.00'],
    ['Amount Chargeable (in words): INR Sixteen Hundred and Fifty Paise Only', '1600.50'],
    ['Amount in words: RupeesSixtyTwo and Paise Five only', '62.05'],
    ['Amount in Words:\nOne Hundred Five aniy', '105.00'],
    ['Total in words: INR Nine Hundred Only\nTax Amount (in words): INR Ninety Only', '900.00'],
  ])('reads %s', (text, total) => {
    expect(read(text).total).toBe(total);
  });

  it('reads a form whose figures are printed a row below their labels', () => {
    const pharmacy = (net: string) => `
      SHANTI MEDICAL STORES
      Date 08-11-2026 18:05
      SN PRODUCT NAME HSN BATCH EXP QTY MRP DISC AMOUNT GST
      1 TABLET 5MG TAB 10S AB12 06/28 3 204.12 15 520.80 5
      Terms & Conditions Gross Amount
      No Return On Cutting Strips Discount Amt 612.35
      Medicines can be returned Round off 91.85
      in 10 Days with original Bill Net Amount ${net}
      CGST Amt: 12.39 521.00
    `;
    // The label is level with a count of days, or with the round off.
    expect(read(pharmacy('\n0.50'))).toMatchObject({
      total: '521.00',
      confidence: 'high',
      merchant: 'Shanti Medical Stores',
    });
    expect(read(pharmacy('0.50'))).toMatchObject({ total: '521.00', confidence: 'high' });
    expect(read(pharmacy('0.50').replace('91.85', '99.85'))).toMatchObject({
      total: '521.00',
      confidence: 'medium',
    });
    // And with no label legible at all.
    expect(
      read(pharmacy('0.50').replace(/Gross|Discount|Round off|Net|Amount|Amt/g, '')),
    ).toMatchObject({ total: '521.00', confidence: 'medium' });
  });

  it('is not misled by the cash handed over, or by a count of items', () => {
    const shop = read(`
      CITY SUPERMARKET
      Total Items: 4
      Rice 5kg 380.00
      Soap 3 90.00
      Total 470.00
      Cash 1000.00
      Change 530.00
    `);
    expect(shop).toMatchObject({ total: '470.00' });
    expect(read(`Kirana\nMilk 56.00\nEggs 84.00\nTotal 2\n140.00`).total).toBe('140.00');
  });

  it('never takes a phone, order or GST number, or a future date', () => {
    const guess = read(`
      Corner Bakery
      Phone 9876543210  GSTIN 29ABCDE1234F1Z5
      Order 2861574409123
      Date 12/12/2026
      Total 150
    `);
    expect(guess.total).toBe('150.00');
    expect(guess.date).toBeNull(); // December 2026 has not happened yet
  });
});

describe('textFromPhoto', () => {
  it('puts a label and its price back on one line of a bill held at a slope', () => {
    const lean = 0.06;
    const piece = (text: string, x: number, y: number, width: number) => {
      const at = (dx: number, dy: number) => [x + dx, y + dy + (x + dx) * lean];
      return { text, corners: [...at(0, 0), ...at(width, 0), ...at(width, 40), ...at(0, 40)] };
    };
    const text = textFromPhoto([
      piece('₹412.00', 900, 200, 160),
      piece('GRAND TOTAL', 40, 202, 300),
      piece('SHARMA SWEETS', 200, 20, 500),
      piece('392.38', 900, 120, 150),
      piece('Sub Total', 40, 118, 220),
    ]);
    expect(text).toBe('SHARMA SWEETS\nSub Total 392.38\nGRAND TOTAL ₹412.00');
    expect(read(text)).toMatchObject({ total: '412.00', merchant: 'Sharma Sweets' });
  });
});

import { describe, expect, it } from 'vitest';
import { looksLikeFriend, placeNames, suggestCategory } from './categorize';

describe('suggestCategory', () => {
  it.each([
    // Brands under their company's name.
    ['UPI-BLINK COMMERCE PVT LTD-BLINKIT@HDFCBANK-412345678901', 'Groceries'],
    ['UPI-ROPPEN TRANSPORTATION-RAPIDO@AXB-412345678901', 'Transport'],
    ['UPI-DISTRICT MOVIE TICKET-DISTRICT@PTYBL-412345678901', 'Entertainment'],
    ['UPI/DISTRICT COURT FEES/412345678901/UPI', null],
    // A shop under its owner's name, and a person.
    ['UPI-MOHAN LAL-Q412345678@YBL-YESB0YBLUPI-412345678901', 'Local shops'],
    ['UPI-MOHAN LAL-PAYTMQR2810050501@PAYTM-412345678901', 'Local shops'],
    ['UPI-MOHAN LAL-GPAY-11234567890@OKBIZAXIS-412345678901', 'Local shops'],
    ['UPI-MOHAN MEDICALS-Q412345678@YBL-412345678901', 'Health'],
    ['UPI-MOHAN LAL-MOHANLAL@OKSBI-SBIN0001234-412345678901', null],
    ['UPI-MOHAN LAL-9000000001@YBL-SBIN0001234-412345678901', null],
    // A mandate says little; what it is for says more.
    ['UPI-SOME APP-SOMEAPP@AXB-AUTOPAY-412345678901', 'Subscriptions'],
    ['UPI-ZERODHA-ZERODHA@AXB-AUTOPAY SIP-412345678901', 'Investments'],
  ])('%s → %s', (line, category) => {
    expect(suggestCategory(line, -100n)).toBe(category);
  });
});

it('knows a friend by the money that came back', () => {
  expect(looksLikeFriend('ashakumar', ['acmeltd', 'ashakumari'])).toBe(true);
  expect(looksLikeFriend('ashakumar', ['acmeltd'])).toBe(false);
});

it('gives one place one name, however it was paid', () => {
  expect(
    Object.fromEntries(
      placeNames([
        'Swiggy',
        'Bundl Technologies',
        'Swiggy Instamart',
        'Blink Commerce Pvt Ltd',
        'Sunrise Beverag',
        'Sunrise Beverages',
        'Asha',
        '—',
      ]),
    ),
  ).toEqual({
    Swiggy: 'Swiggy',
    'Bundl Technologies': 'Swiggy',
    'Swiggy Instamart': 'Swiggy Instamart',
    'Blink Commerce Pvt Ltd': 'Blinkit',
    'Sunrise Beverag': 'Sunrise Beverages',
    'Sunrise Beverages': 'Sunrise Beverages',
    Asha: 'Asha',
    '—': '—',
  });
});

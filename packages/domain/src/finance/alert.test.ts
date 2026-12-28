import { describe, expect, it } from 'vitest';
import { readAlert } from './alert';

/** Message shapes as banks and UPI apps send them, with made-up details. */
describe('readAlert', () => {
  it.each([
    [
      'HDFC UPI',
      'Sent Rs.250.00\nFrom HDFC Bank A/C *1234\nTo SWIGGY\nOn 23/12/26\nRef 612345678901\nNot You?\nCall 18002586161',
      ['expense', '250.00', 'Swiggy', '612345678901'],
    ],
    [
      'HDFC card',
      'Spent Rs.1,299 On HDFC Bank Card 1234 At BLINKIT On 2026-12-23:19:41:02.Not You? To Block+Reissue Call 18002586161',
      ['expense', '1299', 'Blinkit', null],
    ],
    [
      'SBI UPI, no currency',
      'Dear UPI user A/C X1234 debited by 20.0 on date 23Dec26 trf to RAVI KUMAR Refno 612345678902. If not u? call 1800111109. -SBI',
      ['expense', '20.0', 'Ravi Kumar', '612345678902'],
    ],
    [
      'ICICI UPI, which says debited and credited',
      'ICICI Bank Acct XX123 debited for Rs 240.00 on 23-Dec-26; ZOMATO credited. UPI:612345678903. Call 18002662 for dispute.',
      ['expense', '240.00', 'Zomato', '612345678903'],
    ],
    [
      'ICICI card, with a limit',
      'INR 1,299.00 spent using ICICI Bank Card XX1234 on 23-Dec-26 on AMAZON. Avl Limit: INR 50,000.00. If not you, call 18002662.',
      ['expense', '1299.00', 'Amazon', null],
    ],
    [
      'Axis UPI',
      'INR 500.00 debited\nA/c no. XX1234\n23-12-26, 10:12:13\nUPI/P2M/612345678904/DMART READY\nNot you? SMS BLOCKUPI',
      ['expense', '500.00', 'Dmart Ready', '612345678904'],
    ],
    [
      'Kotak to a UPI id',
      'Sent Rs.100.00 from Kotak Bank AC X1234 to ravi.kumar@okaxis on 23-12-26.UPI Ref 612345678905. Not you, call us',
      ['expense', '100.00', 'Ravi Kumar', '612345678905'],
    ],
    [
      'balance before the amount',
      'Avl Bal Rs 9,000.00. A/c XX1234 debited Rs 45.50 at CHAI POINT on 23-12-26',
      ['expense', '45.50', 'Chai Point', null],
    ],
    [
      'a UPI app',
      'Payment successful\nYou paid ₹60 to Metro Card',
      ['expense', '60', 'Metro Card', null],
    ],
    [
      'a payment app, money in',
      'Payment received\nReceived ₹20\nfrom Asha K in your bank account',
      ['income', '20', 'Asha K', null],
    ],
    [
      'a payment app that names who sent it first',
      'ASHA K\nhas sent ₹20 to your bank account',
      ['income', '20', 'Asha K', null],
    ],
    [
      'a warning never to share an OTP',
      'Rs 80 debited from A/c XX1234 to TEA STALL on 23-12-26. Never share your OTP or PIN.',
      ['expense', '80', 'Tea Stall', null],
    ],
    [
      'a payment "of" an amount',
      'Payment of ₹120 to Uber successful',
      ['expense', '120', 'Uber', null],
    ],
    [
      'cash',
      'Rs.2000 withdrawn from A/c XX1234 on 23-12-26. Avl bal Rs.8000',
      ['expense', '2000', null, null],
    ],
    [
      'money in',
      'Rs.5000.00 credited to HDFC Bank A/c XX1234 on 23-12-26 from VPA asha@okaxis (UPI 612345678906)',
      ['income', '5000.00', 'Asha', '612345678906'],
    ],
    ['money in from an app', 'Rahul Sharma paid you ₹500', ['income', '500', 'Rahul Sharma', null]],
    [
      'SBI money in',
      'Dear SBI User, your A/c X1234-credited by Rs.700 on 23Dec26 transfer from ASHA RAO Ref No 612345678907 -SBI',
      ['income', '700', 'Asha Rao', '612345678907'],
    ],
  ])('reads %s', (_name, text, [kind, amount, payee, reference]) => {
    // Every dated message above is of 23 December 2026, each bank in its own way.
    const day = /23.?(?:12|Dec)|12-23/.test(text) ? '2026-12-23' : null;
    expect(readAlert(text)).toEqual({ kind, amount, payee, reference, day });
  });

  it.each([
    '123456 is the OTP for your payment of Rs 500.00 at AMAZON. Do not share it.',
    'OTP is 482913 for Rs 750 spent at UBER',
    'Asha has requested Rs 500 from you on Google Pay',
    'Rs 649 will be debited from A/c XX1234 on 25-12-26 for NETFLIX',
    'Your credit card bill of Rs 12,000 is due on 05-01-27',
    'Payment of Rs 300 to SWIGGY failed. Any amount debited will be refunded',
    'You are pre-approved! Rs 5,00,000 credited to your account in minutes',
    'Payment of Rs 9,000 received towards your HDFC Bank Credit Card XX1234',
    'Your parcel has been sent',
    'Lunch at 1?',
    '',
  ])('ignores: %s', (text) => {
    expect(readAlert(text)).toBeNull();
  });

  it('is quick on a long hostile message', () => {
    const started = Date.now();
    readAlert(`paid rs 1 to ${'a '.repeat(2000)}`);
    readAlert(`paid rs ${'1,'.repeat(2000)}`);
    expect(Date.now() - started).toBeLessThan(500);
  });
});

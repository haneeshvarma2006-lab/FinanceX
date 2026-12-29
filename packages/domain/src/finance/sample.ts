import { understandTable } from './review';
import { tableFromCsv } from './statement';

/** Days ago, the line as a bank prints it, money out, money in. Every name and number is made up. */
const LINES: readonly (readonly [number, string, number, number])[] = [
  [27, 'NEFT CR-SAMP0000001-SAMPLE COMPANY PVT LTD-SALARY', 0, 48000],
  [26, 'UPI/SAMPLE HOMES RENT/600000000001/UPI', 14000, 0],
  [25, 'UPI-ZOMATO-ZOMATO@SAMPLE-600000000002-UPI', 412, 0],
  [23, 'UPI-BLINKIT-BLINKIT@SAMPLE-600000000003-UPI', 864, 0],
  [22, 'UPI-UBER INDIA-UBER@SAMPLE-600000000004-UPI', 236, 0],
  [20, 'POS AMAZON PAY INDIA 600000000005', 2499, 0],
  [18, 'UPI-SWIGGY-SWIGGY@SAMPLE-600000000006-UPI', 538, 0],
  [16, 'UPI-NETFLIX-NETFLIX@SAMPLE-600000000007-UPI', 199, 0],
  [15, 'UPI-ZOMATO-ZOMATO@SAMPLE-600000000008-UPI', 685, 0],
  [13, 'UPI-JIO RECHARGE-JIO@SAMPLE-600000000009-UPI', 349, 0],
  [11, 'UPI-BLINKIT-BLINKIT@SAMPLE-600000000010-UPI', 1120, 0],
  [9, 'UPI-IRCTC-IRCTC@SAMPLE-600000000011-UPI', 1240, 0],
  [7, 'UPI-ZOMATO-ZOMATO@SAMPLE-600000000012-UPI', 1290, 0],
  [5, 'UPI-UBER INDIA-UBER@SAMPLE-600000000013-UPI', 318, 0],
  [3, 'UPI-SWIGGY-SWIGGY@SAMPLE-600000000014-UPI', 447, 0],
  [2, 'UPI/ASHA SAMPLE/600000000015/UPI', 750, 0],
];

/** A made-up month, read the way a real file is. To look at only: it is never saved to an account. */
export function sampleStatement(today: string) {
  const rows = LINES.map(([ago, line, out, into]) => {
    const day = new Date(Date.parse(`${today}T00:00:00Z`) - ago * 86_400_000).toISOString();
    return [day.slice(0, 10), line, out || '', into || ''].join(',');
  });
  const csv = ['Date,Narration,Withdrawal Amt.,Deposit Amt.', ...rows].join('\n');
  return understandTable(tableFromCsv(csv), 'csv')!;
}

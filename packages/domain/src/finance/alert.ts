import { cleanNarration } from './categorize';
import { parseStatementDate } from './statement';

/**
 * Reading one bank SMS or payment-app notification, as Indian banks and UPI
 * apps write them. Anything that is not plainly a finished payment (a
 * one-time password, a request for money, a bill that is due, an offer)
 * reads as null: a payment missed is easier to notice than one invented.
 */
export type Alert = {
  kind: 'income' | 'expense';
  /** Plain decimal rupees, for `parseAmount`. */
  amount: string;
  payee: string | null;
  /** The bank's own reference, when the message carries one. */
  reference: string | null;
  /** The day the message names, YYYY-MM-DD: it may be read days later. */
  day: string | null;
};

const NOT_A_PAYMENT = new RegExp(
  [
    // A one-time password, but not the "never share your OTP" banks add to everything.
    String.raw`\b\d{4,8}\b[^.\n]{0,30}\b(?:otp|one[- ]time)\b|\botp\b[^.\n]{0,40}\b\d{4,8}\b`,
    String.raw`\b(?:requested|requesting|requests|(?:collect|payment|money) request)\b`,
    String.raw`\b(?:will be|shall be|is due|due (?:on|date|by)|overdue|bill generated)\b`,
    String.raw`\b(?:fail(?:ed|ure)?|declined|unsuccessful|not processed|pending)\b`,
    String.raw`\b(?:pre-?approved|eligible|apply now)\b`,
    // Adverts from payment apps.
    String.raw`\b(?:win|earn|get|claim) (?:up ?to|flat|assured|(?:rs\.?|inr|₹) ?\d)|\b(?:invite|refer) (?:and|&|a|your)\b`,
    // Paying off a card is not income.
    String.raw`\b(?:received|credited) (?:towards|on|to|for) your .{0,30}credit card`,
  ].join('|'),
  'i',
);

// The first of these in the message decides: "Acct debited for Rs 240; ZOMATO
// credited" is money out.
const DIRECTION =
  /\b(?:(paid you|sent you|sent \S+(?: \d\S*)? to your (?:bank )?(?:account|a\/c)|credited|received|deposited|refunded)|(debited|spent|sent|paid|withdrawn|purchase|payment of \S+ ?\S* to))\b/i;

const AMOUNT = /(?:\brs\.?|\binr\.?|₹)\s*(\d[\d,]*(?:\.\d{1,2})?)(?![\d,]*\d)/gi;
/** SBI leaves the currency out: "debited by 20.0". */
const BARE_AMOUNT = /\b(?:debited|credited) (?:by|for|with) (\d[\d,]*(?:\.\d{1,2})?)(?!\d)/i;
/** What stands before an amount that is a balance or a limit, not the payment. */
const BALANCE = /\b(bal|balance|limit|lmt|avl|avbl)\b[^₹\d]{0,12}$/i;

const NAME = String.raw`([A-Za-z][^\n;,()]{0,80}?)`;
const END = String.raw`(?=\s+(?:on|via|in your|using|from|ref|refno|upi|avl|bal|not|if|is|at|was|has|successful(?:ly)?)\b|\s*[\n;,(]|\.(?:\s|$)|\.[A-Z]|\s*$)`;
const PAYEE = {
  expense: [
    /\bUPI\/(?:P2[AM]\/)?\d+\/([^/\n]+)/gi,
    /\bto\s+(?:VPA\s+)?([\w.-]+@[a-z]+)/gi,
    new RegExp(String.raw`;\s*${NAME} credited\b`, 'gi'),
    new RegExp(String.raw`\b(?:to|at)\s+${NAME}${END}`, 'gi'),
    // ICICI cards: "on 23-Dec-26 on AMAZON".
    new RegExp(String.raw`\d\s+on\s+${NAME}${END}`, 'gi'),
  ],
  income: [
    /\bUPI\/(?:P2[AM]\/)?\d+\/([^/\n]+)/gi,
    /\bfrom\s+(?:VPA\s+)?([\w.-]+@[a-z]+)/gi,
    new RegExp(
      String.raw`(?:^|\n)\s*${NAME}\s+(?:has )?(?:paid you|sent (?:you|\S+(?: \d\S*)? to your))\b`,
      'gi',
    ),
    new RegExp(String.raw`\b(?:from|by)\s+${NAME}${END}`, 'gi'),
  ],
};
/** "to your account" and "from HDFC Bank A/c" name the person's own side. */
const OWN_SIDE = /^(your|you|a\/?c|acct?|account|rs|inr)\b|\b(a\/?c|acct?|account|bank card)\b/i;

/** 23/12/26, 23-12-2026, 2026-12-23, 23-Dec-26 and SBI's 23Dec26. */
const DATE =
  /(?<![\d/-])(?:\d{4}-\d{2}-\d{2}|\d{1,2}([-/])\d{1,2}\1(?:\d{4}|\d{2})|(\d{1,2})[- ]?([A-Za-z]{3})[- ]?(\d{4}|\d{2}))(?!\d)/g;

/** Longer than any bank's message, short enough to read at once. */
const MAX_ALERT_LENGTH = 1000;

export function readAlert(message: string): Alert | null {
  const text = message.slice(0, MAX_ALERT_LENGTH);
  if (NOT_A_PAYMENT.test(text)) return null;
  const direction = DIRECTION.exec(text);
  if (!direction) return null;
  const kind = direction[1] ? 'income' : 'expense';

  const amount =
    [...text.matchAll(AMOUNT)].find((m) => !BALANCE.test(text.slice(0, m.index)))?.[1] ??
    BARE_AMOUNT.exec(text)?.[1];
  if (!amount) return null;

  const payee = PAYEE[kind]
    .flatMap((pattern) => [...text.matchAll(pattern)].map((m) => m[1]!.trim()))
    .find((name) => name && !OWN_SIDE.test(name));

  return {
    kind,
    amount: amount.replaceAll(',', ''),
    // The rail's name lets `cleanNarration` read a person's name off a UPI id.
    payee: payee ? cleanNarration(payee.includes('@') ? `UPI ${payee}` : payee) : null,
    // UPI, IMPS and NEFT references are twelve digits; phone numbers are fewer.
    reference: /(?<!\d)\d{12}(?!\d)/.exec(text)?.[0] ?? null,
    day:
      [...text.matchAll(DATE)]
        .map((m) => parseStatementDate(m[3] ? `${m[2]}-${m[3]}-${m[4]}` : m[0], 'dmy'))
        .find(Boolean) ?? null,
  };
}

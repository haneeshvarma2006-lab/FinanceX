import { toDecimalString, type Currency } from '../money/index';
import { parseStatementAmount, parseStatementDate } from './statement';
import { linesOf } from './statement-pdf';

/**
 * Turning the text read off a bill into an expense: the total, the date and
 * the shop.
 *
 * The text comes from a reader running on the user's own phone, so this is
 * deliberately plain: keyword rules, not a model. It never guesses silently —
 * every field it fills is shown for the user to check, and a field it is not
 * sure of is left empty rather than filled with the biggest number in sight.
 *
 * Amounts go straight from text to integer minor units; never a float.
 */

export type ReceiptGuess = {
  /** Positive minor units, or null when no total could be found. */
  totalMinor: bigint | null;
  /** The total as typed into a form, e.g. "1234.50". */
  total: string | null;
  /** How the total was found: a labelled grand total, a plain "total", or a ₹ amount. */
  confidence: 'high' | 'medium' | 'low' | 'none';
  /** YYYY-MM-DD, or null. */
  date: string | null;
  merchant: string | null;
  /** A category name to look for among the user's own (Fuel, Food, ...). */
  categoryHint: string | null;
};

/** Labels that name the amount actually paid, strongest first. */
const GRAND = [
  /grand\s*total/i,
  /net\s*(amount|payable|total|amt)/i,
  /(amount|amt)\s*(payable|paid|due)/i,
  /total\s*(payable|amount|amt|due|paid)/i,
  /bill\s*(amount|amt|total)/i,
  /(invoice|order)\s*total/i,
  /to\s*pay/i,
];
const TOTAL = /\btotal\b/i;
const AMOUNT = /\b(amount|amt)\b/i;
/** Lines that look like a total but are not the amount paid. */
const NOT_THE_TOTAL =
  /sub\s*-?\s*total|total\s*(qty|quantity|items?|savings?|saved|discount|tax|gst|cgst|sgst|mrp)|you\s*saved|in\s*words|round(ed)?\s*off|tax\s*amount|gst\s*(amount|amt)|cash\s*tendered|change\s*due|balance\s*due/i;
/** Money that is on the bill but no part of its sum. */
const BESIDE_THE_SUM = /\b(cash|tendered|change|balance|points|saved|savings|wallet)\b/i;
/** A table's heading names its columns: "Net Amount" there labels no figure. */
const COLUMN =
  /\b(qty|quantity|rate|price|hsn|sac|mrp|exp|batch|disc|description|particulars|product|item|unit|tax|gst|type)\b/gi;

/** Dates, times, rates, phone and reference numbers: digits that are never the total. */
const NOISE = [
  /\b\d{1,4}[/\-.]\d{1,2}[/\-.]\d{1,4}\b/g,
  /\b\d{1,2}:\d{2}(:\d{2})?\s*(am|pm)?\b/gi,
  /\d+(\.\d+)?\s*%/g,
  /\b\d{7,}\b/g,
  /\b[0-9A-Z]{15}\b/g, // GSTIN
];

const AMOUNT_IN_LINE =
  /(₹|\brs\.?|\binr)?\s*(\d{1,3}(?:,\d{2,3})+(?:\.\d{1,2})?|\d+\.\d{1,2}|\d+)(?!\d)/gi;

/** `exact`: written as money, with paise, commas or a rupee sign, so not a count or a size. */
type Figure = { minor: bigint; at: number; exact: boolean };

const MAX_SENSIBLE_BILL = 1_000_000_00n; // ₹10,00,000 — beyond that, a misread

function figuresIn(line: string, currency: Currency): Figure[] {
  // Every change keeps the line's length, so `at` stays true.
  let clean = line
    .replace(/(?<=[\d.])o+(?=[\d.,]|\b)/gi, (o) => '0'.repeat(o.length))
    .replace(/(\d{2,})\. (\d{2})(?![\d.])/g, ' $1.$2');
  for (const pattern of NOISE) clean = clean.replace(pattern, (m) => ' '.repeat(m.length));
  const found: Figure[] = [];
  for (const match of clean.matchAll(AMOUNT_IN_LINE)) {
    try {
      const minor = parseStatementAmount(match[2]!, currency);
      if (minor !== null && minor > 0n && minor <= MAX_SENSIBLE_BILL) {
        const exact = match[1] !== undefined || /,|\.\d{2}$/.test(match[2]!);
        found.push({ minor, at: match.index, exact });
      }
    } catch {
      // Not an amount after all (too many decimals for the currency, etc.).
    }
  }
  return found;
}

const largest = (values: readonly bigint[]): bigint | null =>
  values.length === 0 ? null : values.reduce((a, b) => (b > a ? b : a));

const NUMBER_WORDS: Record<string, number> = Object.fromEntries([
  ...'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'
    .split(' ')
    .map((word, i) => [word, i]),
  ...'twenty thirty forty fifty sixty seventy eighty ninety'
    .split(' ')
    .map((word, i) => [word, (i + 2) * 10]),
  ['fourty', 40],
  ['hundred', 100],
  ['thousand', 1000],
  ['lakh', 100_000],
  ['lac', 100_000],
  ['crore', 10_000_000],
]);
/** Longest first, so "sixty" is not read as "six". Works on words the reader ran together too. */
const NEXT_WORD = new RegExp(
  `^(?:(${Object.keys(NUMBER_WORDS)
    .sort((a, b) => b.length - a.length)
    .join('|')})s?|paisa|paise|rupees?|and)`,
);

/** "One Thousand Two Hundred Five" as 1205, or null when any of it is something else. */
function numberFromWords(words: string): number | null {
  let rest = words.toLowerCase().replace(/[^a-z]/g, '');
  let sum = 0;
  let group = 0;
  let any = false;
  while (rest) {
    const next = NEXT_WORD.exec(rest);
    if (!next) return null;
    rest = rest.slice(next[0].length);
    if (!next[1]) continue;
    any = true;
    const value = NUMBER_WORDS[next[1]]!;
    if (value === 100) group = (group || 1) * 100;
    else if (value > 100) {
      sum += (group || 1) * value;
      group = 0;
    } else group += value;
  }
  return any ? sum + group : null;
}

/** The amount written out, as Indian invoices must: the one figure a blurred digit cannot spoil. */
function amountInWords(text: string, currency: Currency): bigint | null {
  const found: bigint[] = [];
  // It ends in "only", which small print turns into "aniy" and the like.
  for (const m of text.matchAll(/(?:in\s*words|rupees)\b([^\d]{3,160}?)[oac]n[lit]{0,2}y\b/gi)) {
    // "... and Fifty Paise" and "... and Paise Fifty" are both written.
    const whole = m[1]!.replace(/^\W*(inr|rs)\b/i, '');
    const paise = /\band\b((?:(?!\band\b).)*\bpais[ae]\b.*)$/is.exec(whole);
    const rupees = numberFromWords(paise ? whole.slice(0, paise.index) : whole);
    const part = paise ? numberFromWords(paise[1]!) : 0;
    if (rupees === null || part === null || part > 99) continue;
    const minor = parseStatementAmount(`${rupees}.${String(part).padStart(2, '0')}`, currency);
    if (minor && minor <= MAX_SENSIBLE_BILL) found.push(minor);
  }
  // A tax invoice writes its tax out as well.
  return largest(found);
}

/** Whether a figure is one before it with those between added or taken off: 612.35 - 91.85 + 0.50. */
function addsUp(figures: readonly bigint[], at: number): boolean {
  for (let start = Math.max(0, at - 6); start < at - 1; start += 1) {
    let sums = new Map([[figures[start]!, false]]);
    for (const value of figures.slice(start + 1, at)) {
      const next = new Map(sums);
      for (const sum of sums.keys()) next.set(sum + value, true).set(sum - value, true);
      sums = next;
    }
    if (sums.get(figures[at]!)) return true;
  }
  return false;
}

type Total = { minor: bigint; confidence: ReceiptGuess['confidence'] };

function findTotal(lines: readonly string[], currency: Currency): Total | null {
  const figures = lines.map((line) => figuresIn(line, currency));
  const printed = figures.flatMap((found, line) =>
    BESIDE_THE_SUM.test(lines[line]!) ? [] : found.filter((f) => f.exact).map((f) => f.minor),
  );

  const written = amountInWords(lines.join('\n'), currency);
  if (written !== null) {
    return { minor: written, confidence: printed.includes(written) ? 'high' : 'medium' };
  }

  const top = largest(printed) ?? 0n;
  /** A total is not a sliver of what is on the bill: that is a tax, a count or a misread. */
  const likely = (minor: bigint) => minor * 5n >= top;
  const proven = new Set(printed.filter((minor, i) => likely(minor) && addsUp(printed, i)));

  /**
   * The figure a label names. Printers often set the figures a row lower than
   * the form's labels, so one that cannot be the total gives way to those below.
   */
  const labelled = (line: number, from: number): Total | null => {
    const after = figures[line]!.filter((f) => f.at >= from);
    const here = (after.filter((f) => f.exact).at(-1) ?? after.at(-1))?.minor;
    const below: bigint[] = [];
    for (let next = line + 1; next <= line + 3 && next < lines.length; next += 1) {
      if (BESIDE_THE_SUM.test(lines[next]!)) continue;
      const alone = next === line + 1 && /^\W*[\d,]+\W*$/.test(lines[next]!);
      const found = figures[next]!.filter((f) => f.exact || alone).map((f) => f.minor);
      // A label of its own takes the first figure; one after that is from this column.
      below.push(...(NOT_THE_TOTAL.test(lines[next]!) ? found.slice(1) : found));
    }
    const better = below.find((minor) => proven.has(minor) && minor > (here ?? 0n));
    if (better) return { minor: better, confidence: 'high' };
    if (here && likely(here)) return { minor: here, confidence: 'high' };
    const lower = below.find(likely);
    return lower ? { minor: lower, confidence: here ? 'medium' : 'high' } : null;
  };
  const search = (patterns: readonly RegExp[]): Total | null => {
    let best: Total | null = null;
    lines.forEach((line, i) => {
      if (NOT_THE_TOTAL.test(line)) return;
      if ((line.match(COLUMN)?.length ?? 0) > 1 && !figures[i]!.some((f) => f.exact)) return;
      const label = patterns.map((p) => p.exec(line)).find((m) => m);
      if (!label) return;
      const total = labelled(i, label.index + label[0].length);
      // Several labelled totals (before and after tax): the paid one is the largest.
      if (total && (!best || total.minor > best.minor)) best = total;
    });
    return best;
  };
  const unsure = (total: Total | null): Total | null =>
    total && { ...total, confidence: proven.has(total.minor) ? 'high' : 'medium' };

  const sum = largest([...proven]);
  const last = printed.at(-1);
  return (
    search(GRAND) ??
    unsure(search([TOTAL])) ??
    (sum === null ? null : { minor: sum, confidence: 'medium' }) ??
    unsure(search([AMOUNT])) ??
    // No label could be read: a bill ends with what was paid.
    (last !== undefined && last * 2n >= top ? { minor: last, confidence: 'low' } : null)
  );
}

const MONTHS = 'jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec';

function findDate(text: string, today: string): string | null {
  const earliest = new Date(Date.parse(today) - 400 * 86_400_000).toISOString().slice(0, 10);
  const candidates: string[] = [];

  for (const m of text.matchAll(/\b(\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}|\d{4}-\d{2}-\d{2})\b/g)) {
    const iso = parseStatementDate(m[1]!, 'dmy');
    if (iso) candidates.push(iso);
  }
  for (const m of text.matchAll(
    new RegExp(`\\b(\\d{1,2})[\\s\\-/.]*(${MONTHS})[a-z]*[\\s\\-/.,']*(\\d{2,4})\\b`, 'gi'),
  )) {
    const iso = parseStatementDate(`${m[1]} ${m[2]} ${m[3]}`, 'dmy');
    if (iso) candidates.push(iso);
  }
  // "Oct 12, 2026"
  for (const m of text.matchAll(
    new RegExp(`\\b(${MONTHS})[a-z]*\\.?\\s+(\\d{1,2}),?\\s+(\\d{4})\\b`, 'gi'),
  )) {
    const iso = parseStatementDate(`${m[2]} ${m[1]} ${m[3]}`, 'dmy');
    if (iso) candidates.push(iso);
  }

  // A bill is from the past year and not from the future.
  return candidates.find((d) => d <= today && d >= earliest) ?? null;
}

/** Names worth recognising anywhere on the bill, and the kind of spending they are. */
const BRANDS: [RegExp, string, string][] = [
  [/blinkit|grofers/i, 'Blinkit', 'Groceries'],
  [/zepto/i, 'Zepto', 'Groceries'],
  [/swiggy\s*instamart|instamart/i, 'Swiggy Instamart', 'Groceries'],
  [/big\s*basket|bigbasket/i, 'BigBasket', 'Groceries'],
  [/d[\s-]?mart|avenue\s*supermarts/i, 'DMart', 'Groceries'],
  [/reliance\s*(fresh|smart|retail)/i, 'Reliance', 'Groceries'],
  [/more\s*(retail|supermarket)/i, 'More', 'Groceries'],
  [/swiggy/i, 'Swiggy', 'Food'],
  [/zomato/i, 'Zomato', 'Food'],
  [/starbucks/i, 'Starbucks', 'Food'],
  [/mc\s*donald|mcdonald/i, "McDonald's", 'Food'],
  [/domino/i, "Domino's", 'Food'],
  [/kfc\b/i, 'KFC', 'Food'],
  [/amazon/i, 'Amazon', 'Shopping'],
  [/flipkart/i, 'Flipkart', 'Shopping'],
  [/myntra/i, 'Myntra', 'Shopping'],
  [/ajio/i, 'AJIO', 'Shopping'],
  [/indian\s*oil|iocl/i, 'Indian Oil', 'Fuel'],
  [/bharat\s*petroleum|bpcl/i, 'Bharat Petroleum', 'Fuel'],
  [/hindustan\s*petroleum|hpcl/i, 'HP Petrol', 'Fuel'],
  [/shell/i, 'Shell', 'Fuel'],
  [/nayara/i, 'Nayara', 'Fuel'],
  [/uber/i, 'Uber', 'Transport'],
  [/\bola\b/i, 'Ola', 'Transport'],
  [/rapido/i, 'Rapido', 'Transport'],
  [/irctc/i, 'IRCTC', 'Travel'],
  [/apollo\s*pharmacy/i, 'Apollo Pharmacy', 'Health'],
  [/medplus/i, 'MedPlus', 'Health'],
];

/**
 * Order matters: a stay is recognised by stay words before food words, since
 * a hotel folio lists food too. "Hotel" alone is not a stay word — in much of
 * India it names a restaurant.
 */
const KIND_WORDS: [RegExp, string][] = [
  [/petrol|diesel|fuel|litres?|ltrs?\b|nozzle|pump/i, 'Fuel'],
  [/resort|lodge|folio|room\s*(no|rent|charges|tariff)|check[\s-]?(in|out)|\bnights?\b/i, 'Travel'],
  [/restaurant|cafe|café|dine|kitchen|food|biryani|pizza|bar\s*&|meals?|hotel/i, 'Food'],
  [/grocer|supermarket|kirana|mart\b/i, 'Groceries'],
  [/pharma|chemist|medical|clinic|hospital/i, 'Health'],
  [/electricity|water\s*bill|broadband|recharge|postpaid/i, 'Bills'],
];

/** Header lines that are about the document, not the shop. */
const NOT_A_NAME =
  /tax\s*invoice|invoice|receipt|cash\s*memo|bill\s*(no|of)|gst|phone|ph\b|tel|mob|www|http|@|address|date|order|table|token|kot|welcome|thank/i;

function titleCase(value: string): string {
  return value
    .toLowerCase()
    .replace(/\b([a-z])/g, (c) => c.toUpperCase())
    .replace(/\s+/g, ' ')
    .trim();
}

function findMerchant(
  lines: readonly string[],
  text: string,
): { name: string | null; hint: string | null } {
  // The first one named: Amazon's bill names the shop that packed it further down.
  const brand = BRANDS.map(([pattern, name, hint]) => ({ name, hint, at: text.search(pattern) }))
    .filter(({ at }) => at >= 0)
    .sort((a, b) => a.at - b.at)[0];
  if (brand) return brand;
  const hint = KIND_WORDS.find(([pattern]) => pattern.test(text))?.[1] ?? null;
  for (const line of lines.slice(0, 6)) {
    const letters = line.replace(/[^A-Za-z]/g, '').length;
    if (letters < 3 || letters < line.replace(/\s/g, '').length * 0.6) continue;
    if (NOT_A_NAME.test(line)) continue;
    return { name: titleCase(line).slice(0, 60), hint };
  }
  return { name: null, hint };
}

export function readReceipt(text: string, currency: Currency, today: string): ReceiptGuess {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 0);

  const total = findTotal(lines, currency);
  const { name, hint } = findMerchant(lines, text);

  return {
    totalMinor: total?.minor ?? null,
    total: total ? toDecimalString(total.minor, currency) : null,
    confidence: total?.confidence ?? 'none',
    date: findDate(text, today),
    merchant: name,
    categoryHint: hint,
  };
}

/** Words a phone's own reader found, with the corners it found them between: top left and right, then bottom right and left. `y` grows downwards. */
export type PhotoLine = { text: string; corners: readonly number[] };

/**
 * A photographed bill, line by line. Readers give a label and its price as
 * two pieces, being far apart; they are joined back into the line they were
 * printed on, along the slope the bill was held at.
 */
export function textFromPhoto(found: readonly PhotoLine[]): string {
  const pieces = found.map(({ text, corners }) => {
    const [x1 = 0, y1 = 0, x2 = 0, y2 = 0, x3 = 0, y3 = 0, x4 = 0, y4 = 0] = corners;
    return {
      text,
      x: (x1 + x4) / 2,
      left: (y1 + y4) / 2,
      width: (x2 + x3) / 2 - (x1 + x4) / 2,
      slope: (y2 - y1 + y3 - y4) / (x2 - x1 + x3 - x4) || 0,
      height: Math.hypot(x4 - x1, y4 - y1),
    };
  });
  const slopes = pieces.map((p) => p.slope).sort((a, b) => a - b);
  const slope = slopes[slopes.length >> 1] ?? 0;
  return linesOf(pieces.map((p) => ({ ...p, y: p.x * slope - p.left })))
    .map((line) => line.items.map((item) => item.text).join(' '))
    .join('\n');
}

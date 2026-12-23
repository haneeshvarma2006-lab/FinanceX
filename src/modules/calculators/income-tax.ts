/**
 * Old vs new income tax regime, for a resident individual in India.
 *
 * Rates are for FY 2026-27 (tax year 2026-27). Budget 2026 left the slabs,
 * standard deduction and rebate exactly as they were for FY 2025-26, which
 * the Income Tax Department's own rate table lists for AY 2026-27.
 *
 * Plain numbers in rupees: an estimate for a public calculator, never a
 * ledger amount. Deliberately out of scope, and said so on the page:
 * income taxed at special rates (capital gains, crypto, lottery), on which
 * the rebate does not apply; the 15% surcharge cap on such income;
 * agricultural income; non-residents; and rounding of income to the nearest
 * ₹10 under section 288A.
 */

export const TAX_YEAR_LABEL = 'FY 2026-27';

export type AgeGroup = 'below60' | '60to80' | '80plus';
export type Regime = 'new' | 'old';

type Slab = { upTo: number; ratePct: number };

const NEW_SLABS: Slab[] = [
  { upTo: 400_000, ratePct: 0 },
  { upTo: 800_000, ratePct: 5 },
  { upTo: 1_200_000, ratePct: 10 },
  { upTo: 1_600_000, ratePct: 15 },
  { upTo: 2_000_000, ratePct: 20 },
  { upTo: 2_400_000, ratePct: 25 },
  { upTo: Infinity, ratePct: 30 },
];

const OLD_SLABS: Record<AgeGroup, Slab[]> = {
  below60: [
    { upTo: 250_000, ratePct: 0 },
    { upTo: 500_000, ratePct: 5 },
    { upTo: 1_000_000, ratePct: 20 },
    { upTo: Infinity, ratePct: 30 },
  ],
  '60to80': [
    { upTo: 300_000, ratePct: 0 },
    { upTo: 500_000, ratePct: 5 },
    { upTo: 1_000_000, ratePct: 20 },
    { upTo: Infinity, ratePct: 30 },
  ],
  '80plus': [
    { upTo: 500_000, ratePct: 0 },
    { upTo: 1_000_000, ratePct: 20 },
    { upTo: Infinity, ratePct: 30 },
  ],
};

export const RULES = {
  new: { standardDeduction: 75_000, rebateIncomeLimit: 1_200_000, rebateMax: 60_000 },
  old: { standardDeduction: 50_000, rebateIncomeLimit: 500_000, rebateMax: 12_500 },
  cessPct: 4,
  caps: { homeLoanInterest: 200_000, sec80C: 150_000, sec80D: 100_000, nps80CCD1B: 50_000 },
} as const;

/** Surcharge bands: rate applies once total income exceeds `over`. */
const SURCHARGE: Record<Regime, { over: number; ratePct: number }[]> = {
  new: [
    { over: 5_000_000, ratePct: 10 },
    { over: 10_000_000, ratePct: 15 },
    { over: 20_000_000, ratePct: 25 },
  ],
  old: [
    { over: 5_000_000, ratePct: 10 },
    { over: 10_000_000, ratePct: 15 },
    { over: 20_000_000, ratePct: 25 },
    { over: 50_000_000, ratePct: 37 },
  ],
};

export type TaxInput = {
  /** Gross salary or pension for the year, before any exemption. */
  salary: number;
  /** Interest, rent and other income taxed at normal slab rates. */
  otherIncome: number;
  age: AgeGroup;
  /** Old-regime-only items. Each is capped at its legal limit. */
  hraExempt: number;
  homeLoanInterest: number;
  sec80C: number;
  sec80D: number;
  nps80CCD1B: number;
  otherDeductions: number;
};

export type RegimeResult = {
  regime: Regime;
  grossIncome: number;
  deductions: number;
  taxableIncome: number;
  slabTax: number;
  rebate: number;
  surcharge: number;
  cess: number;
  totalTax: number;
};

export type TaxComparison = {
  new: RegimeResult;
  old: RegimeResult;
  /** The cheaper regime, or null when both come to the same tax. */
  better: Regime | null;
  saving: number;
};

function slabTax(income: number, slabs: Slab[]): number {
  let tax = 0;
  let floor = 0;
  for (const { upTo, ratePct } of slabs) {
    if (income <= floor) break;
    tax += ((Math.min(income, upTo) - floor) * ratePct) / 100;
    floor = upTo;
  }
  return tax;
}

/** Slab tax after the section 87A rebate (and its marginal relief, new regime). */
function taxAfterRebate(income: number, regime: Regime, age: AgeGroup) {
  const slabs = regime === 'new' ? NEW_SLABS : OLD_SLABS[age];
  const { rebateIncomeLimit, rebateMax } = RULES[regime];
  const gross = slabTax(income, slabs);

  if (income <= rebateIncomeLimit) {
    const rebate = Math.min(gross, rebateMax);
    return { gross, rebate, net: gross - rebate };
  }
  // New regime only: just above ₹12 lakh, the tax may not exceed the income
  // above ₹12 lakh, so earning ₹1 more never costs more than ₹1 in tax.
  if (regime === 'new') {
    const capped = Math.min(gross, income - rebateIncomeLimit);
    return { gross, rebate: gross - capped, net: capped };
  }
  return { gross, rebate: 0, net: gross };
}

/** Tax plus surcharge, with marginal relief at each surcharge threshold. */
function withSurcharge(income: number, regime: Regime, age: AgeGroup) {
  const base = taxAfterRebate(income, regime, age);
  const bands = SURCHARGE[regime];
  let index = -1;
  bands.forEach((b, i) => {
    if (income > b.over) index = i;
  });
  if (index === -1) return { ...base, surcharge: 0 };

  const band = bands[index]!;
  const full = base.net * (1 + band.ratePct / 100);
  // At the threshold itself the lower band (or none) applies.
  const previousRate = index === 0 ? 0 : bands[index - 1]!.ratePct;
  const atThreshold = taxAfterRebate(band.over, regime, age).net * (1 + previousRate / 100);
  const total = Math.min(full, atThreshold + (income - band.over));
  return { ...base, surcharge: total - base.net };
}

function computeRegime(input: TaxInput, regime: Regime): RegimeResult {
  const salary = Math.max(0, input.salary);
  const other = Math.max(0, input.otherIncome);
  const grossIncome = salary + other;
  const caps = RULES.caps;

  let deductions: number;
  if (regime === 'new') {
    deductions = Math.min(salary, RULES.new.standardDeduction);
  } else {
    const hra = Math.min(Math.max(0, input.hraExempt), salary);
    const standard = Math.min(salary - hra, RULES.old.standardDeduction);
    deductions =
      hra +
      standard +
      Math.min(Math.max(0, input.homeLoanInterest), caps.homeLoanInterest) +
      Math.min(Math.max(0, input.sec80C), caps.sec80C) +
      Math.min(Math.max(0, input.sec80D), caps.sec80D) +
      Math.min(Math.max(0, input.nps80CCD1B), caps.nps80CCD1B) +
      Math.max(0, input.otherDeductions);
  }

  const taxableIncome = Math.max(0, grossIncome - deductions);
  const { gross, rebate, net, surcharge } = withSurcharge(taxableIncome, regime, input.age);
  const cess = ((net + surcharge) * RULES.cessPct) / 100;

  return {
    regime,
    grossIncome,
    deductions: Math.min(deductions, grossIncome),
    taxableIncome,
    slabTax: gross,
    rebate,
    surcharge,
    cess,
    totalTax: Math.round(net + surcharge + cess),
  };
}

export function compareRegimes(input: TaxInput): TaxComparison {
  const newer = computeRegime(input, 'new');
  const old = computeRegime(input, 'old');
  const diff = old.totalTax - newer.totalTax;
  return {
    new: newer,
    old,
    better: diff === 0 ? null : diff > 0 ? 'new' : 'old',
    saving: Math.abs(diff),
  };
}

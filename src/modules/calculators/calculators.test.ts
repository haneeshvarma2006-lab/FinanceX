import { describe, expect, it } from 'vitest';
import { calculateEmi } from './emi';
import { readAmount } from './format';
import { compareRegimes, type TaxInput } from './income-tax';
import { calculateSip } from './sip';

describe('SIP', () => {
  it('matches the standard annuity-due formula', () => {
    const r = calculateSip({ monthly: 10_000, annualReturnPct: 12, years: 10 });
    expect(r.invested).toBe(1_200_000);
    expect(Math.round(r.value)).toBe(2_323_391);
    expect(r.byYear).toHaveLength(10);
  });

  it('handles a 0% return', () => {
    const r = calculateSip({ monthly: 5_000, annualReturnPct: 0, years: 2 });
    expect(r.value).toBe(120_000);
    expect(r.gains).toBe(0);
  });

  it('raises the instalment each year with a step-up', () => {
    const r = calculateSip({ monthly: 1_000, annualReturnPct: 0, years: 2, stepUpPct: 10 });
    expect(r.invested).toBeCloseTo(12_000 + 13_200);
  });
});

describe('EMI', () => {
  it('matches the reducing-balance formula', () => {
    const r = calculateEmi({ principal: 1_000_000, annualRatePct: 10, months: 240 });
    expect(r.emi).toBeCloseTo(9_650.22, 2);
    expect(r.byYear).toHaveLength(20);
    expect(r.byYear.at(-1)!.balance).toBeCloseTo(0, 2);
  });

  it('splits the loan evenly at 0%', () => {
    const r = calculateEmi({ principal: 120_000, annualRatePct: 0, months: 12 });
    expect(r.emi).toBe(10_000);
    expect(r.totalInterest).toBeCloseTo(0);
  });
});

const base: TaxInput = {
  salary: 0,
  otherIncome: 0,
  age: 'below60',
  hraExempt: 0,
  homeLoanInterest: 0,
  sec80C: 0,
  sec80D: 0,
  nps80CCD1B: 0,
  otherDeductions: 0,
};

describe('old vs new tax regime', () => {
  it('charges nothing on a ₹12.75 lakh salary in the new regime', () => {
    expect(compareRegimes({ ...base, salary: 1_275_000 }).new.totalTax).toBe(0);
  });

  it('applies marginal relief just above ₹12 lakh', () => {
    // Taxable ₹12.1 lakh: slab tax ₹61,500, capped at the ₹10,000 excess, plus 4% cess.
    expect(compareRegimes({ ...base, salary: 1_285_000 }).new.totalTax).toBe(10_400);
  });

  it('computes both regimes on a ₹15 lakh salary', () => {
    const r = compareRegimes({ ...base, salary: 1_500_000 });
    expect(r.new.totalTax).toBe(97_500);
    expect(r.old.totalTax).toBe(257_400);
    expect(r.better).toBe('new');
    expect(r.saving).toBe(159_900);
  });

  it('gives the old-regime rebate up to ₹5 lakh', () => {
    expect(compareRegimes({ ...base, otherIncome: 500_000 }).old.totalTax).toBe(0);
  });

  it('caps old-regime deductions at their legal limits', () => {
    const r = compareRegimes({
      ...base,
      salary: 2_000_000,
      sec80C: 500_000,
      homeLoanInterest: 900_000,
    });
    expect(r.old.deductions).toBe(50_000 + 150_000 + 200_000);
  });

  it('uses the higher senior-citizen exemption', () => {
    const r = compareRegimes({ ...base, otherIncome: 900_000, age: '80plus' });
    // ₹4 lakh at 20% = ₹80,000, plus cess.
    expect(r.old.totalTax).toBe(83_200);
  });

  it('applies surcharge with marginal relief at ₹50 lakh', () => {
    const r = compareRegimes({ ...base, salary: 5_085_000 });
    expect(r.new.taxableIncome).toBe(5_010_000);
    expect(r.new.surcharge).toBeCloseTo(7_000);
    expect(r.new.totalTax).toBe(1_133_600);
  });
});

describe('reading a field', () => {
  it('ignores commas and the rupee sign, and floors junk at 0', () => {
    expect(readAmount('₹1,50,000')).toBe(150_000);
    expect(readAmount('abc')).toBe(0);
    expect(readAmount('-5')).toBe(0);
  });
});

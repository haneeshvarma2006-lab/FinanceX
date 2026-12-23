/**
 * SIP (systematic investment plan) maths for the public calculator.
 *
 * These are illustrations, not ledger amounts, so they use plain numbers in
 * whole rupees rather than the bigint minor units the finance module keeps.
 * Nothing here is stored or summed into a balance.
 */

export type SipInput = {
  /** Amount invested each month, in rupees. */
  monthly: number;
  /** Expected annual return, as a percentage (12 means 12%). */
  annualReturnPct: number;
  years: number;
  /** Optional yearly increase in the monthly amount, as a percentage. */
  stepUpPct?: number;
};

export type SipYear = { year: number; invested: number; value: number };

export type SipResult = {
  invested: number;
  value: number;
  gains: number;
  byYear: SipYear[];
};

/**
 * Future value of a monthly SIP, with each instalment paid at the start of
 * the month and compounded monthly at annualReturn / 12. This is the
 * convention most Indian fund-house calculators use. With no step-up it
 * equals P × ((1 + i)^n − 1) / i × (1 + i).
 */
export function calculateSip({
  monthly,
  annualReturnPct,
  years,
  stepUpPct = 0,
}: SipInput): SipResult {
  const i = annualReturnPct / 12 / 100;
  const months = Math.round(years * 12);
  let value = 0;
  let invested = 0;
  let instalment = monthly;
  const byYear: SipYear[] = [];

  for (let m = 1; m <= months; m++) {
    value = (value + instalment) * (1 + i);
    invested += instalment;
    if (m % 12 === 0 || m === months) {
      byYear.push({ year: Math.ceil(m / 12), invested, value });
      if (m % 12 === 0) instalment = instalment * (1 + stepUpPct / 100);
    }
  }

  return { invested, value, gains: value - invested, byYear };
}

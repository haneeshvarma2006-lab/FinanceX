/** Every public calculator, for the index page and the "more tools" links. */
export const CALCULATORS = [
  {
    href: '/calculators/sip-calculator',
    name: 'SIP calculator',
    blurb: 'See what a monthly mutual fund SIP could grow to, with an optional yearly step-up.',
  },
  {
    href: '/calculators/emi-calculator',
    name: 'EMI calculator',
    blurb: 'Work out the monthly EMI and total interest on a home, car or personal loan.',
  },
  {
    href: '/calculators/old-vs-new-tax-regime',
    name: 'Old vs new tax regime',
    blurb: 'Compare your income tax under both regimes for FY 2026-27 and see which saves more.',
  },
] as const;

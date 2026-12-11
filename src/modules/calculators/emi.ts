/**
 * Loan EMI maths for the public calculator. Plain numbers in rupees: these
 * are illustrations, never ledger amounts.
 */

export type EmiInput = {
  /** Loan amount, in rupees. */
  principal: number;
  /** Annual interest rate, as a percentage (8.5 means 8.5%). */
  annualRatePct: number;
  /** Tenure in months. */
  months: number;
};

export type EmiYear = {
  year: number;
  principalPaid: number;
  interestPaid: number;
  balance: number;
};

export type EmiResult = {
  emi: number;
  totalInterest: number;
  totalPaid: number;
  byYear: EmiYear[];
};

/**
 * Reducing-balance EMI: E = P × i × (1 + i)^n / ((1 + i)^n − 1), with
 * i the monthly rate. At 0% it is simply P / n.
 */
export function calculateEmi({ principal, annualRatePct, months }: EmiInput): EmiResult {
  const n = Math.max(1, Math.round(months));
  const i = annualRatePct / 12 / 100;
  const emi = i === 0 ? principal / n : (principal * i * (1 + i) ** n) / ((1 + i) ** n - 1);

  const byYear: EmiYear[] = [];
  let balance = principal;
  let yearPrincipal = 0;
  let yearInterest = 0;

  for (let m = 1; m <= n; m++) {
    const interest = balance * i;
    const towardsPrincipal = Math.min(emi - interest, balance);
    balance -= towardsPrincipal;
    yearPrincipal += towardsPrincipal;
    yearInterest += interest;
    if (m % 12 === 0 || m === n) {
      byYear.push({
        year: Math.ceil(m / 12),
        principalPaid: yearPrincipal,
        interestPaid: yearInterest,
        balance: Math.max(0, balance),
      });
      yearPrincipal = 0;
      yearInterest = 0;
    }
  }

  const totalPaid = emi * n;
  return { emi, totalInterest: totalPaid - principal, totalPaid, byYear };
}

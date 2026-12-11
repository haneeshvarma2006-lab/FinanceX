import type { Metadata } from 'next';
import { CalculatorPage } from '@/components/calculators/calculator-page';
import { EmiCalculator } from '@/components/calculators/emi-calculator';

export const metadata: Metadata = {
  title: 'EMI calculator for home, car and personal loans',
  description:
    'Free loan EMI calculator. Enter the loan amount, interest rate and tenure to see your monthly EMI, total interest and a yearly repayment schedule.',
};

export default function EmiCalculatorPage() {
  return (
    <CalculatorPage
      href="/calculators/emi-calculator"
      title="EMI calculator"
      intro="Work out the monthly EMI on a home, car or personal loan, how much interest you will pay in total, and how the balance falls each year."
      calculator={<EmiCalculator />}
      pitch="Plan the EMI here, then track it for real: log the loan, set a monthly reminder so you never miss a payment, and see it inside your budget."
      explainer={
        <>
          <h2>How EMI is calculated</h2>
          <p>
            Banks in India use the reducing-balance method, where interest is charged only on what
            you still owe:
          </p>
          <p>
            <strong>EMI = P × i × (1 + i)ⁿ ÷ [(1 + i)ⁿ − 1]</strong>, where P is the loan amount, i
            is the monthly interest rate (annual rate ÷ 12) and n is the number of monthly
            instalments.
          </p>
          <p>
            For example, a ₹10 lakh loan at 10% a year for 20 years has an EMI of about ₹9,650. In
            the early years most of each EMI goes to interest; later, most of it repays the
            principal.
          </p>
        </>
      }
      faqs={[
        {
          q: 'Does the EMI include processing fees or insurance?',
          a: 'No. It covers principal and interest only. Lenders may add processing fees, insurance or other charges.',
        },
        {
          q: 'Is a longer tenure better?',
          a: 'A longer tenure lowers the EMI but raises the total interest you pay. Change the tenure above to see the trade-off.',
        },
        {
          q: 'What about floating rates?',
          a: 'This assumes the rate stays the same for the whole loan. On a floating-rate loan your EMI or tenure changes when the rate changes.',
        },
      ]}
    />
  );
}

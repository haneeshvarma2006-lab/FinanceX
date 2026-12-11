import type { Metadata } from 'next';
import { CalculatorPage } from '@/components/calculators/calculator-page';
import { TaxRegimeCalculator } from '@/components/calculators/tax-regime-calculator';
import { TAX_YEAR_LABEL } from '@/modules/calculators/income-tax';

export const metadata: Metadata = {
  title: `Old vs new tax regime calculator ${TAX_YEAR_LABEL}`,
  description: `Free income tax calculator for ${TAX_YEAR_LABEL}. Compare your tax under the old and new regimes, with 80C, 80D, HRA and home loan deductions, and see which one saves you more.`,
};

export default function TaxRegimePage() {
  return (
    <CalculatorPage
      href="/calculators/old-vs-new-tax-regime"
      title={`Old vs new tax regime calculator (${TAX_YEAR_LABEL})`}
      intro="Enter your income and deductions to compare your income tax under both regimes, side by side, and see which one leaves you with more."
      calculator={<TaxRegimeCalculator />}
      pitch="Knowing your tax is half the job. Track your income, spending and investments through the year so the next tax season is not a surprise."
      explainer={
        <>
          <h2>The rules this calculator uses</h2>
          <p>
            Rates are for {TAX_YEAR_LABEL} for a resident individual. Budget 2026 kept the slabs,
            standard deduction and rebate the same as the year before.
          </p>
          <p>
            <strong>New regime:</strong> nil up to ₹4 lakh, 5% from ₹4 to 8 lakh, 10% from ₹8 to 12
            lakh, 15% from ₹12 to 16 lakh, 20% from ₹16 to 20 lakh, 25% from ₹20 to 24 lakh and 30%
            above ₹24 lakh. Salaried people get a ₹75,000 standard deduction, and a rebate of up to
            ₹60,000 means no tax on taxable income up to ₹12 lakh, with marginal relief just above
            it. Most deductions such as 80C, 80D and HRA are not allowed.
          </p>
          <p>
            <strong>Old regime:</strong> nil up to ₹2.5 lakh (₹3 lakh from age 60, ₹5 lakh from age
            80), 5% up to ₹5 lakh, 20% from ₹5 to 10 lakh and 30% above ₹10 lakh. The standard
            deduction is ₹50,000, a rebate of up to ₹12,500 applies up to ₹5 lakh, and deductions
            like 80C, 80D, HRA and home loan interest are allowed.
          </p>
          <p>
            Both regimes add surcharge above ₹50 lakh (with marginal relief) and 4% health and
            education cess.
          </p>
          <p>
            Not covered: capital gains and other income taxed at special rates, employer NPS
            contributions, agricultural income and non-residents. The total is rounded to the
            nearest rupee.
          </p>
        </>
      }
      faqs={[
        {
          q: 'Which regime is better for me?',
          a: 'It depends on how much you can claim in deductions. With few deductions the new regime is usually cheaper; with large 80C, HRA and home loan claims the old regime can win. The calculator above does the comparison for your numbers.',
        },
        {
          q: 'Is the new regime the default?',
          a: 'Yes. If you do not choose, the new regime applies. Salaried people can usually pick a regime each year when filing their return; people with business income have fewer chances to switch.',
        },
        {
          q: 'Why is my tax zero on a ₹12.75 lakh salary?',
          a: 'Under the new regime, the ₹75,000 standard deduction brings taxable income to ₹12 lakh, and the rebate then cancels the tax on it.',
        },
      ]}
    />
  );
}

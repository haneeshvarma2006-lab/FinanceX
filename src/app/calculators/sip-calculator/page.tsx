import type { Metadata } from 'next';
import { CalculatorPage } from '@/components/calculators/calculator-page';
import { SipCalculator } from '@/components/calculators/sip-calculator';

export const metadata: Metadata = {
  title: 'SIP calculator: mutual fund SIP returns with step-up',
  description:
    'Free SIP calculator. Enter your monthly investment, expected return and time period to see the estimated maturity value, total gains and a year-by-year table. Supports annual step-up.',
};

export default function SipCalculatorPage() {
  return (
    <CalculatorPage
      href="/calculators/sip-calculator"
      title="SIP calculator"
      intro="Find out what a monthly SIP in a mutual fund could grow to. Change the amount, return or years and the answer updates as you type."
      calculator={<SipCalculator />}
      pitch="A calculator shows one scenario. Keep your real investments, savings goals and net worth up to date in one place, and see whether you are on pace."
      explainer={
        <>
          <h2>How the SIP calculator works</h2>
          <p>
            Each monthly instalment is invested at the start of the month and grows at your expected
            annual return divided by 12, compounded every month. For a flat SIP that gives the
            standard formula:
          </p>
          <p>
            <strong>Future value = P × [(1 + i)ⁿ − 1] ÷ i × (1 + i)</strong>, where P is the monthly
            amount, i is the monthly return and n is the number of months.
          </p>
          <p>
            For example, ₹10,000 a month for 10 years at 12% a year comes to about ₹23.2 lakh, of
            which ₹12 lakh is your own money and about ₹11.2 lakh is estimated gains.
          </p>
          <p>
            With a step-up, the monthly amount rises by the percentage you choose at the start of
            each new year, which is how many people match their SIP to salary hikes.
          </p>
        </>
      }
      faqs={[
        {
          q: 'What return should I assume?',
          a: 'It depends on the fund. Equity funds have historically been more volatile than debt funds, and past returns do not guarantee future ones. Try a few rates to see a range rather than one number.',
        },
        {
          q: 'Does this include tax or fund charges?',
          a: 'No. The estimate is before capital gains tax and assumes the expected return is already after the fund’s expense ratio.',
        },
        {
          q: 'What is a step-up SIP?',
          a: 'A SIP whose monthly amount increases by a fixed percentage every year. Even a small yearly increase can make a big difference over a long period.',
        },
      ]}
    />
  );
}

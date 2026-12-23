'use client';

import { useState } from 'react';
import { calculateSip } from '@/modules/calculators/sip';
import { formatRupees, readAmount } from '@/modules/calculators/format';
import { NumberField, SplitBar, Stat } from './fields';

export function SipCalculator() {
  const [monthly, setMonthly] = useState('10000');
  const [rate, setRate] = useState('12');
  const [years, setYears] = useState('10');
  const [stepUp, setStepUp] = useState('0');

  const result = calculateSip({
    monthly: readAmount(monthly),
    annualReturnPct: Math.min(50, readAmount(rate)),
    years: Math.min(50, readAmount(years)),
    stepUpPct: Math.min(50, readAmount(stepUp)),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="border border-brand-line bg-brand-card flex flex-col gap-6 rounded-[var(--radius-card)] p-6 lg:col-span-2">
        <NumberField
          label="Monthly investment"
          prefix="₹"
          value={monthly}
          onChange={setMonthly}
          min={500}
          max={200000}
          step={500}
        />
        <NumberField
          label="Expected return (per year)"
          suffix="%"
          value={rate}
          onChange={setRate}
          min={1}
          max={30}
          step={0.5}
        />
        <NumberField
          label="Time period"
          suffix="years"
          value={years}
          onChange={setYears}
          min={1}
          max={40}
          step={1}
        />
        <NumberField
          label="Annual step-up"
          suffix="%"
          value={stepUp}
          onChange={setStepUp}
          min={0}
          max={25}
          step={1}
          hint="How much you raise the monthly amount each year. Leave at 0 for a flat SIP."
        />
      </div>

      <div
        className="border border-brand-line bg-brand-card flex flex-col gap-6 rounded-[var(--radius-card)] p-6 lg:col-span-3"
        aria-live="polite"
      >
        <Stat label="Estimated value at the end" value={formatRupees(result.value)} emphasis />
        <div className="grid grid-cols-2 gap-4">
          <Stat label="You invest" value={formatRupees(result.invested)} />
          <Stat label="Estimated gains" value={formatRupees(result.gains)} />
        </div>
        <SplitBar
          parts={[
            { label: 'Invested', value: result.invested, className: 'bg-brand-ink/70' },
            { label: 'Gains', value: result.gains, className: 'bg-brand-finance' },
          ]}
        />
        {result.byYear.length > 0 && (
          <div className="max-h-80 overflow-auto rounded-[var(--radius-control)] border border-brand-line/60">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Year by year</caption>
              <thead className="sticky top-0 bg-brand-card text-xs text-brand-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Year
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">
                    Invested so far
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">
                    Value
                  </th>
                </tr>
              </thead>
              <tbody className="numeric text-brand-ink">
                {result.byYear.map((row) => (
                  <tr key={row.year} className="border-t border-brand-line/40">
                    <td className="px-4 py-2">{row.year}</td>
                    <td className="px-4 py-2 text-right">{formatRupees(row.invested)}</td>
                    <td className="px-4 py-2 text-right">{formatRupees(row.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

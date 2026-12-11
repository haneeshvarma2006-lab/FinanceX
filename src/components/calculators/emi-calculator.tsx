'use client';

import { useState } from 'react';
import { calculateEmi } from '@/modules/calculators/emi';
import { formatRupees, readAmount } from '@/modules/calculators/format';
import { NumberField, SplitBar, Stat } from './fields';

export function EmiCalculator() {
  const [principal, setPrincipal] = useState('2500000');
  const [rate, setRate] = useState('8.5');
  const [years, setYears] = useState('20');

  const months = Math.round(Math.min(40, readAmount(years)) * 12);
  const result = calculateEmi({
    principal: readAmount(principal),
    annualRatePct: Math.min(50, readAmount(rate)),
    months: Math.max(1, months),
  });
  const principalAmount = readAmount(principal);

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="border border-brand-line bg-brand-card flex flex-col gap-6 rounded-[var(--radius-card)] p-6 lg:col-span-2">
        <NumberField
          label="Loan amount"
          prefix="₹"
          value={principal}
          onChange={setPrincipal}
          min={10000}
          max={20000000}
          step={10000}
        />
        <NumberField
          label="Interest rate (per year)"
          suffix="%"
          value={rate}
          onChange={setRate}
          min={1}
          max={30}
          step={0.05}
        />
        <NumberField
          label="Loan tenure"
          suffix="years"
          value={years}
          onChange={setYears}
          min={1}
          max={30}
          step={1}
        />
      </div>

      <div
        className="border border-brand-line bg-brand-card flex flex-col gap-6 rounded-[var(--radius-card)] p-6 lg:col-span-3"
        aria-live="polite"
      >
        <Stat label="Monthly EMI" value={formatRupees(result.emi)} emphasis />
        <div className="grid grid-cols-2 gap-4">
          <Stat label="Total interest" value={formatRupees(result.totalInterest)} />
          <Stat label="Total you repay" value={formatRupees(result.totalPaid)} />
        </div>
        <SplitBar
          parts={[
            { label: 'Principal', value: principalAmount, className: 'bg-brand-ink/70' },
            { label: 'Interest', value: result.totalInterest, className: 'bg-brand-trading' },
          ]}
        />
        {principalAmount > 0 && (
          <div className="max-h-80 overflow-auto rounded-[var(--radius-control)] border border-brand-line/60">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Repayment schedule by year</caption>
              <thead className="sticky top-0 bg-brand-card text-xs text-brand-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Year
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">
                    Principal
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">
                    Interest
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">
                    Balance
                  </th>
                </tr>
              </thead>
              <tbody className="numeric text-brand-ink">
                {result.byYear.map((row) => (
                  <tr key={row.year} className="border-t border-brand-line/40">
                    <td className="px-4 py-2">{row.year}</td>
                    <td className="px-4 py-2 text-right">{formatRupees(row.principalPaid)}</td>
                    <td className="px-4 py-2 text-right">{formatRupees(row.interestPaid)}</td>
                    <td className="px-4 py-2 text-right">{formatRupees(row.balance)}</td>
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

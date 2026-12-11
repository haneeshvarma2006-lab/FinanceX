'use client';

import { useState } from 'react';
import { cn } from '@/lib/cn';
import { formatRupees, readAmount } from '@/modules/calculators/format';
import {
  compareRegimes,
  RULES,
  type AgeGroup,
  type RegimeResult,
} from '@/modules/calculators/income-tax';
import { AmountField, NumberField, Stat } from './fields';

const AGES: { value: AgeGroup; label: string }[] = [
  { value: 'below60', label: 'Below 60' },
  { value: '60to80', label: '60 to 79' },
  { value: '80plus', label: '80 or older' },
];

export function TaxRegimeCalculator() {
  const [salary, setSalary] = useState('1500000');
  const [other, setOther] = useState('');
  const [age, setAge] = useState<AgeGroup>('below60');
  const [hra, setHra] = useState('');
  const [homeLoan, setHomeLoan] = useState('');
  const [c80, setC80] = useState('');
  const [d80, setD80] = useState('');
  const [nps, setNps] = useState('');
  const [otherDeductions, setOtherDeductions] = useState('');

  const result = compareRegimes({
    salary: readAmount(salary),
    otherIncome: readAmount(other),
    age,
    hraExempt: readAmount(hra),
    homeLoanInterest: readAmount(homeLoan),
    sec80C: readAmount(c80),
    sec80D: readAmount(d80),
    nps80CCD1B: readAmount(nps),
    otherDeductions: readAmount(otherDeductions),
  });

  const verdict =
    result.better === null
      ? 'Both regimes come to the same tax.'
      : `The ${result.better} regime saves you ${formatRupees(result.saving)}.`;

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="flex flex-col gap-6 lg:col-span-2">
        <div className="border border-brand-line bg-brand-card flex flex-col gap-6 rounded-[var(--radius-card)] p-6">
          <NumberField
            label="Annual salary or pension (gross)"
            prefix="₹"
            value={salary}
            onChange={setSalary}
            min={0}
            max={10000000}
            step={25000}
            hint="Your yearly pay before tax, including allowances. Leave 0 if you have no salary."
          />
          <AmountField
            label="Other income"
            value={other}
            onChange={setOther}
            hint="Interest, rent and similar income taxed at slab rates."
          />
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium text-brand-ink">Your age</legend>
            <div className="flex flex-wrap gap-2">
              {AGES.map((option) => (
                <label
                  key={option.value}
                  className={cn(
                    'inline-flex h-10 cursor-pointer items-center rounded-[var(--radius-control)] border px-4 text-sm transition-colors',
                    age === option.value
                      ? 'border-brand-ink bg-brand-ink text-brand-canvas'
                      : 'border-brand-line text-brand-ink-muted hover:text-brand-ink',
                  )}
                >
                  <input
                    type="radio"
                    name="age"
                    value={option.value}
                    checked={age === option.value}
                    onChange={() => setAge(option.value)}
                    className="sr-only"
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="border border-brand-line bg-brand-card flex flex-col gap-5 rounded-[var(--radius-card)] p-6">
          <div>
            <h2 className="text-base font-semibold text-brand-ink">Old regime deductions</h2>
            <p className="text-xs text-brand-ink-subtle">
              These only count in the old regime. Each is capped at its legal limit.
            </p>
          </div>
          <AmountField
            label="HRA exemption"
            value={hra}
            onChange={setHra}
            hint="The exempt part of your house rent allowance."
          />
          <AmountField
            label="Section 80C"
            value={c80}
            onChange={setC80}
            hint="PPF, ELSS, EPF, life insurance, tuition fees. Up to ₹1,50,000."
          />
          <AmountField
            label="Section 80D (health insurance)"
            value={d80}
            onChange={setD80}
            hint="For you, your family and parents. Counted up to ₹1,00,000."
          />
          <AmountField
            label="Home loan interest (self-occupied)"
            value={homeLoan}
            onChange={setHomeLoan}
            hint="Section 24(b). Up to ₹2,00,000."
          />
          <AmountField
            label="NPS, section 80CCD(1B)"
            value={nps}
            onChange={setNps}
            hint="Your own extra NPS contribution. Up to ₹50,000."
          />
          <AmountField
            label="Other deductions"
            value={otherDeductions}
            onChange={setOtherDeductions}
            hint="For example 80E education loan interest, 80G donations or professional tax."
          />
        </div>
      </div>

      <div className="flex flex-col gap-6 lg:col-span-3" aria-live="polite">
        <div className="border border-brand-line bg-brand-card flex flex-col gap-2 rounded-[var(--radius-card)] p-6">
          <p className="text-xs text-brand-ink-muted">Verdict</p>
          <p className="text-2xl font-semibold tracking-tight text-brand-ink sm:text-3xl">
            {verdict}
          </p>
        </div>
        <div className="grid gap-6 sm:grid-cols-2">
          <RegimeCard title="New regime" result={result.new} best={result.better === 'new'} />
          <RegimeCard title="Old regime" result={result.old} best={result.better === 'old'} />
        </div>
      </div>
    </div>
  );
}

function RegimeCard({
  title,
  result,
  best,
}: {
  title: string;
  result: RegimeResult;
  best: boolean;
}) {
  const rows: [string, number][] = [
    ['Gross income', result.grossIncome],
    [
      result.regime === 'new'
        ? `Standard deduction (up to ${formatRupees(RULES.new.standardDeduction)})`
        : 'Deductions and exemptions',
      result.deductions,
    ],
    ['Taxable income', result.taxableIncome],
    ['Tax on slabs', result.slabTax],
    ['Rebate (section 87A)', -result.rebate],
    ['Surcharge', result.surcharge],
    ['Health and education cess (4%)', result.cess],
  ];

  return (
    <div
      className={cn(
        'border border-brand-line bg-brand-card flex flex-col gap-5 rounded-[var(--radius-card)] p-6',
        best && 'ring-2 ring-brand-finance',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-brand-ink">{title}</h3>
        {best && (
          <span className="rounded-full bg-brand-finance/15 px-2.5 py-1 text-xs font-medium text-brand-finance">
            Lower tax
          </span>
        )}
      </div>
      <Stat label="Total tax for the year" value={formatRupees(result.totalTax)} emphasis />
      <dl className="flex flex-col gap-2 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-4">
            <dt className="text-brand-ink-muted">{label}</dt>
            <dd className="numeric text-right text-brand-ink">{formatRupees(value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

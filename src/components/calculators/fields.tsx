'use client';

import { useId } from 'react';
import { cn } from '@/lib/cn';

const CONTROL =
  'h-11 w-full min-w-0 rounded-[var(--radius-control)] border border-brand-line bg-brand-card/70 px-4 text-sm text-brand-ink placeholder:text-brand-ink-subtle backdrop-blur transition-colors focus:border-brand-ink-subtle';

/**
 * A number field with a slider under it, so a visitor can either type an
 * exact figure or drag to see how the answer moves. The text is the source
 * of truth; the slider only writes into it.
 */
export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  step,
  prefix,
  suffix,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min: number;
  max: number;
  step: number;
  prefix?: string;
  suffix?: string;
  hint?: string;
}) {
  const id = useId();
  const numeric = Number(value.replace(/,/g, ''));
  const sliderValue = Number.isFinite(numeric) ? Math.min(max, Math.max(min, numeric)) : min;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-brand-ink">
        {label}
      </label>
      <div className="relative flex items-center">
        {prefix && (
          <span
            aria-hidden
            className="pointer-events-none absolute left-4 text-sm text-brand-ink-muted"
          >
            {prefix}
          </span>
        )}
        <input
          id={id}
          inputMode="decimal"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className={cn(CONTROL, 'numeric', prefix && 'pl-8', suffix && 'pr-16')}
        />
        {suffix && (
          <span
            aria-hidden
            className="pointer-events-none absolute right-4 text-sm text-brand-ink-muted"
          >
            {suffix}
          </span>
        )}
      </div>
      <input
        type="range"
        aria-label={`${label} slider`}
        min={min}
        max={max}
        step={step}
        value={sliderValue}
        onChange={(event) => onChange(event.target.value)}
        className="w-full accent-brand-finance"
      />
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-brand-ink-subtle">
          {hint}
        </p>
      )}
    </div>
  );
}

/** A plain amount field, for the long tail of deductions that need no slider. */
export function AmountField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-brand-ink">
        {label}
      </label>
      <div className="relative flex items-center">
        <span
          aria-hidden
          className="pointer-events-none absolute left-4 text-sm text-brand-ink-muted"
        >
          ₹
        </span>
        <input
          id={id}
          inputMode="numeric"
          value={value}
          placeholder="0"
          onChange={(event) => onChange(event.target.value)}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className={cn(CONTROL, 'numeric pl-8')}
        />
      </div>
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-brand-ink-subtle">
          {hint}
        </p>
      )}
    </div>
  );
}

/** One headline figure in a result panel. */
export function Stat({
  label,
  value,
  emphasis = false,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs text-brand-ink-muted">{label}</p>
      <p
        className={cn(
          'numeric font-semibold tracking-tight text-brand-ink',
          emphasis ? 'text-3xl sm:text-4xl' : 'text-xl',
        )}
      >
        {value}
      </p>
    </div>
  );
}

/** Two-part bar showing how a total splits, e.g. invested vs gains. */
export function SplitBar({
  parts,
}: {
  parts: { label: string; value: number; className: string }[];
}) {
  const total = parts.reduce((sum, part) => sum + Math.max(0, part.value), 0) || 1;
  return (
    <div className="flex flex-col gap-2">
      <div aria-hidden className="flex h-2.5 w-full overflow-hidden rounded-full bg-brand-line/60">
        {parts.map((part) => (
          <div
            key={part.label}
            className={part.className}
            style={{ width: `${(Math.max(0, part.value) / total) * 100}%` }}
          />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-brand-ink-muted">
        {parts.map((part) => (
          <li key={part.label} className="inline-flex items-center gap-1.5">
            <span aria-hidden className={cn('size-2 rounded-full', part.className)} />
            {part.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

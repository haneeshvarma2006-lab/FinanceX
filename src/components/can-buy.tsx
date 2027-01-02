'use client';

import { useId, useState, type ReactNode } from 'react';
import { CircleCheck, CircleX, TriangleAlert } from 'lucide-react';
import { buyAdvice, typedAmount } from '@nestedflow/domain/finance';
import { formatMoney, type Currency } from '@nestedflow/domain/money';
import { cn } from '@/lib/cn';
import { Field } from './ui/form';

/** What the person's own records say, as the fields start out. Anyone can type over them. */
export type Known = {
  balance: string;
  bills: string;
  days: number;
  usualPerDayMinor: bigint | null;
  usual: { name: string; averageMinor: bigint } | null;
  leftTodayMinor: bigint;
};

const LOOK = {
  yes: {
    icon: CircleCheck,
    className: 'border-positive/40 bg-positive-soft',
    ink: 'text-positive',
  },
  tight: {
    icon: TriangleAlert,
    className: 'border-warning/40 bg-warning-soft',
    ink: 'text-warning',
  },
  no: { icon: CircleX, className: 'border-negative/40 bg-negative-soft', ink: 'text-negative' },
};

/** "Can I buy it?": a price, what there is, and an answer that changes as either is typed. */
export function CanBuy({
  currency,
  known,
  after,
}: {
  currency: Currency;
  known?: Known;
  /** What to do with the answer, once there is one. */
  after?: (price: string) => ReactNode;
}) {
  const priceId = useId();
  const [price, setPrice] = useState('');
  const [have, setHave] = useState(known?.balance ?? '');
  const [bills, setBills] = useState(known?.bills ?? '');
  const [days, setDays] = useState(String(known?.days ?? 30));

  const priceMinor = typedAmount(price, currency);
  const haveMinor = typedAmount(have, currency);
  const billsMinor = bills.trim() === '' ? 0n : typedAmount(bills, currency);
  const left = Math.min(366, Math.max(1, Math.trunc(Number(days)) || 1));
  const advice =
    priceMinor && haveMinor !== null && billsMinor !== null
      ? buyAdvice(
          priceMinor,
          {
            freeMinor: haveMinor - billsMinor,
            days: left,
            usualPerDayMinor: known?.usualPerDayMinor ?? null,
            // Not once they try other numbers: it is about their own.
            leftTodayMinor:
              known && have === known.balance && bills === known.bills
                ? known.leftTodayMinor
                : undefined,
          },
          currency,
          known?.usual,
        )
      : null;
  const look = advice && LOOK[advice.verdict];
  const symbol = formatMoney(0n, currency).replace(/[\d.,\s]/g, '');

  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
      <div className="flex flex-col gap-6 rounded-[var(--radius-card)] border border-border-subtle bg-surface-raised p-5 sm:p-7">
        <div>
          <label htmlFor={priceId} className="text-sm font-medium text-text-secondary">
            What does it cost?
          </label>
          <div className="mt-1 flex items-baseline gap-2 border-b-2 border-border-strong pb-1 focus-within:border-accent">
            <span aria-hidden className="font-display text-4xl font-bold text-text-muted">
              {symbol}
            </span>
            <input
              id={priceId}
              inputMode="decimal"
              autoComplete="off"
              maxLength={12}
              placeholder="0"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="numeric w-full min-w-0 bg-transparent font-display text-5xl leading-tight font-bold tracking-display text-text-primary outline-none placeholder:text-text-muted"
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field
            label="Money you have"
            inputMode="decimal"
            maxLength={14}
            placeholder="0"
            value={have}
            onChange={(e) => setHave(e.target.value)}
          />
          <Field
            label="Bills to pay first"
            inputMode="decimal"
            maxLength={14}
            placeholder="0"
            value={bills}
            onChange={(e) => setBills(e.target.value)}
          />
          <Field
            label="Days until payday"
            inputMode="numeric"
            maxLength={3}
            value={days}
            onChange={(e) => setDays(e.target.value)}
          />
        </div>
      </div>

      {/* The tints are see-through: on the cobalt front page they need a card under them. */}
      <div className="flex rounded-[var(--radius-card)] bg-surface-raised">
        <div
          role="status"
          className={cn(
            'flex min-h-48 flex-1 flex-col justify-center gap-3 rounded-[inherit] border p-5 transition-colors duration-[var(--duration-base)] sm:p-7',
            look ? look.className : 'border-border-subtle',
          )}
        >
          {advice && look ? (
            <>
              <look.icon aria-hidden className={cn('size-8', look.ink)} />
              <p className="font-display text-4xl leading-none font-bold tracking-display text-balance text-text-primary sm:text-5xl">
                {advice.title}
              </p>
              <p className="text-base text-pretty text-text-primary">{advice.text}</p>
              {advice.same && (
                <p className="text-sm text-pretty text-text-secondary">{advice.same}</p>
              )}
              {after && <div className="mt-2">{after(price)}</div>}
            </>
          ) : (
            <p className="text-base text-pretty text-text-secondary">
              {haveMinor === null
                ? 'Type the price and the money you have. The answer shows here.'
                : 'Type a price and the answer shows here.'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

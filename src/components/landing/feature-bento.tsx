import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { AreaChart, Meter } from './charts';
import { tradeResults, tradeStats } from './data';
import { InView } from './motion';
import { Container, TONE_DOT } from './primitives';

/**
 * The three tools, one ruled row each: what it does on the left, the thing
 * itself on the right.
 *
 * Every line is something the product does today, checked against the code
 * rather than written as aspiration: P&L is derived from fills, money is
 * stored in integer minor units, recurring tasks schedule their successor,
 * budgets and losing streaks fire rules, accounts are tagged live, paper or
 * backtest.
 */
function Feature({
  title,
  benefits,
  children,
}: {
  title: string;
  benefits: readonly string[];
  children: ReactNode;
}) {
  return (
    <div className="border-t border-brand-line py-12 sm:py-16">
      <InView className="grid gap-8 lg:grid-cols-2 lg:gap-16">
        <div>
          <h2 className="font-display text-4xl leading-none font-bold tracking-display sm:text-5xl">
            {title}
          </h2>
          <ul className="mt-6 flex max-w-md flex-col gap-3 text-base text-pretty text-brand-ink-muted">
            {benefits.map((benefit) => (
              <li key={benefit}>{benefit}</li>
            ))}
          </ul>
        </div>
        {children}
      </InView>
    </div>
  );
}

/** Cumulative P&L from the example trades: the equity curve a journal draws. */
const equityCurve = tradeResults.reduce<number[]>(
  (curve, r) => [...curve, (curve[curve.length - 1] ?? 0) + r],
  [0],
);

const JOURNAL_ROWS = [
  { symbol: 'NIFTY 24500 CE', side: 'Long', r: '+1.8R', pnl: '+₹3,600', win: true },
  { symbol: 'RELIANCE', side: 'Short', r: '−1.0R', pnl: '−₹2,200', win: false },
  { symbol: 'BANKNIFTY FUT', side: 'Long', r: '+1.3R', pnl: '+₹2,640', win: true },
] as const;

function JournalVisual() {
  return (
    <div className="flex flex-col rounded-[var(--radius-card)] border border-brand-line/70 bg-brand-card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between text-2xs text-brand-ink-subtle">
        <span>Equity curve · last 12 trades</span>
        <span className="font-figures tabular-nums">Example</span>
      </div>
      <div className="min-h-40 flex-1">
        <AreaChart
          values={equityCurve}
          tone="trading"
          height={160}
          className="h-full min-h-40"
          label="Cumulative profit and loss over the last twelve example trades, ending higher despite a losing streak"
        />
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-3 border-y border-brand-line/60 py-3">
        {[
          ['Win rate', `${tradeStats.winRate}%`],
          ['Profit factor', tradeStats.profitFactor.toFixed(2)],
          ['Net P&L', `+₹${tradeStats.net.toLocaleString('en-IN')}`],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-3xs text-brand-ink-subtle">{label}</dt>
            <dd className="font-figures text-sm text-brand-ink tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <table className="mt-3 w-full text-left text-xs">
        <caption className="sr-only">Recent example trades</caption>
        <thead>
          <tr className="text-3xs text-brand-ink-subtle">
            <th className="pb-2 font-medium">Instrument</th>
            <th className="pb-2 font-medium">Side</th>
            <th className="pb-2 text-right font-medium">R</th>
            <th className="pb-2 text-right font-medium">P&amp;L</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-brand-line/60">
          {JOURNAL_ROWS.map((row) => (
            <tr key={row.symbol}>
              <td className="py-2 text-brand-ink">{row.symbol}</td>
              <td className="py-2 text-brand-ink-muted">{row.side}</td>
              <td className="py-2 text-right font-figures text-brand-ink-muted tabular-nums">
                {row.r}
              </td>
              <td
                className={cn(
                  'py-2 text-right font-figures tabular-nums',
                  row.win ? 'text-positive' : 'text-negative',
                )}
              >
                {row.pnl}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const BUDGETS = [
  { label: 'Rent', used: 100, note: '₹28,000 of ₹28,000' },
  { label: 'Groceries', used: 72, note: '₹7,200 of ₹10,000' },
  { label: 'Dining', used: 118, note: '₹14,160 of ₹12,000' },
] as const;

function BudgetVisual() {
  return (
    <ul className="flex flex-col gap-5 rounded-[var(--radius-card)] border border-brand-line/70 bg-brand-card p-5 sm:p-6">
      {BUDGETS.map((b) => (
        <li key={b.label} className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-sm">
            <span className="text-brand-ink">{b.label}</span>
            <span
              className={cn(
                'font-figures text-xs tabular-nums',
                b.used > 100 ? 'text-warning' : 'text-brand-ink-subtle',
              )}
            >
              {b.used > 100 ? `Over · ${b.note}` : b.note}
            </span>
          </div>
          <Meter
            value={b.used}
            tone="finance"
            over={b.used > 100}
            label={`${b.label} budget ${b.used}% used`}
          />
        </li>
      ))}
    </ul>
  );
}

const TASKS = [
  { title: 'Review losing breakouts', tone: 'trading', tag: 'From a rule' },
  { title: 'Pay credit card', tone: 'finance', tag: 'Repeats monthly' },
  { title: 'Draft investor update', tone: 'tasks', tag: 'Urgent' },
] as const;

function TaskVisual() {
  return (
    <ul className="flex flex-col divide-y divide-brand-line/60 rounded-[var(--radius-card)] border border-brand-line/70 bg-brand-card px-4">
      {TASKS.map((t) => (
        <li key={t.title} className="flex items-center gap-3 py-4">
          <span
            aria-hidden
            className="size-3.5 shrink-0 rounded-full border border-brand-ink-subtle"
          />
          <span className="min-w-0 flex-1 truncate text-sm text-brand-ink">{t.title}</span>
          <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-brand-ink-subtle">
            <span aria-hidden className={cn('size-1.5 rounded-full', TONE_DOT[t.tone])} />
            {t.tag}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function FeatureBento() {
  return (
    <section id="features" className="scroll-mt-14 pt-20 sm:pt-28">
      <Container>
        <Feature
          title="Money"
          benefits={[
            'Every account in one ledger, with transfers that always balance.',
            'Budgets that tell you the moment you pass them.',
            'Import a bank statement or photograph a bill. No bank login, ever.',
          ]}
        >
          <BudgetVisual />
        </Feature>
        <Feature
          title="Trading"
          benefits={[
            'Profit and loss worked out from your fills, fees included.',
            'Win rate, profit factor and drawdown, by strategy.',
            'Live, paper and backtest accounts kept strictly apart.',
          ]}
        >
          <JournalVisual />
        </Feature>
        <Feature
          title="Tasks"
          benefits={[
            'Recurring tasks that schedule their own next one.',
            'Goals that say when you fall behind.',
            'Tasks raised by your money and your trades.',
          ]}
        >
          <TaskVisual />
        </Feature>
      </Container>
    </section>
  );
}

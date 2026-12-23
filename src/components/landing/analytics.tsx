import { cn } from '@/lib/cn';
import { AreaChart, Meter, Sparkline, TradeBars } from './charts';
import {
  EXAMPLE_NOTE,
  monthlySavings,
  netWorthSeries,
  netWorthStats,
  tradeResults,
  tradeStats,
} from './data';
import { Counter, Surface } from './motion';
import { Container, SectionHeader } from './primitives';

const MONTHS = ['Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'];
const TASK_COMPLETION = 87;

function Stat({
  label,
  children,
  visual,
  className,
}: {
  label: string;
  children: React.ReactNode;
  visual: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-3 px-6 py-5', className)}>
      <p className="text-xs text-brand-ink-muted">{label}</p>
      <div className="flex items-baseline text-4xl leading-none text-brand-ink">{children}</div>
      {visual}
    </div>
  );
}

export function Analytics() {
  const latestSavings = monthlySavings[monthlySavings.length - 1]!;

  return (
    <section id="analytics" className="scroll-mt-14 py-20 sm:py-28">
      <Container className="flex flex-col gap-12 sm:gap-16">
        <SectionHeader
          title="See the whole picture."
          body="Net worth, savings, follow-through and trading results, measured side by side from your own records."
        />

        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <Surface className="h-full">
              <div className="flex h-full flex-col gap-8 p-6 sm:p-8">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-xs text-brand-ink-muted">Net worth growth · 12 months</p>
                    <p className="mt-3 text-5xl leading-none text-brand-ink sm:text-6xl">
                      <Counter
                        value={netWorthStats.yearGrowthPct}
                        format="signedPercent"
                        className="font-display font-bold tracking-display"
                      />
                    </p>
                  </div>
                  <p className="text-right text-xs text-brand-ink-muted">
                    Now{' '}
                    <Counter
                      value={netWorthStats.current}
                      format="inr"
                      className="font-semibold text-brand-ink"
                    />
                  </p>
                </div>
                <div className="mt-auto">
                  <AreaChart
                    values={netWorthSeries}
                    tone="finance"
                    height={200}
                    className="h-48 sm:h-56"
                    label={`Net worth over twelve months, up ${netWorthStats.yearGrowthPct.toFixed(1)} percent`}
                  />
                  <div
                    aria-hidden
                    className="mt-3 flex justify-between text-3xs text-brand-ink-subtle"
                  >
                    {MONTHS.map((m) => (
                      <span key={m}>{m}</span>
                    ))}
                  </div>
                </div>
              </div>
            </Surface>
          </div>

          <div className="lg:col-span-4">
            <Surface className="h-full">
              <div className="flex h-full flex-col divide-y divide-brand-line/70">
                <Stat
                  label="Saved this month"
                  visual={
                    <Sparkline
                      values={monthlySavings}
                      tone="finance"
                      label="Monthly savings over seven months, trending up"
                    />
                  }
                >
                  <Counter
                    value={latestSavings}
                    format="inr"
                    className="font-display font-bold tracking-display"
                  />
                </Stat>
                <Stat
                  label="Tasks completed on time"
                  visual={
                    <Meter
                      value={TASK_COMPLETION}
                      tone="tasks"
                      label={`${TASK_COMPLETION} percent of tasks completed on time`}
                    />
                  }
                >
                  <Counter
                    value={TASK_COMPLETION}
                    format="percent"
                    className="font-display font-bold tracking-display"
                  />
                </Stat>
                <Stat
                  label="Trading win rate"
                  visual={
                    <TradeBars
                      results={tradeResults}
                      label={`Win rate ${tradeStats.winRate} percent across ${tradeStats.trades} trades`}
                    />
                  }
                >
                  <Counter
                    value={tradeStats.winRate}
                    format="percent"
                    className="font-display font-bold tracking-display"
                  />
                  <span className="ml-2 text-xs text-brand-ink-subtle">
                    PF{' '}
                    <span className="font-figures tabular-nums">
                      {tradeStats.profitFactor.toFixed(2)}
                    </span>
                  </span>
                </Stat>
              </div>
            </Surface>
          </div>
        </div>

        <p className="text-xs text-brand-ink-subtle">{EXAMPLE_NOTE}</p>
      </Container>
    </section>
  );
}

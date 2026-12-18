import { Lightbulb } from 'lucide-react';
import { cn } from '@/lib/cn';
import { AreaChart, Meter, Sparkline, TradeBars } from './charts';
import {
  EXAMPLE_NOTE,
  insights,
  monthlySavings,
  netWorthSeries,
  netWorthStats,
  tradeResults,
  tradeStats,
} from './data';
import { Counter, FadeUp, Surface } from './motion';
import { Container, SectionHeader, TONE_DOT } from './primitives';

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
    <section id="analytics" className="scroll-mt-20 py-20 sm:py-28">
      <Container className="flex flex-col gap-12 sm:gap-16">
        <FadeUp>
          <SectionHeader
            align="left"
            eyebrow="Analytics"
            title={
              <>
                See the <em>whole</em> picture.
              </>
            }
            body="Your net worth, your savings rate, your follow-through and your edge — measured side by side, because they were never really separate."
          />
        </FadeUp>

        <div className="grid gap-4 lg:grid-cols-12">
          <FadeUp className="lg:col-span-8">
            <Surface edge="finance" className="h-full">
              <div className="flex h-full flex-col gap-8 p-6 sm:p-8">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-xs text-brand-ink-muted">Net worth growth · 12 months</p>
                    <p className="mt-3 text-6xl leading-none text-brand-ink sm:text-7xl">
                      <Counter
                        value={netWorthStats.yearGrowthPct}
                        format="signedPercent"
                        className="font-serif font-normal tracking-display"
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
          </FadeUp>

          <FadeUp delay={0.08} className="lg:col-span-4">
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
                    className="font-serif font-normal tracking-display"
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
                    className="font-serif font-normal tracking-display"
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
                    className="font-serif font-normal tracking-display"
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
          </FadeUp>

          <FadeUp delay={0.12} className="lg:col-span-12">
            <Surface>
              <div className="flex flex-col gap-5 p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-brand-ink">
                    <span
                      aria-hidden
                      className="inline-flex size-7 items-center justify-center rounded-lg bg-brand-tasks/10 text-brand-tasks ring-1 ring-brand-tasks/20 ring-inset"
                    >
                      <Lightbulb className="size-3.5" strokeWidth={1.75} />
                    </span>
                    Recommendations
                  </h3>
                  <p className="text-xs text-brand-ink-subtle">
                    Drawn from your own records, never invented
                  </p>
                </div>
                <ul className="grid gap-3 md:grid-cols-3">
                  {insights.map((insight) => (
                    <li
                      key={insight.title}
                      className="relative rounded-2xl border border-brand-line/70 bg-brand-canvas/60 py-4 pr-4 pl-5"
                    >
                      <span
                        aria-hidden
                        className={cn(
                          'absolute inset-y-4 left-2 w-0.5 rounded-full',
                          TONE_DOT[insight.tone],
                        )}
                      />
                      <p className="text-sm font-medium text-brand-ink">{insight.title}</p>
                      <p className="mt-1 text-xs text-pretty text-brand-ink-muted">
                        {insight.body}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            </Surface>
          </FadeUp>
        </div>

        <p className="text-center text-2xs text-brand-ink-subtle">{EXAMPLE_NOTE}</p>
      </Container>
    </section>
  );
}

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { formatMoney } from '@nestedflow/domain/money';
import { cn } from '@/lib/cn';
import { Card } from '@/components/ui/card';
import { Money } from '@/components/ui/money';
import { Sparkline } from '@/components/ui/sparkline';
import type { Wealth } from '@/modules/dashboard/wealth';

function Tile({
  label,
  children,
  detail,
  className,
}: {
  label: string;
  children: React.ReactNode;
  detail?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1', className)}>
      <dt className="text-sm opacity-85">{label}</dt>
      <dd className={cn('flex min-w-0 flex-col gap-1', !detail && 'grow')}>{children}</dd>
      {detail && <dd className="text-xs text-pretty text-text-secondary">{detail}</dd>}
    </div>
  );
}

/**
 * A figure that always stays on one line: set at the size of `className`, and
 * scaled down only when the text would be wider than its tile.
 */
function Figure({
  text,
  className,
  children = text,
}: {
  /** The figure as shown, to know how wide it is. */
  text: string;
  className?: string;
  children?: React.ReactNode;
}) {
  // Widths in em, a touch over the display face's own: digits, then commas and points.
  const narrow = text.match(/[,.\s]/g)?.length ?? 0;
  const em = (text.length - narrow) * 0.68 + narrow * 0.28;

  return (
    <span
      className={cn(
        '@container block overflow-hidden font-display font-bold tracking-display',
        className,
      )}
    >
      <span
        className="block leading-tight whitespace-nowrap"
        style={{ fontSize: `min(1em, ${(100 / em).toFixed(2)}cqi)` }}
      >
        <span className="stat-roll">{children}</span>
      </span>
    </span>
  );
}

/** The four supporting figures: a ruled two-by-two beside the slab. */
const INNER = 'bg-surface-raised p-4 sm:p-5';

const VALUE = 'numeric text-2xl text-text-primary';
const EMPTY = 'py-1 text-sm text-text-secondary';
const EMPTY_LINK =
  '-mt-1 flex min-h-10 w-fit items-center text-sm font-medium text-accent hover:underline';

/** Holds a count and its words together when a caption wraps. */
const NBSP = '\u00a0';

const month = (yyyyMm: string, style: 'short' | 'long') =>
  new Intl.DateTimeFormat('en-GB', { month: style, timeZone: 'UTC' }).format(
    new Date(`${yyyyMm}-15T12:00:00Z`),
  );

/**
 * Five figures for the whole system: what you own, what you keep, how far
 * your goals have come, how trading is going and whether planned work gets
 * done. Each says plainly when there is nothing behind it yet.
 *
 * Net worth is the slab, the one solid block of cobalt on the screen; the
 * other four sit beside it in a ruled two-by-two.
 */
export function WealthPanel({ wealth, locale }: { wealth: Wealth; locale: string }) {
  const { netWorth, savingsRate, goals, trading, tasks } = wealth;
  const money = (minor: bigint) => formatMoney(minor, wealth.currency, { locale });

  const trend = netWorth && netWorth.trend.length >= 2 ? netWorth.trend : null;
  const change = trend ? trend[trend.length - 1]!.minor - trend[0]!.minor : 0n;

  return (
    <Card>
      <h2 className="sr-only">Wealth</h2>
      <dl className="grid grid-cols-2 gap-px bg-border-subtle lg:grid-cols-4">
        <Tile
          label={`Net worth in ${wealth.currency}`}
          className="col-span-2 bg-slab p-5 text-slab-ink sm:px-7 lg:row-span-2"
        >
          {netWorth ? (
            <>
              <Figure text={money(netWorth.minor)} className="text-5xl sm:text-6xl">
                <Money minor={netWorth.minor} currency={wealth.currency} locale={locale} />
              </Figure>
              {!trend && <p className="text-sm">The trend line starts next month.</p>}
              {trend && (
                <>
                  <p className="text-sm text-pretty">
                    {change === 0n ? (
                      'No change'
                    ) : (
                      <>
                        {change > 0n ? 'Up' : 'Down'}{' '}
                        <span className="numeric font-semibold whitespace-nowrap">
                          {money(change < 0n ? -change : change)}
                        </span>
                      </>
                    )}{' '}
                    since the end of {month(trend[0]!.month, 'long')}
                  </p>
                  <div className="mt-auto pt-6">
                    <Sparkline
                      accent="slab"
                      values={trend.map((p) => p.minor)}
                      label={`Net worth by month: ${trend
                        .map((p) => `${month(p.month, 'short')} ${money(p.minor)}`)
                        .join(', ')}`}
                      className="h-14 lg:h-16"
                    />
                    <p aria-hidden className="mt-3 flex justify-between text-xs opacity-85">
                      <span>{month(trend[0]!.month, 'short')}</span>
                      <span>Now</span>
                    </p>
                  </div>
                </>
              )}
            </>
          ) : (
            <>
              <Link
                href="/finance"
                className="flex min-h-10 w-fit items-center gap-2 font-display text-xl sm:text-2xl font-bold tracking-display underline-offset-4 hover:underline focus-visible:outline-slab-ink"
              >
                Add an account to start
                <ArrowRight aria-hidden className="size-5 shrink-0" />
              </Link>
              <p className="text-sm text-pretty">Your net worth is what your accounts add up to.</p>
            </>
          )}
        </Tile>

        <Tile
          label="Savings rate"
          className={INNER}
          detail={
            savingsRate
              ? savingsRate.percent < 0
                ? 'spent more than this month’s income'
                : 'kept of this month’s income'
              : undefined
          }
        >
          {savingsRate ? (
            <Figure
              text={`${savingsRate.percent}%`}
              className={cn(VALUE, savingsRate.percent < 0 && 'text-negative')}
            />
          ) : (
            <span className={EMPTY}>No income yet this month</span>
          )}
        </Tile>

        <Tile
          label="Goals"
          className={INNER}
          detail={
            goals
              ? `${goals.active === 1 ? 'progress on 1 goal' : `average of ${goals.active} goals`}, ${goals.onTrack}${NBSP}on${NBSP}pace`
              : undefined
          }
        >
          {goals ? (
            <Figure text={`${goals.averagePercent}%`} className={VALUE} />
          ) : (
            <Link href="/tasks/goals" className={EMPTY_LINK}>
              Set a goal
            </Link>
          )}
        </Tile>

        <Tile
          label="Trading · 30 days"
          className={INNER}
          detail={
            trading && trading.trades > 0
              ? `${trading.trades} closed, ${trading.winRatePercent}%${NBSP}won`
              : undefined
          }
        >
          {!trading ? (
            <Link href="/trading" className={EMPTY_LINK}>
              Set up the journal
            </Link>
          ) : trading.trades === 0 ? (
            <span className={EMPTY}>No trades closed</span>
          ) : (
            <>
              <Figure
                text={formatMoney(trading.netPnlMinor, trading.currency, {
                  locale,
                  signDisplay: 'always',
                })}
                className={VALUE}
              >
                <Money
                  minor={trading.netPnlMinor}
                  currency={trading.currency}
                  locale={locale}
                  signed
                />
              </Figure>
              <Sparkline
                accent="trading"
                values={trading.curve}
                label={`Cumulative P&L over the last ${trading.curve.length} closed trades, ending at ${formatMoney(trading.curve[trading.curve.length - 1] ?? 0n, trading.currency, { locale })}`}
                className="my-1"
              />
            </>
          )}
        </Tile>

        <Tile
          label="Tasks · this week"
          className={INNER}
          detail={
            tasks.planned > 0
              ? `planned tasks done, ${tasks.completed}${NBSP}finished in${NBSP}all`
              : `finished, ${tasks.lastWeekCompleted}${NBSP}last${NBSP}week`
          }
        >
          <Figure
            text={
              tasks.planned > 0 ? `${tasks.plannedDone}/${tasks.planned}` : `${tasks.completed}`
            }
            className={VALUE}
          />
        </Tile>
      </dl>
      <Link
        href="/review"
        className="flex items-center justify-between border-t border-border-subtle px-4 py-3 text-sm font-medium text-accent -outline-offset-2 hover:bg-surface-overlay sm:px-7"
      >
        Weekly review
        <ArrowRight aria-hidden className="size-4" />
      </Link>
    </Card>
  );
}

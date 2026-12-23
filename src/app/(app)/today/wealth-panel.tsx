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
      <dd className="flex min-w-0 flex-col gap-2">{children}</dd>
      {detail && <p className="text-xs text-pretty opacity-75">{detail}</p>}
    </div>
  );
}

/** The four supporting figures: a ruled two-by-two beside the slab. */
const INNER = 'bg-surface-raised p-4 sm:p-5';

const VALUE =
  'stat-roll numeric font-display text-2xl font-bold tracking-display text-text-primary';
const EMPTY = 'text-sm text-text-secondary';
const EMPTY_LINK = cn(
  EMPTY,
  'w-fit underline decoration-border-strong underline-offset-4 hover:text-text-primary hover:decoration-current',
);

const MONTH = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' });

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

  return (
    <Card>
      <h2 className="sr-only">Wealth</h2>
      <dl className="grid grid-cols-2 gap-px bg-border-subtle lg:grid-cols-4">
        <Tile
          label={`Net worth in ${wealth.currency}`}
          className="col-span-2 justify-center gap-2 bg-slab p-5 text-slab-ink sm:p-7 lg:row-span-2"
          detail={
            netWorth && netWorth.trend.length >= 2
              ? `${MONTH.format(new Date(`${netWorth.trend[0]!.month}-15T12:00:00Z`))} to now`
              : undefined
          }
        >
          {netWorth ? (
            <>
              <span className="block overflow-hidden pb-1">
                <span className="stat-roll font-display text-5xl leading-none font-bold tracking-display wrap-anywhere sm:text-6xl">
                  <Money minor={netWorth.minor} currency={wealth.currency} locale={locale} />
                </span>
              </span>
              <Sparkline
                accent="slab"
                values={netWorth.trend.map((p) => p.minor)}
                label={`Net worth by month: ${netWorth.trend
                  .map(
                    (p) =>
                      `${MONTH.format(new Date(`${p.month}-15T12:00:00Z`))} ${formatMoney(p.minor, wealth.currency, { locale })}`,
                  )
                  .join(', ')}`}
                className="mt-2 h-12"
              />
            </>
          ) : (
            <Link href="/finance" className="w-fit underline underline-offset-4">
              Add an account to start
            </Link>
          )}
        </Tile>

        <Tile
          label="Savings rate"
          className={INNER}
          detail={savingsRate ? 'kept of this month’s income' : undefined}
        >
          {savingsRate ? (
            <span className={cn(VALUE, savingsRate.percent < 0 && 'text-negative')}>
              {savingsRate.percent}%
            </span>
          ) : (
            <span className={EMPTY}>No income yet this month</span>
          )}
        </Tile>

        <Tile
          label="Goals"
          className={INNER}
          detail={goals ? `average of ${goals.active} · ${goals.onTrack} on pace` : undefined}
        >
          {goals ? (
            <span className={VALUE}>{goals.averagePercent}%</span>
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
              ? `${trading.trades} closed · ${trading.winRatePercent}% won`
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
              <span className={VALUE}>
                <Money
                  minor={trading.netPnlMinor}
                  currency={trading.currency}
                  locale={locale}
                  signed
                />
              </span>
              <Sparkline
                accent="trading"
                values={trading.curve}
                label={`Cumulative P&L over the last ${trading.curve.length} closed trades, ending at ${formatMoney(trading.curve[trading.curve.length - 1] ?? 0n, trading.currency, { locale })}`}
              />
            </>
          )}
        </Tile>

        <Tile
          label="Tasks · this week"
          className={INNER}
          detail={
            tasks.planned > 0
              ? `planned and done · ${tasks.completed} finished in all`
              : `finished · ${tasks.lastWeekCompleted} last week`
          }
        >
          <span className={VALUE}>
            {tasks.planned > 0 ? `${tasks.plannedDone}/${tasks.planned}` : tasks.completed}
          </span>
        </Tile>
      </dl>
      <Link
        href="/review"
        className="flex items-center justify-between border-t border-border-subtle px-5 py-3 text-sm font-medium text-accent hover:bg-surface-overlay sm:px-7"
      >
        Weekly review
        <ArrowRight aria-hidden className="size-4" />
      </Link>
    </Card>
  );
}

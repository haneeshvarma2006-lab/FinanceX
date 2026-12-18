import Link from 'next/link';
import { ArrowRight, Gem } from 'lucide-react';
import { formatMoney } from '@nestedflow/domain/money';
import { cn } from '@/lib/cn';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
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
    <div className={cn('flex min-w-0 flex-col gap-2', className)}>
      <dt className="text-2xs font-semibold tracking-eyebrow text-text-muted uppercase">{label}</dt>
      <dd className="flex min-w-0 flex-col gap-2">{children}</dd>
      {detail && <p className="text-xs text-pretty text-text-muted">{detail}</p>}
    </div>
  );
}

/** The four supporting figures: quiet inner tiles beside the hero. */
const INNER =
  'rounded-2xl border border-border-subtle/70 bg-surface-overlay/30 p-4 md:col-span-1 xl:col-span-3';

const VALUE =
  'stat-roll numeric text-xl leading-tight font-semibold tracking-tight text-text-primary sm:text-2xl';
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
 * Net worth stands alone as the serif hero; the other four sit beside it as
 * small tiles, two by two on wide screens and in a row on tablets.
 */
export function WealthPanel({ wealth, locale }: { wealth: Wealth; locale: string }) {
  const { netWorth, savingsRate, goals, trading, tasks } = wealth;

  return (
    <Card>
      <CardHeader
        title="Wealth"
        description={`In ${wealth.currency}, from your own records`}
        icon={<Gem className="size-4" />}
        action={
          <Link
            href="/review"
            className={cn(
              'group inline-flex items-center gap-1 rounded-full bg-surface-overlay/60 py-1 pr-2.5 pl-3',
              'text-xs font-medium text-text-secondary',
              'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
              'hover:bg-surface-overlay hover:text-text-primary',
            )}
          >
            Weekly review
            <ArrowRight
              aria-hidden
              className="size-3 transition-transform duration-[var(--duration-fast)] ease-(--ease-out-soft) group-hover:translate-x-0.5"
            />
          </Link>
        }
      />
      <CardBody className="pt-3 sm:pb-6">
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-12 xl:grid-rows-2 xl:gap-4">
          <Tile
            label="Net worth"
            className="col-span-2 gap-3 pb-4 md:col-span-4 xl:col-span-6 xl:row-span-2 xl:justify-center xl:pr-8 xl:pb-0"
            detail={
              netWorth && netWorth.trend.length >= 2
                ? `${MONTH.format(new Date(`${netWorth.trend[0]!.month}-15T12:00:00Z`))} to now`
                : undefined
            }
          >
            {netWorth ? (
              <>
                <span className="block overflow-hidden pb-1">
                  <span className="stat-roll font-serif text-5xl leading-[1.05] font-normal tracking-display wrap-anywhere text-text-primary sm:text-6xl">
                    <Money minor={netWorth.minor} currency={wealth.currency} locale={locale} />
                  </span>
                </span>
                <Sparkline
                  accent="finance"
                  values={netWorth.trend.map((p) => p.minor)}
                  label={`Net worth by month: ${netWorth.trend
                    .map(
                      (p) =>
                        `${MONTH.format(new Date(`${p.month}-15T12:00:00Z`))} ${formatMoney(p.minor, wealth.currency, { locale })}`,
                    )
                    .join(', ')}`}
                  className="mt-1 h-10 max-w-md"
                />
              </>
            ) : (
              <Link href="/finance" className={EMPTY_LINK}>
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
      </CardBody>
    </Card>
  );
}

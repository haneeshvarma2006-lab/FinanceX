import type { Metadata } from 'next';
import { AlertTriangle, ChevronRight, ExternalLink, LineChart } from 'lucide-react';
import { cn } from '@/lib/cn';
import { dayIn, shortDay } from '@/lib/dates';
import { requireUser } from '@/lib/auth/current-user';
import { Card, CardBody, CardHeader, Stat, StatGrid } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/states';
import { Money, PageHeader } from '@/components/ui/money';
import { Sheet } from '@/components/ui/sheet';
import { TradingTabs } from './tabs';
import { formatMoney, type Currency } from '@nestedflow/domain/money';
import { formatDecimal, parseDecimal, plannedRewardRisk } from '@nestedflow/domain/trading';
import { EMOTION_LABELS } from '@/modules/trading/validators';
import * as repo from '@/modules/trading/repository';
import * as trading from '@/modules/trading/service';
import { todayFor } from '@/modules/dashboard/service';
import {
  AddExecutionForm,
  AddNoteForm,
  AddSetupForm,
  AddTradeForm,
  AddTradingAccountForm,
} from './forms';
import { brand } from '@/lib/brand';

export const metadata: Metadata = { title: 'Trading journal' };

const PRICE = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 4 });
const R_MULTIPLE = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
});

const NOTE_KIND: Record<string, string> = {
  thesis: 'Plan',
  review: 'Review',
  psychology: 'Psychology',
};

/** The ledger's columns, shared by the headings and every trade. */
const LEDGER = 'sm:grid sm:grid-cols-12 sm:items-center sm:gap-x-4';

export default async function TradingPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const user = await requireUser();
  const { new: opening } = await searchParams;

  const [accounts, strategies] = await Promise.all([
    repo.listTradingAccounts(user.id),
    repo.listStrategies(user.id),
  ]);

  const primary = accounts[0];
  const journalCurrency = primary?.currency ?? user.baseCurrency;
  const [trades, performance, journal] = await Promise.all([
    repo.listTrades(user.id, { limit: 25 }),
    primary ? trading.accountPerformance(user.id, primary.id) : Promise.resolve(undefined),
    trading.journalInsights(user.id, journalCurrency),
  ]);

  const today = todayFor(user.timezone);
  const day = (instant: Date) => shortDay(dayIn(instant, user.timezone), today);
  const accountName = new Map(accounts.map((a) => [a.id, a]));
  const setupName = new Map(strategies.map((s) => [s.id, s.name]));
  const notesFor = (tradeId: string) => journal.notes.filter((n) => n.tradeId === tradeId);
  const rewardRisk = (trade: (typeof trades)[number]) => {
    try {
      const rr = plannedRewardRisk(
        trade.averageEntryPrice ? parseDecimal(trade.averageEntryPrice) : null,
        trade.stopPrice ? parseDecimal(trade.stopPrice) : null,
        trade.targetPrice ? parseDecimal(trade.targetPrice) : null,
      );
      return rr === null ? null : formatDecimal(rr, 2);
    } catch {
      return null;
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Trading journal"
          description="Journal the trades you place with your broker, and learn what actually pays."
          action={
            // The account sheet keeps its place whether or not one exists yet,
            // so it survives the first account appearing.
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <Sheet
                label={accounts.length === 0 ? 'New trading account' : 'New account'}
                variant={accounts.length === 0 ? 'primary' : 'secondary'}
                description="Your broker account, or a paper account to practise with."
                defaultOpen={opening === 'account'}
                className={accounts.length === 0 ? 'col-span-2' : undefined}
              >
                <AddTradingAccountForm defaultCurrency={user.baseCurrency} />
              </Sheet>
              {accounts.length > 0 && (
                <Sheet
                  label="New trade"
                  description="Name it now. Add the buys and sells from the trade's journal."
                  defaultOpen={opening === 'trade'}
                >
                  <AddTradeForm accounts={accounts} strategies={strategies} />
                </Sheet>
              )}
            </div>
          }
        />

        <TradingTabs />
      </div>

      <div className="flex flex-col gap-3">
        {performance && primary && (
          <Card className="grid lg:grid-cols-5">
            {/* What the journal has actually made: the page's one slab. */}
            <div className="min-w-0 bg-slab p-5 text-slab-ink sm:p-7 lg:col-span-2">
              <h2 className="text-sm font-semibold wrap-anywhere">
                {primary.name}
                <span className="font-normal"> · {cap(primary.environment)}</span>
              </h2>
              <div className="mt-6">
                <p className="text-sm">Realised P&amp;L</p>
                <p
                  className={cn(
                    'mt-1.5 font-display leading-tight font-bold tracking-display whitespace-nowrap',
                    figureSize(performance.stats.netPnlMinor, primary.currency as Currency),
                  )}
                >
                  <Money
                    minor={performance.stats.netPnlMinor}
                    currency={primary.currency as Currency}
                    signed={performance.stats.netPnlMinor !== 0n}
                    className="text-slab-ink"
                  />
                </p>
              </div>
            </div>

            <div className="flex min-w-0 flex-col justify-center p-5 sm:p-7 lg:col-span-3">
              <StatGrid columns={3}>
                <Stat
                  label="Win rate"
                  value={
                    performance.stats.trades === 0 ? '—' : `${performance.stats.winRatePercent}%`
                  }
                  detail={`${performance.stats.wins} won · ${performance.stats.losses} lost${
                    performance.stats.breakEven > 0
                      ? ` · ${performance.stats.breakEven} break even`
                      : ''
                  }`}
                />
                <Stat label="Closed trades" value={performance.stats.trades} />
                <Stat
                  label="Max drawdown"
                  tone={performance.curve.maxDrawdownMinor === 0n ? undefined : 'negative'}
                  value={
                    <Money
                      minor={performance.curve.maxDrawdownMinor}
                      currency={primary.currency as Currency}
                      // Ten lakh and up would break mid-number at full size.
                      className={cn(
                        'whitespace-nowrap',
                        performance.curve.maxDrawdownMinor >= 1_000_000_00n && 'text-lg',
                      )}
                    />
                  }
                />
              </StatGrid>
            </div>
          </Card>
        )}

        {/* Required disclosure: always on the page, beside the figures it is about. */}
        <p className="text-xs text-pretty text-text-muted">
          <strong className="font-medium text-text-secondary">Every figure here is yours.</strong>{' '}
          You enter the prices and quantities; {brand.name} connects to no broker. Past performance
          does not indicate future performance. Not financial advice.
        </p>
      </div>

      <Card>
        <CardHeader
          title="Trades"
          description="Open a trade to add its buys, sells and journal entries."
        />
        {trades.length === 0 ? (
          <div className="border-t border-border-subtle">
            <EmptyState
              icon={<LineChart aria-hidden className="size-5" />}
              title="No trades yet"
              description={
                accounts.length === 0
                  ? 'Add your trading account first, then log your first trade.'
                  : 'Tap New trade, then add the buys and sells that opened and closed it.'
              }
            />
          </div>
        ) : (
          <>
            {/* Each row says these words itself to a screen reader. */}
            <div
              aria-hidden
              className={cn('hidden pt-1 pr-12 pb-2 pl-5 text-xs text-text-muted', LEDGER)}
            >
              <span className="col-span-4">Trade</span>
              <span className="col-span-1">Side</span>
              <span className="col-span-3 text-center">Entry to exit</span>
              <span className="col-span-1 text-right">R</span>
              <span className="col-span-3 text-right">Result</span>
            </div>
            <ul className="divide-y divide-border-subtle border-t border-border-subtle">
              {trades.map((trade) => {
                const account = accountName.get(trade.tradingAccountId);
                const rr = rewardRisk(trade);
                const notes = notesFor(trade.id);
                const setup = trade.strategyId ? setupName.get(trade.strategyId) : undefined;
                const about = [
                  trade.openedAt ? day(trade.openedAt) : null,
                  setup,
                  ...[...(journal.emotionsByTrade.get(trade.id) ?? [])].map(emotionLabel),
                  notes.length > 0
                    ? `${notes.length} ${notes.length === 1 ? 'note' : 'notes'}`
                    : null,
                ].filter(Boolean);
                const warnings = [
                  account && account.environment !== 'live' ? cap(account.environment) : null,
                  journal.soonAfterLoss.has(trade.id) ? 'Within an hour of a loss' : null,
                ].filter(Boolean);
                const facts = [
                  ['Stop', trade.stopPrice && price(trade.stopPrice)],
                  ['Target', trade.targetPrice && price(trade.targetPrice)],
                  ['Reward to risk', rr && `${rr} to 1`],
                  ['Account', accounts.length > 1 && account?.name],
                ].filter(([, value]) => value);
                return (
                  <li key={trade.id}>
                    <details className="group/journal">
                      <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-3 transition-colors duration-[var(--duration-fast)] -outline-offset-2 hover:bg-surface-overlay/50 [&::-webkit-details-marker]:hidden">
                        <div
                          className={cn(
                            'grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-x-2 gap-y-0.5 text-sm',
                            LEDGER,
                          )}
                        >
                          <p className="col-span-2 font-semibold wrap-anywhere text-text-primary sm:col-span-4 sm:row-start-1">
                            {trade.symbol}
                          </p>
                          <p className="row-start-2 text-text-secondary sm:col-span-1 sm:col-start-5 sm:row-span-2 sm:row-start-1">
                            {cap(trade.direction)}
                          </p>
                          <p className="numeric row-start-2 flex flex-wrap gap-x-1.5 text-text-secondary sm:col-span-3 sm:col-start-6 sm:row-span-2 sm:row-start-1 sm:grid sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-x-2">
                            {trade.averageEntryPrice ? (
                              <>
                                <span className="wrap-anywhere sm:text-right">
                                  <span className="sr-only">Entry </span>
                                  {price(trade.averageEntryPrice)}
                                </span>
                                <span aria-hidden className="text-text-muted">
                                  {trade.averageExitPrice ? '→' : '·'}
                                </span>
                                {trade.averageExitPrice ? (
                                  <span className="wrap-anywhere">
                                    <span className="sr-only">Exit </span>
                                    {price(trade.averageExitPrice)}
                                  </span>
                                ) : (
                                  <span className="text-text-muted">
                                    {trade.stopPrice ? `stop ${price(trade.stopPrice)}` : 'no exit'}
                                  </span>
                                )}
                              </>
                            ) : (
                              <span className="col-span-3 text-text-muted sm:text-center">
                                No fills yet
                              </span>
                            )}
                          </p>
                          <p className="numeric col-start-3 row-start-2 text-right text-text-secondary sm:col-span-1 sm:col-start-9 sm:row-span-2 sm:row-start-1">
                            {trade.rMultiple && `${R_MULTIPLE.format(Number(trade.rMultiple))}R`}
                          </p>
                          <p className="col-start-3 row-start-1 text-right font-semibold whitespace-nowrap sm:col-span-3 sm:col-start-10 sm:row-span-2">
                            {trade.status === 'closed' ? (
                              <Money
                                minor={trade.realizedPnlMinor}
                                currency={trade.currency as Currency}
                                signed={trade.realizedPnlMinor !== 0n}
                              />
                            ) : (
                              <span className="font-medium text-text-secondary">
                                {cap(trade.status)}
                              </span>
                            )}
                          </p>
                          {(about.length > 0 || warnings.length > 0) && (
                            <p className="col-span-3 row-start-3 text-xs text-text-muted sm:col-span-4 sm:row-start-2">
                              {about.join(' · ')}
                              {warnings.length > 0 && (
                                <span className="font-medium text-warning">
                                  {about.length > 0 && ' · '}
                                  {warnings.join(' · ')}
                                </span>
                              )}
                            </p>
                          )}
                        </div>
                        <span className="sr-only">Journal and fills</span>
                        <ChevronRight
                          aria-hidden
                          className="size-4 shrink-0 text-text-muted transition-transform duration-[var(--duration-fast)] ease-(--ease-out-soft) group-open/journal:rotate-90"
                        />
                      </summary>

                      <div className="border-t border-border-subtle bg-surface-overlay/30 px-5 py-5">
                        {(facts.length > 0 || trade.chartUrl) && (
                          <div className="mb-5 flex flex-wrap items-center gap-x-8 gap-y-2 text-sm">
                            <dl className="contents">
                              {facts.map(([label, value]) => (
                                <div key={label as string} className="flex gap-2">
                                  <dt className="text-text-muted">{label}</dt>
                                  <dd className="numeric font-medium text-text-primary">{value}</dd>
                                </div>
                              ))}
                            </dl>
                            {trade.chartUrl && (
                              <a
                                href={trade.chartUrl}
                                target="_blank"
                                rel="noopener noreferrer nofollow"
                                className="inline-flex h-10 items-center gap-1.5 font-medium text-accent hover:underline"
                              >
                                Chart <ExternalLink aria-hidden className="size-3.5" />
                              </a>
                            )}
                          </div>
                        )}
                        <div className="grid gap-8 lg:grid-cols-2 lg:gap-0">
                          <div className="flex min-w-0 flex-col gap-5 lg:pr-6">
                            {notes.length > 0 && (
                              <ol className="flex flex-col divide-y divide-border-subtle border-b border-border-subtle pb-4">
                                {notes.map((note) => (
                                  <li key={note.id} className="py-3 first:pt-0 last:pb-0">
                                    <p className="text-xs text-text-muted">
                                      {[
                                        NOTE_KIND[note.kind] ?? cap(note.kind),
                                        day(note.createdAt),
                                        note.emotionTag && emotionLabel(note.emotionTag),
                                        note.confidence && `Conviction ${note.confidence} of 5`,
                                      ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                    </p>
                                    <p className="mt-1 text-sm text-pretty wrap-anywhere whitespace-pre-line text-text-primary">
                                      {note.body}
                                    </p>
                                  </li>
                                ))}
                              </ol>
                            )}
                            <AddNoteForm tradeId={trade.id} />
                          </div>
                          {trade.status !== 'cancelled' && (
                            <div className="min-w-0 border-border-subtle max-lg:border-t max-lg:pt-6 lg:border-l lg:pl-6">
                              <h3 className="mb-3 text-sm font-semibold text-text-primary">
                                Add a fill
                              </h3>
                              <AddExecutionForm tradeId={trade.id} timeZone={user.timezone} />
                            </div>
                          )}
                        </div>
                      </div>
                    </details>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>

      {/* ------------------------------------------------ what the journal shows */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Psychology"
            description="What each feeling you tagged has cost or earned."
          />
          <CardBody className="flex flex-col gap-4">
            {journal.afterLoss.trades > 0 && (
              <p className="flex items-start gap-2.5 rounded-[var(--radius-control)] border border-warning/35 px-3.5 py-3 text-xs text-pretty text-text-primary">
                <AlertTriangle aria-hidden className="mt-0.5 size-3.5 shrink-0 text-warning" />
                <span>
                  {journal.afterLoss.trades} trade{journal.afterLoss.trades === 1 ? '' : 's'} opened
                  within an hour of a loss
                  {journal.afterLoss.closed > 0 && (
                    <>
                      {' '}
                      — together{' '}
                      <Money
                        minor={journal.afterLoss.netPnlMinor}
                        currency={journalCurrency as Currency}
                        signed
                      />
                    </>
                  )}
                  . Worth asking whether any were revenge trades.
                </span>
              </p>
            )}
            {journal.emotions.length === 0 ? (
              <p className="text-sm text-pretty text-text-secondary">
                Tag how you felt in each trade’s journal — fear, greed, FOMO, revenge, or calm and
                disciplined — and this shows what each one does to your results.
              </p>
            ) : (
              <Results
                groups={journal.emotions.map((g) => ({ ...g, label: emotionLabel(g.key) }))}
                currency={journalCurrency as Currency}
              />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Setups"
            description="Which of your setups actually pay."
            action={
              <Sheet
                label="New setup"
                variant="secondary"
                description="A pattern you trade, with the rules that make it valid."
              >
                <AddSetupForm />
              </Sheet>
            }
          />
          <CardBody className="flex flex-col gap-5">
            {journal.setups.length > 0 && (
              <Results groups={journal.setups} currency={journalCurrency as Currency} />
            )}
            {journal.setups.length === 0 && (
              <p className="text-sm text-pretty text-text-secondary">
                Name the setups you trade, then pick one when you log a trade.
              </p>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

/** `live` → `Live`: stored values read as labels. */
function cap(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function emotionLabel(tag: string): string {
  return EMOTION_LABELS[tag as keyof typeof EMOTION_LABELS] ?? tag;
}

/** For reading only: a stored price, grouped, with at most four decimals. */
function price(value: string): string {
  return PRICE.format(Number(value));
}

/** Money never breaks inside the number, so a longer figure is set smaller. */
function figureSize(minor: bigint, currency: Currency): string {
  const length = formatMoney(minor, currency, { locale: 'en-IN' }).length;
  if (length > 14) return 'text-xl sm:text-3xl';
  if (length > 11) return 'text-2xl sm:text-4xl';
  return 'text-4xl sm:text-5xl';
}

/** What a group of trades made: one row per setup or per feeling. */
function Results({
  groups,
  currency,
}: {
  groups: {
    key: string;
    label: string;
    trades: number;
    closed: number;
    wins: number;
    netPnlMinor: bigint;
  }[];
  currency: Currency;
}) {
  return (
    <ul className="flex flex-col divide-y divide-border-subtle">
      {groups.map((group) => (
        <li
          key={group.key}
          className="flex items-center justify-between gap-3 py-3 text-sm first:pt-0 last:pb-0"
        >
          <span className="min-w-0">
            <span className="block font-medium wrap-anywhere text-text-primary">{group.label}</span>
            <span className="numeric text-xs text-text-muted">
              {group.trades} trade{group.trades === 1 ? '' : 's'}
              {group.closed > 0 ? ` · ${Math.round((group.wins / group.closed) * 100)}% won` : ''}
            </span>
          </span>
          {group.closed > 0 && (
            <Money
              minor={group.netPnlMinor}
              currency={currency}
              signed={group.netPnlMinor !== 0n}
              className="font-semibold whitespace-nowrap"
            />
          )}
        </li>
      ))}
    </ul>
  );
}

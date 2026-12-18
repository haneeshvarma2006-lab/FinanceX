import type { Metadata } from 'next';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Brain,
  ChevronRight,
  Crosshair,
  ExternalLink,
  Info,
  LineChart,
  ScrollText,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { requireUser } from '@/lib/auth/current-user';
import { Card, CardBody, CardHeader, Stat, StatGrid } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/states';
import { Badge, Money, PageHeader } from '@/components/ui/money';
import { Sheet } from '@/components/ui/sheet';
import { TradingTabs } from './tabs';
import type { Currency } from '@nestedflow/domain/money';
import { formatDecimal, parseDecimal, plannedRewardRisk } from '@nestedflow/domain/trading';
import { COSTLY_EMOTIONS, EMOTION_LABELS } from '@/modules/trading/validators';
import * as repo from '@/modules/trading/repository';
import * as trading from '@/modules/trading/service';
import {
  AddExecutionForm,
  AddNoteForm,
  AddSetupForm,
  AddTradeForm,
  AddTradingAccountForm,
} from './forms';
import { brand } from '@/lib/brand';

export const metadata: Metadata = { title: 'Trading journal' };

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
          eyebrow="Markets"
          accent="trading"
          icon={<LineChart />}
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

      {/* Required disclosure, not a footnote: a slim flat strip rather than a
          wall of text, every clause still there. */}
      <aside className="flex items-start gap-3 rounded-2xl border border-border-subtle bg-surface-raised px-4 py-3.5 text-xs text-pretty text-text-secondary shadow-(--shadow-edge) sm:items-center sm:px-5 sm:text-sm">
        <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-warning/12 text-warning ring-1 ring-warning/25 ring-inset">
          <Info aria-hidden className="size-3.5" />
        </span>
        <p>
          <strong className="font-semibold text-text-primary">Every figure here is yours.</strong>{' '}
          You enter the prices and quantities; {brand.name} fetches no market data and connects to
          no broker. Past performance does not indicate future performance. Not financial advice.
        </p>
      </aside>

      {performance && primary && (
        <Card accent="trading">
          <div className="flex flex-wrap items-center gap-2.5 px-5 pt-5 sm:px-6">
            <span aria-hidden className="size-1.5 rounded-full bg-trading" />
            <h2 className="text-base leading-6 font-semibold tracking-tight text-text-primary">
              {primary.name}
            </h2>
            <Badge tone={primary.environment === 'live' ? 'accent' : 'warning'}>
              {cap(primary.environment)}
            </Badge>
          </div>

          <div className="grid gap-7 px-5 pt-5 pb-6 sm:px-6 lg:grid-cols-5 lg:items-end lg:gap-8">
            {/* The headline: what the journal has actually made, set as a
                standalone serif figure. */}
            <div className="min-w-0 lg:col-span-2">
              <p className="text-2xs font-semibold tracking-eyebrow text-text-muted uppercase">
                Realised P&amp;L
              </p>
              <p className="mt-3 font-serif text-4xl leading-[1.05] font-normal tracking-display break-words text-text-primary sm:text-5xl xl:text-6xl">
                <Money
                  minor={performance.stats.netPnlMinor}
                  currency={primary.currency as Currency}
                  signed
                />
              </p>
            </div>

            <div className="min-w-0 border-t border-border-subtle/70 pt-6 lg:col-span-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
              <StatGrid columns={3}>
                <Stat
                  label="Win rate"
                  value={
                    performance.stats.trades === 0 ? '—' : `${performance.stats.winRatePercent}%`
                  }
                  detail={`${performance.stats.wins}W · ${performance.stats.losses}L · ${performance.stats.breakEven}BE`}
                />
                <Stat label="Closed trades" value={performance.stats.trades} />
                <Stat
                  label="Max drawdown"
                  tone="negative"
                  value={
                    <Money
                      minor={performance.curve.maxDrawdownMinor}
                      currency={primary.currency as Currency}
                    />
                  }
                />
              </StatGrid>
            </div>
          </div>
        </Card>
      )}

      <Card accent="trading">
        <CardHeader
          title="Trades"
          description="Prices come from the buys and sells you add to each trade."
          icon={<ScrollText />}
          accent="trading"
        />
        <CardBody className="px-0 pt-2 pb-2 sm:px-0">
          {trades.length === 0 ? (
            <EmptyState
              icon={<LineChart aria-hidden className="size-5" />}
              title="No trades yet"
              description={
                accounts.length === 0
                  ? 'Add your trading account first, then log your first trade.'
                  : 'Tap New trade, then add the buys and sells that opened and closed it.'
              }
            />
          ) : (
            <ul className="divide-y divide-border-subtle/70 border-t border-border-subtle/70">
              {trades.map((trade) => {
                const account = accountName.get(trade.tradingAccountId);
                const rr = rewardRisk(trade);
                const emotions = [...(journal.emotionsByTrade.get(trade.id) ?? [])];
                const notes = notesFor(trade.id);
                const long = trade.direction === 'long';
                return (
                  <li key={trade.id} className="px-5 py-5 sm:px-6">
                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
                      <div className="flex min-w-0 items-start gap-3.5">
                        {/* Direction as a glyph; the Long / Short badge says it in words. */}
                        <span
                          aria-hidden
                          className={cn(
                            'mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-surface-inset ring-1 ring-border-subtle ring-inset',
                            long ? 'text-positive' : 'text-negative',
                          )}
                        >
                          {long ? (
                            <ArrowUpRight className="size-4" />
                          ) : (
                            <ArrowDownRight className="size-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-2 text-sm text-text-primary">
                            <span className="text-base leading-6 font-semibold tracking-tight">
                              {trade.symbol}
                            </span>
                            <Badge tone={long ? 'positive' : 'negative'}>
                              {cap(trade.direction)}
                            </Badge>
                            <Badge>{cap(trade.status)}</Badge>
                            {trade.strategyId && setupName.get(trade.strategyId) && (
                              <Badge tone="accent">{setupName.get(trade.strategyId)}</Badge>
                            )}
                            {account && account.environment !== 'live' && (
                              <Badge tone="warning">{cap(account.environment)}</Badge>
                            )}
                            {journal.soonAfterLoss.has(trade.id) && (
                              <Badge tone="warning">Within an hour of a loss</Badge>
                            )}
                          </p>
                          <p className="numeric mt-1 text-xs text-text-muted">
                            {trade.averageEntryPrice
                              ? `Entry ${formatDecimal(parseDecimal(trade.averageEntryPrice), 4)}`
                              : 'No fills yet'}
                            {trade.averageExitPrice
                              ? ` → Exit ${formatDecimal(parseDecimal(trade.averageExitPrice), 4)}`
                              : ''}
                            {trade.stopPrice
                              ? ` · Stop ${formatDecimal(parseDecimal(trade.stopPrice), 4)}`
                              : ''}
                            {rr ? ` · RR 1:${rr}` : ''}
                            {trade.rMultiple
                              ? ` · ${formatDecimal(parseDecimal(trade.rMultiple), 2)}R`
                              : ''}
                          </p>
                          {emotions.length > 0 && (
                            <p className="mt-2.5 flex flex-wrap gap-1.5">
                              {emotions.map((e) => (
                                <Badge
                                  key={e}
                                  tone={COSTLY_EMOTIONS.includes(e) ? 'negative' : 'positive'}
                                >
                                  {EMOTION_LABELS[e as keyof typeof EMOTION_LABELS] ?? e}
                                </Badge>
                              ))}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-3 pl-12.5">
                        {trade.chartUrl && (
                          <a
                            href={trade.chartUrl}
                            target="_blank"
                            rel="noopener noreferrer nofollow"
                            className="inline-flex h-8 items-center gap-1 rounded-full border border-border-subtle px-3 text-xs text-text-secondary transition-colors duration-[var(--duration-fast)] hover:border-border-strong hover:text-text-primary"
                          >
                            Chart <ExternalLink aria-hidden className="size-3" />
                          </a>
                        )}
                        {trade.status === 'closed' && (
                          <Money
                            minor={trade.realizedPnlMinor}
                            currency={trade.currency as Currency}
                            signed
                            className="text-base font-semibold tracking-tight"
                          />
                        )}
                      </div>
                    </div>

                    <details className="group/journal mt-3">
                      <summary className="-mx-3 flex cursor-pointer list-none items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-text-secondary transition-colors duration-[var(--duration-fast)] hover:bg-surface-overlay/50 hover:text-text-primary [&::-webkit-details-marker]:hidden">
                        <ChevronRight
                          aria-hidden
                          className="size-3.5 text-text-muted transition-transform duration-[var(--duration-fast)] ease-(--ease-out-soft) group-open/journal:rotate-90"
                        />
                        <span>
                          Journal
                          {notes.length > 0
                            ? ` · ${notes.length} ${notes.length === 1 ? 'entry' : 'entries'}`
                            : ''}{' '}
                          and fills
                        </span>
                      </summary>
                      <div className="mt-3 grid gap-4 lg:grid-cols-2 lg:gap-6">
                        <div className="flex flex-col gap-5 rounded-2xl border border-border-subtle/70 p-4 sm:p-5">
                          {notes.length > 0 && (
                            <ol className="flex flex-col gap-4">
                              {notes.map((note) => (
                                <li
                                  key={note.id}
                                  className="border-l-2 border-trading/40 py-0.5 pl-3.5"
                                >
                                  <p className="flex flex-wrap items-center gap-2 text-2xs text-text-muted">
                                    <span className="font-semibold tracking-eyebrow uppercase">
                                      {note.kind}
                                    </span>
                                    {note.emotionTag && (
                                      <Badge
                                        tone={
                                          COSTLY_EMOTIONS.includes(note.emotionTag)
                                            ? 'negative'
                                            : 'positive'
                                        }
                                      >
                                        {EMOTION_LABELS[
                                          note.emotionTag as keyof typeof EMOTION_LABELS
                                        ] ?? note.emotionTag}
                                      </Badge>
                                    )}
                                    {note.confidence && <span>conviction {note.confidence}/5</span>}
                                    <span className="numeric">
                                      {note.createdAt.toISOString().slice(0, 10)}
                                    </span>
                                  </p>
                                  <p className="mt-1.5 text-sm text-pretty whitespace-pre-line text-text-primary">
                                    {note.body}
                                  </p>
                                </li>
                              ))}
                            </ol>
                          )}
                          <AddNoteForm tradeId={trade.id} />
                        </div>
                        {trade.status !== 'cancelled' && (
                          <div className="self-start rounded-2xl border border-border-subtle/70 p-4 sm:p-5">
                            <p className="mb-3 text-2xs font-semibold tracking-eyebrow text-text-muted uppercase">
                              Add a fill
                            </p>
                            <AddExecutionForm tradeId={trade.id} />
                          </div>
                        )}
                      </div>
                    </details>
                  </li>
                );
              })}
            </ul>
          )}
        </CardBody>
      </Card>

      {/* ------------------------------------------------ what the journal shows */}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card accent="trading">
          <CardHeader
            title="Psychology"
            description="What each feeling you tagged has cost or earned."
            icon={<Brain />}
            accent="trading"
          />
          <CardBody className="flex flex-col gap-4">
            {journal.afterLoss.trades > 0 && (
              <p className="flex items-start gap-2.5 rounded-xl border border-warning/35 px-3.5 py-3 text-xs text-pretty text-text-primary">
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
              <p className="rounded-2xl border border-dashed border-border-subtle px-4 py-5 text-sm text-pretty text-text-muted">
                Tag how you felt in each trade’s journal — fear, greed, FOMO, revenge, or calm and
                disciplined — and this shows what each one does to your results.
              </p>
            ) : (
              <ul className="flex flex-col divide-y divide-border-subtle/70">
                {journal.emotions.map((group) => (
                  <li
                    key={group.key}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-sm">
                      <Badge tone={COSTLY_EMOTIONS.includes(group.key) ? 'negative' : 'positive'}>
                        {EMOTION_LABELS[group.key as keyof typeof EMOTION_LABELS] ?? group.key}
                      </Badge>
                      <span className="numeric text-xs text-text-muted">
                        {group.trades} trade{group.trades === 1 ? '' : 's'}
                        {group.closed > 0
                          ? ` · ${Math.round((group.wins / group.closed) * 100)}% won`
                          : ''}
                      </span>
                    </span>
                    {group.closed > 0 && (
                      <Money
                        minor={group.netPnlMinor}
                        currency={journalCurrency as Currency}
                        signed
                        className="text-sm font-semibold"
                      />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card accent="trading">
          <CardHeader
            title="Setups"
            description="Which of your setups actually pay."
            icon={<Crosshair />}
            accent="trading"
            action={
              <Sheet
                label="New setup"
                variant="secondary"
                description="A pattern you trade, with the rules that make it valid."
                className="h-8 px-3 text-xs"
              >
                <AddSetupForm />
              </Sheet>
            }
          />
          <CardBody className="flex flex-col gap-5">
            {journal.setups.length > 0 && (
              <ul className="flex flex-col divide-y divide-border-subtle/70">
                {journal.setups.map((group) => (
                  <li
                    key={group.key}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-text-primary">
                        {group.label}
                      </span>
                      <span className="numeric text-xs text-text-muted">
                        {group.trades} trade{group.trades === 1 ? '' : 's'}
                        {group.closed > 0
                          ? ` · ${Math.round((group.wins / group.closed) * 100)}% won`
                          : ''}
                      </span>
                    </span>
                    {group.closed > 0 && (
                      <Money
                        minor={group.netPnlMinor}
                        currency={journalCurrency as Currency}
                        signed
                        className="text-sm font-semibold"
                      />
                    )}
                  </li>
                ))}
              </ul>
            )}
            {journal.setups.length === 0 && (
              <p className="rounded-2xl border border-dashed border-border-subtle px-4 py-5 text-sm text-pretty text-text-muted">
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

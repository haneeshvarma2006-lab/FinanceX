import type { Metadata } from 'next';
import { AlertTriangle, ExternalLink, Info, LineChart } from 'lucide-react';
import { requireUser } from '@/lib/auth/current-user';
import { wallTime } from '@/lib/dates';
import { Card, CardBody, CardHeader, Stat, StatGrid } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/states';
import { Badge, Money, PageHeader } from '@/components/ui/money';
import { Sheet } from '@/components/ui/sheet';
import { TradingTabs } from './tabs';
import { FinancialYearCard } from './financial-year';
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
  searchParams: Promise<{ new?: string; fy?: string }>;
}) {
  const user = await requireUser();
  const { new: opening, fy } = await searchParams;

  const [accounts, strategies] = await Promise.all([
    repo.listTradingAccounts(user.id),
    repo.listStrategies(user.id),
  ]);

  const primary = accounts[0];
  const journalCurrency = primary?.currency ?? user.baseCurrency;
  const hasLive = accounts.some((a) => a.environment === 'live');
  const [trades, performance, journal, years] = await Promise.all([
    repo.listTrades(user.id, { limit: 25 }),
    primary ? trading.accountPerformance(user.id, primary.id) : Promise.resolve(undefined),
    trading.journalInsights(user.id, journalCurrency),
    hasLive ? trading.tradingYears(user.id, user.timezone) : Promise.resolve([]),
  ]);
  // A year off the list (typed into the address bar) falls back to this one.
  const year = years.includes(Number(fy)) ? Number(fy) : years[0];
  const yearSummaries =
    year === undefined
      ? []
      : trading.summarizeYear(
          (await trading.financialYearTrades(user.id, user.timezone, year)).map((r) => r.trade),
          user.timezone,
        );

  const now = wallTime(user.timezone, new Date());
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

      {/* Required disclosure, not a footnote: a slim banner rather than a
          wall of text, every clause still there. */}
      <aside className="flex gap-3 rounded-2xl border border-warning/30 bg-warning-soft px-4 py-3 text-xs text-pretty text-text-secondary sm:text-sm">
        <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
        <p>
          <strong className="text-text-primary">Every figure here is yours.</strong> You enter the
          prices and quantities; {brand.name} fetches no market data and connects to no broker. Past
          performance does not indicate future performance. Not financial advice.
        </p>
      </aside>

      {performance && primary && (
        <>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-medium text-text-primary">{primary.name}</h2>
            <Badge tone={primary.environment === 'live' ? 'accent' : 'warning'}>
              {cap(primary.environment)}
            </Badge>
          </div>

          <Card accent="trading">
            <CardBody>
              <StatGrid columns={4}>
                <Stat label="Closed trades" value={performance.stats.trades} />
                <Stat
                  label="Win rate"
                  value={
                    performance.stats.trades === 0 ? '—' : `${performance.stats.winRatePercent}%`
                  }
                  detail={`${performance.stats.wins}W · ${performance.stats.losses}L · ${performance.stats.breakEven}BE`}
                />
                <Stat
                  label="Realised P&L"
                  value={
                    <Money
                      minor={performance.stats.netPnlMinor}
                      currency={primary.currency as Currency}
                      signed
                    />
                  }
                />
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
            </CardBody>
          </Card>
        </>
      )}

      {year !== undefined && (
        <FinancialYearCard year={year} years={years} summaries={yearSummaries} />
      )}

      <Card accent="trading">
        <CardHeader
          title="Trades"
          description="Prices come from the buys and sells you add to each trade."
        />
        <CardBody className="p-0">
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
            <ul className="divide-y divide-border-subtle">
              {trades.map((trade) => {
                const account = accountName.get(trade.tradingAccountId);
                const rr = rewardRisk(trade);
                const emotions = [...(journal.emotionsByTrade.get(trade.id) ?? [])];
                const notes = notesFor(trade.id);
                return (
                  <li key={trade.id} className="px-5 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 text-sm text-text-primary">
                          <span className="font-semibold">{trade.symbol}</span>
                          <Badge tone={trade.direction === 'long' ? 'positive' : 'negative'}>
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
                        <p className="numeric mt-1.5 text-xs text-text-muted">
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
                          <p className="mt-2 flex flex-wrap gap-1.5">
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

                      <div className="flex shrink-0 items-center gap-3">
                        {trade.chartUrl && (
                          <a
                            href={trade.chartUrl}
                            target="_blank"
                            rel="noopener noreferrer nofollow"
                            className="inline-flex items-center gap-1 text-xs text-text-secondary hover:text-text-primary"
                          >
                            Chart <ExternalLink aria-hidden className="size-3" />
                          </a>
                        )}
                        {trade.status === 'closed' && (
                          <Money
                            minor={trade.realizedPnlMinor}
                            currency={trade.currency as Currency}
                            signed
                            className="text-base font-semibold"
                          />
                        )}
                      </div>
                    </div>

                    <details className="group/journal mt-3">
                      <summary className="cursor-pointer text-xs text-text-secondary hover:text-text-primary">
                        Journal
                        {notes.length > 0
                          ? ` · ${notes.length} ${notes.length === 1 ? 'entry' : 'entries'}`
                          : ''}{' '}
                        and fills
                      </summary>
                      <div className="mt-4 grid gap-6 lg:grid-cols-2">
                        <div className="flex flex-col gap-4">
                          {notes.length > 0 && (
                            <ol className="flex flex-col gap-3">
                              {notes.map((note) => (
                                <li
                                  key={note.id}
                                  className="rounded-xl border border-border-subtle bg-surface-inset/40 p-3"
                                >
                                  <p className="flex flex-wrap items-center gap-2 text-2xs text-text-muted">
                                    <span className="font-medium tracking-wide uppercase">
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
                          <div>
                            <p className="mb-3 text-xs font-medium text-text-secondary">
                              Add a fill
                            </p>
                            <AddExecutionForm tradeId={trade.id} now={now} />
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
          />
          <CardBody className="flex flex-col gap-4">
            {journal.afterLoss.trades > 0 && (
              <p className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning-soft px-3 py-2.5 text-xs text-pretty text-text-primary">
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
              <p className="text-sm text-pretty text-text-muted">
                Tag how you felt in each trade’s journal — fear, greed, FOMO, revenge, or calm and
                disciplined — and this shows what each one does to your results.
              </p>
            ) : (
              <ul className="flex flex-col divide-y divide-border-subtle">
                {journal.emotions.map((group) => (
                  <li
                    key={group.key}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <span className="flex items-center gap-2 text-sm">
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
              <ul className="flex flex-col divide-y divide-border-subtle">
                {journal.setups.map((group) => (
                  <li
                    key={group.key}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm text-text-primary">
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
                      />
                    )}
                  </li>
                ))}
              </ul>
            )}
            {journal.setups.length === 0 && (
              <p className="text-sm text-pretty text-text-muted">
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

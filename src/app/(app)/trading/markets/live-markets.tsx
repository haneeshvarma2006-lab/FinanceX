'use client';

import { useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  BellRing,
  Check,
  Plus,
  Unplug,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { controlClass } from '@/components/ui/form';
import { Sheet } from '@/components/ui/sheet';
import {
  binanceIdFor,
  CATALOG,
  cleanWatchlist,
  DEFAULT_WATCHLIST,
  formatPrice,
  KIND_LABEL,
  MAX_KEYED,
  resolveInstrument,
  type Instrument,
  type MarketKind,
} from '@/modules/markets/catalog';
import { useBinance, useKeyed, type Quote, type StreamState } from './feeds';
import { AlertForm, RearmAlertButton, RemoveAlertButton } from './alert-form';

/* ------------------------------------------------------------ watchlist --- */

/**
 * The list lives in this browser — a per-device convenience, read through
 * useSyncExternalStore so the server render and the first client render
 * agree, and a blocked or private-mode storage simply means the defaults.
 */
const STORAGE_KEY = 'nf.markets.watchlist.v1';
const CHANGED = 'nf-watchlist-changed';

function readStored(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener('storage', onChange);
  };
}

function useWatchlist(): [string[], (next: string[]) => void] {
  const raw = useSyncExternalStore(subscribe, readStored, () => null);
  const list = useMemo(() => {
    if (raw === null) return [...DEFAULT_WATCHLIST];
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? cleanWatchlist(parsed) : [...DEFAULT_WATCHLIST];
    } catch {
      return [...DEFAULT_WATCHLIST];
    }
  }, [raw]);

  const save = (next: string[]) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanWatchlist(next)));
    } catch {
      // Storage refused: the change lasts until the page is left.
    }
    window.dispatchEvent(new Event(CHANGED));
  };
  return [list, save];
}

/* ---------------------------------------------------------------- screen --- */

function every(seconds: number): string {
  if (seconds < 120) return `${seconds}s`;
  if (seconds < 7200) return `${Math.round(seconds / 60)} min`;
  return `${Math.round(seconds / 3600)} h`;
}

export type AlertView = {
  id: string;
  instrumentId: string;
  direction: 'above' | 'below';
  target: string;
  active: boolean;
  firedAt: string | null;
  firedPrice: string | null;
};

export function LiveMarkets({
  provider,
  intervalSeconds,
  locale,
  alerts = [],
}: {
  /** The keyed provider's name, or null when none is configured. */
  provider: string | null;
  intervalSeconds: number;
  locale: string;
  alerts?: AlertView[];
}) {
  const keyedEnabled = provider !== null;
  const [watchlist, setWatchlist] = useWatchlist();
  const instruments = watchlist.map(resolveInstrument).filter((i): i is Instrument => !!i);
  const crypto = instruments.filter((i) => i.feed === 'binance');
  const keyed = instruments.filter((i) => i.feed === 'keyed');

  const binance = useBinance(crypto.map((i) => i.id.slice(3)));
  const others = useKeyed(
    keyed.map((i) => i.id),
    keyedEnabled,
    intervalSeconds,
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StreamBadge state={crypto.length ? binance.state : null} />
        <Sheet
          label="Add markets"
          variant="secondary"
          description={
            keyedEnabled
              ? `Tap to add or remove. Crypto updates live; the rest every ${every(intervalSeconds)}.`
              : 'Tap to add or remove. Crypto updates live.'
          }
          icon={<Plus />}
        >
          <Picker watchlist={watchlist} onChange={setWatchlist} />
        </Sheet>
      </div>

      {crypto.length > 0 && (
        <Card as="section" labelledBy="markets-crypto">
          <PanelHead>
            <h2
              id="markets-crypto"
              className="text-base font-semibold tracking-tight text-text-primary"
            >
              Crypto{' '}
              <span className="text-sm font-normal text-text-muted">· live from Binance</span>
            </h2>
          </PanelHead>
          <Board>
            {crypto.map((i) => (
              <Tile
                key={i.id}
                instrument={i}
                quote={binance.quotes[i.id.slice(3)]}
                status={binance.state === 'live' ? 'live' : 'waiting'}
                locale={locale}
                alerts={alerts.filter((a) => a.active && a.instrumentId === i.id)}
                canAlert
              />
            ))}
          </Board>
        </Card>
      )}

      {keyed.length > 0 && (
        <Card as="section" labelledBy="markets-keyed">
          <PanelHead>
            <h2
              id="markets-keyed"
              className="text-base font-semibold tracking-tight text-text-primary"
            >
              Gold, forex &amp; stocks{' '}
              <span className="text-sm font-normal text-text-muted">
                {keyedEnabled
                  ? `· from ${provider}, every ${every(intervalSeconds)}`
                  : '· not connected yet'}
              </span>
            </h2>
          </PanelHead>
          {!keyedEnabled && (
            <div className="flex items-start gap-3 border-t border-border-subtle/70 bg-surface-inset/40 px-5 py-4 sm:px-6">
              <span
                aria-hidden
                className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-surface-overlay text-text-muted ring-1 ring-border-subtle ring-inset"
              >
                <Unplug className="size-3.5" />
              </span>
              <p className="max-w-prose text-sm text-pretty text-text-secondary">
                Spot gold, forex and shares need a market-data connection, which this site has not
                set up yet. Crypto above is live now. Until then, the gold token (PAXG) follows the
                gold price closely.
              </p>
            </div>
          )}
          <Board>
            {keyed.map((i) => (
              <Tile
                key={i.id}
                instrument={i}
                quote={others.quotes[i.id]}
                status={
                  !keyedEnabled
                    ? 'unconnected'
                    : others.errors[i.id] && !others.quotes[i.id]
                      ? { error: others.errors[i.id]! }
                      : others.quotes[i.id]?.marketOpen === false
                        ? 'closed'
                        : others.quotes[i.id]
                          ? {
                              asOf: others.quotes[i.id]!.at ?? 0,
                              stale: others.quotes[i.id]!.stale ?? false,
                            }
                          : 'polled'
                }
                locale={locale}
                alerts={alerts.filter((a) => a.active && a.instrumentId === i.id)}
                canAlert={keyedEnabled}
              />
            ))}
          </Board>
        </Card>
      )}

      {alerts.length > 0 && <AlertList alerts={alerts} locale={locale} />}

      {instruments.length === 0 && (
        <div className="flex flex-col items-center gap-4 rounded-[var(--radius-card)] border border-dashed border-border-subtle px-6 py-14 text-center">
          <span
            aria-hidden
            className="inline-flex size-11 items-center justify-center rounded-[var(--radius-card)] bg-trading/12 text-trading ring-1 ring-trading/25 ring-inset"
          >
            <Activity className="size-5" />
          </span>
          <p className="text-sm text-text-secondary">Your list is empty. Tap Add markets.</p>
        </div>
      )}

      <p className="max-w-prose text-xs text-pretty text-text-muted">
        Prices come from Binance (crypto){keyedEnabled ? ` and ${provider} (the rest)` : ''}. They
        can lag the market and are for watching, not for placing orders. Not financial advice.
      </p>
    </div>
  );
}

/** A panel's title row: the section name, quiet and left-aligned. */
function PanelHead({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2.5 px-5 py-4 sm:px-6">
      <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-trading" />
      {children}
    </div>
  );
}

/**
 * Tiles on one ruled board, the way a quote screen sets them: hairlines
 * between cells instead of a gap between cards. The list runs a pixel past
 * the panel on the right and bottom so the outer cells' rules fall under
 * the panel's own border.
 */
function Board({ children }: { children: ReactNode }) {
  return (
    <div className="border-t border-border-subtle/70">
      <ul className="-mr-px -mb-px grid sm:grid-cols-2 lg:grid-cols-3">{children}</ul>
    </div>
  );
}

function StreamBadge({ state }: { state: StreamState | null }) {
  if (state === null) return <span />;
  const live = state === 'live';
  return (
    <span
      role="status"
      className={cn(
        'inline-flex h-8 items-center gap-2 rounded-[var(--radius-control)] border px-3 text-xs font-medium',
        live
          ? 'border-positive/30 bg-positive-soft text-positive'
          : 'border-border-subtle bg-surface-raised text-text-secondary ',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'size-1.5 rounded-full',
          live ? 'bg-positive ring-4 ring-positive/20' : 'bg-text-muted',
        )}
      />
      {live ? 'Live' : state === 'connecting' ? 'Connecting…' : 'Reconnecting…'}
    </span>
  );
}

type TileStatus =
  | 'live'
  | 'waiting'
  | 'polled'
  | 'closed'
  | 'unconnected'
  | { error: string }
  | { asOf: number; stale: boolean };

function Tile({
  instrument,
  quote,
  status,
  locale,
  alerts,
  canAlert,
}: {
  instrument: Instrument;
  quote: Quote | undefined;
  status: TileStatus;
  locale: string;
  alerts: AlertView[];
  canAlert: boolean;
}) {
  const change = quote?.changePercent ?? null;
  const up = change !== null && change >= 0;

  return (
    <li className="flex min-w-0 flex-col gap-4 border-r border-b border-border-subtle/70 px-5 pt-4 pb-5 transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:bg-surface-overlay/30 sm:px-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 pt-1">
          <p className="truncate text-sm font-semibold text-text-primary">{instrument.label}</p>
          <p className="numeric mt-0.5 truncate text-2xs font-medium tracking-wide text-text-muted">
            {instrument.ticker}
          </p>
        </div>
        <div className="-mr-2 flex shrink-0 items-center gap-1">
          <TileChip status={status} hasQuote={!!quote} locale={locale} />
          {canAlert && (
            <Sheet
              label={`Alert for ${instrument.label}`}
              iconOnly
              variant="ghost"
              icon={alerts.length > 0 ? <BellRing /> : <Bell />}
              className={alerts.length > 0 ? 'text-warning' : undefined}
            >
              <AlertForm
                instrumentId={instrument.id}
                label={instrument.label}
                price={quote?.price ?? null}
              />
            </Sheet>
          )}
        </div>
      </div>

      <div>
        <p className="numeric text-3xl leading-none font-semibold tracking-tight text-text-primary">
          {quote ? (
            <span
              key={quote.tick}
              data-direction={quote.direction}
              className={cn(
                'rounded-md',
                quote.direction === 'up' && 'nf-tick-up',
                quote.direction === 'down' && 'nf-tick-down',
              )}
            >
              {formatPrice(quote.price, locale)}
            </span>
          ) : (
            <span className="font-normal text-text-muted">—</span>
          )}
        </p>

        <div className="mt-2.5 flex min-h-4 items-center justify-between gap-3 text-xs">
          {change !== null ? (
            <span className="inline-flex items-center gap-1.5">
              <span
                className={cn(
                  'numeric inline-flex items-center gap-0.5 font-semibold',
                  up ? 'text-positive' : 'text-negative',
                )}
              >
                {up ? (
                  <ArrowUpRight aria-hidden className="size-3.5" />
                ) : (
                  <ArrowDownRight aria-hidden className="size-3.5" />
                )}
                {up ? '+' : ''}
                {change.toFixed(2)}%
              </span>
              <span className="text-text-muted">
                {instrument.feed === 'binance' ? '24h' : 'today'}
              </span>
            </span>
          ) : (
            <span />
          )}
          {quote && quote.high !== null && quote.low !== null && (
            <span className="numeric truncate text-text-muted">
              H {formatPrice(quote.high, locale)} · L {formatPrice(quote.low, locale)}
            </span>
          )}
        </div>
      </div>

      <MiniChart values={status === 'unconnected' ? [] : (quote?.history ?? [])} up={up} />

      {alerts.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {alerts.map((a) => (
            <li
              key={a.id}
              className="numeric inline-flex items-center gap-1 rounded-[var(--radius-control)] border border-border-subtle bg-surface-inset px-2 py-0.5 text-2xs font-medium text-text-secondary"
            >
              <BellRing aria-hidden className="size-3 text-warning" />
              {a.direction === 'above' ? 'Above' : 'Below'} {formatPrice(Number(a.target), locale)}
            </li>
          ))}
        </ul>
      )}

      {quote?.stale && quote.note && (
        <p className="text-xs text-pretty text-warning">{quote.note}. Showing the last price.</p>
      )}
      {instrument.note && <p className="text-xs text-pretty text-text-muted">{instrument.note}</p>}
    </li>
  );
}

function TileChip({
  status,
  hasQuote,
  locale,
}: {
  status: TileStatus;
  hasQuote: boolean;
  locale: string;
}) {
  const clock = (ms: number) =>
    new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(ms);
  const [text, tone] =
    typeof status === 'object'
      ? 'error' in status
        ? [status.error, 'warn']
        : status.asOf > 0
          ? [
              `${status.stale ? 'As of' : 'Updated'} ${clock(status.asOf)}`,
              status.stale ? 'warn' : 'muted',
            ]
          : ['Updated', 'muted']
      : status === 'live'
        ? hasQuote
          ? ['Live', 'live']
          : ['Waiting…', 'muted']
        : status === 'waiting'
          ? ['Connecting…', 'muted']
          : status === 'polled'
            ? [hasQuote ? 'Updated' : 'Loading…', 'muted']
            : status === 'closed'
              ? ['Market closed', 'muted']
              : ['Not connected', 'muted'];

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-[var(--radius-control)] border px-2 py-0.5 text-2xs font-medium whitespace-nowrap',
        tone === 'live' && 'border-positive/30 bg-positive-soft text-positive',
        tone === 'warn' && 'border-warning/30 bg-warning-soft text-warning',
        tone === 'muted' && 'border-border-subtle bg-surface-inset/60 text-text-muted',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'size-1.5 shrink-0 rounded-full',
          tone === 'live' && 'bg-positive',
          tone === 'warn' && 'bg-warning',
          tone === 'muted' && 'bg-text-muted/50',
        )}
      />
      {text}
    </span>
  );
}

/**
 * The session's ticks as a quiet line: muted ink for the history, a dashed
 * rule at where the session started, and only the latest point in the
 * direction's colour. Until there is a line to draw, the rule alone holds
 * the space, so a tile waiting for data keeps its shape.
 */
function MiniChart({ values, up }: { values: number[]; up: boolean }) {
  if (values.length < 2) {
    return (
      <div aria-hidden className="relative h-10">
        <span className="absolute inset-x-0 top-1/2 border-t border-dashed border-border-subtle" />
      </div>
    );
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const y = (v: number) => 30 - ((v - min) / span) * 28 - 1;
  const points = values.map((v, i) => `${(i / (values.length - 1)) * 100},${y(v)}`).join(' ');
  const start = y(values[0]!);
  const end = y(values[values.length - 1]!);
  return (
    <div aria-hidden className="relative h-10">
      <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="size-full overflow-visible">
        <line
          x1="0"
          x2="100"
          y1={start}
          y2={start}
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="2 3"
          vectorEffect="non-scaling-stroke"
          className="text-border-strong"
        />
        <polyline
          points={points}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
          strokeLinecap="round"
          className="text-text-muted"
        />
      </svg>
      <span
        className={cn(
          'absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-surface-raised',
          up ? 'bg-positive' : 'bg-negative',
        )}
        style={{ left: '100%', top: `${(end / 30) * 100}%` }}
      />
    </div>
  );
}

/* --------------------------------------------------------------- picker --- */

const KIND_ORDER: MarketKind[] = ['crypto', 'metal', 'forex', 'india', 'us'];

function Picker({
  watchlist,
  onChange,
}: {
  watchlist: string[];
  onChange: (next: string[]) => void;
}) {
  const [coin, setCoin] = useState('');
  const [coinError, setCoinError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const keyedCount = watchlist.filter((id) => id.startsWith('td:')).length;

  const toggle = (id: string) =>
    onChange(watchlist.includes(id) ? watchlist.filter((x) => x !== id) : [...watchlist, id]);

  const custom = watchlist
    .filter((id) => !CATALOG.some((c) => c.id === id))
    .map(resolveInstrument)
    .filter((i): i is Instrument => !!i);

  return (
    <div className="flex flex-col gap-6">
      {KIND_ORDER.map((kind) => (
        <fieldset key={kind} className="flex flex-col gap-2">
          <legend className="mb-2.5 text-xs font-medium text-text-muted">{KIND_LABEL[kind]}</legend>
          <div className="flex flex-wrap gap-2">
            {[
              ...CATALOG.filter((c) => c.kind === kind),
              ...custom.filter((c) => c.kind === kind),
            ].map((i) => {
              const on = watchlist.includes(i.id);
              const blocked = !on && i.feed === 'keyed' && keyedCount >= MAX_KEYED;
              return (
                <button
                  key={i.id}
                  type="button"
                  aria-pressed={on}
                  disabled={blocked}
                  onClick={() => toggle(i.id)}
                  className={cn(
                    'inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] border px-3.5 text-sm',
                    'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
                    on
                      ? 'border-accent/50 bg-accent-soft text-text-primary'
                      : 'border-border-subtle bg-surface-inset/60 text-text-secondary hover:border-border-strong hover:text-text-primary',
                    blocked && 'cursor-not-allowed opacity-40',
                  )}
                >
                  {on && <Check aria-hidden className="size-3.5 text-accent" />}
                  {i.label}
                  <span className="numeric text-xs text-text-muted">{i.ticker}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}

      <form
        className="flex flex-col gap-2 border-t border-border-subtle/70 pt-5"
        onSubmit={(event) => {
          event.preventDefault();
          const id = binanceIdFor(coin);
          if (!id) {
            setCoinError('Type a coin symbol, like DOGE or PEPE.');
            return;
          }
          if (!watchlist.includes(id)) onChange([...watchlist, id]);
          setCoin('');
          setCoinError(null);
          input.current?.focus();
        }}
      >
        <label htmlFor="markets-coin" className="text-xs font-medium text-text-secondary">
          Any other coin on Binance
        </label>
        <div className="flex gap-2">
          <input
            ref={input}
            id="markets-coin"
            value={coin}
            onChange={(e) => setCoin(e.target.value)}
            placeholder="DOGE, PEPE, LINK…"
            autoCapitalize="characters"
            className={controlClass('min-w-0 flex-1')}
          />
          <Button
            type="button"
            variant="secondary"
            onClick={(e) => e.currentTarget.form?.requestSubmit()}
          >
            Add
          </Button>
        </div>
        {coinError && <p className="text-xs text-negative">{coinError}</p>}
        <p className="text-xs text-text-muted">
          Priced in USDT. A coin Binance does not list stays on “Waiting…”.
        </p>
      </form>

      {keyedCount >= MAX_KEYED && (
        <p className="text-xs text-text-muted">
          Up to {MAX_KEYED} from gold, forex and stocks at once, to stay inside the data plan.
        </p>
      )}
    </div>
  );
}

/* --------------------------------------------------------------- alerts --- */

function AlertList({ alerts, locale }: { alerts: AlertView[]; locale: string }) {
  const when = (iso: string) =>
    new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));

  return (
    <Card as="section" labelledBy="markets-alerts">
      <PanelHead>
        <h2
          id="markets-alerts"
          className="text-base font-semibold tracking-tight text-text-primary"
        >
          Your alerts{' '}
          <span className="text-sm font-normal text-text-muted">
            · {alerts.filter((a) => a.active).length} waiting
          </span>
        </h2>
      </PanelHead>
      <ul className="divide-y divide-border-subtle/70 border-t border-border-subtle/70">
        {alerts.map((a) => {
          const instrument = resolveInstrument(a.instrumentId);
          const name = instrument?.label ?? a.instrumentId.slice(3);
          const label = `${name} ${a.direction} ${formatPrice(Number(a.target), locale)}`;
          return (
            <li
              key={a.id}
              className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors duration-[var(--duration-fast)] hover:bg-surface-overlay/40 sm:px-6"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden
                  className={cn(
                    'inline-flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-surface-inset ring-1 ring-border-subtle ring-inset',
                    a.active ? 'text-warning' : 'text-text-muted',
                  )}
                >
                  {a.active ? <BellRing className="size-3.5" /> : <Bell className="size-3.5" />}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-text-primary">
                    {name}{' '}
                    <span className="numeric font-normal text-text-secondary">
                      {a.direction === 'above' ? 'above' : 'below'}{' '}
                      {formatPrice(Number(a.target), locale)}
                    </span>
                  </p>
                  <p className="numeric text-xs text-text-muted">
                    {a.active
                      ? 'Waiting'
                      : a.firedAt
                        ? `Went off ${when(a.firedAt)}${a.firedPrice ? ` at ${formatPrice(Number(a.firedPrice), locale)}` : ''}`
                        : 'Off'}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {!a.active && <RearmAlertButton id={a.id} label={label} />}
                <RemoveAlertButton id={a.id} label={label} />
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

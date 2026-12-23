'use client';

import { useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Activity, ArrowDownRight, ArrowUpRight, Bell, BellRing, Check, Plus } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { controlClass } from '@/components/ui/form';
import { Sheet } from '@/components/ui/sheet';
import { EmptyState } from '@/components/ui/states';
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
  /** When it went off, already worded in the user's time zone. */
  firedWhen: string | null;
  firedPrice: string | null;
};

/** The header's button. It shares the list with the board through storage. */
export function AddMarkets({
  keyedEnabled,
  intervalSeconds,
}: {
  keyedEnabled: boolean;
  intervalSeconds: number;
}) {
  const [watchlist, setWatchlist] = useWatchlist();
  return (
    <Sheet
      label="Add markets"
      variant="secondary"
      description={
        keyedEnabled
          ? `Tap to add or remove. Crypto updates live; the rest every ${every(intervalSeconds)}.`
          : 'Tap to add or remove. Crypto updates live.'
      }
      icon={<Plus />}
      className="w-full sm:w-auto"
    >
      <Picker watchlist={watchlist} onChange={setWatchlist} />
    </Sheet>
  );
}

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
  const [watchlist] = useWatchlist();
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
      {crypto.length > 0 && (
        <Card as="section" labelledBy="markets-crypto">
          <PanelHead>
            <h2
              id="markets-crypto"
              className="text-base font-semibold tracking-tight text-text-primary"
            >
              Crypto <span className="text-sm font-normal text-text-muted">from Binance</span>
            </h2>
            <StreamStatus state={binance.state} />
          </PanelHead>
          <Board>
            {crypto.map((i) => (
              <QuoteRow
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
                  ? `from ${provider}, every ${every(intervalSeconds)}`
                  : 'not connected yet'}
              </span>
            </h2>
          </PanelHead>
          {!keyedEnabled && (
            <p className="border-t border-border-subtle px-5 py-4 text-sm text-pretty text-text-secondary sm:px-6">
              <span className="block max-w-prose">
                Spot gold, forex and shares need a market-data connection, which this site has not
                set up yet. Until then, the gold token (PAXG) follows the gold price closely.
              </span>
            </p>
          )}
          <Board>
            {keyed.map((i) => (
              <QuoteRow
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
        <Card as="div">
          <EmptyState
            icon={<Activity aria-hidden />}
            title="Your list is empty"
            description="Tap Add markets to choose the prices you want to watch."
          />
        </Card>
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
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-4 sm:px-6">
      {children}
    </div>
  );
}

/** One market to a line, ruled like a statement. */
function Board({ children }: { children: ReactNode }) {
  return (
    <ul className="divide-y divide-border-subtle border-t border-border-subtle">{children}</ul>
  );
}

/** The one place that says whether crypto is ticking, so no row has to. */
function StreamStatus({ state }: { state: StreamState }) {
  const live = state === 'live';
  return (
    <span
      role="status"
      className={cn(
        'inline-flex items-center gap-2 text-sm font-medium',
        live ? 'text-positive' : 'text-text-secondary',
      )}
    >
      <span
        aria-hidden
        className={cn('size-2 rounded-full', live ? 'bg-positive' : 'bg-text-muted')}
      />
      {live ? 'Live' : state === 'connecting' ? 'Connecting…' : 'Reconnecting…'}
    </span>
  );
}

type RowStatus =
  | 'live'
  | 'waiting'
  | 'polled'
  | 'closed'
  | 'unconnected'
  | { error: string }
  | { asOf: number; stale: boolean };

/**
 * A market on one line. On a phone: name and price on top, ticker and change
 * beneath, the day's range last. From `sm` the range takes its own column,
 * and from `lg` the session's line does too. With no price yet, the reason
 * stands where the price will be.
 */
function QuoteRow({
  instrument,
  quote,
  status,
  locale,
  alerts,
  canAlert,
}: {
  instrument: Instrument;
  quote: Quote | undefined;
  status: RowStatus;
  locale: string;
  alerts: AlertView[];
  canAlert: boolean;
}) {
  const change = quote?.changePercent ?? null;
  const up = change !== null && change >= 0;
  const note = statusNote(status, !!quote, locale);

  return (
    <li
      className={cn(
        'grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-0.5 px-5 py-3.5',
        'sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_minmax(0,1fr)_auto] sm:gap-x-6 sm:px-6',
        'lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)_auto]',
        'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:bg-surface-overlay/40',
      )}
    >
      <p className="col-start-1 row-start-1 truncate text-sm font-semibold text-text-primary">
        {instrument.label}
      </p>
      <p className="col-start-1 row-start-2 truncate text-xs text-text-muted">
        <span className="numeric">{instrument.ticker}</span>
        {quote && note && (
          <>
            {' · '}
            <span className={cn(note.warn && 'text-warning')}>{note.text}</span>
          </>
        )}
      </p>

      <div className="col-start-2 row-span-2 row-start-1 max-lg:hidden">
        <MiniChart values={quote?.history ?? []} up={up} />
      </div>

      {quote && quote.high !== null && quote.low !== null && (
        <p className="numeric col-span-2 col-start-1 row-start-3 text-xs text-text-muted sm:col-span-1 sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:text-right lg:col-start-3">
          H {formatPrice(quote.high, locale)} · L {formatPrice(quote.low, locale)}
        </p>
      )}

      {quote ? (
        <p className="numeric col-start-2 row-start-1 text-right text-lg leading-6 font-semibold text-text-primary sm:col-start-3 sm:text-xl lg:col-start-4">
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
        </p>
      ) : (
        <p
          className={cn(
            'col-start-2 row-span-2 row-start-1 max-w-44 justify-self-end text-right text-sm text-pretty sm:col-start-3 lg:col-start-4',
            note?.warn ? 'text-warning' : 'text-text-muted',
            // Without a bell beside it, the text ends on the row's own edge.
            !canAlert && '-mr-3 sm:-mr-6',
          )}
        >
          {note?.text}
        </p>
      )}

      {change !== null && (
        <p className="col-start-2 row-start-2 flex items-center justify-end gap-1.5 text-xs sm:col-start-3 lg:col-start-4">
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
          <span className="text-text-muted">{instrument.feed === 'binance' ? '24h' : 'today'}</span>
        </p>
      )}

      {canAlert && (
        <div className="col-start-3 row-span-2 row-start-1 -mr-3 sm:col-start-4 lg:col-start-5">
          <Sheet
            label={`Alert for ${instrument.label}`}
            iconOnly
            variant="ghost"
            icon={alerts.length > 0 ? <BellRing /> : <Bell />}
            className={cn('size-10', alerts.length > 0 && 'text-accent')}
          >
            <AlertForm
              instrumentId={instrument.id}
              label={instrument.label}
              price={quote?.price ?? null}
            />
          </Sheet>
        </div>
      )}

      {alerts.length > 0 && (
        <ul className="col-span-full flex flex-wrap items-center gap-x-4 text-xs text-text-secondary">
          {alerts.map((a) => (
            <li key={a.id} className="numeric inline-flex items-center gap-1.5">
              <BellRing aria-hidden className="size-3 text-accent" />
              {a.direction === 'above' ? 'Above' : 'Below'} {formatPrice(Number(a.target), locale)}
            </li>
          ))}
        </ul>
      )}
      {quote?.stale && quote.note && (
        <p className="col-span-full text-xs text-pretty text-warning">
          {quote.note}. Showing the last price.
        </p>
      )}
      {instrument.note && (
        <p className="col-span-full text-xs text-pretty text-text-muted">{instrument.note}</p>
      )}
    </li>
  );
}

/** What to say about a price's age, or why there is none. Nothing when live. */
function statusNote(
  status: RowStatus,
  hasQuote: boolean,
  locale: string,
): { text: string; warn?: boolean } | null {
  if (typeof status === 'object') {
    if ('error' in status) return { text: status.error, warn: true };
    if (status.asOf <= 0) return { text: 'Updated' };
    // A price from another day says which, or it reads as today's.
    const today = new Date(status.asOf).toDateString() === new Date().toDateString();
    const clock = new Intl.DateTimeFormat(locale, {
      hour: 'numeric',
      minute: '2-digit',
      ...(!today && { day: 'numeric', month: 'short' }),
    });
    return {
      text: `${status.stale ? 'As of' : 'Updated'} ${clock.format(status.asOf)}`,
      warn: status.stale,
    };
  }
  switch (status) {
    case 'live':
      return hasQuote ? null : { text: 'Waiting…' };
    case 'waiting':
      return { text: hasQuote ? 'Last price' : 'Waiting…' };
    case 'polled':
      return { text: hasQuote ? 'Updated' : 'Loading…' };
    case 'closed':
      return { text: 'Market closed' };
    case 'unconnected':
      return { text: 'Not connected' };
  }
}

/**
 * The session's ticks as a quiet line: muted ink for the history, a dashed
 * rule at where the session started, and only the latest point in the
 * direction's colour. Until there is a line to draw, nothing.
 */
function MiniChart({ values, up }: { values: number[]; up: boolean }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const y = (v: number) => 30 - ((v - min) / span) * 28 - 1;
  const points = values.map((v, i) => `${(i / (values.length - 1)) * 100},${y(v)}`).join(' ');
  const start = y(values[0]!);
  const end = y(values[values.length - 1]!);
  return (
    <div aria-hidden className="relative h-9">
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
                    'inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-control)] border px-3.5 text-sm',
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
  return (
    <Card as="section" labelledBy="markets-alerts">
      <PanelHead>
        <h2
          id="markets-alerts"
          className="text-base font-semibold tracking-tight text-text-primary"
        >
          Your alerts{' '}
          <span className="text-sm font-normal text-text-muted">
            {alerts.filter((a) => a.active).length} waiting
          </span>
        </h2>
      </PanelHead>
      <ul className="divide-y divide-border-subtle border-t border-border-subtle">
        {alerts.map((a) => {
          const instrument = resolveInstrument(a.instrumentId);
          const name = instrument?.label ?? a.instrumentId.slice(3);
          const label = `${name} ${a.direction} ${formatPrice(Number(a.target), locale)}`;
          return (
            <li
              key={a.id}
              className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors duration-[var(--duration-fast)] hover:bg-surface-overlay/40 sm:px-6"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-pretty text-text-primary">
                  {name}{' '}
                  <span className="numeric font-normal text-text-secondary">
                    {a.direction === 'above' ? 'above' : 'below'}{' '}
                    {formatPrice(Number(a.target), locale)}
                  </span>
                </p>
                <p className="numeric mt-0.5 text-xs text-pretty text-text-muted">
                  {a.active
                    ? 'Waiting'
                    : a.firedWhen
                      ? `Went off${a.firedPrice ? ` at ${formatPrice(Number(a.firedPrice), locale)}` : ''} · ${a.firedWhen}`
                      : 'Off'}
                </p>
              </div>
              <div className="-mr-3 flex shrink-0 items-center gap-1">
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

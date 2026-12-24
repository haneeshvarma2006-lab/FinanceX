import { useState, type ReactNode } from 'react';
import { Alert, Animated, View } from 'react-native';
import { useNavigation, type StaticScreenProps } from '@react-navigation/native';
import {
  exponentOf,
  parseAmount,
  ratioToPercent,
  sum,
  type Currency,
} from '@nestedflow/domain/money';
import { equityCurve, notionalMinor, parseDecimal } from '@nestedflow/domain/trading';
import ArrowDownLeft from 'lucide-react-native/icons/arrow-down-left';
import ArrowLeftRight from 'lucide-react-native/icons/arrow-left-right';
import ArrowUpRight from 'lucide-react-native/icons/arrow-up-right';
import Bitcoin from 'lucide-react-native/icons/bitcoin';
import Building2 from 'lucide-react-native/icons/building-2';
import CalendarClock from 'lucide-react-native/icons/calendar-clock';
import ChartCandlestick from 'lucide-react-native/icons/chart-candlestick';
import CircleCheckBig from 'lucide-react-native/icons/circle-check-big';
import Landmark from 'lucide-react-native/icons/landmark';
import Layers from 'lucide-react-native/icons/layers';
import NotebookPen from 'lucide-react-native/icons/notebook-pen';
import Plus from 'lucide-react-native/icons/plus';
import Trash2 from 'lucide-react-native/icons/trash-2';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { api, messageOf, useApi, type Page, type Trade, type TradingAccount } from '../api';
import { Nest, Tile, type Icon } from '../art';
import { isoDay, money, plainNumber, shortDay } from '../format';
import { feel, Rise, useProgress } from '../motion';
import type { Screens } from '../nav';
import { useAccount } from '../session';
import { useColors } from '../theme';
import {
  Amount,
  Button,
  Card,
  Choice,
  DayField,
  Empty,
  Field,
  Figure,
  FigureRow,
  FormScreen,
  IconButton,
  Loading,
  Notice,
  Row,
  Screen,
  Segments,
  Text,
  useSave,
} from '../ui';

const SIDE = { long: 'Bought first', short: 'Sold first' };
const SIDE_ICON = { long: ArrowDownLeft, short: ArrowUpRight };
const STATUS = { planned: 'Planned', open: 'Open', closed: 'Closed', cancelled: 'Cancelled' };
const MONEY_KIND: Record<string, string> = {
  live: 'Real money',
  paper: 'Practice',
  backtest: 'Back test',
};
const KINDS: { value: string; label: string; icon: Icon }[] = [
  { value: 'equity', label: 'Shares', icon: Building2 },
  { value: 'futures', label: 'Futures', icon: CalendarClock },
  { value: 'option', label: 'Options', icon: Layers },
  { value: 'crypto', label: 'Crypto', icon: Bitcoin },
  { value: 'forex', label: 'Forex', icon: ArrowLeftRight },
];
const NEWEST = 100;

/** Today's fills happened now; an older day has no time to go by, so it takes noon. */
const instantOn = (day: string) =>
  (day === isoDay() ? new Date() : new Date(`${day}T12:00:00`)).toISOString();
const dayOf = (at: string) => shortDay(isoDay(new Date(at)));
/** The same, for the middle of a line: "today", "17 Oct". */
const dayWithin = (at: string) => dayOf(at).replace(/^[TY]/, (letter) => letter.toLowerCase());
const signed = (minor: string, currency: string) =>
  money(minor, currency, BigInt(minor) === 0n ? undefined : 'always');

/** Quantity times price as money, or null while either is not a number yet. */
function valueOf(quantity: string, price: string, currency: string) {
  try {
    const exponent = exponentOf(currency as Currency);
    return money(
      String(notionalMinor(parseDecimal(quantity), parseDecimal(price), exponent)),
      currency,
    );
  } catch {
    return null;
  }
}

/** As money, or as it is when it has finer decimals than the currency, like 0.00003421. */
function priceOf(price: string, currency: string) {
  try {
    return money(String(parseAmount(plainNumber(price), currency as Currency)), currency);
  } catch {
    return plainNumber(price);
  }
}

const AnimatedPath = Animated.createAnimatedComponent(Path);
const LINE = 72;
const EDGE = 6;

/** The running total after each closed trade, oldest first, with zero as the dashed line. */
function ResultLine({ results, caption }: { results: bigint[]; caption: string }) {
  const { slabInk } = useColors();
  const [width, setWidth] = useState(0);
  const drawn = useProgress(1, { delay: 150, duration: 900, native: false });
  const totals = equityCurve(0n, results).points.map(Number);
  const high = Math.max(...totals);
  const span = high - Math.min(...totals) || 1;
  const y = (total: number) => EDGE + ((high - total) / span) * (LINE - EDGE * 2);
  const at = totals.map((total, i) => ({
    x: EDGE + (i / (totals.length - 1)) * (width - EDGE * 2),
    y: y(total),
  }));
  const path = at.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join('');
  const long = at.reduce(
    (all, p, i) => all + (i ? Math.hypot(p.x - at[i - 1]!.x, p.y - at[i - 1]!.y) : 0),
    0,
  );
  const last = at[at.length - 1]!;
  return (
    <View style={{ gap: 6, marginTop: 14 }}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel="Result over time"
        style={{ height: LINE }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      >
        {width > 0 && (
          <Svg width={width} height={LINE}>
            <Path d={`${path}L${last.x} ${y(0)}Z`} fill={slabInk} fillOpacity={0.12} />
            <Line
              x1={EDGE}
              x2={width - EDGE}
              y1={y(0)}
              y2={y(0)}
              stroke={slabInk}
              strokeOpacity={0.5}
              strokeDasharray="2 5"
            />
            <AnimatedPath
              d={path}
              fill="none"
              stroke={slabInk}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={long}
              strokeDashoffset={drawn.interpolate({ inputRange: [0, 1], outputRange: [long, 0] })}
            />
            <Circle cx={last.x} cy={last.y} r={4.5} fill={slabInk} />
          </Svg>
        )}
      </View>
      <Text size="small" tone="slabInk" style={{ opacity: 0.85 }}>
        {caption}
      </Text>
    </View>
  );
}

/**
 * The figures at the top. Money of two currencies, or real money and practice, is never added
 * together: this covers the accounts like the first real one, and the rest keep to their own rows.
 */
function Results({ accounts, trades }: { accounts: TradingAccount[]; trades?: Trade[] }) {
  const main = accounts.find((a) => a.environment === 'live') ?? accounts[0]!;
  const { currency, environment } = main;
  const same = accounts.filter((a) => a.currency === currency && a.environment === environment);
  const closed = same.reduce((n, { stats }) => n + (stats?.trades ?? 0), 0);
  const wins = same.reduce((n, { stats }) => n + (stats?.wins ?? 0), 0);
  const net = sum(same.map(({ stats }) => BigInt(stats?.netPnlMinor ?? '0')));

  const mine = trades?.filter((t) => same.some(({ id }) => id === t.tradingAccountId));
  const full = trades?.length === NEWEST;
  const line = (mine ?? [])
    .filter((t) => t.status === 'closed' && t.closedAt)
    .sort((a, b) => a.closedAt!.localeCompare(b.closedAt!));
  const [from, to] = [line[0], line[line.length - 1]].map((t) => t && dayWithin(t.closedAt!));

  return (
    <Figure
      label={
        same.length === accounts.length && environment === 'live'
          ? 'Result so far'
          : `Result so far, ${MONEY_KIND[environment]?.toLowerCase()} in ${currency}`
      }
      value={signed(String(net), currency)}
    >
      {line.length > 1 && (
        <ResultLine
          results={line.map((t) => BigInt(t.realizedPnlMinor))}
          caption={`${full ? 'Newest ' : ''}${line.length} closed trades, ${
            from === to ? from : `${from} to ${to}`
          }. Dashed line is zero.`}
        />
      )}
      <FigureRow
        items={[
          { label: 'Closed', value: String(closed) },
          ...(closed
            ? [{ label: 'Won', value: `${ratioToPercent(BigInt(wins), BigInt(closed))}%` }]
            : []),
          ...(mine
            ? [
                {
                  label: 'Open',
                  value: `${mine.filter((t) => t.status === 'open').length}${full ? '+' : ''}`,
                },
              ]
            : []),
        ]}
      />
    </Figure>
  );
}

const ORDER = { open: 0, planned: 1, closed: 2, cancelled: 2 };

function TradeRow({
  trade,
  account,
  first,
}: {
  trade: Trade;
  account?: TradingAccount;
  first: boolean;
}) {
  const { navigate } = useNavigation();
  const { status, currency } = trade;
  const at = status === 'closed' ? trade.closedAt : trade.openedAt;
  return (
    <Row
      first={first}
      left={<Tile icon={SIDE_ICON[trade.direction]} />}
      title={trade.symbol}
      detail={
        account && account.environment !== 'live'
          ? `${SIDE[trade.direction]}. ${MONEY_KIND[account.environment]}`
          : SIDE[trade.direction]
      }
      right={
        <View style={{ alignItems: 'flex-end', gap: 2, maxWidth: '60%' }}>
          {status === 'closed' ? (
            <Amount minor={trade.realizedPnlMinor} currency={currency} />
          ) : (
            <Text weight="medium" tone={status === 'open' ? 'accentBrand' : 'textMuted'}>
              {STATUS[status]}
            </Text>
          )}
          {at && (
            <Text size="small" tone="textMuted">
              {status === 'closed' ? `Closed ${dayWithin(at)}` : `Since ${dayWithin(at)}`}
            </Text>
          )}
        </View>
      }
      onPress={() => navigate('Trade', { trade })}
    />
  );
}

export function TradingScreen() {
  const { navigate } = useNavigation();
  const accounts = useApi<TradingAccount[]>('trading-accounts');
  // shortcut: the newest trades only, add paging when a journal grows past that
  const trades = useApi<Page<Trade>>(`trades?pageSize=${NEWEST}`);
  const none = accounts.data?.length === 0;

  return (
    <Screen
      title="Trading"
      error={accounts.error ?? trades.error}
      refreshing={accounts.refreshing}
      onRefresh={() => Promise.all([accounts.refresh(), trades.reload()])}
      action={
        accounts.data &&
        !none && <IconButton onSlab icon={Plus} label="Add" onPress={() => navigate('AddTrade')} />
      }
      hero={
        !accounts.data ? (
          <View style={{ height: 160 }} />
        ) : none ? (
          <Rise style={{ gap: 8, paddingTop: 12 }}>
            <Text size="title" weight="bold" tone="slabInk" accessibilityRole="header">
              Keep a journal of your trades
            </Text>
            <Text tone="slabInk" style={{ opacity: 0.85, maxWidth: 300 }}>
              Add your broker account, or a practice one. Then write down each trade you make.
            </Text>
            <View style={{ marginTop: 14 }}>
              <Button
                kind="slab"
                label="Add a trading account"
                icon={Plus}
                onPress={() => navigate('AddTradingAccount')}
              />
            </View>
          </Rise>
        ) : (
          <Results accounts={accounts.data} trades={trades.data?.items} />
        )
      }
    >
      {!accounts.data && !accounts.error && (
        <Card>
          <Loading />
        </Card>
      )}
      {none && (
        <Card title="How it works">
          <Row
            first
            left={<Tile icon={NotebookPen} />}
            title="Write down a trade"
            detail="What you traded, how many and at what price."
          />
          <Row
            left={<Tile icon={CircleCheckBig} />}
            title="Close it when you are out"
            detail="The result is worked out for you, after charges."
          />
          <Row
            left={<Tile icon={ChartCandlestick} />}
            title="See your result so far"
            detail="Added up from the trades you closed."
          />
        </Card>
      )}
      {accounts.data && !none && (
        <>
          <Card
            title="Accounts"
            action={
              <Button
                small
                kind="link"
                label="Add account"
                onPress={() => navigate('AddTradingAccount')}
              />
            }
          >
            {accounts.data.map(({ id, name, currency, environment, stats }, i) => (
              <Row
                key={id}
                first={i === 0}
                left={<Tile icon={environment === 'live' ? Landmark : NotebookPen} />}
                title={name}
                detail={[
                  environment !== 'live' && MONEY_KIND[environment],
                  stats?.trades
                    ? `${stats.trades} closed, ${stats.winRatePercent}% won`
                    : 'No closed trades yet',
                ]
                  .filter(Boolean)
                  .join('. ')}
                right={
                  stats?.trades ? <Amount minor={stats.netPnlMinor} currency={currency} /> : null
                }
              />
            ))}
          </Card>
          {(trades.data || !trades.error) && (
            <Card title="Trades" order={1}>
              {!trades.data ? (
                <Loading />
              ) : trades.data.items.length === 0 ? (
                <Empty
                  icon={ChartCandlestick}
                  title="No trades yet"
                  text="After you place a trade with your broker, write it down here."
                >
                  <Button
                    kind="secondary"
                    label="Write down a trade"
                    onPress={() => navigate('AddTrade')}
                  />
                </Empty>
              ) : (
                [...trades.data.items]
                  .sort((a, b) => ORDER[a.status] - ORDER[b.status])
                  .map((trade, i) => (
                    <TradeRow
                      key={trade.id}
                      trade={trade}
                      account={accounts.data?.find((a) => a.id === trade.tradingAccountId)}
                      first={i === 0}
                    />
                  ))
              )}
            </Card>
          )}
        </>
      )}
      <Text size="small" tone="textMuted" style={{ paddingHorizontal: 4 }}>
        Only trades you write down yourself. Nested Flow does not place trades or give advice.
      </Text>
    </Screen>
  );
}

export function AddTradingAccountScreen() {
  const { goBack } = useNavigation();
  const { user } = useAccount();
  const [name, setName] = useState('');
  const [balance, setBalance] = useState('');
  const [environment, setEnvironment] = useState('live');
  const form = useSave();
  const message = form.message('name', 'startingBalance');

  return (
    <FormScreen
      footer={
        <Button
          label="Add account"
          busy={form.busy}
          onPress={() =>
            form.save(async () => {
              await api('POST', 'trading-accounts', {
                name,
                environment,
                currency: user.baseCurrency,
                startingBalance: balance || '0',
              });
              feel.done();
              goBack();
            })
          }
        />
      }
    >
      {message && <Notice>{message}</Notice>}
      <Switch
        label="Type"
        value={environment}
        options={[
          { value: 'live', label: 'Real money', about: 'An account you have with a broker.' },
          {
            value: 'paper',
            label: 'Practice',
            about: 'Trades on paper only. Kept apart from your real results.',
          },
        ]}
        onChange={setEnvironment}
      />
      <Field
        label="Name"
        value={name}
        onChangeText={setName}
        placeholder="Zerodha, Groww"
        error={form.at('name')}
      />
      <Field
        label="Starting money"
        value={balance}
        onChangeText={setBalance}
        keyboardType="decimal-pad"
        placeholder="0"
        hint={`In ${user.baseCurrency}. You can leave this empty.`}
        error={form.at('startingBalance')}
      />
    </FormScreen>
  );
}

/** A two-way switch with a line that says what the chosen side means. */
function Switch<T extends string>({
  options,
  ...rest
}: {
  label: string;
  value: T;
  options: { value: T; label: string; about: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <View style={{ gap: 10 }}>
      <Segments {...rest} options={options} />
      <Text size="small" tone="textMuted" style={{ paddingHorizontal: 4 }}>
        {options.find((o) => o.value === rest.value)?.about}
      </Text>
    </View>
  );
}

/** Quantity and price side by side. */
function Pair({ children }: { children: [ReactNode, ReactNode] }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ flex: 1 }}>{children[0]}</View>
      <View style={{ flex: 1 }}>{children[1]}</View>
    </View>
  );
}

function Total({ value }: { value: string | null }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        minHeight: 32,
        paddingHorizontal: 4,
      }}
    >
      <Text size="small" weight="medium" tone="textSecondary">
        Quantity times price
      </Text>
      <Text
        size="heading"
        weight="bold"
        tone={value ? 'textPrimary' : 'textMuted'}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{ flex: 1, textAlign: 'right' }}
      >
        {value ?? '0'}
      </Text>
    </View>
  );
}

export function AddTradeScreen() {
  const { goBack } = useNavigation();
  const { data, error } = useApi<TradingAccount[]>('trading-accounts');
  const [picked, setAccount] = useState('');
  const [symbol, setSymbol] = useState('');
  const [assetClass, setAssetClass] = useState('equity');
  const [direction, setDirection] = useState<'long' | 'short'>('long');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [day, setDay] = useState(isoDay());
  const form = useSave();
  const message = form.message('symbol', 'quantity', 'price');
  const account = data?.find((a) => a.id === picked) ?? data?.[0];

  return (
    <FormScreen
      footer={
        <>
          <Total value={account ? valueOf(quantity, price, account.currency) : null} />
          <Button
            label="Save trade"
            busy={form.busy}
            onPress={() =>
              form.save(async () => {
                await api('POST', 'trades', {
                  tradingAccountId: account?.id ?? '',
                  symbol,
                  assetClass,
                  direction,
                  entry: { quantity, price, executedAt: instantOn(day) },
                });
                feel.done();
                goBack();
              })
            }
          />
        </>
      }
    >
      {(message ?? error) && <Notice>{message ?? error}</Notice>}
      <Switch
        label="Direction"
        value={direction}
        options={[
          { value: 'long', label: SIDE.long, about: 'You bought it, and will sell it later.' },
          {
            value: 'short',
            label: SIDE.short,
            about: 'You sold it, and will buy it back later.',
          },
        ]}
        onChange={setDirection}
      />
      <Field
        label="Name of the share or contract"
        value={symbol}
        onChangeText={setSymbol}
        placeholder="RELIANCE"
        autoCapitalize="characters"
        autoCorrect={false}
        error={form.at('symbol')}
      />
      <Pair>
        <Field
          label="Quantity"
          value={quantity}
          onChangeText={setQuantity}
          keyboardType="decimal-pad"
          placeholder="0"
          error={form.at('quantity')}
        />
        <Field
          label="Price each"
          value={price}
          onChangeText={setPrice}
          keyboardType="decimal-pad"
          placeholder="0"
          error={form.at('price')}
        />
      </Pair>
      <Choice label="Kind" value={assetClass} options={KINDS} onChange={setAssetClass} />
      {data && data.length > 1 && (
        <Choice
          label="Account"
          value={account!.id}
          options={data.map((a) => ({ value: a.id, label: a.name }))}
          onChange={setAccount}
        />
      )}
      <DayField label="Day" value={day} onChange={setDay} />
    </FormScreen>
  );
}

export function TradeScreen({ route }: StaticScreenProps<Screens['Trade']>) {
  const trade = route.params.trade as Trade;
  const { currency, status, direction } = trade;
  const { goBack } = useNavigation();
  const colors = useColors();
  // Only the whole size is known, so after a part is closed what is left is for the person to say.
  const partClosed = status === 'open' && trade.averageExitPrice !== null;
  const [quantity, setQuantity] = useState(partClosed ? '' : plainNumber(trade.quantity));
  const [price, setPrice] = useState('');
  const [fee, setFee] = useState('');
  const [day, setDay] = useState(isoDay());
  const form = useSave();
  const message = form.message('quantity', 'price', 'fee');
  const closing = direction === 'long' ? 'Sell' : 'Buy back';
  const put = trade.averageEntryPrice && valueOf(trade.quantity, trade.averageEntryPrice, currency);
  const facts: [string, string | null | undefined | false][] = [
    ['Quantity', plainNumber(trade.quantity)],
    ['Kind', KINDS.find((k) => k.value === trade.assetClass)?.label],
    ['Price in', trade.averageEntryPrice && priceOf(trade.averageEntryPrice, currency)],
    ['Price out', trade.averageExitPrice && priceOf(trade.averageExitPrice, currency)],
    ['Opened', trade.openedAt && dayOf(trade.openedAt)],
    ['Closed', trade.closedAt && dayOf(trade.closedAt)],
    ['Charges', trade.feesMinor !== '0' && money(trade.feesMinor, currency)],
    ['Result on the part closed', partClosed && signed(trade.realizedPnlMinor, currency)],
  ];

  return (
    <FormScreen
      footer={
        status === 'open' && (
          <>
            <Total value={valueOf(quantity, price, currency)} />
            <Button
              label={closing}
              busy={form.busy}
              onPress={() =>
                form.save(async () => {
                  await api('POST', `trades/${trade.id}/executions`, {
                    side: direction === 'long' ? 'sell' : 'buy',
                    quantity,
                    price,
                    fee: fee || '0',
                    executedAt: instantOn(day),
                  });
                  feel.done();
                  goBack();
                })
              }
            />
          </>
        )
      }
    >
      {message && <Notice>{message}</Notice>}
      <Rise
        style={{
          backgroundColor: colors.slab,
          borderRadius: 26,
          padding: 20,
          gap: 18,
          overflow: 'hidden',
        }}
      >
        <Nest />
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text size="title" weight="bold" tone="slabInk" accessibilityRole="header">
              {trade.symbol}
            </Text>
            <Text tone="slabInk" style={{ opacity: 0.85 }}>
              {SIDE[direction]}
            </Text>
          </View>
          <View
            style={{
              paddingHorizontal: 12,
              paddingVertical: 6,
              marginTop: 3,
              borderRadius: 16,
              backgroundColor: colors.slabInk,
            }}
          >
            <Text size="small" weight="semibold" style={{ color: colors.slab }}>
              {STATUS[status]}
            </Text>
          </View>
        </View>
        {status === 'closed' ? (
          <Figure label="Result" value={signed(trade.realizedPnlMinor, currency)} />
        ) : (
          put && <Figure label="Value when opened" value={put} />
        )}
      </Rise>
      <Card order={1}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', padding: 16, rowGap: 18 }}>
          {facts.map(
            ([label, value]) =>
              value && (
                <View key={label} style={{ width: '50%', paddingRight: 8, gap: 2 }}>
                  <Text size="small" tone="textMuted">
                    {label}
                  </Text>
                  <Text weight="semibold">{value}</Text>
                </View>
              ),
          )}
        </View>
      </Card>
      {status === 'open' && (
        <Rise order={2} style={{ gap: 20 }}>
          <Text size="heading" weight="semibold" accessibilityRole="header">
            {closing} to close it
          </Text>
          <Pair>
            <Field
              label="Quantity"
              value={quantity}
              onChangeText={setQuantity}
              keyboardType="decimal-pad"
              placeholder="0"
              hint={partClosed ? 'Part of it is closed. Enter how many now.' : undefined}
              error={form.at('quantity')}
            />
            <Field
              label="Price each"
              value={price}
              onChangeText={setPrice}
              keyboardType="decimal-pad"
              placeholder="0"
              error={form.at('price')}
            />
          </Pair>
          <Field
            label="Charges"
            value={fee}
            onChangeText={setFee}
            keyboardType="decimal-pad"
            placeholder="0"
            error={form.at('fee')}
          />
          <DayField label="Day" value={day} onChange={setDay} />
        </Rise>
      )}
      <View style={{ alignSelf: 'center' }}>
        <Button
          small
          kind="danger"
          label="Delete trade"
          icon={Trash2}
          onPress={() =>
            Alert.alert('Delete this trade?', trade.symbol, [
              { text: 'Keep', style: 'cancel' },
              {
                text: 'Delete',
                style: 'destructive',
                onPress: () =>
                  api('DELETE', `trades/${trade.id}`).then(goBack, (e) =>
                    Alert.alert('Not deleted', messageOf(e)),
                  ),
              },
            ])
          }
        />
      </View>
    </FormScreen>
  );
}

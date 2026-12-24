import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useNavigation, type StaticScreenProps } from '@react-navigation/native';
import Plus from 'lucide-react-native/icons/plus';
import { api, messageOf, useApi, type Page, type Trade, type TradingAccount } from '../api';
import { isoDay, plainNumber, shortDay } from '../format';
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
  FormScreen,
  Loading,
  Notice,
  Row,
  Screen,
  Text,
  useSave,
} from '../ui';

const SIDE = { long: 'Bought first', short: 'Sold first' };
const STATUS = { planned: 'Planned', open: 'Open', closed: 'Closed', cancelled: 'Cancelled' };
/** Today's fills happened now; an older day has no time to go by, so it takes noon. */
const instantOn = (day: string) =>
  (day === isoDay() ? new Date() : new Date(`${day}T12:00:00`)).toISOString();

export function TradingScreen() {
  const { navigate } = useNavigation();
  const colors = useColors();
  const accounts = useApi<TradingAccount[]>('trading-accounts');
  // shortcut: the 100 newest trades only, add paging when a journal grows past that
  const trades = useApi<Page<Trade>>('trades?pageSize=100');
  const none = accounts.data?.length === 0;

  return (
    <Screen
      title="Trading"
      error={accounts.error ?? trades.error}
      refreshing={accounts.refreshing}
      onRefresh={() => Promise.all([accounts.refresh(), trades.reload()])}
      action={
        accounts.data &&
        !none && (
          <Button
            small
            label="Add"
            icon={<Plus size={18} color={colors.accentContrast} />}
            onPress={() => navigate('AddTrade')}
          />
        )
      }
    >
      {!accounts.data && !accounts.error && <Loading />}
      {none && (
        <Card>
          <Empty
            title="Keep a journal of your trades"
            text="Add your broker account, or a paper account to practise. Then write down each trade you make."
          >
            <Button label="Add a trading account" onPress={() => navigate('AddTradingAccount')} />
          </Empty>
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
                title={environment === 'live' ? name : `${name} (${environment})`}
                detail={
                  stats?.trades
                    ? `${stats.trades} closed, ${stats.winRatePercent}% won`
                    : 'No closed trades yet'
                }
                right={
                  stats?.trades ? <Amount minor={stats.netPnlMinor} currency={currency} /> : null
                }
              />
            ))}
          </Card>
          <Card title="Trades">
            {!trades.data ? (
              <Loading />
            ) : trades.data.items.length === 0 ? (
              <Empty
                title="No trades yet"
                text="Tap Add when you place your next trade with your broker."
              />
            ) : (
              trades.data.items.map((trade, i) => (
                <Row
                  key={trade.id}
                  first={i === 0}
                  title={trade.symbol}
                  detail={[
                    STATUS[trade.status],
                    trade.openedAt && shortDay(isoDay(new Date(trade.openedAt))),
                  ]
                    .filter(Boolean)
                    .join(', ')}
                  right={
                    trade.status === 'closed' ? (
                      <Amount minor={trade.realizedPnlMinor} currency={trade.currency} />
                    ) : null
                  }
                  onPress={() => navigate('Trade', { trade })}
                />
              ))
            )}
          </Card>
          <Text size="small" tone="textMuted">
            Only trades you write down yourself. Nested Flow does not place trades or give advice.
          </Text>
        </>
      )}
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
    <FormScreen>
      {message && <Notice>{message}</Notice>}
      <Choice
        label="Type"
        value={environment}
        options={[
          { value: 'live', label: 'Real money' },
          { value: 'paper', label: 'Practice' },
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
        hint={`In ${user.baseCurrency}.`}
        error={form.at('startingBalance')}
      />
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
            goBack();
          })
        }
      />
    </FormScreen>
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

  return (
    <FormScreen>
      {(message ?? error) && <Notice>{message ?? error}</Notice>}
      <Field
        label="Name of the share or contract"
        value={symbol}
        onChangeText={setSymbol}
        placeholder="RELIANCE"
        autoCapitalize="characters"
        autoCorrect={false}
        error={form.at('symbol')}
      />
      <Choice
        label="Direction"
        value={direction}
        options={[
          { value: 'long', label: SIDE.long },
          { value: 'short', label: SIDE.short },
        ]}
        onChange={setDirection}
      />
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
      <Choice
        label="Kind"
        value={assetClass}
        options={[
          { value: 'equity', label: 'Shares' },
          { value: 'futures', label: 'Futures' },
          { value: 'option', label: 'Options' },
          { value: 'crypto', label: 'Crypto' },
          { value: 'forex', label: 'Forex' },
        ]}
        onChange={setAssetClass}
      />
      {data && data.length > 1 && (
        <Choice
          label="Account"
          value={picked || data[0]!.id}
          options={data.map((a) => ({ value: a.id, label: a.name }))}
          onChange={setAccount}
        />
      )}
      <DayField label="Day" value={day} onChange={setDay} />
      <Button
        label="Save trade"
        busy={form.busy}
        onPress={() =>
          form.save(async () => {
            await api('POST', 'trades', {
              tradingAccountId: picked || data?.[0]?.id || '',
              symbol,
              assetClass,
              direction,
              entry: { quantity, price, executedAt: instantOn(day) },
            });
            goBack();
          })
        }
      />
    </FormScreen>
  );
}

export function TradeScreen({ route }: StaticScreenProps<Screens['Trade']>) {
  const { trade } = route.params;
  const { goBack } = useNavigation();
  const [quantity, setQuantity] = useState(plainNumber(trade.quantity));
  const [price, setPrice] = useState('');
  const [fee, setFee] = useState('');
  const [day, setDay] = useState(isoDay());
  const form = useSave();
  const message = form.message('quantity', 'price', 'fee');
  const closing = trade.direction === 'long' ? 'Sell' : 'Buy back';

  return (
    <FormScreen>
      {message && <Notice>{message}</Notice>}
      <View style={{ gap: 4 }}>
        <Text size="title" weight="bold">
          {trade.symbol}
        </Text>
        <Text tone="textMuted">
          {STATUS[trade.status]}. {SIDE[trade.direction]}.
        </Text>
      </View>
      <Card>
        <Row first title="Quantity" right={<Text>{plainNumber(trade.quantity)}</Text>} />
        {trade.averageEntryPrice && (
          <Row title="Price in" right={<Text>{plainNumber(trade.averageEntryPrice)}</Text>} />
        )}
        {trade.averageExitPrice && (
          <Row title="Price out" right={<Text>{plainNumber(trade.averageExitPrice)}</Text>} />
        )}
        {trade.status === 'closed' && (
          <Row
            title="Result"
            right={<Amount minor={trade.realizedPnlMinor} currency={trade.currency} />}
          />
        )}
      </Card>
      {trade.status === 'open' && (
        <Card title={`${closing} to close it`}>
          <View style={{ padding: 16, gap: 16 }}>
            <Field
              label="Quantity"
              value={quantity}
              onChangeText={setQuantity}
              keyboardType="decimal-pad"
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
            <Field
              label="Charges"
              value={fee}
              onChangeText={setFee}
              keyboardType="decimal-pad"
              placeholder="0"
              error={form.at('fee')}
            />
            <DayField label="Day" value={day} onChange={setDay} />
            <Button
              label={closing}
              busy={form.busy}
              onPress={() =>
                form.save(async () => {
                  await api('POST', `trades/${trade.id}/executions`, {
                    side: trade.direction === 'long' ? 'sell' : 'buy',
                    quantity,
                    price,
                    fee: fee || '0',
                    executedAt: instantOn(day),
                  });
                  goBack();
                })
              }
            />
          </View>
        </Card>
      )}
      <Button
        kind="danger"
        label="Delete trade"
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
    </FormScreen>
  );
}

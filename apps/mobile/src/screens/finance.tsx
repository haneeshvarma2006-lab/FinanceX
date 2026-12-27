import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  TextInput,
  type TextInputInstance,
  useWindowDimensions,
  View,
} from 'react-native';
import { useNavigation, type RouteProp, type StaticScreenProps } from '@react-navigation/native';
import ArrowDownLeft from 'lucide-react-native/icons/arrow-down-left';
import ArrowLeftRight from 'lucide-react-native/icons/arrow-left-right';
import ArrowUpRight from 'lucide-react-native/icons/arrow-up-right';
import Banknote from 'lucide-react-native/icons/banknote';
import BellRing from 'lucide-react-native/icons/bell-ring';
import CalendarClock from 'lucide-react-native/icons/calendar-clock';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import ChartCandlestick from 'lucide-react-native/icons/chart-candlestick';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import CreditCard from 'lucide-react-native/icons/credit-card';
import FileUp from 'lucide-react-native/icons/file-up';
import HandCoins from 'lucide-react-native/icons/hand-coins';
import Landmark from 'lucide-react-native/icons/landmark';
import PiggyBank from 'lucide-react-native/icons/piggy-bank';
import Plus from 'lucide-react-native/icons/plus';
import ReceiptText from 'lucide-react-native/icons/receipt-text';
import TrendingUp from 'lucide-react-native/icons/trending-up';
import Wallet from 'lucide-react-native/icons/wallet';
import { readAlert, suggestCategory } from '@nestedflow/domain/finance';
import { parseAmount } from '@nestedflow/domain/money';
import { alerts } from '../alerts';
import {
  api,
  useApi,
  type Bill,
  type Budget,
  type Dashboard,
  type Money,
  type Page,
  type Transaction,
} from '../api';
import { categoryIcon, Tile } from '../art';
import { billsText, budgetsText, isoDay, money, shortDay } from '../format';
import { spending } from '../spending';
import { feel, Press, Rise, useProgress } from '../motion';
import type { Screens } from '../nav';
import { useAccount } from '../session';
import { font, useColors } from '../theme';
import {
  Amount,
  Button,
  Card,
  Choice,
  DeleteButton,
  DayField,
  Empty,
  Field,
  Figure,
  FigureRow,
  FormScreen,
  IconButton,
  LIFT,
  Loading,
  Notice,
  Row,
  Screen,
  Segments,
  Text,
  useSave,
} from '../ui';
import { Same, samePayment, ScanBill } from './scan';

const PAGE = 50;
const KINDS = [
  { value: 'bank', label: 'Bank', icon: Landmark },
  { value: 'cash', label: 'Cash', icon: Banknote },
  { value: 'card', label: 'Card', icon: CreditCard },
  { value: 'investment', label: 'Investment', icon: TrendingUp },
  { value: 'broker', label: 'Broker', icon: ChartCandlestick },
  { value: 'loan', label: 'Loan', icon: HandCoins },
];
export const kindOf = (kind?: string) =>
  KINDS.find((k) => k.value === kind) ?? { label: kind ?? '', icon: Wallet };

const paymentIcon = (kind: Transaction['kind'], category?: string) =>
  kind === 'income' ? ArrowDownLeft : kind === 'transfer' ? ArrowLeftRight : categoryIcon(category);

function Accounts({ accounts }: { accounts: Money['accounts'] }) {
  const { navigate } = useNavigation();
  const colors = useColors();
  const card = {
    minWidth: 156,
    maxWidth: 260,
    padding: 16,
    borderRadius: 22,
    gap: 14,
  };
  return (
    <Rise style={{ gap: 12 }}>
      <Text
        size="heading"
        weight="semibold"
        accessibilityRole="header"
        style={{ paddingHorizontal: 4 }}
      >
        Accounts
      </Text>
      {/* As wide as the page, and tall enough that the cards' shadows are not cut. */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -16, marginBottom: -24 }}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: 24,
          gap: 12,
        }}
      >
        {accounts.map((account) => (
          <View
            key={account.id}
            accessible
            style={[card, { backgroundColor: colors.surfaceRaised }, LIFT]}
          >
            <Tile icon={kindOf(account.kind).icon} size={40} />
            <View style={{ gap: 2 }}>
              <Text size="small" tone="textSecondary" numberOfLines={1}>
                {account.name}
              </Text>
              <Text weight="semibold">{money(account.balanceMinor, account.currency)}</Text>
            </View>
          </View>
        ))}
        <Press
          onPress={() => navigate('AddAccount')}
          accessibilityRole="button"
          accessibilityLabel="Add account"
          style={[
            card,
            {
              justifyContent: 'space-between',
              backgroundColor: colors.surfaceOverlay,
            },
          ]}
        >
          <Tile icon={Plus} size={40} soft="surfaceRaised" />
          <Text size="small" weight="semibold" tone="accentBrand">
            Add account
          </Text>
        </Press>
      </ScrollView>
    </Rise>
  );
}

function Bar({ share }: { share: number }) {
  const colors = useColors();
  const drawn = useProgress(Math.max(share, 0.02), {
    delay: 150,
    duration: 700,
    native: false,
  });
  return (
    <View
      style={{
        height: 6,
        borderRadius: 3,
        backgroundColor: colors.surfaceOverlay,
      }}
    >
      <Animated.View
        style={{
          height: 6,
          borderRadius: 3,
          backgroundColor: colors.accentBrand,
          width: drawn.interpolate({
            inputRange: [0, 1],
            outputRange: ['0%', '100%'],
          }),
        }}
      />
    </View>
  );
}

/** Up to 30 days of spending, from the payments already on this phone. */
function WhereItWent(props: {
  payments: Transaction[];
  hasOlder: boolean;
  category: Map<string, string>;
}) {
  const { baseCurrency } = useAccount().user;
  const today = isoDay();
  const { from, total, rows, skipped } = spending({ ...props, currency: baseCurrency, today });
  if (total <= 0n) return null;
  const most = rows.reduce((max, [, spent]) => (spent > max ? spent : max), 1n);

  return (
    <Card order={1} title="Where it went">
      <View style={{ padding: 18, gap: 20 }}>
        <View style={{ gap: 2 }}>
          <Text size="title" weight="bold" numberOfLines={1} adjustsFontSizeToFit>
            {money(String(total), baseCurrency)}
          </Text>
          <Text size="small" tone="textMuted">
            {from === today ? 'Today' : `${shortDay(from)} to today`}
            {skipped && `, only ${baseCurrency}`}
          </Text>
        </View>
        {rows.map(([name, spent]) => (
          <View key={name} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Tile icon={categoryIcon(name)} size={40} />
            <View style={{ flex: 1, gap: 8 }}>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <Text size="small" weight="medium" style={{ flex: 1 }}>
                  {name}
                </Text>
                <Text size="small" weight="semibold">
                  {money(String(spent), baseCurrency)}
                </Text>
              </View>
              <Bar share={Number((spent * 1000n) / most) / 1000} />
            </View>
          </View>
        ))}
      </View>
    </Card>
  );
}

export function FinanceScreen() {
  const { navigate } = useNavigation();
  const colors = useColors();
  const dashboard = useApi<Dashboard>('dashboard');
  const accounts = useApi<Money>('accounts');
  const first = useApi<Page<Transaction>>(`transactions?pageSize=${PAGE}`);
  const [more, setMore] = useState<Page<Transaction> | null>(null);
  const budgets = useApi<Budget[]>('budgets');
  const bills = useApi<Bill[]>('recurring');
  const loading = useSave();
  // A fresh first page may have moved every row: older ones are asked for again.
  useEffect(() => setMore(null), [first.data]);

  const totals = dashboard.data?.finance;
  const payments = [...(first.data?.items ?? []), ...(more?.items ?? [])];
  const last = more ?? first.data;
  const category = new Map(accounts.data?.categories.map((c) => [c.id, c.name]));
  const refreshAll = () =>
    Promise.all([
      dashboard.refresh(),
      accounts.reload(),
      first.reload(),
      budgets.reload(),
      bills.reload(),
    ]);

  const showMore = () =>
    loading.save(async () => {
      const page = (last?.page ?? 1) + 1;
      const next = await api<Page<Transaction>>(
        'GET',
        `transactions?pageSize=${PAGE}&page=${page}`,
      );
      setMore({ ...next, items: [...(more?.items ?? []), ...next.items] });
    });

  const none = accounts.data?.accounts.length === 0;
  return (
    <Screen
      title="Finance"
      error={accounts.error ?? first.error ?? dashboard.error}
      refreshing={dashboard.refreshing}
      onRefresh={refreshAll}
      action={
        accounts.data &&
        !none && (
          <IconButton onSlab icon={Plus} label="Add" onPress={() => navigate('AddPayment')} />
        )
      }
      hero={
        totals ? (
          <Figure label="Total balance" value={money(totals.balanceMinor, totals.currency)}>
            {!none && (
              <FigureRow
                items={[
                  {
                    label: 'In this month',
                    value: money(totals.incomeMinor, totals.currency),
                    icon: ArrowDownLeft,
                  },
                  {
                    label: 'Out this month',
                    value: money(totals.expenseMinor, totals.currency),
                    icon: ArrowUpRight,
                  },
                ]}
              />
            )}
          </Figure>
        ) : (
          <View style={{ height: 160 }} />
        )
      }
    >
      {!accounts.data && !accounts.error && (
        <Card>
          <Loading />
        </Card>
      )}
      {none && (
        <Card>
          <Empty
            icon={Wallet}
            title="No accounts yet"
            text="An account is where your money sits: a bank account, a card, or the cash in your wallet."
          >
            <Button label="Add an account" icon={Plus} onPress={() => navigate('AddAccount')} />
          </Empty>
        </Card>
      )}
      {accounts.data && !none && (
        <>
          <Accounts accounts={accounts.data.accounts} />

          <WhereItWent payments={payments} hasOlder={!!last?.hasNext} category={category} />

          <Card order={2}>
            <Row
              first
              left={<Tile icon={PiggyBank} size={40} />}
              title="Budgets"
              detail={budgetsText(budgets.data)}
              right={<ChevronRight size={20} color={colors.textMuted} />}
              onPress={() => navigate('Budgets')}
            />
            <Row
              left={<Tile icon={CalendarClock} size={40} />}
              title="Bills"
              detail={billsText(bills.data)}
              right={<ChevronRight size={20} color={colors.textMuted} />}
              onPress={() => navigate('Bills')}
            />
            <Row
              left={<Tile icon={BellRing} size={40} />}
              title="Auto tracking"
              detail={
                alerts?.running() && alerts.allowed()
                  ? 'On. Payments save themselves.'
                  : 'Save payments from bank messages'
              }
              right={<ChevronRight size={20} color={colors.textMuted} />}
              onPress={() => navigate('AutoTracking')}
            />
            <Row
              left={<Tile icon={FileUp} size={40} />}
              title="Import a statement"
              detail="A month from your bank’s PDF or CSV"
              right={<ChevronRight size={20} color={colors.textMuted} />}
              onPress={() => navigate('Import')}
            />
          </Card>

          {(first.data || !first.error) && (
            <Card order={3} title="Payments">
              {!first.data ? (
                <Loading />
              ) : payments.length === 0 ? (
                <Empty
                  icon={ReceiptText}
                  title="No payments yet"
                  text="Tap the plus to write one down or scan a bill, or import a bank statement."
                />
              ) : (
                payments.map((payment, i) => {
                  const newDay = payment.occurredOn !== payments[i - 1]?.occurredOn;
                  const name = category.get(payment.categoryId ?? '');
                  return (
                    <Fragment key={payment.id}>
                      {newDay && (
                        <Text
                          size="small"
                          weight="semibold"
                          tone="textMuted"
                          accessibilityRole="header"
                          style={{
                            paddingHorizontal: 16,
                            paddingTop: 18,
                            paddingBottom: 2,
                          }}
                        >
                          {shortDay(payment.occurredOn)}
                        </Text>
                      )}
                      <Row
                        first={newDay}
                        left={<Tile icon={paymentIcon(payment.kind, name)} />}
                        title={payment.description}
                        detail={
                          name ??
                          {
                            income: 'Money in',
                            expense: 'No category',
                            transfer: 'Transfer',
                          }[payment.kind]
                        }
                        right={
                          <Amount
                            minor={payment.amountMinor}
                            currency={payment.currency}
                            plain={payment.kind === 'transfer'}
                          />
                        }
                        onPress={() => navigate('Payment', { payment })}
                      />
                    </Fragment>
                  );
                })
              )}
            </Card>
          )}
          {loading.message() && <Notice>{loading.message()}</Notice>}
          {last?.hasNext && (
            <Button
              kind="secondary"
              label="Show older payments"
              onPress={showMore}
              busy={loading.busy}
            />
          )}
        </>
      )}
    </Screen>
  );
}

export const categories = (list: string[]) => [
  { value: '', label: 'None' },
  ...list.map((name) => ({
    value: name,
    label: name,
    icon: categoryIcon(name),
  })),
];

/** The amount as the page's main figure. Its digits get smaller as there are more of them. */
export function AmountField({
  value,
  currency,
  error,
  autoFocus = true,
  onChangeText,
}: {
  value: string;
  currency: string;
  autoFocus?: boolean;
  error?: string;
  onChangeText: (value: string) => void;
}) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const input = useRef<TextInputInstance>(null);
  const shown = value || '0';
  const fontSize = Math.max(20, Math.min(68, (width - 64) / 0.64 / (shown.length + 1)));
  const digits = {
    fontFamily: font.bold,
    fontSize,
    letterSpacing: fontSize * -0.03,
    fontVariant: ['tabular-nums' as const],
    padding: 0,
  };
  return (
    <View style={{ gap: 4 }}>
      <Pressable
        accessible={false}
        onPress={() => input.current?.focus()}
        style={{
          height: 104,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text
          allowFontScaling={false}
          style={{
            fontFamily: font.semibold,
            fontSize: fontSize * 0.6,
            lineHeight: fontSize * 0.8,
            color: colors.textMuted,
          }}
        >
          {money('0', currency).replace(/[\d.,\s]/g, '')}
        </Text>
        <View style={{ flexShrink: 1 }}>
          {/* Unseen, it gives the field the width of its digits so the two stay centred. */}
          <Text
            allowFontScaling={false}
            numberOfLines={1}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            aria-hidden
            style={{
              ...digits,
              lineHeight: 84,
              paddingHorizontal: 8,
              opacity: 0,
            }}
          >
            {shown}
          </Text>
          <TextInput
            ref={input}
            accessibilityLabel="Amount"
            value={value}
            onChangeText={onChangeText}
            keyboardType="decimal-pad"
            autoFocus={autoFocus}
            allowFontScaling={false}
            placeholder="0"
            placeholderTextColor={colors.textMuted}
            cursorColor={colors.accentBrand}
            selectionColor={colors.accentBrand}
            style={{
              ...digits,
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
              textAlign: 'center',
              color: error ? colors.negative : colors.textPrimary,
            }}
          />
        </View>
      </Pressable>
      {error && (
        <Text size="small" tone="negative" style={{ textAlign: 'center' }}>
          {error}
        </Text>
      )}
    </View>
  );
}

export function AddPaymentScreen({ route }: { route: RouteProp<Screens, 'AddPayment'> }) {
  const { goBack } = useNavigation();
  const { user } = useAccount();
  const { data, error } = useApi<Money>('accounts');
  const [kind, setKind] = useState<Transaction['kind']>('expense');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [picked, setAccount] = useState('');
  const [pickedTo, setTo] = useState('');
  const [category, setCategory] = useState('');
  const [day, setDay] = useState(isoDay());
  const form = useSave();
  // A link can name it twice, which makes it a list.
  const shared = route.params?.text === undefined ? undefined : String(route.params.text);
  const alert = useMemo(() => (shared === undefined ? null : readAlert(shared)), [shared]);
  const [same, setSame] = useState<Transaction | null>(null);
  useEffect(() => {
    if (!alert) return;
    const minor = parseAmount(alert.amount, 'INR') * (alert.kind === 'expense' ? -1n : 1n);
    setKind(alert.kind);
    setAmount(alert.amount);
    setDescription(alert.payee ?? '');
    setCategory(suggestCategory(alert.payee ?? '', minor) ?? '');
    setSame(null);
    // Without a connection there is nothing to compare with, and saving will say so.
    samePayment(minor, isoDay()).then(setSame, () => {});
  }, [alert]);
  // Bank messages are in rupees.
  const usual = (alert && data?.accounts.find((a) => a.currency === 'INR')) || data?.accounts[0];
  const accountId = picked || usual?.id || '';
  const others = data?.accounts.filter((a) => a.id !== accountId) ?? [];
  const toAccountId = (others.find((a) => a.id === pickedTo) ?? others[0])?.id;
  const moving = kind === 'transfer';
  const asChoice = (accounts: Money['accounts']) =>
    accounts.map((a) => ({ value: a.id, label: a.name, icon: kindOf(a.kind).icon }));
  const message = form.message('amount', 'description');
  const currency = data?.accounts.find((a) => a.id === accountId)?.currency ?? user.baseCurrency;

  return (
    <FormScreen
      footer={
        <Button
          label="Save"
          busy={form.busy}
          onPress={() =>
            form.save(async () => {
              if (moving) {
                await api('POST', 'transfers', {
                  fromAccountId: accountId,
                  toAccountId,
                  amount,
                  occurredOn: day,
                });
              } else {
                await api('POST', 'transactions', {
                  accountId,
                  kind,
                  amount,
                  description,
                  occurredOn: day,
                  ...(kind === 'expense' && category ? { category } : {}),
                });
              }
              feel.done();
              goBack();
            })
          }
        />
      }
    >
      {(message ?? error) && <Notice>{message ?? error}</Notice>}
      {shared !== undefined && (
        <Notice tone={alert ? 'accentBrand' : undefined}>
          {alert
            ? 'Read from the message. Check it, then save.'
            : 'No payment was found in that message. You can type it in here.'}
        </Notice>
      )}
      {same && <Same payment={same} />}
      <Segments
        label="Direction"
        value={kind}
        options={[
          { value: 'expense', label: 'Money out' },
          { value: 'income', label: 'Money in' },
          ...(others.length ? [{ value: 'transfer' as const, label: 'Transfer' }] : []),
        ]}
        onChange={setKind}
      />
      <AmountField
        value={amount}
        currency={currency}
        onChangeText={setAmount}
        error={form.at('amount')}
        // Filled in from a message: nothing to type, and the keyboard would cover it.
        autoFocus={!alert}
      />
      {kind === 'expense' && (
        <ScanBill
          currency={currency}
          onRead={(bill) => {
            setAmount(bill.total ?? '');
            setDescription(bill.merchant ?? '');
            setDay(bill.date ?? isoDay());
            setCategory(data?.spendingNames.find((name) => name === bill.categoryHint) ?? '');
          }}
        />
      )}
      {!moving && (
        <Field
          label={kind === 'expense' ? 'Paid to' : 'From'}
          value={description}
          onChangeText={setDescription}
          placeholder={kind === 'expense' ? 'Shop or person' : 'Salary, refund, a person'}
          error={form.at('description')}
        />
      )}
      <DayField label="Day" value={day} onChange={setDay} />
      {data && data.accounts.length > 1 && (
        <Choice
          label={moving ? 'Out of' : 'Account'}
          value={accountId}
          options={asChoice(data.accounts)}
          onChange={setAccount}
        />
      )}
      {moving && toAccountId && (
        <Choice label="Into" value={toAccountId} options={asChoice(others)} onChange={setTo} />
      )}
      {kind === 'expense' && data && (
        <Choice
          label="Category"
          value={category}
          options={categories(data.spendingNames)}
          onChange={setCategory}
        />
      )}
    </FormScreen>
  );
}

export function PaymentScreen({ route }: StaticScreenProps<Screens['Payment']>) {
  const { payment } = route.params;
  const { goBack } = useNavigation();
  const { data, error } = useApi<Money>('accounts');
  const [picked, setPicked] = useState<string | null>(null);
  const form = useSave();
  const saved = data?.categories.find((c) => c.id === payment.categoryId)?.name ?? '';
  const chosen = picked ?? saved;
  const account = data?.accounts.find((a) => a.id === payment.accountId);

  return (
    <FormScreen
      footer={
        chosen !== saved && (
          <Button
            label="Save category"
            busy={form.busy}
            onPress={() =>
              form.save(async () => {
                await api('PATCH', `transactions/${payment.id}`, {
                  category: chosen || null,
                });
                feel.done();
                goBack();
              })
            }
          />
        )
      }
    >
      {(form.message() ?? error) && <Notice>{form.message() ?? error}</Notice>}
      <Rise style={{ alignItems: 'center', gap: 4, paddingVertical: 8 }}>
        <Tile icon={paymentIcon(payment.kind, chosen)} size={84} />
        <Text
          size="figure"
          weight="bold"
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{ marginTop: 14 }}
        >
          {money(
            payment.amountMinor,
            payment.currency,
            payment.kind === 'transfer' ? undefined : 'always',
          )}
        </Text>
        <Text size="heading" weight="medium" tone="textSecondary" style={{ textAlign: 'center' }}>
          {payment.description}
        </Text>
      </Rise>
      <Card order={1}>
        <Row
          first
          left={<Tile icon={CalendarDays} size={40} />}
          title={shortDay(payment.occurredOn)}
          detail="Day"
        />
        {account && (
          <Row
            left={<Tile icon={kindOf(account.kind).icon} size={40} />}
            title={account.name}
            detail="Account"
          />
        )}
      </Card>
      {payment.kind === 'expense' && data && (
        <Choice
          label="Category"
          value={chosen}
          options={categories(data.spendingNames)}
          onChange={setPicked}
        />
      )}
      <DeleteButton what="payment" name={payment.description} path={`transactions/${payment.id}`} />
    </FormScreen>
  );
}

export function AddAccountScreen() {
  const { goBack } = useNavigation();
  const { user } = useAccount();
  const [name, setName] = useState('');
  const [kind, setKind] = useState('bank');
  const [balance, setBalance] = useState('');
  const form = useSave();
  const message = form.message('name', 'openingBalance');

  return (
    <FormScreen
      footer={
        <Button
          label="Add account"
          busy={form.busy}
          onPress={() =>
            form.save(async () => {
              await api('POST', 'accounts', {
                name,
                kind,
                currency: user.baseCurrency,
                openingBalance: balance || '0',
              });
              feel.done();
              goBack();
            })
          }
        />
      }
    >
      {message && <Notice>{message}</Notice>}
      <Choice label="Type" value={kind} options={KINDS} onChange={setKind} />
      <Field
        label="Name"
        value={name}
        onChangeText={setName}
        placeholder="HDFC, Cash, Paytm wallet"
        error={form.at('name')}
      />
      <Field
        label="Money in it now"
        value={balance}
        onChangeText={setBalance}
        keyboardType={
          kind === 'loan' || kind === 'card' ? 'numbers-and-punctuation' : 'decimal-pad'
        }
        placeholder="0"
        hint={
          kind === 'loan' || kind === 'card'
            ? 'Money you owe starts with a minus, like -5000.'
            : `In ${user.baseCurrency}.`
        }
        error={form.at('openingBalance')}
      />
    </FormScreen>
  );
}

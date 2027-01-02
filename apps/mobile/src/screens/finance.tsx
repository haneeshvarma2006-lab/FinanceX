import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  TextInput,
  type TextInputInstance,
  useWindowDimensions,
  View,
} from 'react-native';
import { useNavigation, type RouteProp, type StaticScreenProps } from '@react-navigation/native';
import ArrowDownLeft from 'lucide-react-native/icons/arrow-down-left';
import ArrowUpRight from 'lucide-react-native/icons/arrow-up-right';
import Banknote from 'lucide-react-native/icons/banknote';
import CalendarClock from 'lucide-react-native/icons/calendar-clock';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import ChartCandlestick from 'lucide-react-native/icons/chart-candlestick';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Circle from 'lucide-react-native/icons/circle';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import CreditCard from 'lucide-react-native/icons/credit-card';
import FileUp from 'lucide-react-native/icons/file-up';
import HandCoins from 'lucide-react-native/icons/hand-coins';
import Landmark from 'lucide-react-native/icons/landmark';
import ListChecks from 'lucide-react-native/icons/list-checks';
import Pencil from 'lucide-react-native/icons/pencil';
import PiggyBank from 'lucide-react-native/icons/piggy-bank';
import Plus from 'lucide-react-native/icons/plus';
import ReceiptText from 'lucide-react-native/icons/receipt-text';
import Search from 'lucide-react-native/icons/search';
import TrendingUp from 'lucide-react-native/icons/trending-up';
import Users from 'lucide-react-native/icons/users';
import Wallet from 'lucide-react-native/icons/wallet';
import {
  merchantKey,
  readAlert,
  samePlace,
  suggestCategory,
  usualAccount,
} from '@nestedflow/domain/finance';
import { parseAmount } from '@nestedflow/domain/money';
import {
  api,
  useApi,
  type Bill,
  type Budget,
  type Dashboard,
  type Money,
  type Payments,
  type Spending,
  type Transaction,
  type Unsorted,
} from '../api';
import { categoryIcon, Tile } from '../art';
import { billsText, budgetsText, isoDay, money, plainNumber, shortDay } from '../format';
import { feel, Press, Rise } from '../motion';
import type { Screens } from '../nav';
import { useAccount } from '../session';
import { font, useColors } from '../theme';
import {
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
  Shortcuts,
  Text,
  useSave,
} from '../ui';
import { QuickAdd } from '../quick-add';
import { PaymentRow, PaymentTile } from './payments';
import { Same, samePayment, ScanBill } from './scan';
import { WhereItWent } from './where-it-went';

const LATEST = 5;
/** Categories shown before "Show all". */
const COMMON = 8;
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

function Accounts({ accounts }: { accounts: Money['accounts'] }) {
  const { navigate } = useNavigation();
  const colors = useColors();
  const card = {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    maxWidth: 280,
    padding: 14,
    paddingRight: 18,
    borderRadius: 22,
    gap: 12,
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
          <Press
            key={account.id}
            accessibilityRole="button"
            accessibilityHint="Shows its payments"
            onPress={() => navigate('Payments', { title: account.name, account: account.id })}
            style={[card, { backgroundColor: colors.surfaceRaised }, LIFT]}
          >
            <Tile icon={kindOf(account.kind).icon} size={40} />
            <View style={{ gap: 2, flexShrink: 1 }}>
              <Text size="small" tone="textSecondary" numberOfLines={1}>
                {account.name}
              </Text>
              <Text weight="semibold">{money(account.balanceMinor, account.currency)}</Text>
            </View>
          </Press>
        ))}
        <Press
          onPress={() => navigate('AddAccount')}
          accessibilityRole="button"
          accessibilityLabel="Add account"
          style={[card, { backgroundColor: colors.surfaceOverlay }]}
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

export function FinanceScreen() {
  const { navigate } = useNavigation();
  const colors = useColors();
  const { baseCurrency } = useAccount().user;
  const dashboard = useApi<Dashboard>('dashboard');
  const accounts = useApi<Money>('accounts');
  const latest = useApi<Payments>(`transactions?pageSize=${LATEST}`);
  const budgets = useApi<Budget[]>('budgets');
  const bills = useApi<Bill[]>('recurring');
  const unsorted = useApi<Unsorted[]>('unsorted');
  // Opens on the last month that has anything: a statement is often about an older one.
  const [turned, setMonth] = useState<string | null>(null);
  const month = turned ?? (latest.data?.items[0]?.occurredOn ?? isoDay()).slice(0, 7);
  const spending = useApi<Spending>(`spending?month=${month}`);

  const totals = dashboard.data?.finance;
  const payments = latest.data?.items ?? [];
  const category = new Map(accounts.data?.categories.map((c) => [c.id, c.name]));
  const refreshAll = () =>
    Promise.all(
      [dashboard, accounts, latest, budgets, bills, unsorted, spending].map((one) =>
        one === dashboard ? dashboard.refresh() : one.reload(),
      ),
    );

  const none = accounts.data?.accounts.length === 0;
  const over = budgets.data?.some((b) => BigInt(b.spentMinor) > BigInt(b.limitMinor));
  const bill = bills.data?.[0];
  /** Only what is waiting for the person: with nothing to do, nothing shows. */
  const asks = [
    unsorted.data?.length && {
      icon: ListChecks,
      title: 'Sort your payments',
      detail:
        unsorted.data.length === 1
          ? '1 name has no category'
          : `${unsorted.data.length} names have no category`,
      onPress: () => navigate('Sort'),
    },
    over && {
      icon: PiggyBank,
      title: 'Spent past a limit',
      detail: budgetsText(budgets.data),
      onPress: () => navigate('Budgets'),
    },
    bill &&
      bill.daysLeft <= 3 && {
        icon: CalendarClock,
        title: 'A bill to pay',
        detail: billsText(bills.data),
        onPress: () => navigate('Bills'),
      },
  ].filter((ask) => !!ask);
  return (
    <Screen
      title="Finance"
      error={accounts.error ?? latest.error ?? dashboard.error}
      refreshing={dashboard.refreshing}
      onRefresh={refreshAll}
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
          <Shortcuts
            items={[
              { icon: Plus, label: 'Add', onPress: () => navigate('AddPayment') },
              {
                icon: FileUp,
                label: 'Import',
                name: 'Import a statement',
                onPress: () => navigate('Import'),
              },
              { icon: PiggyBank, label: 'Budgets', onPress: () => navigate('Budgets') },
              { icon: CalendarClock, label: 'Bills', onPress: () => navigate('Bills') },
              { icon: Users, label: 'Split', onPress: () => navigate('Friends') },
            ]}
          />

          <QuickAdd onChange={refreshAll} />
          {asks.length > 0 && (
            <Card order={1}>
              {asks.map(({ icon, title, detail, onPress }, i) => (
                <Row
                  key={title}
                  first={i === 0}
                  left={<Tile icon={icon} size={40} tone="warning" />}
                  title={title}
                  detail={detail}
                  right={<ChevronRight size={20} color={colors.textMuted} />}
                  onPress={onPress}
                />
              ))}
            </Card>
          )}

          <Accounts accounts={accounts.data.accounts} />

          {(latest.data || !latest.error) && (
            <Card
              order={3}
              title="Payments"
              action={
                payments.length > 0 && (
                  <IconButton
                    icon={Search}
                    label="Search payments"
                    onPress={() => navigate('Payments')}
                  />
                )
              }
            >
              {!latest.data ? (
                <Loading />
              ) : payments.length === 0 ? (
                <Empty
                  icon={ReceiptText}
                  title="No payments yet"
                  text="Tap Add to write one down or scan a bill, or Import to read a bank statement."
                />
              ) : (
                payments.map((payment, i) => (
                  <PaymentRow
                    key={payment.id}
                    payment={payment}
                    before={payments[i - 1]}
                    category={category.get(payment.categoryId ?? '')}
                  />
                ))
              )}
            </Card>
          )}
          {latest.data?.hasNext && (
            <Button
              kind="secondary"
              label={`See all ${latest.data.total} payments`}
              onPress={() => navigate('Payments')}
            />
          )}

          {payments.length > 0 && (
            <WhereItWent
              month={month}
              onMonth={setMonth}
              spending={spending.data}
              error={spending.error}
              only={
                accounts.data.accounts.some((a) => a.currency !== baseCurrency)
                  ? baseCurrency
                  : undefined
              }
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

/** An amount as someone would type it: no minus, and no `.00` to edit around. */
export const typable = (minor: string, currency: string) =>
  plainNumber(money(minor, currency).replace(/[^\d.]/g, ''));

export function AddPaymentScreen({ route }: { route: RouteProp<Screens, 'AddPayment'> }) {
  const { goBack, navigate } = useNavigation();
  const old = route.params?.payment;
  const { user } = useAccount();
  const { data, error } = useApi<Money>('accounts');
  const [kind, setKind] = useState<Transaction['kind']>(old?.kind ?? 'expense');
  const [amount, setAmount] = useState(old ? typable(old.amountMinor, old.currency) : '');
  const [description, setDescription] = useState(old?.description ?? '');
  const [picked, setAccount] = useState(old?.accountId ?? '');
  const [pickedTo, setTo] = useState('');
  const [chosen, setCategory] = useState<string>();
  const [day, setDay] = useState(old?.occurredOn ?? isoDay());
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
    // The day it was paid, which is not always the day it is shared.
    const paid = alert.day && alert.day < isoDay() ? alert.day : isoDay();
    setDay(paid);
    // Without a connection there is nothing to compare with, and saving will say so.
    samePayment(minor, paid).then(setSame, () => {});
  }, [alert]);
  // Bank messages are in rupees.
  const usual =
    (alert && data?.accounts.find((a) => a.currency === 'INR')) ||
    usualAccount(data?.accounts ?? []);
  const category =
    chosen ?? data?.categories.find((c) => old && c.id === old.categoryId)?.name ?? '';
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
                feel.done();
                goBack();
                return;
              }
              const payment = await api<Transaction>(
                old ? 'PUT' : 'POST',
                `transactions${old ? `/${old.id}` : ''}`,
                {
                  accountId,
                  kind,
                  amount,
                  // Picking what it was for is enough.
                  description: description.trim() || category,
                  occurredOn: day,
                  ...(kind === 'expense' && category ? { category } : {}),
                },
              );
              feel.done();
              if (old) navigate('Payment', { payment }, { pop: true });
              else goBack();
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
          ...(others.length && !old ? [{ value: 'transfer' as const, label: 'Transfer' }] : []),
        ]}
        onChange={setKind}
      />
      <AmountField
        value={amount}
        currency={currency}
        onChangeText={setAmount}
        error={form.at('amount')}
        // Filled in from a message: nothing to type, and the keyboard would cover it.
        autoFocus={!alert && !old}
      />
      {kind === 'expense' && !old && (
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
          few={COMMON}
          options={categories(data.spendingNames)}
          onChange={setCategory}
        />
      )}
    </FormScreen>
  );
}

export function PaymentScreen({ route }: StaticScreenProps<Screens['Payment']>) {
  const { payment } = route.params;
  const colors = useColors();
  const { goBack, navigate } = useNavigation();
  const { data, error } = useApi<Money>('accounts');
  const [picked, setPicked] = useState<string | null>(null);
  const form = useSave();
  const saved = data?.categories.find((c) => c.id === payment.categoryId)?.name ?? '';
  const chosen = picked ?? saved;
  const account = data?.accounts.find((a) => a.id === payment.accountId);
  const unsorted = useApi<Unsorted[]>('unsorted');
  const mine = merchantKey(payment.description);
  const place = unsorted.data?.find(({ key }) => samePlace(key, mine));
  // Others paid to the same name that have no category either.
  const others = place ? place.count - (payment.categoryId ? 0 : 1) : 0;
  const [alone, setAlone] = useState(false);
  const withOthers = payment.kind === 'expense' && !!chosen && others > 0;

  return (
    <FormScreen
      footer={
        chosen !== saved && (
          <>
            {withOthers && (
              <Card>
                <Row
                  first
                  title={`The other ${others} from this name too`}
                  detail="Those that have no category yet"
                  checked={!alone}
                  right={
                    alone ? (
                      <Circle size={26} color={colors.borderStrong} />
                    ) : (
                      <CircleCheck size={26} color={colors.accentBrand} />
                    )
                  }
                  onPress={() => {
                    feel.tick();
                    setAlone(!alone);
                  }}
                />
              </Card>
            )}
            <Button
              label="Save category"
              busy={form.busy}
              onPress={() =>
                form.save(async () => {
                  await api('PATCH', `transactions/${payment.id}`, {
                    category: chosen || null,
                  });
                  if (withOthers && !alone) {
                    await api('POST', 'unsorted', { key: place!.key, category: chosen });
                  }
                  feel.done();
                  goBack();
                })
              }
            />
          </>
        )
      }
    >
      {(form.message() ?? error) && <Notice>{form.message() ?? error}</Notice>}
      <Rise style={{ alignItems: 'center', gap: 4, paddingVertical: 8 }}>
        <PaymentTile payment={payment} category={chosen} size={84} />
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
          few={COMMON}
          options={categories(data.spendingNames)}
          onChange={setPicked}
        />
      )}
      {payment.kind !== 'transfer' && (
        <Button
          kind="secondary"
          label="Change name, amount or day"
          icon={Pencil}
          onPress={() => navigate('AddPayment', { payment })}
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
  const owed = kind === 'card' || kind === 'loan';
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
        label={owed ? 'What you owe on it now' : 'Money in it now'}
        value={balance}
        onChangeText={setBalance}
        keyboardType="decimal-pad"
        placeholder="0"
        hint={
          owed
            ? 'It is taken off your money, not added to it.'
            : 'What your bank app says today, or what is in your wallet.'
        }
        error={form.at('openingBalance')}
      />
    </FormScreen>
  );
}

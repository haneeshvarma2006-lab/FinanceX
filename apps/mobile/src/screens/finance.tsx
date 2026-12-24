import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { useNavigation, type StaticScreenProps } from '@react-navigation/native';
import BellRing from 'lucide-react-native/icons/bell-ring';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Plus from 'lucide-react-native/icons/plus';
import { alerts } from '../alerts';
import {
  api,
  messageOf,
  useApi,
  type Dashboard,
  type Money,
  type Page,
  type Transaction,
} from '../api';
import { isoDay, money, shortDay } from '../format';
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
  Slab,
  SlabPair,
  Text,
  useSave,
} from '../ui';

const PAGE = 50;
const KINDS = [
  { value: 'bank', label: 'Bank' },
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'investment', label: 'Investment' },
  { value: 'broker', label: 'Broker' },
  { value: 'loan', label: 'Loan' },
];
const kindName = (kind: string) => KINDS.find((k) => k.value === kind)?.label ?? kind;

export function FinanceScreen() {
  const { navigate } = useNavigation();
  const colors = useColors();
  const dashboard = useApi<Dashboard>('dashboard');
  const accounts = useApi<Money>('accounts');
  const first = useApi<Page<Transaction>>(`transactions?pageSize=${PAGE}`);
  const [more, setMore] = useState<Page<Transaction> | null>(null);
  const loading = useSave();
  // A fresh first page may have moved every row: older ones are asked for again.
  useEffect(() => setMore(null), [first.data]);

  const totals = dashboard.data?.finance;
  const payments = [...(first.data?.items ?? []), ...(more?.items ?? [])];
  const last = more ?? first.data;
  const category = new Map(accounts.data?.categories.map((c) => [c.id, c.name]));
  const refreshAll = () => Promise.all([dashboard.refresh(), accounts.reload(), first.reload()]);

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
      error={accounts.error ?? first.error}
      refreshing={dashboard.refreshing}
      onRefresh={refreshAll}
      action={
        accounts.data &&
        !none && (
          <Button
            small
            label="Add"
            icon={<Plus size={18} color={colors.accentContrast} />}
            onPress={() => navigate('AddPayment')}
          />
        )
      }
    >
      {!accounts.data && !accounts.error && <Loading />}
      {none && (
        <Card>
          <Empty
            title="No accounts yet"
            text="An account is where your money sits: a bank account, a card, or the cash in your wallet."
          >
            <Button label="Add an account" onPress={() => navigate('AddAccount')} />
          </Empty>
        </Card>
      )}
      {accounts.data && !none && (
        <>
          {totals && (
            <Slab label="Total balance" figure={money(totals.balanceMinor, totals.currency)}>
              <SlabPair
                items={[
                  ['In this month', money(totals.incomeMinor, totals.currency)],
                  ['Out this month', money(totals.expenseMinor, totals.currency)],
                ]}
              />
            </Slab>
          )}

          <Card>
            <Row
              first
              left={<BellRing size={22} color={colors.accentBrand} />}
              title="Auto tracking"
              detail={
                alerts?.running() && alerts.allowed()
                  ? 'On. Payments save themselves.'
                  : 'Save payments from bank messages by themselves'
              }
              right={<ChevronRight size={20} color={colors.textMuted} />}
              onPress={() => navigate('AutoTracking')}
            />
          </Card>

          <Card
            title="Accounts"
            action={
              <Button
                small
                kind="link"
                label="Add account"
                onPress={() => navigate('AddAccount')}
              />
            }
          >
            {accounts.data.accounts.map((account, i) => (
              <Row
                key={account.id}
                first={i === 0}
                title={account.name}
                detail={kindName(account.kind)}
                right={<Text weight="medium">{money(account.balanceMinor, account.currency)}</Text>}
              />
            ))}
          </Card>

          <Card title="Payments">
            {!first.data ? (
              <Loading />
            ) : payments.length === 0 ? (
              <Empty
                title="No payments yet"
                text="Tap Add to write one down, or turn on auto tracking."
              />
            ) : (
              payments.map((payment, i) => (
                <Row
                  key={payment.id}
                  first={i === 0}
                  title={payment.description}
                  detail={[shortDay(payment.occurredOn), category.get(payment.categoryId ?? '')]
                    .filter(Boolean)
                    .join(', ')}
                  right={
                    <Amount
                      minor={payment.amountMinor}
                      currency={payment.currency}
                      plain={payment.kind === 'transfer'}
                    />
                  }
                  onPress={() => navigate('Payment', { payment })}
                />
              ))
            )}
          </Card>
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

const names = (list: string[]) => list.map((name) => ({ value: name, label: name }));

export function AddPaymentScreen() {
  const { goBack } = useNavigation();
  const { data, error } = useApi<Money>('accounts');
  const [kind, setKind] = useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [picked, setAccount] = useState('');
  const [category, setCategory] = useState('');
  const [day, setDay] = useState(isoDay());
  const form = useSave();
  const accountId = picked || data?.accounts[0]?.id || '';
  const message = form.message('amount', 'description');

  return (
    <FormScreen>
      {(message ?? error) && <Notice>{message ?? error}</Notice>}
      <Choice
        value={kind}
        options={[
          { value: 'expense', label: 'Money out' },
          { value: 'income', label: 'Money in' },
        ]}
        onChange={setKind}
      />
      <Field
        label="Amount"
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        placeholder="0"
        autoFocus
        error={form.at('amount')}
      />
      <Field
        label={kind === 'expense' ? 'Paid to' : 'From'}
        value={description}
        onChangeText={setDescription}
        placeholder={kind === 'expense' ? 'Shop or person' : 'Salary, refund, a person'}
        error={form.at('description')}
      />
      {data && data.accounts.length > 1 && (
        <Choice
          label="Account"
          value={accountId}
          options={data.accounts.map((a) => ({ value: a.id, label: a.name }))}
          onChange={setAccount}
        />
      )}
      <DayField label="Day" value={day} onChange={setDay} />
      {kind === 'expense' && data && (
        <Choice
          label="Category"
          value={category}
          options={[{ value: '', label: 'None' }, ...names(data.spendingNames)]}
          onChange={setCategory}
        />
      )}
      <Button
        label="Save"
        busy={form.busy}
        onPress={() =>
          form.save(async () => {
            await api('POST', 'transactions', {
              accountId,
              kind,
              amount,
              description,
              occurredOn: day,
              ...(kind === 'expense' && category ? { category } : {}),
            });
            goBack();
          })
        }
      />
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

  return (
    <FormScreen>
      {(form.message() ?? error) && <Notice>{form.message() ?? error}</Notice>}
      <View style={{ gap: 4 }}>
        <Text size="figure" weight="bold">
          {money(
            payment.amountMinor,
            payment.currency,
            payment.kind === 'transfer' ? undefined : 'always',
          )}
        </Text>
        <Text size="heading" weight="medium">
          {payment.description}
        </Text>
        <Text tone="textMuted">
          {[
            shortDay(payment.occurredOn),
            data?.accounts.find((a) => a.id === payment.accountId)?.name,
          ]
            .filter(Boolean)
            .join(', ')}
        </Text>
      </View>
      {payment.kind === 'expense' && data && (
        <>
          <Choice
            label="Category"
            value={chosen}
            options={[{ value: '', label: 'None' }, ...names(data.spendingNames)]}
            onChange={setPicked}
          />
          {chosen !== saved && (
            <Button
              label="Save category"
              busy={form.busy}
              onPress={() =>
                form.save(async () => {
                  await api('PATCH', `transactions/${payment.id}`, { category: chosen || null });
                  goBack();
                })
              }
            />
          )}
        </>
      )}
      <Button
        kind="danger"
        label="Delete payment"
        onPress={() =>
          Alert.alert('Delete this payment?', payment.description, [
            { text: 'Keep', style: 'cancel' },
            {
              text: 'Delete',
              style: 'destructive',
              onPress: () =>
                api('DELETE', `transactions/${payment.id}`).then(goBack, (e) =>
                  Alert.alert('Not deleted', messageOf(e)),
                ),
            },
          ])
        }
      />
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
    <FormScreen>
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
            goBack();
          })
        }
      />
    </FormScreen>
  );
}

import { useState } from 'react';
import { View } from 'react-native';
import { useNavigation, type RouteProp, type StaticScreenProps } from '@react-navigation/native';
import CalendarClock from 'lucide-react-native/icons/calendar-clock';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import PiggyBank from 'lucide-react-native/icons/piggy-bank';
import Pencil from 'lucide-react-native/icons/pencil';
import Repeat from 'lucide-react-native/icons/repeat';
import { usualAccount } from '@nestedflow/domain/finance';
import { api, useApi, type Bill, type Budget, type Money } from '../api';
import { categoryIcon, Ring, Tile } from '../art';
import { budgetText, isoDay, money, shortDay, spentPercent } from '../format';
import { feel, Rise } from '../motion';
import type { Screens } from '../nav';
import { useAccount } from '../session';
import {
  Button,
  Card,
  Choice,
  DayField,
  DeleteButton,
  Empty,
  Field,
  FormScreen,
  Loading,
  Notice,
  Row,
  Text,
  useSave,
} from '../ui';
import { AmountField, categories, kindOf, typable } from './finance';

export function BudgetsScreen() {
  const { navigate } = useNavigation();
  const { data, error } = useApi<Budget[]>('budgets');
  return (
    <FormScreen footer={<Button label="Set a limit" onPress={() => navigate('Budget', {})} />}>
      {error && <Notice>{error}</Notice>}
      {!data && !error && (
        <Card>
          <Loading />
        </Card>
      )}
      {data?.length === 0 && (
        <Card>
          <Empty
            icon={PiggyBank}
            title="No limits yet"
            text="Pick something you spend on and how much a month is enough."
          />
        </Card>
      )}
      {data && data.length > 0 && (
        <Card title="This month">
          {data.map((budget, i) => {
            const percent = spentPercent(budget);
            const over = BigInt(budget.spentMinor) > BigInt(budget.limitMinor);
            return (
              <Row
                key={budget.id}
                first={i === 0}
                title={budget.category}
                detail={budgetText(budget)}
                left={
                  <Ring size={44} width={5} share={percent / 100} over={over}>
                    <Text
                      size="small"
                      weight="semibold"
                      tone={over ? 'negative' : 'textPrimary'}
                      style={{ fontSize: 11 }}
                    >
                      {percent}
                    </Text>
                  </Ring>
                }
                onPress={() => navigate('Budget', { budget })}
              />
            );
          })}
        </Card>
      )}
    </FormScreen>
  );
}

/** A new limit, or another amount for one that exists. */
export function BudgetScreen({ route }: StaticScreenProps<Screens['Budget']>) {
  const { budget } = route.params;
  const { goBack } = useNavigation();
  const { user } = useAccount();
  const { data, error } = useApi<Money>('accounts');
  const [category, setCategory] = useState(budget?.category ?? '');
  // Whole rupees need no `.00` to edit around. Every currency here has two decimals or none.
  const [amount, setAmount] = useState(() =>
    budget ? typable(budget.limitMinor, budget.currency) : '',
  );
  const form = useSave();
  const message = form.message('amount');

  return (
    <FormScreen
      footer={
        <Button
          label="Save limit"
          busy={form.busy}
          onPress={() =>
            form.save(async () => {
              await api('POST', 'budgets', { category, amount });
              feel.done();
              goBack();
            })
          }
        />
      }
    >
      {(message ?? error) && <Notice>{message ?? error}</Notice>}
      <AmountField
        value={amount}
        currency={budget?.currency ?? user.baseCurrency}
        onChangeText={setAmount}
        error={form.at('amount')}
      />
      {budget ? (
        <>
          <Card>
            <Row
              first
              left={<Tile icon={categoryIcon(category)} />}
              title={category}
              detail={budgetText(budget)}
            />
          </Card>
          <DeleteButton what="limit" name={category} path={`budgets/${budget.id}`} />
        </>
      ) : (
        data && (
          <Choice
            label="A month, for"
            value={category}
            few={8}
            options={categories(data.spendingNames).slice(1)}
            onChange={setCategory}
          />
        )
      )}
    </FormScreen>
  );
}

const CADENCES: { value: Bill['cadence']; label: string }[] = [
  { value: 'monthly', label: 'Every month' },
  { value: 'weekly', label: 'Every week' },
  { value: 'quarterly', label: 'Every 3 months' },
  { value: 'yearly', label: 'Every year' },
];
const often = (cadence: Bill['cadence']) =>
  CADENCES.find(({ value }) => value === cadence)?.label ?? '';

export function BillsScreen() {
  const { navigate } = useNavigation();
  const { data, error } = useApi<Bill[]>('recurring');
  return (
    <FormScreen footer={<Button label="Add a bill" onPress={() => navigate('AddBill')} />}>
      {error && <Notice>{error}</Notice>}
      {!data && !error && (
        <Card>
          <Loading />
        </Card>
      )}
      {data?.length === 0 && (
        <Card>
          <Empty
            icon={CalendarClock}
            title="No bills yet"
            text="Add what comes back every month, like rent or a subscription, and see what is due next."
          />
        </Card>
      )}
      {data && data.length > 0 && (
        <Card title="Due next">
          {data.map((bill, i) => (
            <Row
              key={bill.id}
              first={i === 0}
              left={
                <Tile
                  icon={Repeat}
                  tone={bill.daysLeft < 0 ? 'negative' : undefined}
                  soft={bill.daysLeft < 0 ? 'negativeSoft' : undefined}
                />
              }
              title={bill.name}
              detail={bill.due}
              right={
                <Text weight="semibold" size="small">
                  {money(bill.amountMinor, bill.currency)}
                </Text>
              }
              onPress={() => navigate('Bill', { bill })}
            />
          ))}
        </Card>
      )}
    </FormScreen>
  );
}

export function AddBillScreen({ route }: { route: RouteProp<Screens, 'AddBill'> }) {
  const { goBack, navigate } = useNavigation();
  const old = route.params?.bill;
  const { user } = useAccount();
  const { data, error } = useApi<Money>('accounts');
  const [name, setName] = useState(old?.name ?? '');
  const [amount, setAmount] = useState(old ? typable(old.amountMinor, old.currency) : '');
  const [cadence, setCadence] = useState<Bill['cadence']>(old?.cadence ?? 'monthly');
  const [due, setDue] = useState(old?.nextDueOn ?? isoDay());
  const [picked, setAccount] = useState(old ? (old.accountId ?? '') : undefined);
  const [chosen, setCategory] = useState<string>();
  const accountId = picked ?? usualAccount(data?.accounts ?? [])?.id ?? '';
  const category =
    chosen ?? data?.categories.find((c) => old && c.id === old.categoryId)?.name ?? '';
  const form = useSave();
  const message = form.message('name', 'amount');

  return (
    <FormScreen
      footer={
        <Button
          label="Save bill"
          busy={form.busy}
          onPress={() =>
            form.save(async () => {
              await api(old ? 'PUT' : 'POST', `recurring${old ? `/${old.id}` : ''}`, {
                name,
                amount,
                cadence,
                nextDueOn: due,
                accountId,
                ...(category ? { category } : {}),
              });
              feel.done();
              if (old) navigate('Bills', undefined, { pop: true });
              else goBack();
            })
          }
        />
      }
    >
      {(message ?? error) && <Notice>{message ?? error}</Notice>}
      <AmountField
        value={amount}
        currency={data?.accounts.find((a) => a.id === accountId)?.currency ?? user.baseCurrency}
        onChangeText={setAmount}
        error={form.at('amount')}
      />
      <Field
        label="What is it?"
        value={name}
        onChangeText={setName}
        placeholder="Rent, phone, Netflix"
        maxLength={120}
        error={form.at('name')}
      />
      <Choice label="How often" value={cadence} options={CADENCES} onChange={setCadence} />
      <DayField ahead label="Next due" value={due} onChange={setDue} />
      {data && data.accounts.length > 0 && (
        <View style={{ gap: 8 }}>
          <Choice
            label="Paid from"
            value={accountId}
            options={[
              { value: '', label: 'Not set' },
              ...data.accounts.map((a) => ({
                value: a.id,
                label: a.name,
                icon: kindOf(a.kind).icon,
              })),
            ]}
            onChange={setAccount}
          />
          <Text size="small" tone="textMuted">
            {accountId
              ? 'When you mark it paid, the payment is saved for you.'
              : 'Pick an account to have the payment saved when you mark it paid.'}
          </Text>
        </View>
      )}
      {data && (
        <Choice
          label="Category"
          value={category}
          few={8}
          options={categories(data.spendingNames)}
          onChange={setCategory}
        />
      )}
    </FormScreen>
  );
}

export function BillScreen({ route }: StaticScreenProps<Screens['Bill']>) {
  const { bill } = route.params;
  const { goBack, navigate } = useNavigation();
  const { data } = useApi<Money>('accounts');
  const form = useSave();
  const account = data?.accounts.find((a) => a.id === bill.accountId);

  return (
    <FormScreen
      footer={
        <Button
          label="Mark as paid"
          busy={form.busy}
          onPress={() =>
            form.save(async () => {
              await api('POST', `recurring/${bill.id}/pay`, { dueOn: bill.nextDueOn });
              feel.done();
              goBack();
            })
          }
        />
      }
    >
      {form.message() && <Notice>{form.message()}</Notice>}
      <Rise style={{ alignItems: 'center', gap: 4, paddingVertical: 8 }}>
        <Tile icon={Repeat} size={84} />
        <Text
          size="figure"
          weight="bold"
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{ marginTop: 14 }}
        >
          {money(bill.amountMinor, bill.currency)}
        </Text>
        <Text size="heading" weight="medium" tone="textSecondary" style={{ textAlign: 'center' }}>
          {bill.name}
        </Text>
      </Rise>
      <Card order={1}>
        <Row
          first
          left={<Tile icon={CalendarDays} size={40} />}
          title={shortDay(bill.nextDueOn)}
          detail={`${bill.due}. ${often(bill.cadence)}.`}
        />
        {account ? (
          <Row
            left={<Tile icon={kindOf(account.kind).icon} size={40} />}
            title={account.name}
            detail="When you mark it paid, the payment is written down here. No money is sent."
          />
        ) : (
          data && (
            <Row
              title="No account"
              detail="No payment is saved when you mark it paid. Change the bill to pick one."
            />
          )
        )}
      </Card>
      <Button
        kind="secondary"
        label="Change this bill"
        icon={Pencil}
        onPress={() => navigate('AddBill', { bill })}
      />
      <DeleteButton what="bill" name={bill.name} path={`recurring/${bill.id}`} />
    </FormScreen>
  );
}

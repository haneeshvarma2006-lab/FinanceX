import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useNavigation, type StaticScreenProps } from '@react-navigation/native';
import Check from 'lucide-react-native/icons/check';
import Flag from 'lucide-react-native/icons/flag';
import GoalIcon from 'lucide-react-native/icons/goal';
import HandCoins from 'lucide-react-native/icons/hand-coins';
import Hash from 'lucide-react-native/icons/hash';
import Landmark from 'lucide-react-native/icons/landmark';
import RefreshCw from 'lucide-react-native/icons/refresh-cw';
import Trash2 from 'lucide-react-native/icons/trash-2';
import { api, messageOf, useApi, type Goal, type Money } from '../api';
import { Nest, Ring, Tile } from '../art';
import { goalText, isoDay, monthsAfter, shortDay } from '../format';
import { feel, Rise } from '../motion';
import type { Screens } from '../nav';
import { useAccount } from '../session';
import { useColors } from '../theme';
import {
  Button,
  Card,
  Choice,
  Empty,
  Field,
  FormScreen,
  Loading,
  Notice,
  Row,
  Text,
  useSave,
} from '../ui';
import { AmountField, kindOf } from './finance';

type Progress = Omit<Goal, 'goal'> & { id: string; title: string };

export function GoalRow({ id, title, first, ...progress }: Progress & { first: boolean }) {
  const { navigate } = useNavigation();
  return (
    <Row
      first={first}
      title={title}
      detail={goalText(progress)}
      left={
        <Ring size={44} width={5} share={progress.percent / 100}>
          <Text size="small" weight="semibold" style={{ fontSize: 11 }}>
            {progress.percent}
          </Text>
        </Ring>
      }
      onPress={() => navigate('Goal', { id })}
    />
  );
}

export function GoalsScreen() {
  const { navigate } = useNavigation();
  const { data, error } = useApi<Goal[]>('goals');
  const groups = [
    { title: undefined, goals: data?.filter(({ goal }) => goal.status === 'active') ?? [] },
    { title: 'Reached', goals: data?.filter(({ goal }) => goal.status === 'achieved') ?? [] },
  ];

  return (
    <FormScreen footer={<Button label="Set a goal" onPress={() => navigate('AddGoal')} />}>
      {error && <Notice>{error}</Notice>}
      {!data && !error && (
        <Card>
          <Loading />
        </Card>
      )}
      {data?.length === 0 && (
        <Card>
          <Empty
            icon={GoalIcon}
            title="No goals yet"
            text="Save for something and watch the ring fill."
          />
        </Card>
      )}
      {groups.map(
        ({ title, goals }, order) =>
          goals.length > 0 && (
            <Card key={order} order={order} title={title}>
              {goals.map(({ goal, ...progress }, i) => (
                <GoalRow
                  key={goal.id}
                  {...progress}
                  id={goal.id}
                  title={goal.title}
                  first={i === 0}
                />
              ))}
            </Card>
          ),
      )}
    </FormScreen>
  );
}

const WAYS = [
  {
    value: 'account',
    label: 'An account’s balance',
    icon: Landmark,
    about: 'Fills by itself as the balance grows.',
  },
  {
    value: 'financial',
    label: 'Money I count',
    icon: HandCoins,
    about: 'You write down how much you have so far.',
  },
  {
    value: 'numeric',
    label: 'A number',
    icon: Hash,
    about: 'Books, kilometres, sessions: you write down where you are.',
  },
  {
    value: 'milestone',
    label: 'Done or not',
    icon: Flag,
    about: 'One thing to finish. You mark it done.',
  },
];

export function AddGoalScreen() {
  const { goBack } = useNavigation();
  const { user } = useAccount();
  const { data, error } = useApi<Money>('accounts');
  const [title, setTitle] = useState('');
  const [picked, setWay] = useState('');
  const [pickedAccount, setAccount] = useState('');
  const [target, setTarget] = useState('');
  const [unit, setUnit] = useState('');
  const [months, setMonths] = useState('');
  const form = useSave();

  const ways = data?.accounts.length ? WAYS : WAYS.slice(1);
  const way = ways.find(({ value }) => value === picked) ?? ways[0]!;
  const account = data?.accounts.find(({ id }) => id === pickedAccount) ?? data?.accounts[0];
  const follows = way.value === 'account';
  const targetDate = months && monthsAfter(isoDay(), Number(months));
  const message = form.message('title', 'targetValue');

  return (
    <FormScreen
      footer={
        <Button
          label="Save goal"
          busy={form.busy}
          onPress={() =>
            form.save(async () => {
              await api('POST', 'goals', {
                title,
                ...(follows ? { source: 'account', accountId: account?.id } : { kind: way.value }),
                ...(way.value === 'financial' ? { currency: user.baseCurrency } : {}),
                ...(way.value === 'numeric' ? { unit } : {}),
                targetValue: way.value === 'milestone' ? '1' : target,
                ...(targetDate ? { startsOn: isoDay(), targetDate } : {}),
              });
              feel.done();
              goBack();
            })
          }
        />
      }
    >
      {(message ?? error) && <Notice>{message ?? error}</Notice>}
      <Field
        label="What are you aiming for?"
        value={title}
        onChangeText={setTitle}
        placeholder="Emergency fund, new phone"
        maxLength={200}
        error={form.at('title')}
      />
      <View style={{ gap: 8 }}>
        <Choice label="Measured by" value={way.value} options={ways} onChange={setWay} />
        <Text size="small" tone="textMuted">
          {way.about}
        </Text>
      </View>
      {follows && data && data.accounts.length > 1 && (
        <Choice
          label="Account"
          value={account?.id ?? ''}
          options={data.accounts.map((a) => ({
            value: a.id,
            label: a.name,
            icon: kindOf(a.kind).icon,
          }))}
          onChange={setAccount}
        />
      )}
      {(follows || way.value === 'financial') && (
        <AmountField
          value={target}
          currency={follows && account ? account.currency : user.baseCurrency}
          onChangeText={setTarget}
          error={form.at('targetValue')}
        />
      )}
      {way.value === 'numeric' && (
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Field
              label="Target"
              value={target}
              onChangeText={setTarget}
              keyboardType="decimal-pad"
              placeholder="12"
              error={form.at('targetValue')}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label="Of what"
              value={unit}
              onChangeText={setUnit}
              placeholder="books"
              maxLength={24}
            />
          </View>
        </View>
      )}
      <Choice
        label={targetDate ? `By ${shortDay(targetDate)}` : 'By when'}
        value={months}
        options={[
          { value: '', label: 'No date' },
          { value: '1', label: '1 month' },
          { value: '3', label: '3 months' },
          { value: '6', label: '6 months' },
          { value: '12', label: '1 year' },
        ]}
        onChange={setMonths}
      />
    </FormScreen>
  );
}

export function GoalScreen({ route }: StaticScreenProps<Screens['Goal']>) {
  const { goBack } = useNavigation();
  const colors = useColors();
  const { data, error, reload } = useApi<Goal[]>('goals');
  const [value, setValue] = useState('');
  const form = useSave();
  const found = data?.find(({ goal }) => goal.id === route.params.id);

  if (!found) {
    return (
      <FormScreen>
        {error || data ? (
          <Notice>{error ?? 'That goal no longer exists.'}</Notice>
        ) : (
          <Card>
            <Loading />
          </Card>
        )}
      </FormScreen>
    );
  }

  const { goal, ...progress } = found;
  const reached = goal.status === 'achieved';
  const follows = goal.accountId !== null || goal.tradingAccountId !== null;
  const byHand = goal.status === 'active' && !follows;
  const oneStep = goal.kind === 'milestone';
  const record = () =>
    form.save(async () => {
      await api('POST', `goals/${goal.id}/checkpoints`, { value: oneStep ? '1' : value });
      feel.done();
      setValue('');
      await reload();
    });

  return (
    <FormScreen
      footer={
        byHand && (
          <Button
            label={oneStep ? 'Mark as done' : 'Save progress'}
            busy={form.busy}
            onPress={record}
          />
        )
      }
    >
      {(form.message('value') ?? error) && <Notice>{form.message('value') ?? error}</Notice>}
      <Rise
        style={{
          backgroundColor: colors.slab,
          borderRadius: 28,
          padding: 28,
          gap: 20,
          alignItems: 'center',
          overflow: 'hidden',
        }}
      >
        <Nest />
        <Ring size={168} width={14} onSlab share={progress.percent / 100}>
          {reached ? (
            <Check size={64} color={colors.slabInk} strokeWidth={2.5} />
          ) : (
            <Text size="title" weight="bold" tone="slabInk">
              {`${progress.percent}%`}
            </Text>
          )}
        </Ring>
        <View style={{ gap: 4, alignItems: 'center' }}>
          <Text
            size="title"
            weight="bold"
            tone="slabInk"
            accessibilityRole="header"
            style={{ textAlign: 'center' }}
          >
            {goal.title}
          </Text>
          <Text tone="slabInk" style={{ opacity: 0.88, textAlign: 'center' }}>
            {/* The days go on their own line; amounts have no space after a comma. */}
            {reached ? 'You reached it.' : goalText(progress, goal.unit).replace(', ', '\n')}
          </Text>
        </View>
      </Rise>
      {byHand && !oneStep && (
        <Field
          label={goal.kind === 'financial' ? 'How much do you have now?' : 'Where are you now?'}
          value={value}
          onChangeText={setValue}
          keyboardType="decimal-pad"
          placeholder="0"
          hint="The whole amount so far, not only what you added."
          error={form.at('value')}
        />
      )}
      {follows && !reached && (
        <Card order={1}>
          <Row
            first
            left={<Tile icon={RefreshCw} />}
            title="Updates by itself"
            detail={
              goal.accountId ? 'It follows your account’s balance.' : 'It follows your trading.'
            }
          />
        </Card>
      )}
      <View style={{ alignSelf: 'center' }}>
        <Button
          small
          kind="danger"
          label="Delete goal"
          icon={Trash2}
          onPress={() =>
            Alert.alert('Delete this goal?', goal.title, [
              { text: 'Keep', style: 'cancel' },
              {
                text: 'Delete',
                style: 'destructive',
                onPress: () =>
                  api('DELETE', `goals/${goal.id}`).then(goBack, (e) =>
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

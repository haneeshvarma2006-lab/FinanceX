import { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import ChartCandlestick from 'lucide-react-native/icons/chart-candlestick';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import CircleCheckBig from 'lucide-react-native/icons/circle-check-big';
import Flame from 'lucide-react-native/icons/flame';
import Goal from 'lucide-react-native/icons/goal';
import ListPlus from 'lucide-react-native/icons/list-plus';
import Plus from 'lucide-react-native/icons/plus';
import ReceiptIndianRupee from 'lucide-react-native/icons/receipt-indian-rupee';
import { Alert, View } from 'react-native';
import { api, useApi, type Dashboard } from '../api';
import { Ring, Tile } from '../art';
import { longDay, money } from '../format';
import { feel, Rise } from '../motion';
import { useAccount } from '../session';
import { useColors } from '../theme';
import {
  Amount,
  Button,
  Card,
  Empty,
  Field,
  Figure,
  FormScreen,
  Loading,
  Notice,
  Row,
  Screen,
  Shortcuts,
  Text,
  useSave,
} from '../ui';
import { GoalRow } from './goals';
import { Tick, TaskRow } from './tasks';

const greeting = (hour = new Date().getHours()) =>
  hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

export function TodayScreen() {
  const { user } = useAccount();
  const { navigate } = useNavigation();
  const colors = useColors();
  const { data, error, reload, refresh, refreshing } = useApi<Dashboard>('dashboard');
  const change = useSave();
  const finance = data?.finance;
  const tasks = data?.tasks;
  const toDo = tasks ? tasks.openTotal + tasks.completedToday : 0;

  return (
    <Screen
      eyebrow={longDay()}
      title={`${greeting()}, ${user.displayName.split(' ')[0]}`}
      error={error}
      refreshing={refreshing}
      onRefresh={refresh}
      hero={
        !finance ? (
          <View style={{ height: 160 }} />
        ) : finance.hasData ? (
          <Figure label="Total balance" value={money(finance.balanceMinor, finance.currency)}>
            <Text size="small" weight="medium" tone="slabInk" style={{ opacity: 0.85 }}>
              {money(finance.expenseMinor, finance.currency)} spent this month
            </Text>
          </Figure>
        ) : (
          <Rise style={{ gap: 8, paddingTop: 12 }}>
            <Text size="title" weight="bold" tone="slabInk" accessibilityRole="header">
              Start with your money
            </Text>
            <Text tone="slabInk" style={{ opacity: 0.85, maxWidth: 300 }}>
              Add your bank account or cash, then every payment you make has a place.
            </Text>
            <View style={{ marginTop: 14 }}>
              <Button
                kind="slab"
                label="Add an account"
                icon={Plus}
                onPress={() => navigate('AddAccount')}
              />
            </View>
          </Rise>
        )
      }
    >
      {change.message() && <Notice>{change.message()}</Notice>}
      {!data && !error && (
        <Card>
          <Loading />
        </Card>
      )}
      {data && tasks && (
        <>
          <Shortcuts
            items={[
              {
                icon: ReceiptIndianRupee,
                label: 'Add payment',
                onPress: () => navigate(data.finance.hasData ? 'AddPayment' : 'AddAccount'),
              },
              { icon: ListPlus, label: 'Add task', onPress: () => navigate('AddTask') },
              {
                icon: ChartCandlestick,
                label: 'Add trade',
                onPress: () =>
                  data.trading.hasData
                    ? navigate('AddTrade')
                    : navigate('Tabs', { screen: 'Trading' }),
              },
            ]}
          />

          <Card
            order={1}
            title="Tasks"
            action={
              toDo > 0 && (
                <View
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
                  accessibilityLabel={`${tasks.completedToday} of ${toDo} done today`}
                >
                  <Text
                    size="small"
                    weight="medium"
                    tone={tasks.overdue > 0 ? 'negative' : 'textMuted'}
                  >
                    {tasks.overdue > 0
                      ? `${tasks.overdue} late`
                      : `${tasks.completedToday} of ${toDo} done`}
                  </Text>
                  <Ring size={26} width={4} share={tasks.completedToday / toDo} />
                </View>
              )
            }
          >
            {tasks.next.length === 0 ? (
              <Empty
                icon={CircleCheckBig}
                title="Nothing to do"
                text="Add a task and the next ones show here."
              />
            ) : (
              tasks.next.map((task, i) => (
                <TaskRow key={task.id} task={task} first={i === 0} onChanged={reload} />
              ))
            )}
          </Card>

          <Card
            order={2}
            title="Habits"
            action={
              data.habits.items.length > 0 && (
                <Button small kind="link" label="Add" onPress={() => navigate('AddHabit')} />
              )
            }
          >
            {data.habits.items.length === 0 ? (
              <Row
                first
                left={<Tile icon={Flame} />}
                title="Start a habit"
                detail="Tick it each day and keep the count going."
                right={<ChevronRight size={20} color={colors.textMuted} />}
                onPress={() => navigate('AddHabit')}
              />
            ) : (
              data.habits.items.map(({ id, name, streak }, i) => (
                <Row
                  key={id}
                  first={i === 0}
                  title={name}
                  left={
                    <Tick
                      label={name}
                      on={streak.completedToday}
                      onPress={() =>
                        change.save(async () => {
                          await api(
                            streak.completedToday ? 'DELETE' : 'POST',
                            `habits/${id}/log`,
                            streak.completedToday ? undefined : {},
                          );
                          await reload();
                        })
                      }
                    />
                  }
                  right={
                    streak.current > 0 && (
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 4,
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: 14,
                          backgroundColor: colors.accentSoft,
                        }}
                        accessibilityLabel={`${streak.current} in a row`}
                      >
                        <Flame size={15} color={colors.accentBrand} />
                        <Text size="small" weight="semibold" tone="accentBrand">
                          {streak.current}
                        </Text>
                      </View>
                    )
                  }
                  onPress={() =>
                    Alert.alert(name, 'Take this habit off your list?', [
                      { text: 'Keep', style: 'cancel' },
                      {
                        text: 'Take it off',
                        style: 'destructive',
                        onPress: () =>
                          void change.save(async () => {
                            await api('DELETE', `habits/${id}`);
                            await reload();
                          }),
                      },
                    ])
                  }
                />
              ))
            )}
          </Card>

          <Card
            order={3}
            title="Goals"
            action={
              data.goals.items.length > 0 && (
                <Button small kind="link" label="All goals" onPress={() => navigate('Goals')} />
              )
            }
          >
            {data.goals.items.length === 0 ? (
              <Row
                first
                left={<Tile icon={Goal} />}
                title="Set a goal"
                detail="Save for something and watch the ring fill."
                right={<ChevronRight size={20} color={colors.textMuted} />}
                onPress={() => navigate('AddGoal')}
              />
            ) : (
              data.goals.items.map((goal, i) => <GoalRow key={goal.id} {...goal} first={i === 0} />)
            )}
          </Card>

          {data.trading.hasData && (
            <Card order={4} title="Trading">
              <Row
                first
                left={<Tile icon={ChartCandlestick} />}
                title="Result so far"
                detail={`${data.trading.closedTrades} closed, ${data.trading.openTrades} open`}
                right={
                  <Amount
                    result
                    minor={data.trading.netPnlMinor}
                    currency={data.trading.currency}
                  />
                }
                onPress={() => navigate('Tabs', { screen: 'Trading' })}
              />
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}

export function AddHabitScreen() {
  const { goBack } = useNavigation();
  const [name, setName] = useState('');
  const form = useSave();
  return (
    <FormScreen
      footer={
        <Button
          label="Save habit"
          busy={form.busy}
          onPress={() =>
            form.save(async () => {
              await api('POST', 'habits', { name });
              feel.done();
              goBack();
            })
          }
        />
      }
    >
      {form.message('name') && <Notice>{form.message('name')}</Notice>}
      <Field
        label="What do you want to do every day?"
        value={name}
        onChangeText={setName}
        placeholder="Read 10 pages, walk, no sugar"
        maxLength={120}
        autoFocus
        error={form.at('name')}
      />
    </FormScreen>
  );
}

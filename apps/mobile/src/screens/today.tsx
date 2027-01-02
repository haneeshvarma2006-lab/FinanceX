import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import ChartCandlestick from 'lucide-react-native/icons/chart-candlestick';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import CircleCheckBig from 'lucide-react-native/icons/circle-check-big';
import BookOpenText from 'lucide-react-native/icons/book-open-text';
import Flame from 'lucide-react-native/icons/flame';
import Goal from 'lucide-react-native/icons/goal';
import HandCoins from 'lucide-react-native/icons/hand-coins';
import LayoutGrid from 'lucide-react-native/icons/layout-grid';
import ListPlus from 'lucide-react-native/icons/list-plus';
import Plus from 'lucide-react-native/icons/plus';
import ReceiptIndianRupee from 'lucide-react-native/icons/receipt-indian-rupee';
import Users from 'lucide-react-native/icons/users';
import { Alert, View } from 'react-native';
import { leftText, roughly, todayFigure } from '@nestedflow/domain/finance';
import type { Currency } from '@nestedflow/domain/money';
import { greetingFor } from '@nestedflow/domain/productivity';
import { api, useApi, type Dashboard, type Weather } from '../api';
import { Ring, Tile } from '../art';
import { friendsText, isoDay, longDay, longMonth, money, shiftMonth } from '../format';
import { feel, Rise } from '../motion';
import { widget } from '../left-today';
import { celebrate } from '../party';
import { QuickAdd } from '../quick-add';
import { useAccount } from '../session';
import { Sky } from '../sky';
import { useColors } from '../theme';
import { useCity } from '../weather';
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

/** The story is of the last month until a week of this one has gone, as the server picks it. */
const toldMonth = (today = isoDay()) =>
  Number(today.slice(8)) <= 7 ? shiftMonth(today.slice(0, 7), -1) : today.slice(0, 7);

export function TodayScreen() {
  const { user } = useAccount();
  const { navigate } = useNavigation();
  const colors = useColors();
  const { data, error, reload, refresh, refreshing } = useApi<Dashboard>('dashboard');
  const city = useCity();
  const sky = useApi<{ weather: Weather | null }>(
    `weather${city ? `?city=${encodeURIComponent(city)}` : ''}`,
  );
  const weather = sky.data?.weather;
  const change = useSave();
  const finance = data?.finance;
  const currency = finance?.currency as Currency;
  // Spendable money, not every account: a loan or a fund says nothing about today.
  const ahead = finance && BigInt(finance.ahead.balanceMinor) > 0n ? finance.ahead : null;
  const figure =
    ahead &&
    todayFigure({
      leftTodayMinor: BigInt(ahead.leftTodayMinor),
      tomorrowMinor: BigInt(ahead.tomorrowMinor),
    });
  useEffect(() => {
    if (finance) widget?.show(ahead, currency);
  }, [finance, ahead, currency]);
  const [canAdd, setCanAdd] = useState(false);
  useFocusEffect(useCallback(() => setCanAdd(widget?.canAdd() ?? false), []));
  const tasks = data?.tasks;
  const toDo = tasks ? tasks.openTotal + tasks.completedToday : 0;

  return (
    <Screen
      eyebrow={`${longDay()} · ${weather ? `${weather.degrees}° ${weather.city}` : 'Add weather'}`}
      onEyebrow={() => navigate('City')}
      title={`${greetingFor(isoDay(), new Date().getHours())}, ${user.displayName.split(' ')[0]}`}
      scene={<Sky weather={weather} />}
      error={error}
      refreshing={refreshing}
      onRefresh={refresh}
      hero={
        !finance ? (
          <View style={{ height: 160 }} />
        ) : finance.hasData ? (
          <View style={{ gap: 18 }}>
            {ahead ? (
              <Figure
                label={figure!.label[0]!.toUpperCase() + figure!.label.slice(1)}
                value={roughly(figure!.minor, currency)}
              >
                <Text weight="medium" tone="slabInk" style={{ opacity: 0.92, maxWidth: '68%' }}>
                  {leftText(
                    {
                      ...ahead,
                      leftTodayMinor: BigInt(ahead.leftTodayMinor),
                      tomorrowMinor: BigInt(ahead.tomorrowMinor),
                      billsMinor: BigInt(ahead.billsMinor),
                    },
                    currency,
                    isoDay(),
                  )}
                </Text>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    columnGap: 8,
                    marginTop: 10,
                  }}
                >
                  <Text size="small" tone="slabInk" style={{ opacity: 0.85 }}>
                    Total balance
                  </Text>
                  <Text size="small" weight="semibold" tone="slabInk">
                    {money(finance.balanceMinor, finance.currency)}
                  </Text>
                  <Text
                    size="small"
                    weight="semibold"
                    tone="slabInk"
                    accessibilityRole="button"
                    onPress={() => navigate('SetRight')}
                    style={{ paddingVertical: 8, textDecorationLine: 'underline' }}
                  >
                    Fix my numbers
                  </Text>
                </View>
              </Figure>
            ) : (
              <Figure label="Total balance" value={money(finance.balanceMinor, finance.currency)}>
                <Text weight="medium" tone="slabInk" style={{ opacity: 0.92, maxWidth: '68%' }}>
                  {`${money(finance.expenseMinor, finance.currency)} spent this month`}
                </Text>
                <Text
                  size="small"
                  weight="semibold"
                  tone="slabInk"
                  accessibilityRole="button"
                  onPress={() => navigate('SetRight')}
                  style={{ paddingVertical: 8, textDecorationLine: 'underline' }}
                >
                  Fix my numbers
                </Text>
              </Figure>
            )}
            <Button
              kind="slab"
              label="Can I buy it?"
              icon={HandCoins}
              onPress={() => navigate('CanBuy')}
            />
          </View>
        ) : (
          <Rise style={{ gap: 8, paddingTop: 12 }}>
            <Text
              size="title"
              weight="bold"
              tone="slabInk"
              accessibilityRole="header"
              style={{ maxWidth: '68%' }}
            >
              Start with your money
            </Text>
            <Text tone="slabInk" style={{ opacity: 0.85, maxWidth: '68%' }}>
              Add your bank account or cash, then every payment you make has a place.
            </Text>
            <View style={{ marginTop: 14, gap: 4 }}>
              <Button
                kind="slab"
                label="Add an account"
                icon={Plus}
                onPress={() => navigate('AddAccount')}
              />
              <Button
                kind="slabLink"
                label="Or just ask: can I buy it?"
                onPress={() => navigate('CanBuy')}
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
                label: 'Payment',
                name: 'Add payment',
                onPress: () => navigate(data.finance.hasData ? 'AddPayment' : 'AddAccount'),
              },
              {
                icon: ListPlus,
                label: 'Task',
                name: 'Add task',
                onPress: () => navigate('AddTask'),
              },
              {
                icon: Users,
                label: 'Split',
                name: 'Split with friends',
                onPress: () => navigate('Friends'),
              },
              {
                icon: ChartCandlestick,
                label: 'Trade',
                name: 'Add trade',
                onPress: () =>
                  data.trading.hasData
                    ? navigate('AddTrade')
                    : navigate('Tabs', { screen: 'Trading' }),
              },
            ]}
          />

          {data.finance.hasData && <QuickAdd onChange={reload} />}

          {(data.finance.hasData || data.finance.friends.people > 0) && (
            <Card order={1}>
              {data.finance.hasStory && (
                <Row
                  first
                  left={<Tile icon={BookOpenText} />}
                  title={`Your ${longMonth(toldMonth()).split(' ')[0]}, as a story`}
                  detail="Tap through it, then share it"
                  right={<ChevronRight size={20} color={colors.textMuted} />}
                  onPress={() => navigate('Story')}
                />
              )}
              {ahead && canAdd && (
                <Row
                  left={<Tile icon={LayoutGrid} />}
                  title="Put this on your home screen"
                  detail="What is left today, without opening the app"
                  right={<ChevronRight size={20} color={colors.textMuted} />}
                  onPress={() => widget?.add()}
                />
              )}
              {data.finance.friends.people > 0 && (
                <Row
                  first={!data.finance.hasData}
                  left={<Tile icon={Users} />}
                  title={friendsText(data.finance.friends, data.finance.currency)}
                  detail="Ticks itself off when a payment matches"
                  right={<ChevronRight size={20} color={colors.textMuted} />}
                  onPress={() => navigate('Friends')}
                />
              )}
            </Card>
          )}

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
                <TaskRow
                  key={task.id}
                  task={task}
                  first={i === 0}
                  onChanged={() => {
                    if (tasks.openTotal === 1) celebrate();
                    return reload();
                  }}
                />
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

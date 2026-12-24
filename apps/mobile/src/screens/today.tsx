import { useNavigation } from '@react-navigation/native';
import Flame from 'lucide-react-native/icons/flame';
import { View } from 'react-native';
import { api, useApi, type Dashboard } from '../api';
import { money } from '../format';
import { useAccount } from '../session';
import { useColors } from '../theme';
import {
  Amount,
  Button,
  Card,
  Empty,
  Loading,
  Notice,
  Row,
  Screen,
  Slab,
  SlabPair,
  Text,
  useSave,
} from '../ui';
import { Tick, TaskRow } from './tasks';

const greeting = (hour = new Date().getHours()) =>
  hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

export function TodayScreen() {
  const { user } = useAccount();
  const { navigate } = useNavigation();
  const colors = useColors();
  const { data, error, reload, refresh, refreshing } = useApi<Dashboard>('dashboard');
  const change = useSave();

  return (
    <Screen
      title={`${greeting()}, ${user.displayName.split(' ')[0]}`}
      error={error}
      refreshing={refreshing}
      onRefresh={refresh}
    >
      {change.message() && <Notice>{change.message()}</Notice>}
      {!data && !error && <Loading />}
      {data && (
        <>
          {data.finance.hasData ? (
            <Slab
              label="Total balance"
              figure={money(data.finance.balanceMinor, data.finance.currency)}
            >
              <SlabPair
                items={[
                  ['In this month', money(data.finance.incomeMinor, data.finance.currency)],
                  ['Out this month', money(data.finance.expenseMinor, data.finance.currency)],
                ]}
              />
            </Slab>
          ) : (
            <Card>
              <Empty
                title="Start with your money"
                text="Add your bank account or cash, then every payment you make has a place."
              >
                <Button label="Add an account" onPress={() => navigate('AddAccount')} />
              </Empty>
            </Card>
          )}

          <Card title={data.tasks.overdue > 0 ? `Tasks, ${data.tasks.overdue} late` : 'Tasks'}>
            {data.tasks.next.length === 0 ? (
              <Empty
                title="Nothing to do"
                text="Add tasks in the Tasks tab. The next ones show here."
              />
            ) : (
              data.tasks.next.map((task, i) => (
                <TaskRow key={task.id} task={task} first={i === 0} onChanged={reload} />
              ))
            )}
          </Card>

          {data.habits.items.length > 0 && (
            <Card title="Habits">
              {data.habits.items.map(({ id, name, streak }, i) => (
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
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
                        accessibilityLabel={`${streak.current} in a row`}
                      >
                        <Flame size={16} color={colors.accentBrand} />
                        <Text size="small" weight="semibold">
                          {streak.current}
                        </Text>
                      </View>
                    )
                  }
                />
              ))}
            </Card>
          )}

          {data.goals.items.length > 0 && (
            <Card title="Goals">
              {data.goals.items.map((goal, i) => (
                <Row
                  key={goal.id}
                  first={i === 0}
                  title={goal.title}
                  detail={`${goal.currentLabel} of ${goal.targetLabel}`}
                  right={<Text weight="semibold">{goal.percent}%</Text>}
                />
              ))}
            </Card>
          )}

          {data.trading.hasData && (
            <Card title="Trading">
              <Row
                first
                title="Result so far"
                detail={`${data.trading.closedTrades} closed, ${data.trading.openTrades} open`}
                right={<Amount minor={data.trading.netPnlMinor} currency={data.trading.currency} />}
              />
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}

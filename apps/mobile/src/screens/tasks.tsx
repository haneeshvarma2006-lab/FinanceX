import { useEffect, useState } from 'react';
import { Alert, Animated, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import CalendarClock from 'lucide-react-native/icons/calendar-clock';
import CalendarOff from 'lucide-react-native/icons/calendar-off';
import Check from 'lucide-react-native/icons/check';
import CircleCheckBig from 'lucide-react-native/icons/circle-check-big';
import ClockAlert from 'lucide-react-native/icons/clock-alert';
import ListChecks from 'lucide-react-native/icons/list-checks';
import Plus from 'lucide-react-native/icons/plus';
import Sun from 'lucide-react-native/icons/sun';
import Trash2 from 'lucide-react-native/icons/trash-2';
import { api, messageOf, useApi, type Page, type Task } from '../api';
import { dayAfter, isoDay, shortDay } from '../format';
import { feel, isCalm, Press } from '../motion';
import { font, useColors } from '../theme';
import {
  Button,
  Card,
  Choice,
  Empty,
  Figure,
  FigureRow,
  FormScreen,
  IconButton,
  LIFT,
  Loading,
  Notice,
  Screen,
  Segments,
  Text,
  useSave,
} from '../ui';

export function Tick({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const colors = useColors();
  const [fill] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => {
    if (isCalm()) fill.setValue(on ? 1 : 0);
    else
      Animated.spring(fill, {
        toValue: on ? 1 : 0,
        speed: 18,
        bounciness: on ? 14 : 0,
        useNativeDriver: true,
      }).start();
  }, [fill, on]);
  return (
    <Press
      onPress={() => {
        if (on) feel.tick();
        else feel.done();
        onPress();
      }}
      sink={0.85}
      hitSlop={12}
      accessibilityRole="checkbox"
      accessibilityLabel={`Done: ${label}`}
      accessibilityState={{ checked: on }}
      style={{
        width: 28,
        height: 28,
        borderRadius: 14,
        borderWidth: 2,
        borderColor: colors.borderStrong,
      }}
    >
      <Animated.View
        style={{
          position: 'absolute',
          top: -2,
          right: -2,
          bottom: -2,
          left: -2,
          borderRadius: 14,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.accentBrand,
          opacity: fill.interpolate({
            inputRange: [0, 0.3],
            outputRange: [0, 1],
            extrapolate: 'clamp',
          }),
          transform: [{ scale: fill }],
        }}
      >
        <Check size={17} color={colors.accentContrast} strokeWidth={3} />
      </Animated.View>
    </Press>
  );
}

const dayOf = (task: Task) => (task.dueAt ? isoDay(new Date(task.dueAt)) : task.scheduledFor);

const GROUPS = ['Late', 'Today', 'Tomorrow', 'Later', 'No date'] as const;
const groupOf = (task: Task, today = isoDay()): (typeof GROUPS)[number] => {
  const day = dayOf(task);
  if (!day) return 'No date';
  if (day < today) return 'Late';
  if (day === today) return 'Today';
  return day === dayAfter(today, 1) ? 'Tomorrow' : 'Later';
};

export function TaskRow({
  task,
  first,
  onChanged,
  full,
}: {
  task: Task;
  first: boolean;
  onChanged: () => Promise<unknown>;
  /** On the Tasks tab: with a bin, and under a heading that already names the day. */
  full?: boolean;
}) {
  const colors = useColors();
  const done = task.status === 'done';
  // Shown as ticked at once; the list then comes back from the server.
  const [ticked, setTicked] = useState(done);

  const run = async (work: () => Promise<unknown>) => {
    try {
      await work();
      await onChanged();
    } catch (e) {
      setTicked(done);
      Alert.alert('Not saved', messageOf(e));
    }
  };

  const day = dayOf(task);
  const group = done ? null : groupOf(task);
  const late = group === 'Late';
  const named = full && (group === 'Today' || group === 'Tomorrow');
  const detail = [
    day && !named && `${late && !full ? 'Late: ' : ''}${shortDay(day)}`,
    task.rrule && 'Repeats',
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        minHeight: 68,
        paddingHorizontal: 16,
        paddingVertical: 12,
      }}
    >
      {!first && (
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 58,
            right: 16,
            height: 1,
            backgroundColor: colors.borderSubtle,
            opacity: 0.7,
          }}
        />
      )}
      <Tick
        label={task.title}
        on={ticked}
        onPress={() => {
          if (ticked !== done) return;
          setTicked(!done);
          void run(() =>
            Promise.all([
              api(done ? 'DELETE' : 'POST', `tasks/${task.id}/complete`),
              // Lets the tick land before the row leaves the list.
              new Promise((landed) => setTimeout(landed, 450)),
            ]),
          );
        }}
      />
      <View style={{ flex: 1, gap: 2 }}>
        <Text
          weight="medium"
          numberOfLines={full ? 4 : 2}
          tone={ticked ? 'textMuted' : 'textPrimary'}
          style={ticked && { textDecorationLine: 'line-through' }}
        >
          {task.title}
        </Text>
        {detail !== '' && (
          <Text
            size="small"
            weight={late ? 'medium' : 'regular'}
            tone={late && !ticked ? 'negative' : 'textMuted'}
          >
            {detail}
          </Text>
        )}
      </View>
      {full && (
        <Press
          accessibilityRole="button"
          accessibilityLabel={`Delete ${task.title}`}
          onPress={() =>
            Alert.alert('Delete this task?', task.title, [
              { text: 'Keep', style: 'cancel' },
              {
                text: 'Delete',
                style: 'destructive',
                onPress: () => void run(() => api('DELETE', `tasks/${task.id}`)),
              },
            ])
          }
          style={{
            width: 44,
            height: 44,
            marginRight: -12,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Trash2 size={18} color={colors.textMuted} />
        </Press>
      )}
    </View>
  );
}

export function TasksScreen() {
  const { navigate } = useNavigation();
  const [show, setShow] = useState<'open' | 'done'>('open');
  // shortcut: the 100 newest tasks only, add paging when someone has more open at once
  const open = useApi<Page<Task>>('tasks?status=open&pageSize=100');
  const done = useApi<Page<Task>>('tasks?status=done&pageSize=100');
  const { data, error, refresh, refreshing } = show === 'open' ? open : done;
  const reload = () => Promise.all([open.reload(), done.reload()]);

  const today = isoDay();
  const toDo =
    open.data &&
    [...open.data.items].sort((a, b) => (dayOf(a) ?? '9').localeCompare(dayOf(b) ?? '9'));
  const groups = GROUPS.map((name) => ({
    name,
    tasks: (toDo ?? []).filter((task) => groupOf(task, today) === name),
  }));
  const count = (name: string) =>
    String(groups.find((group) => group.name === name)?.tasks.length ?? 0);
  const add = () => {
    setShow('open');
    navigate('AddTask');
  };
  const rows = (tasks: Task[]) =>
    tasks.map((task, i) => (
      <TaskRow key={task.id} task={task} first={i === 0} onChanged={reload} full />
    ));

  return (
    <Screen
      title="Tasks"
      action={<IconButton onSlab icon={Plus} label="Add task" onPress={add} />}
      error={error}
      refreshing={refreshing}
      onRefresh={refresh}
      hero={
        toDo ? (
          <Figure label="Left to do" value={`${toDo.length}${open.data?.hasNext ? '+' : ''}`}>
            {toDo.length > 0 && (
              <FigureRow
                items={[
                  { label: 'Late', value: count('Late'), icon: ClockAlert },
                  { label: 'Today', value: count('Today'), icon: Sun },
                  { label: 'No date', value: count('No date'), icon: CalendarOff },
                ]}
              />
            )}
          </Figure>
        ) : (
          <View style={{ height: 160 }} />
        )
      }
    >
      <Segments
        label="Which tasks"
        value={show}
        options={[
          { value: 'open', label: 'To do' },
          { value: 'done', label: 'Done' },
        ]}
        onChange={setShow}
      />
      {!data && !error && (
        <Card>
          <Loading />
        </Card>
      )}
      {data &&
        (data.items.length === 0 ? (
          <Card key={show}>
            {show === 'open' ? (
              <Empty
                icon={CircleCheckBig}
                title="Nothing to do"
                text="Write down the next thing, and tick it when it is done."
              >
                <Button label="Add task" icon={Plus} onPress={add} />
              </Empty>
            ) : (
              <Empty
                icon={ListChecks}
                title="Nothing finished yet"
                text="Tick a task and it moves here."
              />
            )}
          </Card>
        ) : show === 'done' ? (
          <Card key="done">{rows(data.items)}</Card>
        ) : (
          groups
            .filter(({ tasks }) => tasks.length > 0)
            .map(({ name, tasks }, i) => (
              <Card
                key={name}
                order={i}
                title={name}
                action={
                  <Text
                    size="small"
                    weight="semibold"
                    tone={name === 'Late' ? 'negative' : 'textMuted'}
                  >
                    {tasks.length}
                  </Text>
                }
              >
                {rows(tasks)}
              </Card>
            ))
        ))}
    </Screen>
  );
}

export function AddTaskScreen() {
  const { goBack } = useNavigation();
  const colors = useColors();
  const [title, setTitle] = useState('');
  const [day, setDay] = useState('');
  const form = useSave();
  const today = isoDay();
  const error = form.at('title');

  const add = () =>
    form.save(async () => {
      await api('POST', 'tasks', { title, ...(day ? { scheduledFor: day } : {}) });
      feel.done();
      goBack();
    });

  return (
    <FormScreen footer={<Button label="Add task" onPress={add} busy={form.busy} />}>
      {form.message('title') && <Notice>{form.message('title')}</Notice>}
      <View style={{ gap: 8 }}>
        <TextInput
          autoFocus
          multiline
          submitBehavior="submit"
          returnKeyType="done"
          accessibilityLabel="New task"
          placeholder="What needs doing?"
          placeholderTextColor={colors.textMuted}
          cursorColor={colors.accentBrand}
          selectionColor={colors.accentBrand}
          value={title}
          onChangeText={setTitle}
          onSubmitEditing={add}
          style={[
            {
              minHeight: 132,
              borderRadius: 22,
              borderWidth: 2,
              borderColor: error ? colors.negative : colors.surfaceRaised,
              padding: 20,
              textAlignVertical: 'top',
              backgroundColor: colors.surfaceRaised,
              color: colors.textPrimary,
              fontFamily: font.semibold,
              fontSize: 26,
              letterSpacing: -0.5,
            },
            LIFT,
          ]}
        />
        {error && (
          <Text size="small" tone="negative">
            {error}
          </Text>
        )}
      </View>
      <Choice
        label="When"
        value={day}
        options={[
          { value: '', label: 'No date', icon: CalendarOff },
          { value: today, label: 'Today', icon: Sun },
          { value: dayAfter(today, 1), label: 'Tomorrow', icon: CalendarClock },
        ]}
        onChange={setDay}
      />
    </FormScreen>
  );
}

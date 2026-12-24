import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import Check from 'lucide-react-native/icons/check';
import Trash2 from 'lucide-react-native/icons/trash-2';
import { api, messageOf, useApi, type Page, type Task } from '../api';
import { dayAfter, isoDay, shortDay } from '../format';
import { useColors } from '../theme';
import { Button, Card, Choice, Empty, Field, Loading, Notice, Row, Screen, useSave } from '../ui';

export function Tick({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={12}
      accessibilityRole="checkbox"
      accessibilityLabel={`Done: ${label}`}
      accessibilityState={{ checked: on }}
      style={{
        width: 26,
        height: 26,
        borderRadius: 13,
        borderWidth: 2,
        alignItems: 'center',
        justifyContent: 'center',
        borderColor: on ? colors.accentBrand : colors.borderStrong,
        backgroundColor: on ? colors.accentBrand : 'transparent',
      }}
    >
      {on && <Check size={16} color={colors.accentContrast} strokeWidth={3} />}
    </Pressable>
  );
}

const dayOf = (task: Task) => (task.dueAt ? isoDay(new Date(task.dueAt)) : task.scheduledFor);

const when = (task: Task) => {
  const day = dayOf(task);
  if (!day) return undefined;
  const late = task.status !== 'done' && day < isoDay();
  return `${late ? 'Late: ' : ''}${shortDay(day)}${task.rrule ? ', repeats' : ''}`;
};

export function TaskRow({
  task,
  first,
  onChanged,
}: {
  task: Task;
  first: boolean;
  onChanged: () => Promise<void>;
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

  return (
    <Row
      first={first}
      title={task.title}
      detail={when(task)}
      done={ticked}
      left={
        <Tick
          label={task.title}
          on={ticked}
          onPress={() => {
            if (ticked !== done) return;
            setTicked(!done);
            void run(() => api(done ? 'DELETE' : 'POST', `tasks/${task.id}/complete`));
          }}
        />
      }
      right={
        <Pressable
          hitSlop={12}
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
        >
          <Trash2 size={18} color={colors.textMuted} />
        </Pressable>
      }
    />
  );
}

export function TasksScreen() {
  const [show, setShow] = useState<'open' | 'done'>('open');
  const [title, setTitle] = useState('');
  const [day, setDay] = useState<string>('');
  const { data, error, reload, refresh, refreshing } = useApi<Page<Task>>(
    `tasks?status=${show}&pageSize=100`,
  );
  const form = useSave();
  const today = isoDay();
  // shortcut: the 100 newest tasks only, add paging when someone has more open at once
  const tasks = data?.items.toSorted((a, b) => (dayOf(a) ?? '9').localeCompare(dayOf(b) ?? '9'));

  const add = () =>
    form.save(async () => {
      await api('POST', 'tasks', { title, ...(day ? { scheduledFor: day } : {}) });
      setTitle('');
      if (show === 'open') await reload();
      else setShow('open');
    });

  return (
    <Screen title="Tasks" error={error} refreshing={refreshing} onRefresh={refresh}>
      <View style={{ gap: 12 }}>
        {form.message('title') && <Notice>{form.message('title')}</Notice>}
        <Field
          label="New task"
          placeholder="What needs doing?"
          value={title}
          onChangeText={setTitle}
          onSubmitEditing={add}
          returnKeyType="done"
          error={form.at('title')}
        />
        <Choice
          value={day}
          options={[
            { value: '', label: 'No date' },
            { value: today, label: 'Today' },
            { value: dayAfter(today, 1), label: 'Tomorrow' },
          ]}
          onChange={setDay}
        />
        <Button label="Add task" onPress={add} busy={form.busy} />
      </View>
      <Choice
        value={show}
        options={[
          { value: 'open', label: 'To do' },
          { value: 'done', label: 'Done' },
        ]}
        onChange={setShow}
      />
      {!data && !error && <Loading />}
      {tasks && (
        <Card>
          {tasks.length === 0 ? (
            <Empty
              title={show === 'open' ? 'Nothing to do' : 'Nothing finished yet'}
              text={
                show === 'open'
                  ? 'Write a task above and it shows here.'
                  : 'Tick a task and it moves here.'
              }
            />
          ) : (
            tasks.map((task, i) => (
              <TaskRow key={task.id} task={task} first={i === 0} onChanged={reload} />
            ))
          )}
        </Card>
      )}
    </Screen>
  );
}

'use client';

import { useActionState, useState } from 'react';
import { useClearingField } from '@/components/ui/use-clearing-field';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Check, RotateCcw, Search, Target, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { controlClass, Field, FormAlert, SelectField, TextareaField } from '@/components/ui/form';
import { Badge } from '@/components/ui/money';
import { cn } from '@/lib/cn';
import { MoreOptions } from '@/components/ui/more-options';
import { setParam } from '@/lib/navigation';
import { TASK_CATEGORY_ICONS, TaskCategoryTag } from '@/components/ui/task-category';
import {
  PRIORITY_LABELS,
  TASK_CATEGORIES,
  TASK_CATEGORY_LABELS,
} from '@/modules/productivity/validators';
import { SUPPORTED_FREQUENCIES } from '@nestedflow/domain/productivity';
import {
  completeTaskAction,
  createTaskAction,
  deleteTaskAction,
  reopenTaskAction,
  type FormState,
} from './actions';

type Project = { id: string; name: string };
type Task = {
  id: string;
  title: string;
  notes: string | null;
  category?: string | null;
  status: string;
  priority: number;
  dueAt: Date | null;
  scheduledFor: string | null;
  projectId: string | null;
  goalId: string | null;
  rrule: string | null;
};

const PRIORITY_TONE = {
  1: 'negative',
  2: 'warning',
  3: 'neutral',
  4: 'neutral',
} as const;

/** Only the two priorities that mean "sooner" get a rail; the rest are quiet. */
const PRIORITY_RAIL: Record<1 | 2 | 3 | 4, string> = {
  1: 'before:bg-negative',
  2: 'before:bg-warning',
  3: 'before:bg-transparent',
  4: 'before:bg-transparent',
};

export function AddTaskForm({
  projects,
  goals,
}: {
  projects: Project[];
  /** Active goals, so a task can say which one it serves. */
  goals: { id: string; title: string }[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(createTaskAction, {});
  const titleField = useClearingField(state);
  const [category, setCategory] = useState('');

  // The chip clears with the title once a task lands. Adjusted during render
  // rather than in an effect, so no frame shows the old selection.
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state.tone === 'success') setCategory('');
  }

  function pick(next: string) {
    const previousLabel = TASK_CATEGORY_LABELS[category as keyof typeof TASK_CATEGORY_LABELS];
    setCategory(next);
    // One tap and "Add" is enough: an empty title (or one that is still just
    // the last chip's word) takes the chip's word.
    const title = titleField.value.trim();
    if (!title || title === previousLabel) {
      titleField.set(next ? TASK_CATEGORY_LABELS[next as keyof typeof TASK_CATEGORY_LABELS] : '');
    }
  }

  return (
    <form
      action={action}
      onSubmit={titleField.markSubmitted}
      className="flex flex-col gap-5"
      noValidate
    >
      {state.message && (
        <FormAlert tone={state.tone === 'success' ? 'success' : 'error'}>{state.message}</FormAlert>
      )}

      <Field
        label="What needs doing?"
        name="title"
        required
        maxLength={240}
        value={titleField.value}
        onChange={titleField.onChange}
        error={state.fieldErrors?.title}
        className="h-12 px-4 text-base"
        trailing={
          <Button type="submit" size="lg" loading={pending}>
            Add task
          </Button>
        }
      />

      <fieldset>
        <legend className="mb-2.5 text-2xs font-semibold tracking-eyebrow text-text-muted uppercase">
          Quick add
        </legend>
        <input type="hidden" name="category" value={category} />
        <div className="flex flex-wrap gap-2">
          {TASK_CATEGORIES.map((key) => {
            const Icon = TASK_CATEGORY_ICONS[key];
            const selected = category === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={selected}
                onClick={() => pick(selected ? '' : key)}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-full border pr-3.5 pl-2 text-xs',
                  'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
                  selected
                    ? 'border-tasks/40 bg-tasks/14 font-medium text-tasks'
                    : 'border-border-subtle bg-surface-overlay/40 text-text-secondary hover:border-border-strong hover:bg-surface-overlay hover:text-text-primary',
                )}
              >
                <span aria-hidden className="flex size-4 items-center justify-center">
                  {selected ? (
                    <span className="flex size-4 items-center justify-center rounded-full bg-tasks text-surface-base">
                      <Check className="size-2.5" strokeWidth={3} />
                    </span>
                  ) : (
                    <Icon className="size-3.5 opacity-75" />
                  )}
                </span>
                {TASK_CATEGORY_LABELS[key]}
              </button>
            );
          })}
        </div>
      </fieldset>

      <MoreOptions>
        <SelectField
          label="For goal"
          name="goalId"
          hint={
            goals.length === 0
              ? 'Set a goal on the Goals page and tasks can serve it.'
              : 'Tasks move goals forward — pick the one this serves.'
          }
        >
          <option value="">No goal</option>
          {goals.map((g) => (
            <option key={g.id} value={g.id}>
              {g.title}
            </option>
          ))}
        </SelectField>

        <div className="grid gap-4 sm:grid-cols-3">
          <SelectField label="Priority" name="priority" defaultValue="3">
            {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </SelectField>

          <Field
            label="Do it on"
            name="scheduledFor"
            type="date"
            hint="The day you plan to do it."
            error={state.fieldErrors?.scheduledFor}
          />

          <Field
            label="Due by"
            name="dueAt"
            type="datetime-local"
            hint="A hard deadline, if there is one."
            error={state.fieldErrors?.dueAt}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <SelectField label="Project" name="projectId">
            <option value="">None</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </SelectField>

          <SelectField
            label="Repeat"
            name="repeat"
            hint="The next one is created when you complete this."
            error={state.fieldErrors?.repeat}
          >
            <option value="">Does not repeat</option>
            {SUPPORTED_FREQUENCIES.map((f) => (
              <option key={f} value={f} className="capitalize">
                {f}
              </option>
            ))}
          </SelectField>

          <Field
            label="Every"
            name="repeatInterval"
            type="number"
            min="1"
            max="365"
            defaultValue="1"
            hint="1 = every time."
          />
        </div>

        <TextareaField label="Notes" name="notes" rows={2} maxLength={4000} />
      </MoreOptions>
    </form>
  );
}

export function TaskFilters({ projects }: { projects: Project[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  /** Changing a filter always resets to page 1, or the user lands on an empty page. */
  function update(key: string, value: string) {
    setParam(router, pathname, searchParams, key, value);
  }

  const status = searchParams.get('status') ?? 'open';

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-0 basis-full sm:basis-auto sm:flex-1">
        <label htmlFor="task-search" className="sr-only">
          Search
        </label>
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-text-muted"
        />
        <input
          id="task-search"
          type="search"
          defaultValue={searchParams.get('q') ?? ''}
          placeholder="Search tasks"
          onChange={(event) => {
            const value = event.target.value;
            // Debounced by the browser's own input cadence is not enough; a
            // short timer keeps this from firing a navigation per keystroke.
            window.clearTimeout(
              (window as unknown as { __nestedFlowSearch?: number }).__nestedFlowSearch,
            );
            (window as unknown as { __nestedFlowSearch?: number }).__nestedFlowSearch =
              window.setTimeout(() => update('q', value), 300);
          }}
          className={controlClass('pl-10')}
        />
      </div>

      <div className="min-w-0 flex-1 sm:flex-none">
        <label htmlFor="task-status" className="sr-only">
          Show
        </label>
        <select
          id="task-status"
          value={status}
          onChange={(event) => update('status', event.target.value === 'open' ? '' : 'done')}
          className={controlClass()}
        >
          <option value="open">Open</option>
          <option value="done">Completed</option>
        </select>
      </div>

      {projects.length > 0 && (
        <div className="min-w-0 flex-1 sm:flex-none">
          <label htmlFor="task-project" className="sr-only">
            Project
          </label>
          <select
            id="task-project"
            defaultValue={searchParams.get('project') ?? ''}
            onChange={(event) => update('project', event.target.value)}
            className={controlClass()}
          >
            <option value="">All projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="min-w-0 flex-1 sm:flex-none">
        <label htmlFor="task-sort" className="sr-only">
          Sort by
        </label>
        <select
          id="task-sort"
          defaultValue={searchParams.get('sort') ?? 'createdAt'}
          onChange={(event) => update('sort', event.target.value)}
          className={controlClass()}
        >
          <option value="createdAt">Recently added</option>
          <option value="dueAt">Due date</option>
          <option value="scheduledFor">Scheduled day</option>
          <option value="priority">Priority</option>
          <option value="title">Title</option>
        </select>
      </div>
    </div>
  );
}

function CompleteButton({ id }: { id: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(completeTaskAction, {});

  return (
    <form action={action} className="flex flex-wrap items-center justify-end gap-x-2">
      <input type="hidden" name="id" value={id} />
      <Button
        type="submit"
        variant="ghost"
        size="sm"
        loading={pending}
        aria-label="Mark complete"
        icon={
          <span
            aria-hidden
            className={cn(
              'flex size-4 items-center justify-center rounded-full border border-text-muted/70 text-transparent',
              'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
              'group-hover/done:border-tasks group-hover/done:bg-tasks group-hover/done:text-surface-base',
            )}
          >
            <Check className="size-2.5" strokeWidth={3} />
          </span>
        }
        className="group/done pr-3 pl-2 text-text-secondary hover:text-text-primary"
      >
        Done
      </Button>
      {state.message && state.tone === 'success' && (
        <span role="status" className="text-xs text-positive">
          {state.message}
        </span>
      )}
      {state.tone === 'error' && (
        <span role="alert" className="text-xs text-negative">
          {state.message}
        </span>
      )}
    </form>
  );
}

function ReopenButton({ id }: { id: string }) {
  const [, action, pending] = useActionState<FormState, FormData>(reopenTaskAction, {});

  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <Button
        type="submit"
        variant="ghost"
        size="sm"
        loading={pending}
        aria-label="Reopen task"
        className="text-text-muted hover:text-text-primary"
      >
        <RotateCcw aria-hidden className="size-3.5" />
        Reopen
      </Button>
    </form>
  );
}

function DeleteButton({ id }: { id: string }) {
  const [, action, pending] = useActionState<FormState, FormData>(deleteTaskAction, {});

  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <Button
        type="submit"
        variant="ghost"
        size="sm"
        loading={pending}
        aria-label="Delete task"
        className="w-8 px-0 text-text-muted hover:bg-negative-soft hover:text-negative"
      >
        <Trash2 aria-hidden className="size-3.5" />
      </Button>
    </form>
  );
}

export function TaskList({
  tasks,
  projectName,
  goalName,
  showDone,
  renderedAt,
}: {
  tasks: Task[];
  projectName: Map<string, string>;
  goalName: Map<string, string>;
  showDone: boolean;
  /**
   * The server's clock, passed in rather than read here.
   *
   * Reading the clock during render is impure, and in a client component it
   * also means the server and the hydrating client can disagree about which
   * tasks are overdue — a hydration mismatch that React would then have to
   * reconcile. One timestamp from the server keeps both renders identical.
   */
  renderedAt: number;
}) {
  return (
    <ul className="divide-y divide-border-subtle/70">
      {tasks.map((task) => {
        const overdue =
          !showDone && task.dueAt !== null && new Date(task.dueAt).getTime() < renderedAt;

        return (
          <li
            key={task.id}
            className={cn(
              'group relative flex items-start justify-between gap-3 py-3.5 pr-3 pl-5 sm:pr-4 sm:pl-6',
              'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
              'hover:bg-surface-overlay/40',
              // Priority as a rail as well as a badge: scanning a long list
              // for what is urgent should not mean reading every label.
              'before:absolute before:inset-y-3 before:left-0 before:w-0.5 before:rounded-full',
              PRIORITY_RAIL[task.priority as 1 | 2 | 3 | 4] ?? 'before:bg-transparent',
              showDone && 'before:bg-transparent',
            )}
          >
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm">
                <span
                  className={cn(
                    'min-w-0 font-medium break-words',
                    showDone
                      ? 'text-text-muted line-through decoration-border-strong'
                      : 'text-text-primary',
                  )}
                >
                  {task.title}
                </span>
                <TaskCategoryTag category={task.category ?? null} />
                {task.priority <= 2 && (
                  <Badge tone={PRIORITY_TONE[task.priority as 1 | 2]}>
                    {PRIORITY_LABELS[task.priority as 1 | 2]}
                  </Badge>
                )}
                {task.rrule && <Badge>repeats</Badge>}
                {overdue && <Badge tone="negative">Overdue</Badge>}
              </p>

              {task.goalId && goalName.get(task.goalId) && (
                <p className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-full border border-border-subtle bg-surface-overlay/50 py-0.5 pr-2.5 pl-2 text-2xs text-text-secondary">
                  <Target aria-hidden className="size-3 shrink-0 text-warning" />
                  <span className="truncate">{goalName.get(task.goalId)}</span>
                </p>
              )}

              {(task.scheduledFor || task.dueAt || task.projectId) && (
                <p className="numeric mt-1.5 text-xs text-text-muted">
                  {task.scheduledFor ? `for ${task.scheduledFor}` : ''}
                  {task.dueAt
                    ? `${task.scheduledFor ? ' · ' : ''}due ${new Date(task.dueAt)
                        .toISOString()
                        .slice(0, 16)
                        .replace('T', ' ')}`
                    : ''}
                  {task.projectId
                    ? `${task.scheduledFor || task.dueAt ? ' · ' : ''}${projectName.get(task.projectId) ?? ''}`
                    : ''}
                </p>
              )}

              {task.notes && (
                <p className="mt-1.5 max-w-prose text-xs leading-5 text-pretty text-text-secondary">
                  {task.notes}
                </p>
              )}
            </div>

            <div className="-my-0.5 flex shrink-0 items-center gap-0.5">
              {showDone ? <ReopenButton id={task.id} /> : <CompleteButton id={task.id} />}
              <DeleteButton id={task.id} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

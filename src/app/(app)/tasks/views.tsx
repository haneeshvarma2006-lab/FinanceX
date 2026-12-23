'use client';

import { useActionState, useState } from 'react';
import { useClearingField } from '@/components/ui/use-clearing-field';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Check, Search, SlidersHorizontal, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { controlClass, Field, FormAlert, SelectField, TextareaField } from '@/components/ui/form';
import { cn } from '@/lib/cn';
import { dayIn, midSentence, shortDay } from '@/lib/dates';
import { MoreOptions } from '@/components/ui/more-options';
import { setParam } from '@/lib/navigation';
import { TASK_CATEGORY_ICONS } from '@/components/ui/task-category';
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
  completedAt: Date | null;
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
      className="flex flex-col gap-3"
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
        <legend className="sr-only">Quick add</legend>
        <input type="hidden" name="category" value={category} />
        <div className="flex flex-wrap gap-1.5 sm:gap-2">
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
                  'inline-flex h-10 items-center justify-center gap-1.5 rounded-[var(--radius-control)] border px-1.5 text-xs',
                  'max-sm:flex-auto sm:h-8 sm:pr-3.5 sm:pl-2.5',
                  'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
                  selected
                    ? 'border-accent bg-accent-soft font-medium text-accent'
                    : 'border-border-subtle text-text-secondary hover:border-border-strong hover:bg-surface-overlay hover:text-text-primary',
                )}
              >
                {/* On a phone the words alone fit all five on one line. */}
                {selected ? (
                  <Check aria-hidden className="size-3.5 max-sm:hidden" />
                ) : (
                  <Icon aria-hidden className="size-3.5 max-sm:hidden" />
                )}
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
              <option key={f} value={f}>
                {f.charAt(0).toUpperCase() + f.slice(1)}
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

/** Open or completed: which list this is, so it sits beside the list's name. */
export function StatusFilter() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  return (
    <>
      <label htmlFor="task-status" className="sr-only">
        Show
      </label>
      <select
        id="task-status"
        value={searchParams.get('status') ?? 'open'}
        onChange={(event) =>
          setParam(
            router,
            pathname,
            searchParams,
            'status',
            event.target.value === 'open' ? '' : 'done',
          )
        }
        className={controlClass('w-auto px-3')}
      >
        <option value="open">Open</option>
        <option value="done">Completed</option>
      </select>
    </>
  );
}

export function TaskFilters({ projects }: { projects: Project[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Phones start with the search alone, unless a hidden filter is already on.
  const [expanded, setExpanded] = useState(searchParams.has('project') || searchParams.has('sort'));

  /** Changing a filter always resets to page 1, or the user lands on an empty page. */
  function update(key: string, value: string) {
    setParam(router, pathname, searchParams, key, value);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-0 flex-1">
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

      <Button
        type="button"
        variant="secondary"
        aria-label="More filters"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
        icon={<SlidersHorizontal aria-hidden className="size-4" />}
        className="w-10 px-0 sm:hidden"
      />
      <span aria-hidden className={cn('basis-full sm:hidden', !expanded && 'hidden')} />

      {projects.length > 0 && (
        <div className={cn('min-w-0 flex-1 sm:flex-none', !expanded && 'max-sm:hidden')}>
          <label htmlFor="task-project" className="sr-only">
            Project
          </label>
          <select
            id="task-project"
            defaultValue={searchParams.get('project') ?? ''}
            onChange={(event) => update('project', event.target.value)}
            className={controlClass('px-3')}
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

      <div className={cn('min-w-0 flex-1 sm:flex-none', !expanded && 'max-sm:hidden')}>
        <label htmlFor="task-sort" className="sr-only">
          Sort by
        </label>
        <select
          id="task-sort"
          defaultValue={searchParams.get('sort') ?? 'createdAt'}
          onChange={(event) => update('sort', event.target.value)}
          className={controlClass('px-3')}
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

function dueWords(dueAt: Date, today: string, timeZone: string): string {
  const time = new Intl.DateTimeFormat('en-GB', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone,
  }).format(dueAt);
  return `due ${midSentence(shortDay(dayIn(dueAt, timeZone), today))}, ${time}`;
}

function TaskRow({
  task,
  project,
  goal,
  showDone,
  overdue,
  today,
  timeZone,
}: {
  task: Task;
  project?: string;
  goal?: string;
  showDone: boolean;
  overdue: boolean;
  today: string;
  timeZone: string;
}) {
  const [toggled, toggle, toggling] = useActionState<FormState, FormData>(
    showDone ? reopenTaskAction : completeTaskAction,
    {},
  );
  const [deleted, remove, removing] = useActionState<FormState, FormData>(deleteTaskAction, {});
  const error = [toggled, deleted].find((state) => state.tone === 'error')?.message;

  const category = TASK_CATEGORY_LABELS[task.category as keyof typeof TASK_CATEGORY_LABELS];
  // One quiet line of facts, most pressing first. Only trouble is coloured.
  const facts: { text: string; className?: string }[] = [];
  if (overdue) facts.push({ text: 'Overdue', className: 'font-medium text-negative' });
  if (!showDone && task.priority <= 2) {
    facts.push({
      text: PRIORITY_LABELS[task.priority as 1 | 2],
      className: 'font-medium text-text-primary',
    });
  }
  if (showDone) {
    // A finished task is dated by when it was finished, not by its old plan.
    if (task.completedAt) {
      facts.push({ text: `done ${shortDay(dayIn(new Date(task.completedAt), timeZone), today)}` });
    }
  } else {
    if (task.dueAt) facts.push({ text: dueWords(new Date(task.dueAt), today, timeZone) });
    if (task.scheduledFor)
      facts.push({ text: `for ${midSentence(shortDay(task.scheduledFor, today))}` });
  }
  if (task.rrule) facts.push({ text: 'repeats' });
  if (category) facts.push({ text: category });
  if (project) facts.push({ text: project });
  if (goal) facts.push({ text: `Goal: ${goal}` });

  return (
    <li className="flex items-start px-2.5 py-1.5 transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:bg-surface-overlay/40">
      <form action={toggle}>
        <input type="hidden" name="id" value={task.id} />
        <Button
          type="submit"
          variant="ghost"
          loading={toggling}
          aria-label={showDone ? 'Reopen task' : 'Mark complete'}
          title={showDone ? 'Reopen task' : 'Mark complete'}
          icon={
            <span
              aria-hidden
              className={cn(
                'flex size-5 items-center justify-center rounded-full border',
                'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
                showDone
                  ? 'border-accent bg-accent text-accent-contrast group-hover/check:bg-transparent group-hover/check:text-accent'
                  : 'border-text-muted text-transparent group-hover/check:border-accent group-hover/check:text-accent',
              )}
            >
              <Check className="size-3" strokeWidth={3} />
            </span>
          }
          className="group/check w-10 px-0 hover:bg-transparent"
        />
      </form>

      <div className="min-w-0 flex-1 px-1 py-2">
        <p
          className={cn(
            'text-sm font-medium break-words',
            showDone
              ? 'text-text-muted line-through decoration-border-strong'
              : 'text-text-primary',
          )}
        >
          {task.title}
        </p>

        {facts.length > 0 && (
          <p className="numeric mt-0.5 flex flex-wrap text-xs text-text-muted">
            {facts.map((fact, i) => (
              <span
                key={i}
                className="flex max-w-full not-last:after:mx-1.5 not-last:after:content-['·']"
              >
                <span className={cn('truncate', fact.className)}>{fact.text}</span>
              </span>
            ))}
          </p>
        )}

        {task.notes && (
          <p className="mt-1.5 max-w-prose text-xs text-pretty break-words text-text-secondary">
            {task.notes}
          </p>
        )}

        {error && (
          <p role="alert" className="mt-1.5 text-xs text-negative">
            {error}
          </p>
        )}
        {toggled.message && toggled.tone === 'success' && (
          <p role="status" className="mt-1.5 text-xs text-positive">
            {toggled.message}
          </p>
        )}
      </div>

      <form action={remove}>
        <input type="hidden" name="id" value={task.id} />
        <Button
          type="submit"
          variant="ghost"
          loading={removing}
          aria-label="Delete task"
          title="Delete task"
          icon={<Trash2 aria-hidden className="size-4" />}
          className="w-10 px-0 text-text-muted hover:bg-negative-soft hover:text-negative"
        />
      </form>
    </li>
  );
}

export function TaskList({
  tasks,
  projectName,
  goalName,
  showDone,
  renderedAt,
  today,
  timeZone,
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
  /** The user's calendar day, and the zone it was read in. */
  today: string;
  timeZone: string;
}) {
  return (
    <ul className="divide-y divide-border-subtle">
      {tasks.map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          project={task.projectId ? projectName.get(task.projectId) : undefined}
          goal={task.goalId ? goalName.get(task.goalId) : undefined}
          showDone={showDone}
          overdue={!showDone && task.dueAt !== null && new Date(task.dueAt).getTime() < renderedAt}
          today={today}
          timeZone={timeZone}
        />
      ))}
    </ul>
  );
}

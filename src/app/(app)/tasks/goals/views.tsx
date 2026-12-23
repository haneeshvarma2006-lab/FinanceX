'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { useClearingField } from '@/components/ui/use-clearing-field';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CheckboxField, Field, FormAlert, SelectField, TextareaField } from '@/components/ui/form';
import { Badge, Progress } from '@/components/ui/money';
import { cn } from '@/lib/cn';
import { shortDay } from '@/lib/dates';
import { SUPPORTED_CURRENCIES } from '@nestedflow/domain/money';
import { GOAL_KINDS } from '@/modules/productivity/validators';
import {
  createGoalAction,
  deleteGoalAction,
  recordCheckpointAction,
  type FormState,
} from './actions';

/**
 * Serialised form of GoalProgress. Server Components cannot hand a Date across
 * the boundary, so the page JSON-round-trips it and this is the shape that
 * arrives.
 */
type SerialisedProgress = {
  goal: {
    id: string;
    title: string;
    description: string | null;
    kind: string;
    status: string;
    unit: string | null;
    currency: string | null;
    startsOn: string | null;
    targetDate: string | null;
  };
  percent: number;
  currentLabel: string;
  targetLabel: string;
  daysRemaining: number | null;
  offTrack: boolean;
};

const KIND_LABELS: Record<string, string> = {
  numeric: 'Count toward a number',
  financial: 'Reach a money target',
  habit: 'Sustain a habit',
  milestone: 'Done or not done',
};

type LinkOption = { id: string; name: string; currency: string };

const SOURCE_LABELS = {
  manual: 'I will check in myself',
  account: 'The balance of a money account',
  trading: 'Profit on a trading account',
} as const;

export function AddGoalForm({
  habits,
  accounts,
  tradingAccounts,
}: {
  habits: { id: string; name: string }[];
  accounts: LinkOption[];
  tradingAccounts: LinkOption[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(createGoalAction, {});
  const titleField = useClearingField(state);
  const [kind, setKind] = useState('numeric');
  const [source, setSource] = useState<keyof typeof SOURCE_LABELS>('manual');
  const [accountId, setAccountId] = useState('');
  const [tradingAccountId, setTradingAccountId] = useState('');

  const form = useRef<HTMLFormElement>(null);

  // The form is taller than a phone, so a failed submit goes to what needs fixing.
  useEffect(() => {
    if (state.fieldErrors) form.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus();
  }, [state]);

  const isMilestone = source === 'manual' && kind === 'milestone';
  const linked =
    source === 'account'
      ? accounts.find((a) => a.id === accountId)
      : source === 'trading'
        ? tradingAccounts.find((a) => a.id === tradingAccountId)
        : undefined;

  return (
    <form
      ref={form}
      action={action}
      onSubmit={titleField.markSubmitted}
      // React resets a form after its action, which would wipe every answer when
      // one of them is wrong. On success the sheet closes and the form goes with it.
      onReset={(event) => event.preventDefault()}
      className="flex flex-col gap-4"
      noValidate
    >
      {state.message && (
        <FormAlert tone={state.tone === 'success' ? 'success' : 'error'}>{state.message}</FormAlert>
      )}

      <Field
        label="What are you aiming for?"
        name="title"
        required
        maxLength={200}
        placeholder="Build an emergency fund · Pass the prop challenge"
        value={titleField.value}
        onChange={titleField.onChange}
        error={state.fieldErrors?.title}
      />

      <SelectField
        label="Track progress from"
        name="source"
        value={source}
        onChange={(event) => setSource(event.target.value as keyof typeof SOURCE_LABELS)}
        hint={
          source === 'manual'
            ? 'You record where you are with a check-in.'
            : 'Progress updates by itself as your records change.'
        }
      >
        {(Object.keys(SOURCE_LABELS) as (keyof typeof SOURCE_LABELS)[]).map((key) => (
          <option key={key} value={key}>
            {SOURCE_LABELS[key]}
          </option>
        ))}
      </SelectField>

      {source === 'account' && (
        <SelectField
          label="Account"
          name="accountId"
          value={accountId}
          onChange={(event) => setAccountId(event.target.value)}
          error={state.fieldErrors?.accountId}
          hint={accounts.length === 0 ? 'Add an account on the Finance page first.' : undefined}
        >
          <option value="">Choose an account</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} ({a.currency})
            </option>
          ))}
        </SelectField>
      )}

      {source === 'trading' && (
        <SelectField
          label="Trading account"
          name="tradingAccountId"
          value={tradingAccountId}
          onChange={(event) => setTradingAccountId(event.target.value)}
          error={state.fieldErrors?.tradingAccountId}
          hint={
            tradingAccounts.length === 0
              ? 'Add a trading account on the Trading page first.'
              : 'Counts profit on trades closed from the start date.'
          }
        >
          <option value="">Choose a trading account</option>
          {tradingAccounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} ({a.currency})
            </option>
          ))}
        </SelectField>
      )}

      {source === 'manual' && (
        <SelectField
          label="Kind"
          name="kind"
          value={kind}
          onChange={(event) => setKind(event.target.value)}
        >
          {/* Habits left with Lifestyle; goals already following one still show. */}
          {GOAL_KINDS.filter((k) => k !== 'habit').map((k) => (
            <option key={k} value={k}>
              {KIND_LABELS[k]}
            </option>
          ))}
        </SelectField>
      )}

      {isMilestone ? (
        <input type="hidden" name="targetValue" value="1" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={
              source === 'trading'
                ? `Profit target${linked ? ` (${linked.currency})` : ''}`
                : source === 'account'
                  ? `Target balance${linked ? ` (${linked.currency})` : ''}`
                  : 'Target'
            }
            name="targetValue"
            required
            inputMode="decimal"
            error={state.fieldErrors?.targetValue}
          />

          {source === 'manual' &&
            (kind === 'financial' ? (
              <SelectField label="Currency" name="currency" error={state.fieldErrors?.currency}>
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </SelectField>
            ) : (
              <Field label="Unit" name="unit" maxLength={24} placeholder="books, km, sessions" />
            ))}
        </div>
      )}

      {source === 'manual' && kind === 'habit' && (
        <SelectField label="Which habit" name="habitId" error={state.fieldErrors?.habitId}>
          <option value="">Choose a habit</option>
          {habits.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
            </option>
          ))}
        </SelectField>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Starting"
          name="startsOn"
          type="date"
          hint="Used to tell whether you are on pace."
          error={state.fieldErrors?.startsOn}
        />
        <Field label="By" name="targetDate" type="date" error={state.fieldErrors?.targetDate} />
      </div>

      <TextareaField label="Why" name="description" rows={2} maxLength={4000} />

      <CheckboxField
        label="Create starter tasks for this goal"
        name="starterTasks"
        defaultChecked
        hint={
          source === 'trading'
            ? 'Weekly: journal review, risk management review, weekly analysis.'
            : source === 'account'
              ? 'Monthly: move money in. Weekly: review spending.'
              : 'Weekly: plan the next step.'
        }
      />

      <Button type="submit" loading={pending} className="self-start">
        Set goal
      </Button>
    </form>
  );
}

function CheckpointForm({ goal }: { goal: SerialisedProgress['goal'] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(recordCheckpointAction, {});
  const unit = goal.unit ?? goal.currency;

  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="goalId" value={goal.id} />

      {goal.kind === 'milestone' ? (
        // Done or not done: nothing to type, so checking in is one tap.
        <>
          <input type="hidden" name="value" value="1" />
          <Button type="submit" variant="secondary" loading={pending} className="sm:self-start">
            Mark as done
          </Button>
        </>
      ) : (
        <Field
          label={unit ? `Now at (${unit})` : 'Now at'}
          name="value"
          required
          inputMode="decimal"
          autoComplete="off"
          error={state.fieldErrors?.value}
          trailing={
            <Button type="submit" variant="secondary" loading={pending}>
              Record
            </Button>
          }
        />
      )}

      {state.message && (
        <p
          role="status"
          className={state.tone === 'error' ? 'text-xs text-negative' : 'text-xs text-positive'}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}

function DeleteGoalButton({ id, title }: { id: string; title: string }) {
  const [, action, pending] = useActionState<FormState, FormData>(deleteGoalAction, {});

  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <Button
        type="submit"
        variant="ghost"
        loading={pending}
        aria-label={`Delete goal: ${title}`}
        className="w-10 px-0 text-text-muted hover:bg-negative-soft hover:text-negative"
      >
        <Trash2 aria-hidden className="size-4" />
      </Button>
    </form>
  );
}

/**
 * How far along a steady pace would be today, or null without both dates.
 * Matches the sum behind `offTrack` in describeProgress.
 */
function steadyPercent({ goal, daysRemaining }: SerialisedProgress): number | null {
  if (!goal.startsOn || !goal.targetDate || daysRemaining === null) return null;
  const total = (Date.parse(goal.targetDate) - Date.parse(goal.startsOn)) / 86_400_000;
  if (total <= 0 || daysRemaining > total) return null;
  return Math.round(((total - Math.max(0, daysRemaining)) / total) * 100);
}

function timeLeft(targetDate: string | null, days: number | null, today: string): string {
  if (targetDate === null || days === null) return 'No end date';
  if (days === 0) return 'Due today';
  if (days < 0) return `Was due ${days === -1 ? 'yesterday' : shortDay(targetDate, today)}`;
  return `${days} ${days === 1 ? 'day' : 'days'} left, by ${shortDay(targetDate, today)}`;
}

export type GoalTasks = { open: { id: string; title: string }[]; done: number };

/** One goal: how far along on the left, what moves it on the right. */
export function GoalRow({
  progress,
  source,
  tasks,
  today,
}: {
  progress: SerialisedProgress;
  /** "the balance of Savings" or similar when the goal follows an account. */
  source: string | null;
  tasks: GoalTasks;
  /** Today in the user's timezone, as YYYY-MM-DD. */
  today: string;
}) {
  const { goal, percent, daysRemaining, offTrack } = progress;
  const openCount = tasks.open.length;
  const isMilestone = goal.kind === 'milestone';
  const isOverdue = daysRemaining !== null && daysRemaining < 0;
  const steady = isMilestone || isOverdue ? null : steadyPercent(progress);

  return (
    <article className="grid gap-x-10 gap-y-6 p-5 lg:grid-cols-5">
      <div className="min-w-0 lg:col-span-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base leading-6 font-semibold tracking-tight text-pretty wrap-anywhere text-text-primary">
              {goal.title}
            </h3>
            {goal.description && (
              <p className="mt-0.5 max-w-prose text-sm text-pretty wrap-anywhere text-text-secondary">
                {goal.description}
              </p>
            )}
          </div>
          <div className="-mt-2 -mr-3">
            <DeleteGoalButton id={goal.id} title={goal.title} />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p
            className={cn(
              'numeric font-display leading-none font-bold tracking-display text-text-primary',
              isMilestone ? 'text-2xl' : 'text-4xl',
            )}
          >
            {isMilestone ? 'Not done yet' : `${percent}%`}
          </p>
          {!isMilestone && (
            <p className="numeric text-sm text-text-secondary">
              <span className="whitespace-nowrap">{progress.currentLabel}</span> of{' '}
              <span className="whitespace-nowrap">{progress.targetLabel}</span>
              {goal.unit ? ` ${goal.unit}` : ''}
            </p>
          )}
        </div>

        {!isMilestone && (
          <div className="relative mt-4">
            <Progress
              value={percent}
              label={`${goal.title} progress`}
              tone={offTrack || isOverdue ? 'warning' : 'accent'}
            />
            {steady !== null && (
              <span
                aria-hidden
                className="absolute -inset-y-1 w-0.5 -translate-x-1/2 bg-text-primary"
                style={{ left: `${steady}%` }}
              />
            )}
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
          {isOverdue ? (
            <Badge tone="warning">Overdue</Badge>
          ) : offTrack ? (
            <Badge tone="warning">Behind pace</Badge>
          ) : (
            steady !== null && <Badge tone="accent">On pace</Badge>
          )}
          <p className="numeric text-text-secondary">
            {timeLeft(goal.targetDate, daysRemaining, today)}
          </p>
        </div>
        {steady !== null && (
          <p className="numeric mt-1.5 text-xs text-text-muted">
            The mark shows {steady}%, where a steady pace would be today.
          </p>
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-5 lg:col-span-2 lg:border-l lg:border-border-subtle lg:pl-10">
        {source ? (
          <p className="text-sm text-pretty text-text-secondary">Updates by itself from {source}</p>
        ) : (
          <CheckpointForm goal={goal} />
        )}

        {/* The tasks that serve this goal: how it actually gets done. */}
        {openCount + tasks.done === 0 ? (
          <p className="text-xs text-pretty text-text-muted">
            No tasks yet. On the Tasks page, pick this goal when you add one.
          </p>
        ) : (
          <div>
            <p className="flex items-baseline justify-between gap-3 text-xs text-text-muted">
              <span className="font-medium text-text-secondary">Tasks for this goal</span>
              <span className="numeric">
                {openCount} open, {tasks.done} done
              </span>
            </p>
            {openCount > 0 && (
              <ul className="mt-2 divide-y divide-border-subtle border-t border-border-subtle text-sm text-text-primary">
                {tasks.open.slice(0, 4).map((task) => (
                  <li key={task.id} className="truncate py-2">
                    {task.title}
                  </li>
                ))}
                {openCount > 4 && (
                  <li className="numeric py-2 text-xs text-text-muted">and {openCount - 4} more</li>
                )}
              </ul>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

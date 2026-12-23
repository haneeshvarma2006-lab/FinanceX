'use client';

import { useActionState, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, FormAlert, SelectField, TextareaField } from '@/components/ui/form';
import { Badge } from '@/components/ui/money';
import { useClearingField } from '@/components/ui/use-clearing-field';
import { cn } from '@/lib/cn';
import {
  DECISION_AREA_LABELS,
  DECISION_AREAS,
  VERDICT_LABELS,
  VERDICTS,
  type DecisionArea,
  type Verdict,
} from '@/modules/decisions/validators';
import {
  createDecisionAction,
  deleteDecisionAction,
  reopenDecisionAction,
  reviewDecisionAction,
  type FormState,
} from './actions';

const CONFIDENCE = {
  1: '1 — a guess',
  2: '2 — leaning',
  3: '3 — fairly sure',
  4: '4 — confident',
  5: '5 — certain',
} as const;

const VERDICT_TONE = { right: 'positive', mixed: 'warning', wrong: 'negative' } as const;

const VERDICT_SELECTED: Record<Verdict, string> = {
  right: 'border-positive/50 bg-positive-soft text-positive',
  mixed: 'border-warning/50 bg-warning-soft text-warning',
  wrong: 'border-negative/50 bg-negative-soft text-negative',
};

export function DecisionForm({ suggestedReview }: { suggestedReview: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createDecisionAction, {});
  const title = useClearingField(state);
  const reasoning = useClearingField(state);
  const expected = useClearingField(state);

  return (
    <form
      action={action}
      onSubmit={() => {
        title.markSubmitted();
        reasoning.markSubmitted();
        expected.markSubmitted();
      }}
      className="flex flex-col gap-4"
      noValidate
    >
      {state.message && (
        <FormAlert tone={state.tone === 'success' ? 'success' : 'error'}>{state.message}</FormAlert>
      )}

      <Field
        label="What did you decide?"
        name="title"
        required
        maxLength={200}
        placeholder="e.g. Move ₹20,000 a month into an index fund"
        value={title.value}
        onChange={title.onChange}
        error={state.fieldErrors?.title}
      />

      <TextareaField
        label="Why"
        name="reasoning"
        rows={3}
        maxLength={4000}
        hint="Your reasons today. Later you will judge the decision against these, not against memory."
        value={reasoning.value}
        onChange={reasoning.onChange}
        error={state.fieldErrors?.reasoning}
      />

      <TextareaField
        label="What do you expect to happen?"
        name="expected"
        rows={2}
        maxLength={2000}
        value={expected.value}
        onChange={expected.onChange}
        error={state.fieldErrors?.expected}
      />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <SelectField label="Area" name="area" defaultValue="life">
          {DECISION_AREAS.map((area) => (
            <option key={area} value={area}>
              {DECISION_AREA_LABELS[area]}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="How sure are you?"
          name="confidence"
          defaultValue=""
          error={state.fieldErrors?.confidence}
        >
          <option value="">Not saying</option>
          {Object.entries(CONFIDENCE).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <div className="max-sm:col-span-2">
          <Field
            label="Review on"
            name="reviewOn"
            type="date"
            defaultValue={suggestedReview}
            hint="When the result should be clear."
            error={state.fieldErrors?.reviewOn}
          />
        </div>
      </div>

      <Button type="submit" loading={pending} className="self-start">
        Log decision
      </Button>
    </form>
  );
}

export type DecisionView = {
  id: string;
  title: string;
  area: DecisionArea;
  reasoning: string | null;
  expected: string | null;
  confidence: number | null;
  /** Both days are worded on the server, in the user's timezone. */
  madeOn: string;
  reviewOnLabel: string | null;
  due: boolean;
  verdict: Verdict | null;
  outcome: string | null;
};

/** Long reasoning opens folded, so the list stays a list. */
const FOLD_AT = 280;

export function DecisionItem({ decision }: { decision: DecisionView }) {
  const [reviewing, setReviewing] = useState(false);
  const [open, setOpen] = useState(false);

  const texts = [
    { label: 'Why', text: decision.reasoning },
    { label: 'Expected', text: decision.expected },
    { label: 'What happened', text: decision.verdict && decision.outcome },
  ].filter((t) => t.text);
  const long = texts.some(({ text }) => text!.length > FOLD_AT || text!.split('\n').length > 5);

  const facts = [
    DECISION_AREA_LABELS[decision.area],
    `Logged ${decision.madeOn}`,
    decision.confidence && `${decision.confidence}/5 sure`,
    !decision.verdict && decision.reviewOnLabel && `Review ${decision.reviewOnLabel}`,
  ].filter(Boolean);

  return (
    // On a phone the buttons follow the text; from sm up they sit beside the title.
    <article className="grid gap-x-6 px-5 py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:px-6">
      <div className="min-w-0">
        <h3 className="max-w-prose text-base leading-snug font-semibold tracking-tight text-pretty break-words text-text-primary">
          {decision.title}
        </h3>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
          {decision.verdict && (
            <Badge tone={VERDICT_TONE[decision.verdict]}>{VERDICT_LABELS[decision.verdict]}</Badge>
          )}
          <p className="numeric text-xs text-text-muted">{facts.join(' · ')}</p>
        </div>
      </div>

      {texts.length > 0 && (
        <div className="mt-4 min-w-0 sm:col-span-2">
          <dl
            className={cn(
              'grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2',
              decision.verdict && 'lg:grid-cols-3',
            )}
          >
            {texts.map(({ label, text }) => (
              <div key={label} className="min-w-0">
                <dt className="text-xs font-medium text-text-muted">{label}</dt>
                <dd
                  className={cn(
                    'mt-1 max-w-prose leading-6 break-words whitespace-pre-wrap text-text-secondary',
                    long && !open && 'line-clamp-4',
                  )}
                >
                  {text}
                </dd>
              </div>
            ))}
          </dl>
          {long && (
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              className="mt-1 inline-flex h-10 items-center rounded-[var(--radius-control)] text-xs font-medium text-accent hover:underline sm:h-8"
            >
              {open ? 'Show less' : 'Read more'}
            </button>
          )}
        </div>
      )}

      <div className="mt-4 sm:col-start-2 sm:row-start-1 sm:mt-0">
        <DecisionActions decision={decision} onReview={() => setReviewing(true)} />
      </div>

      {reviewing && (
        <div className="min-w-0 sm:col-span-2">
          <ReviewForm decision={decision} onDone={() => setReviewing(false)} />
        </div>
      )}
    </article>
  );
}

/** Small beside a title on a wide screen, thumb-sized on a phone. */
const TAP = 'max-sm:h-10';

function DecisionActions({ decision, onReview }: { decision: DecisionView; onReview: () => void }) {
  const [reopenState, reopenAction, reopening] = useActionState<FormState, FormData>(
    reopenDecisionAction,
    {},
  );
  const [deleteState, deleteAction, deleting] = useActionState<FormState, FormData>(
    deleteDecisionAction,
    {},
  );
  const [confirming, setConfirming] = useState(false);
  const error =
    (reopenState.tone === 'error' && reopenState.message) ||
    (deleteState.tone === 'error' && deleteState.message);

  if (confirming) {
    return (
      <form action={deleteAction} className="flex items-center gap-1.5">
        <input type="hidden" name="id" value={decision.id} />
        <span className="mr-1.5 text-xs text-text-secondary max-sm:flex-1">Delete for good?</span>
        <Button type="submit" variant="danger" size="sm" loading={deleting} className={TAP}>
          Delete
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setConfirming(false)}
          className={TAP}
        >
          Keep
        </Button>
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-1 sm:items-end">
      <div className="flex items-center gap-1 max-sm:justify-between sm:-mt-1 sm:-mr-2">
        {decision.verdict ? (
          <form action={reopenAction}>
            <input type="hidden" name="id" value={decision.id} />
            <Button
              type="submit"
              variant="ghost"
              size="sm"
              loading={reopening}
              aria-label={`Reopen ${decision.title}`}
              title="Judge it again later"
              className={cn(TAP, 'text-text-muted max-sm:-ml-3.5')}
            >
              Reopen
            </Button>
          </form>
        ) : (
          <Button
            type="button"
            variant={decision.due ? 'secondary' : 'ghost'}
            size="sm"
            onClick={onReview}
            aria-label={`Review ${decision.title}`}
            className={cn(TAP, decision.due ? 'max-sm:flex-1' : 'max-sm:-ml-3.5')}
          >
            Review
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setConfirming(true)}
          aria-label={`Delete ${decision.title}`}
          title="Delete"
          className="size-10 px-0 text-text-muted hover:bg-negative-soft hover:text-negative max-sm:-mr-2 sm:size-8"
        >
          <Trash2 aria-hidden className="size-3.5" />
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-xs text-negative">
          {error}
        </p>
      )}
    </div>
  );
}

function ReviewForm({ decision, onDone }: { decision: DecisionView; onDone: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(reviewDecisionAction, {});
  const [verdict, setVerdict] = useState('');

  // Close once the review lands. The parent owns the open state, so this
  // must wait for commit — updating a parent while rendering a child is an error.
  useEffect(() => {
    if (state.tone === 'success') onDone();
  }, [state, onDone]);

  return (
    <form
      action={action}
      className="mt-5 flex flex-col gap-5 border-t border-border-subtle pt-5"
      noValidate
    >
      <input type="hidden" name="id" value={decision.id} />
      <input type="hidden" name="verdict" value={verdict} />
      {state.tone === 'error' && state.message && (
        <FormAlert tone="error">{state.message}</FormAlert>
      )}

      <fieldset>
        <legend className="mb-2.5 text-sm font-semibold text-text-primary">
          Looking back, was it the right call?
        </legend>
        <div className="grid grid-cols-3 gap-2 sm:flex">
          {VERDICTS.map((v) => {
            const selected = verdict === v;
            return (
              <button
                key={v}
                type="button"
                aria-pressed={selected}
                onClick={() => setVerdict(v)}
                className={cn(
                  'inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] border px-2 text-sm sm:px-4',
                  'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
                  selected
                    ? cn('font-medium', VERDICT_SELECTED[v])
                    : 'border-border-strong text-text-secondary hover:bg-surface-overlay hover:text-text-primary',
                )}
              >
                {VERDICT_LABELS[v]}
              </button>
            );
          })}
        </div>
        {state.fieldErrors?.verdict && !verdict && (
          <p role="alert" className="mt-1.5 text-xs text-negative">
            {state.fieldErrors.verdict}
          </p>
        )}
      </fieldset>

      <div className="max-w-3xl">
        <TextareaField
          label="What actually happened?"
          name="outcome"
          rows={3}
          maxLength={4000}
          error={state.fieldErrors?.outcome}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={pending}>
          Save review
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

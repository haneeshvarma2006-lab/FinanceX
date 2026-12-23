'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { Ellipsis, PenTool, Pencil, Pin, PinOff, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, FormAlert, TextareaField } from '@/components/ui/form';
import { useClearingField } from '@/components/ui/use-clearing-field';
import { cn } from '@/lib/cn';
import {
  NOTE_BODY_MAX,
  NOTE_MOOD_LABELS,
  NOTE_MOODS,
  type NoteMood,
} from '@/modules/notes/validators';
import { INK_LINE_GAP, INK_WIDTH, type Ink } from '@/modules/notes/ink';
import {
  createNoteAction,
  deleteNoteAction,
  loadInkAction,
  pinNoteAction,
  updateNoteAction,
  type FormState,
} from './actions';
import { InkPad } from './ink-pad';

/**
 * Every entry, and the form that writes one, share this shape on a wide
 * screen: a narrow column for the time, then the words at a readable width.
 */
const ROW = 'px-5 py-5 sm:flex sm:gap-x-6 sm:px-6';
const GUTTER = 'sm:w-28 sm:shrink-0';

/** One tap, optional, and tappable again to clear. */
function MoodPicker({ value, onChange }: { value: string; onChange: (mood: string) => void }) {
  return (
    <fieldset className="min-w-0 items-center gap-3 max-sm:w-full lg:flex">
      {/* Floated, a legend takes part in the row instead of sitting on the border. */}
      <legend className="text-xs whitespace-nowrap text-text-muted max-lg:mb-1.5 lg:float-left">
        How was it? <span className="sr-only">(optional)</span>
      </legend>
      <input type="hidden" name="mood" value={value} />
      <div className="flex divide-x divide-border-subtle rounded-[var(--radius-control)] border border-border-subtle">
        {NOTE_MOODS.map((mood) => {
          const selected = value === mood;
          return (
            <button
              key={mood}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(selected ? '' : mood)}
              className={cn(
                'inline-flex h-10 flex-1 items-center justify-center px-3 text-xs',
                'first:rounded-l-[var(--radius-control)] last:rounded-r-[var(--radius-control)]',
                'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft)',
                selected
                  ? 'bg-accent-soft font-semibold text-accent'
                  : 'text-text-secondary hover:bg-surface-overlay hover:text-text-primary',
              )}
            >
              {NOTE_MOOD_LABELS[mood]}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Ctrl/⌘ + Enter saves from inside the writing area, as in most editors. */
function submitOnModEnter(event: React.KeyboardEvent<HTMLTextAreaElement>) {
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }
}

/** A writing line without its own box, on the composer's sheet; the focus outline still marks it. */
const BARE = 'border-0 bg-transparent px-3 text-base focus:bg-transparent focus:ring-0';

/**
 * One entry, the way Apple Notes works: words, and if you like a drawing
 * under them. The words can be typed, or written with Apple Pencil straight
 * into the box — iPadOS turns the handwriting into text on the iPad itself
 * (Scribble); nothing here reads or sends it. The drawing is kept exactly as
 * drawn.
 */
export function NoteComposer() {
  const [state, action, pending] = useActionState<FormState, FormData>(createNoteAction, {});
  const title = useClearingField(state);
  const body = useClearingField(state);
  const [mood, setMood] = useState('');
  const [drawing, setDrawing] = useState(false);
  const [ink, setInk] = useState<Ink | null>(null);
  const [page, setPage] = useState(0);

  // A saved entry makes way for a fresh one. Adjusted during render rather
  // than in an effect, so no frame shows the old mood or drawing.
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state.tone === 'success') {
      setMood('');
      setInk(null);
      setDrawing(false);
      setPage((n) => n + 1);
    }
  }

  return (
    <form
      action={action}
      onSubmit={() => {
        title.markSubmitted();
        body.markSubmitted();
      }}
      className={ROW}
      noValidate
    >
      <h2
        className={cn(GUTTER, 'text-sm leading-10 font-semibold text-text-primary max-sm:sr-only')}
      >
        New entry
      </h2>

      <div className="min-w-0 flex-1">
        {state.tone !== 'success' && state.message && <FormAlert>{state.message}</FormAlert>}
        <input type="hidden" name="ink" value={ink ? JSON.stringify(ink) : ''} />

        <div className="-mx-3 flex max-w-prose flex-col gap-1 text-base [&_label]:sr-only [&_p]:px-3">
          <Field
            label="Title"
            name="title"
            placeholder="Title (optional)"
            maxLength={160}
            value={title.value}
            onChange={title.onChange}
            error={state.fieldErrors?.title}
            className={cn(BARE, 'h-10 text-lg font-semibold placeholder:font-normal')}
          />
          <TextareaField
            label="Entry"
            name="body"
            rows={4}
            required={!ink}
            maxLength={NOTE_BODY_MAX}
            placeholder="What happened today? What did you decide, and why?"
            value={body.value}
            onChange={body.onChange}
            onKeyDown={submitOnModEnter}
            error={state.fieldErrors?.body}
            className={cn(BARE, 'field-sizing-content max-h-96 min-h-22 resize-none leading-7')}
          />
          <p className="hidden text-xs text-text-muted sm:pointer-coarse:block">
            Type, or on iPad write here with Apple Pencil — iPadOS turns your handwriting into text.
          </p>
        </div>

        {drawing && (
          <div className="mt-4 max-w-3xl">
            <InkPad key={page} onChange={setInk} />
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-end gap-x-2 gap-y-3 border-t border-border-subtle pt-4">
          <MoodPicker value={mood} onChange={setMood} />
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setDrawing(!drawing);
              setInk(null);
            }}
            icon={<PenTool aria-hidden className="size-3.5" />}
            className="px-3 text-xs max-sm:-ml-3"
          >
            {drawing ? 'Remove drawing' : 'Add drawing'}
          </Button>

          <div className="ml-auto flex items-center gap-3">
            {state.tone === 'success' ? (
              <span role="status" className="text-xs text-text-secondary">
                {state.message}
              </span>
            ) : (
              <span className="text-xs text-text-muted max-lg:hidden">or Ctrl + Enter</span>
            )}
            <Button type="submit" loading={pending}>
              Save entry
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}

export type NoteView = {
  id: string;
  title: string | null;
  body: string;
  /** A handwritten page; its drawing is loaded when it scrolls into view. */
  hasInk?: boolean;
  mood: NoteMood | null;
  pinned: boolean;
  /** Already formatted in the user's timezone on the server. */
  when: string;
  edited: boolean;
};

/** Long entries open folded so a week of writing stays scannable. */
const FOLD_AT = 420;

export function NoteEntry({ note }: { note: NoteView }) {
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(false);
  const long = note.body.length > FOLD_AT || note.body.split('\n').length > 6;

  if (editing) return <NoteEditor note={note} onDone={() => setEditing(false)} />;

  return (
    <article className={cn('group flex flex-wrap items-start gap-x-3 sm:flex-nowrap', ROW)}>
      <p
        className={cn(
          'flex min-w-0 flex-1 flex-wrap gap-x-1 text-xs leading-7 text-text-muted',
          'sm:flex-none sm:flex-col sm:leading-5',
          GUTTER,
          'sm:pt-1',
        )}
      >
        <span className="numeric">{note.when}</span>
        {note.mood && (
          <span>
            <span aria-hidden className="sm:hidden">
              ·{' '}
            </span>
            <span className="font-medium text-text-secondary">{NOTE_MOOD_LABELS[note.mood]}</span>
          </span>
        )}
        {note.edited && (
          <span>
            <span aria-hidden className="sm:hidden">
              ·{' '}
            </span>
            edited
          </span>
        )}
      </p>

      <NoteActions note={note} onEdit={() => setEditing(true)} />

      <div className="min-w-0 max-sm:w-full sm:flex-1">
        {note.title && (
          <h3 className="mb-1 max-w-prose text-lg leading-7 font-semibold text-pretty break-words text-text-primary">
            {note.title}
          </h3>
        )}
        <p
          className={cn(
            'max-w-prose text-base leading-7 break-words whitespace-pre-wrap text-text-secondary',
            !note.body && 'hidden',
            long && !open && 'line-clamp-6',
          )}
        >
          {note.body}
        </p>
        {long && (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="-mb-2.5 inline-flex h-10 items-center text-sm font-medium text-accent underline-offset-4 hover:underline"
          >
            {open ? 'Show less' : 'Read more'}
          </button>
        )}
        {note.hasInk && <InkPage id={note.id} label={note.title ?? 'Drawing'} />}
      </div>
    </article>
  );
}

/**
 * A stored handwritten page, drawn as vectors in the theme's ink. The
 * drawing is fetched when the page is about to scroll into view, so a long
 * diary does not download every page at once.
 */
function InkPage({ id, label }: { id: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState<{ path: string; height: number } | null | 'missing'>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let cancelled = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        void loadInkAction(id).then((result) => {
          if (!cancelled) setPage(result ?? 'missing');
        });
      },
      { rootMargin: '400px 0px' },
    );
    observer.observe(el);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [id]);

  const height = page && page !== 'missing' ? page.height + INK_LINE_GAP : 0;

  return (
    <div
      ref={ref}
      className="mt-3 max-w-3xl overflow-hidden rounded-[var(--radius-control)] border border-border-subtle"
    >
      {page === null ? (
        <div className="h-40 animate-pulse" aria-label="Loading the page" />
      ) : page === 'missing' ? (
        <p className="px-4 py-6 text-sm text-text-muted">This page could not be loaded.</p>
      ) : (
        <svg
          role="img"
          aria-label={label}
          viewBox={`0 0 ${INK_WIDTH} ${height}`}
          className="block h-auto w-full text-text-primary"
        >
          {Array.from({ length: Math.floor(height / INK_LINE_GAP) }, (_, i) => (
            <line
              key={i}
              x1={0}
              x2={INK_WIDTH}
              y1={(i + 1) * INK_LINE_GAP}
              y2={(i + 1) * INK_LINE_GAP}
              className="stroke-border-subtle"
              strokeWidth={1.5}
            />
          ))}
          <path d={page.path} fill="currentColor" />
        </svg>
      )}
    </div>
  );
}

const ACTION = 'size-10 px-0 text-text-muted hover:text-text-primary [@media(hover:hover)]:size-8';

/**
 * Pin, edit and delete stay out of the reading: with a mouse they appear on
 * the entry under the pointer or the keyboard, and by touch behind one button.
 */
function NoteActions({ note, onEdit }: { note: NoteView; onEdit: () => void }) {
  const [pinState, pinAction, pinning] = useActionState<FormState, FormData>(pinNoteAction, {});
  const [deleteState, deleteAction, deleting] = useActionState<FormState, FormData>(
    deleteNoteAction,
    {},
  );
  const [confirming, setConfirming] = useState(false);
  const [open, setOpen] = useState(false);
  const label = note.title ?? 'this entry';
  const error =
    (pinState.tone === 'error' && pinState.message) ||
    (deleteState.tone === 'error' && deleteState.message);

  if (confirming) {
    return (
      <form
        action={deleteAction}
        className="flex shrink-0 items-center gap-1.5 sm:order-last sm:-my-1.5"
      >
        <input type="hidden" name="id" value={note.id} />
        <span className="text-xs text-text-secondary max-sm:sr-only">Delete for good?</span>
        <Button type="submit" variant="danger" loading={deleting}>
          Delete
        </Button>
        <Button
          type="button"
          variant="ghost"
          // The button that opened this is gone; the safe answer takes its focus.
          autoFocus
          onClick={() => setConfirming(false)}
        >
          Keep
        </Button>
      </form>
    );
  }

  const hidden = open ? undefined : '[@media(hover:none)]:hidden';

  return (
    <div className="flex shrink-0 flex-col items-end gap-1 sm:order-last">
      <div
        className={cn(
          '-my-1.5 -mr-2.5 flex items-center [@media(hover:hover)]:-my-0.5',
          'transition-opacity duration-[var(--duration-fast)]',
          '[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-within:opacity-100',
        )}
      >
        <Button
          type="button"
          variant="ghost"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label={`Actions for ${label}`}
          className={cn(ACTION, 'order-last [@media(hover:hover)]:hidden')}
        >
          <Ellipsis aria-hidden className="size-4" />
        </Button>
        <form action={pinAction} className={hidden}>
          <input type="hidden" name="id" value={note.id} />
          <input type="hidden" name="pinned" value={String(!note.pinned)} />
          <Button
            type="submit"
            variant="ghost"
            loading={pinning}
            aria-label={note.pinned ? `Unpin ${label}` : `Pin ${label}`}
            title={note.pinned ? 'Unpin' : 'Pin to top'}
            className={ACTION}
          >
            {!pinning &&
              (note.pinned ? (
                <PinOff aria-hidden className="size-4" />
              ) : (
                <Pin aria-hidden className="size-4" />
              ))}
          </Button>
        </form>
        <Button
          type="button"
          variant="ghost"
          onClick={onEdit}
          aria-label={`Edit ${label}`}
          title="Edit"
          className={cn(ACTION, hidden)}
        >
          <Pencil aria-hidden className="size-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => setConfirming(true)}
          aria-label={`Delete ${label}`}
          title="Delete"
          className={cn(ACTION, 'hover:bg-negative-soft hover:text-negative', hidden)}
        >
          <Trash2 aria-hidden className="size-4" />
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

function NoteEditor({ note, onDone }: { note: NoteView; onDone: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateNoteAction, {});
  const [mood, setMood] = useState<string>(note.mood ?? '');

  useEffect(() => {
    if (state.tone === 'success') onDone();
  }, [state, onDone]);

  return (
    <form action={action} className={ROW} noValidate>
      <p className={cn(GUTTER, 'numeric text-xs leading-5 text-text-muted max-sm:mb-3')}>
        {note.when}
      </p>
      <div className="flex max-w-prose min-w-0 flex-1 flex-col gap-4 text-base">
        <input type="hidden" name="id" value={note.id} />
        {state.tone === 'error' && state.message && (
          <FormAlert tone="error">{state.message}</FormAlert>
        )}

        <Field
          label="Title"
          name="title"
          placeholder="Optional"
          maxLength={160}
          defaultValue={note.title ?? ''}
          error={state.fieldErrors?.title}
          className="text-base font-semibold"
        />
        <TextareaField
          // Editing picks up where the entry ends, with the caret after the last word.
          autoFocus
          onFocus={(event) => {
            const end = event.currentTarget.value.length;
            event.currentTarget.setSelectionRange(end, end);
          }}
          label="Entry"
          name="body"
          rows={8}
          required={!note.hasInk}
          hint={note.hasInk ? 'Optional: this entry has a drawing.' : undefined}
          maxLength={NOTE_BODY_MAX}
          defaultValue={note.body}
          onKeyDown={submitOnModEnter}
          error={state.fieldErrors?.body}
          className="field-sizing-content max-h-96 min-h-36 text-base leading-7"
        />
        <MoodPicker value={mood} onChange={setMood} />

        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={pending}>
            Save changes
          </Button>
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </div>
    </form>
  );
}

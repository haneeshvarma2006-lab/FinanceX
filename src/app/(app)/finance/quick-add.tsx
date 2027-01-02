'use client';

import { useActionState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { deleteTransaction, quickAdd, type QuickState } from './actions';

/** "chai 20", and it is saved. */
export function QuickAdd() {
  const [state, action, pending] = useActionState<QuickState, FormData>(quickAdd, {});
  const [undone, undo, undoing] = useActionState<QuickState, FormData>(
    async (_prev, formData) => ({
      ...(await deleteTransaction({}, formData)),
      id: String(formData.get('id')),
    }),
    {},
  );
  const gone = undone.tone === 'success' && undone.id === state.id;

  return (
    <div className="flex flex-col gap-2">
      <form
        action={action}
        // React empties a form after every action, a failed one included.
        onReset={(event) => event.preventDefault()}
        className="flex gap-2"
      >
        <input
          // A saved payment leaves the box empty; a mistake stays to be fixed.
          key={state.id}
          name="text"
          aria-label="Add a payment in a few words"
          placeholder="Type it: chai 20"
          required
          maxLength={260}
          autoComplete="off"
          className="h-12 min-w-0 flex-1 rounded-[var(--radius-control)] border border-border-strong bg-surface-raised px-4 text-base text-text-primary placeholder:text-text-muted focus-visible:border-accent"
        />
        <Button type="submit" loading={pending} className="h-12">
          <Plus aria-hidden className="size-4" />
          Add
        </Button>
      </form>
      {state.message && (
        <div className="flex min-h-10 items-center gap-3 text-sm">
          <p
            role={state.tone === 'error' ? 'alert' : 'status'}
            className={cn(state.tone === 'error' ? 'text-negative' : 'text-text-secondary')}
          >
            {gone ? 'Taken back.' : state.message}
          </p>
          {state.id && !gone && (
            <form action={undo}>
              <input type="hidden" name="id" value={state.id} />
              <Button type="submit" variant="ghost" size="sm" loading={undoing}>
                Undo
              </Button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

'use client';

import { useActionState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { adoptRuleAction, type FormState } from './actions';

/**
 * The review's one tap: turn the suggestion into a rule that watches for it.
 * Drawn for the solid block it sits on, so everything here is slab ink.
 */
export function AdoptRule({ template, label }: { template: string; label: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(adoptRuleAction, {});

  if (state.tone === 'success') {
    return (
      <p role="status" className="inline-flex items-center gap-2 text-sm font-medium">
        <Check aria-hidden className="size-4" />
        {state.message}
      </p>
    );
  }

  return (
    <form action={action} className="flex shrink-0 flex-col items-start gap-2">
      <input type="hidden" name="template" value={template} />
      <Button
        type="submit"
        loading={pending}
        // A long label wraps on a phone instead of running off the block.
        className="h-auto min-h-10 shrink bg-slab-ink py-2 text-left whitespace-normal text-slab hover:bg-slab-ink/90 focus-visible:outline-slab-ink"
      >
        {label}
      </Button>
      {state.tone === 'error' && (
        <p role="alert" className="text-sm font-medium">
          {state.message}
        </p>
      )}
    </form>
  );
}

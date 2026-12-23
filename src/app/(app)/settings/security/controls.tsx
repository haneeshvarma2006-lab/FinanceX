'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { revokeOtherSessions, revokeSession, unlinkProvider, type ActionState } from '../actions';

export function RevokeSessionButton({ sessionId }: { sessionId: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(revokeSession, {});

  return (
    <form action={action} className="flex shrink-0 flex-wrap items-center gap-2">
      <input type="hidden" name="sessionId" value={sessionId} />
      <Button type="submit" variant="secondary" size="sm" className="max-sm:h-10" loading={pending}>
        Sign out
      </Button>
      {state.message && (
        <span role="status" className="text-xs text-text-muted">
          {state.message}
        </span>
      )}
    </form>
  );
}

export function RevokeOthersButton() {
  const [state, action, pending] = useActionState<ActionState, FormData>(
    async () => revokeOtherSessions(),
    {},
  );

  return (
    <form action={action} className="flex shrink-0 flex-wrap items-center gap-2">
      <Button type="submit" variant="secondary" loading={pending}>
        Sign out everywhere else
      </Button>
      {state.message && (
        <span role="status" className="text-xs text-text-muted">
          {state.message}
        </span>
      )}
    </form>
  );
}

export function UnlinkButton({ accountId, disabled }: { accountId: string; disabled: boolean }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(unlinkProvider, {});

  return (
    <form action={action} className="flex shrink-0 flex-wrap items-center gap-2">
      <input type="hidden" name="accountId" value={accountId} />
      <Button
        type="submit"
        variant="secondary"
        size="sm"
        className="max-sm:h-10"
        loading={pending}
        disabled={disabled}
      >
        Disconnect
      </Button>
      {state.message && (
        <span
          role="status"
          className={state.tone === 'error' ? 'text-xs text-negative' : 'text-xs text-text-muted'}
        >
          {state.message}
        </span>
      )}
    </form>
  );
}

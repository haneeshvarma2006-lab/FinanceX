'use client';

import { useActionState, useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { controlClass, FormAlert } from '@/components/ui/form';
import { turnOffCapture, turnOnCapture, type CaptureState } from '../actions';

export function CaptureAccount({
  id,
  name,
  on,
  inApp,
  status,
}: {
  id: string;
  name: string;
  on: boolean;
  /** Inside the Android app, which takes the address itself. */
  inApp: boolean;
  status: string;
}) {
  const [state, action, pending] = useActionState<CaptureState, FormData>(turnOnCapture, {});
  const [copied, setCopied] = useState('');
  const address = on ? state.address : undefined;

  useEffect(() => {
    if (inApp && address) {
      window.location.href = `nestedflow://auto?address=${encodeURIComponent(address)}`;
    }
  }, [inApp, address]);

  return (
    <li className="flex flex-col gap-4 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-text-primary">{name}</p>
          <p className="text-xs text-text-muted">{status}</p>
        </div>
        <div className="flex gap-2">
          <form action={action}>
            <input type="hidden" name="accountId" value={id} />
            <Button
              type="submit"
              size="sm"
              variant={on ? 'secondary' : 'primary'}
              loading={pending}
            >
              {!on ? 'Turn on' : inApp ? 'Use this phone' : 'New address'}
              <span className="sr-only"> for {name}</span>
            </Button>
          </form>
          {on && (
            <form action={turnOffCapture}>
              <input type="hidden" name="accountId" value={id} />
              <Button type="submit" size="sm" variant="ghost">
                Turn off<span className="sr-only"> for {name}</span>
              </Button>
            </form>
          )}
        </div>
      </div>

      {state.error && <FormAlert>{state.error}</FormAlert>}
      {address && !inApp && (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <input
              readOnly
              aria-label={`Address for ${name}`}
              value={address}
              onFocus={(e) => e.target.select()}
              className={controlClass('min-w-0 flex-1 font-mono text-xs')}
            />
            <Button
              type="button"
              variant="secondary"
              icon={
                copied === address ? (
                  <Check aria-hidden className="size-4" />
                ) : (
                  <Copy aria-hidden className="size-4" />
                )
              }
              onClick={() =>
                // Refused by the browser: the field is there to copy by hand.
                navigator.clipboard.writeText(address).then(
                  () => setCopied(address),
                  () => undefined,
                )
              }
            >
              {copied === address ? 'Copied' : 'Copy'}
            </Button>
          </div>
          <p className="text-xs text-pretty text-text-muted">
            Copy it now: it is shown only once. Keep it private. If you lose it, tap New address.
          </p>
        </div>
      )}
    </li>
  );
}

'use client';

import { useState, useTransition } from 'react';
import { Check, Copy as CopyIcon } from 'lucide-react';
import { celebrate } from '@/components/confetti';
import { Button } from '@/components/ui/button';
import { sayPaidAction } from './actions';

export function Copy({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
      }}
    >
      <CopyIcon aria-hidden className="size-3.5" />
      <span role="status">{copied ? 'Copied' : 'Copy UPI ID'}</span>
    </Button>
  );
}

export function SayPaid({ token, said, from }: { token: string; said: boolean; from: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  if (said) {
    return (
      <p role="status" className="flex items-center gap-2 text-sm font-medium text-text-primary">
        <Check aria-hidden className="size-4 text-positive" />
        {from} has been told that you paid.
      </p>
    );
  }
  return (
    <>
      <Button
        size="lg"
        fullWidth
        loading={pending}
        onClick={() =>
          start(async () => {
            const problem = await sayPaidAction(token);
            setError(problem);
            if (!problem) celebrate();
          })
        }
      >
        I have paid
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-negative">
          {error}
        </p>
      )}
    </>
  );
}

'use client';

import { useEffect, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { useRouter } from 'next/navigation';
import { Timer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { controlClass } from '@/components/ui/form';
import { startFocusAction, stopFocusAction } from './actions';

function Submit({ label, variant }: { label: string; variant?: 'secondary' }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="sm" variant={variant} loading={pending}>
      {label}
    </Button>
  );
}

/** "24:59" from milliseconds left, rounded up so it reads 0:00 only when done. */
function clock(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * Start, watch and stop a focus block. The block lives on the server, so a
 * reload or another device shows the same one. `renderedAt` is the server's
 * clock, so the first render matches the server's; a new block remounts this
 * (keyed by its id) and so starts from the fresh render, not a stale one.
 */
export function FocusTimer({
  running,
  minutesToday,
  renderedAt,
  lengths,
}: {
  running: { id: string; endsAt: number } | null;
  minutesToday: number;
  renderedAt: number;
  lengths: readonly number[];
}) {
  const router = useRouter();
  const [now, setNow] = useState(renderedAt);
  const checked = useRef(false);
  const left = running ? Math.max(0, running.endsAt - now) : 0;
  const done = running !== null && left === 0;

  useEffect(() => {
    if (!running) return;
    // Count on the server's clock, which ends the block: this device's can be
    // minutes out. The page's trip here only makes the count end a little late.
    const skew = renderedAt - Date.now();
    // Back shows the router's copy of this page from before you left; read it
    // afresh once, or the count would rewind to then.
    if (!checked.current && skew < -5_000) router.refresh();
    checked.current = true;
    const timer = setInterval(() => setNow(Date.now() + skew), 1000);
    return () => clearInterval(timer);
  }, [running, renderedAt, router]);

  // Time up: read the page again, so the block shows as finished and counted.
  useEffect(() => {
    if (done) router.refresh();
  }, [done, router]);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2 text-sm text-text-secondary">
        <Timer aria-hidden className="size-4 shrink-0 text-tasks" />
        <span>
          {minutesToday > 0 ? `${minutesToday} min focused today` : 'No focus time yet today'}
        </span>
      </div>

      {running ? (
        <form action={stopFocusAction} className="flex items-center gap-3">
          <input type="hidden" name="id" value={running.id} />
          <span
            role="timer"
            aria-label="Focus time left"
            className="numeric text-lg font-semibold text-text-primary tabular-nums"
          >
            {clock(left)}
          </span>
          <Submit label="Stop" variant="secondary" />
        </form>
      ) : (
        <form action={startFocusAction} className="flex items-center gap-2">
          <label htmlFor="focus-minutes" className="sr-only">
            Focus length
          </label>
          <select
            id="focus-minutes"
            name="minutes"
            defaultValue={25}
            className={controlClass('w-auto')}
          >
            {lengths.map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes} min
              </option>
            ))}
          </select>
          <Submit label="Start focus" />
        </form>
      )}
    </div>
  );
}

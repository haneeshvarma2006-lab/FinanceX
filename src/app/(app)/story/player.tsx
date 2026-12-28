'use client';

import { useEffect, useRef, useState, type MouseEvent } from 'react';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { Share2, X } from 'lucide-react';
import { STORY_PAINT, type Slide } from '@nestedflow/domain/finance';
import { celebrate } from '@/components/confetti';
import { cn } from '@/lib/cn';

const PILL =
  'inline-flex h-11 items-center gap-2 rounded-[var(--radius-control)] px-5 text-sm font-semibold';

/**
 * The month told over the whole screen. Each part moves on by itself after a
 * few seconds unless it is held or less motion is asked for; a tap on the
 * right goes on, on the left goes back.
 */
export function Player({
  slides,
  share,
  before,
}: {
  slides: Slide[];
  share: string;
  before: { href: string; label: string };
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);
  const [copied, setCopied] = useState(false);
  const last = at === slides.length - 1;
  const slide = slides[at]!;
  const pressed = useRef(0);
  const go = (by: number) => setAt((n) => Math.min(slides.length - 1, Math.max(0, n + by)));

  /** Letting go after a hold, to read, is not a tap. A key has no pointer, so it always turns. */
  const turn = (e: MouseEvent, by: number) => {
    if (e.detail === 0 || e.timeStamp - pressed.current < 400) go(by);
  };

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  useEffect(() => {
    if (last) celebrate();
  }, [last]);

  return (
    <dialog
      ref={dialog}
      aria-label="Your month as a story"
      onClose={() => router.push('/today')}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(1);
        if (e.key === 'ArrowLeft') go(-1);
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none text-slab-ink transition-colors duration-[var(--duration-base)] focus:outline-none"
      style={{ backgroundColor: STORY_PAINT[slide.key] }}
    >
      <div
        className="relative mx-auto flex h-full max-w-xl flex-col px-6 pt-5 pb-10"
        onPointerDown={(e) => {
          pressed.current = e.timeStamp;
          setHeld(true);
        }}
        onPointerUp={() => setHeld(false)}
        onPointerCancel={() => setHeld(false)}
        onPointerLeave={() => setHeld(false)}
      >
        <div className="flex gap-1.5" aria-hidden>
          {slides.map(({ key }, i) => (
            <span key={key} className="h-1 flex-1 overflow-hidden rounded-full bg-slab-ink/30">
              {i <= at && (
                <span
                  className={cn(
                    'block h-full rounded-full bg-slab-ink',
                    i === at && !last && 'story-fill',
                  )}
                  style={{ animationPlayState: held ? 'paused' : 'running' }}
                  onAnimationEnd={() => i === at && go(1)}
                />
              )}
            </span>
          ))}
        </div>
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          className="relative z-10 mt-3 inline-flex size-11 items-center justify-center self-end rounded-full hover:bg-slab-ink/12"
        >
          <X aria-hidden className="size-5" />
          <span className="sr-only">Close</span>
        </button>

        {/* Under the words and the buttons, so those still work. */}
        <button
          type="button"
          aria-label="Back"
          onClick={(e) => turn(e, -1)}
          className="absolute top-20 bottom-0 left-0 w-1/3"
        />
        <button
          type="button"
          aria-label="Next"
          onClick={(e) => turn(e, 1)}
          className="absolute top-20 right-0 bottom-0 w-2/3"
        />

        <div
          key={at}
          role="status"
          className="cascade pointer-events-none relative flex flex-1 flex-col justify-center"
        >
          <div className="flex flex-col gap-4">
            <p className="text-xl font-medium opacity-90">{slide.small}</p>
            <p className="font-display text-6xl leading-none font-bold tracking-display text-balance wrap-anywhere sm:text-8xl">
              {slide.big}
            </p>
            <p className="text-xl text-pretty opacity-90">{slide.after}</p>
          </div>
        </div>

        {last && (
          <div className="relative flex flex-wrap items-center gap-3">
            <button
              type="button"
              className={cn(PILL, 'bg-slab-ink text-slab')}
              onClick={async () => {
                if (navigator.share) await navigator.share({ text: share }).catch(() => {});
                else {
                  await navigator.clipboard.writeText(share);
                  setCopied(true);
                }
              }}
            >
              <Share2 aria-hidden className="size-4" />
              {copied ? 'Copied' : 'Share it'}
            </button>
            <button
              type="button"
              className={cn(PILL, 'border border-slab-ink/50')}
              onClick={() => router.push(before.href as Route)}
            >
              {before.label}
            </button>
            <p className="w-full text-sm opacity-85">
              What you share has no amounts of money in it.
            </p>
          </div>
        )}
      </div>
    </dialog>
  );
}

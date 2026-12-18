'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  animate,
  AnimatePresence,
  MotionConfig,
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useSpring,
  type Transition,
} from 'framer-motion';
import { cn } from '@/lib/cn';
import type { Tone } from './charts';

/**
 * Motion for the landing page, kept deliberately quiet: things arrive once —
 * a short rise and fade — and then hold still. Nothing tilts toward the
 * pointer and nothing loops except the one notification slot beside the hero
 * dashboard, which carries meaning. Everything honours the operating
 * system's reduced-motion setting through `MotionConfig`.
 */

const EASE: Transition['ease'] = [0.22, 1, 0.36, 1];

export function MotionRoot({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

export function FadeUp({
  children,
  delay = 0,
  className,
  onMount = false,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  /** Animate on load rather than on scroll — for content already in view. */
  onMount?: boolean;
}) {
  const reveal = { opacity: 1, y: 0 };
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 14 }}
      {...(onMount
        ? { animate: reveal }
        : { whileInView: reveal, viewport: { once: true, margin: '0px 0px -80px 0px' } })}
      transition={{ duration: 0.6, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

/** A Signal hairline across the top of the window that fills as you read. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 220, damping: 40, restDelta: 0.001 });
  return (
    <motion.div
      aria-hidden
      style={{ scaleX }}
      className="fixed inset-x-0 top-0 z-70 h-px origin-left bg-brand-signal"
    />
  );
}

/** A hairline of the domain's colour along a card's top edge. */
const EDGE: Record<Tone, string> = {
  tasks: 'via-brand-tasks',
  finance: 'via-brand-finance',
  trading: 'via-brand-trading',
};

/**
 * A landing card: a solid surface with a crisp border, the same object the
 * app is built from. It marks itself `data-inview` once it scrolls into view
 * so the charts inside can play their entrance in plain CSS. An optional
 * `edge` names the domain it belongs to with a lit top hairline — colour in a
 * small dose, never a tinted background.
 */
export function Surface({
  children,
  className,
  edge,
}: {
  children: ReactNode;
  className?: string;
  edge?: Tone;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '0px 0px -40px 0px' });

  return (
    <div
      ref={ref}
      data-inview={inView ? 'true' : 'false'}
      className={cn(
        'relative overflow-hidden rounded-[var(--radius-card)] border border-brand-line bg-brand-card',
        'shadow-[var(--shadow-raised),var(--shadow-edge)]',
        'transition-[border-color] duration-[var(--duration-base)] ease-(--ease-out-soft)',
        className,
      )}
    >
      {edge && (
        <span
          aria-hidden
          className={cn(
            'absolute inset-x-8 top-0 h-px bg-linear-to-r from-transparent to-transparent opacity-80',
            EDGE[edge],
          )}
        />
      )}
      {children}
    </div>
  );
}

/**
 * A number that counts up the first time it scrolls into view.
 *
 * The final value is what renders on the server, so the page is correct with
 * JavaScript off and for anything that reads the HTML. The count only happens
 * for people who will actually see it move.
 */
export function Counter({
  value,
  format,
  className,
}: {
  value: number;
  format: 'inr' | 'percent' | 'signedPercent' | 'decimal';
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '0px 0px -60px 0px' });
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);

  useEffect(() => {
    if (!inView || reduced) return;
    const controls = animate(0, value, {
      duration: 1.4,
      ease: EASE,
      onUpdate: setShown,
    });
    return () => controls.stop();
  }, [inView, reduced, value]);

  return (
    <span ref={ref} className={cn('font-figures tabular-nums', className)}>
      {FORMAT[format](shown)}
    </span>
  );
}

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const FORMAT = {
  inr: (n: number) => inr.format(Math.round(n)),
  percent: (n: number) => `${Math.round(n)}%`,
  signedPercent: (n: number) => `+${n.toFixed(1)}%`,
  decimal: (n: number) => n.toFixed(2),
} as const;

/* ------------------------------------------------------------------ words */

type Word = { text: string; className?: string };

/**
 * A headline that arrives word by word: each word rises a beat after the
 * last, then holds. Lines are kept as blocks so the break is always where it
 * was designed to be; screen readers get the words as ordinary text.
 */
export function WordReveal({
  lines,
  delay = 0,
  onMount = true,
}: {
  lines: readonly (readonly Word[])[];
  delay?: number;
  onMount?: boolean;
}) {
  let n = 0;
  const hidden = { opacity: 0, y: '0.3em' };
  const shown = { opacity: 1, y: '0em' };
  return (
    <>
      {lines.map((line, l) => (
        <span key={l} className="block">
          {line.map((word, w) => {
            const i = n++;
            return (
              <span key={w}>
                <motion.span
                  className={cn('inline-block', word.className)}
                  initial={hidden}
                  {...(onMount
                    ? { animate: shown }
                    : {
                        whileInView: shown,
                        viewport: { once: true, margin: '0px 0px -60px 0px' },
                      })}
                  transition={{ duration: 0.8, ease: EASE, delay: delay + i * 0.06 }}
                >
                  {word.text}
                </motion.span>
                {w < line.length - 1 ? ' ' : null}
              </span>
            );
          })}
        </span>
      ))}
    </>
  );
}

/* ----------------------------------------------------------------- in view */

/**
 * Marks a region `data-inview="true"` once it scrolls into view, so plain CSS
 * can play its entrance — charts drawing, bars rising, meters filling —
 * without each chart becoming a client component.
 */
export function InView({
  children,
  className,
  as: Tag = 'div',
  'aria-label': ariaLabel,
}: {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'figure';
  'aria-label'?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '0px 0px -40px 0px' });
  return (
    <Tag
      ref={ref}
      data-inview={inView ? 'true' : 'false'}
      aria-label={ariaLabel}
      className={className}
    >
      {children}
    </Tag>
  );
}

/* ------------------------------------------------------------ event stream */

export type StreamEvent = {
  key: string;
  icon: ReactNode;
  chip: string;
  title: string;
  body: string;
};

/**
 * One notification slot beside the hero dashboard that cycles, unhurried,
 * through the events the product raises — like watching the system work.
 * With reduced motion it holds the first event and never cycles.
 */
export function EventStream({
  events,
  className,
  interval = 4200,
}: {
  events: readonly StreamEvent[];
  className?: string;
  interval?: number;
}) {
  const [index, setIndex] = useState(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced || events.length < 2) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % events.length), interval);
    return () => window.clearInterval(id);
  }, [reduced, events.length, interval]);

  const event = events[index]!;

  return (
    <div className={className}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={event.key}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.35, ease: EASE }}
          className="flex items-center gap-3 rounded-2xl border border-brand-line bg-brand-card py-2.5 pr-4 pl-2.5 shadow-[var(--shadow-overlay),var(--shadow-edge)]"
        >
          <span
            className={cn(
              'relative inline-flex size-8 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset',
              event.chip,
            )}
          >
            {event.icon}
          </span>
          <span>
            <span className="block text-xs font-semibold text-brand-ink">{event.title}</span>
            <span className="block text-2xs whitespace-nowrap text-brand-ink-muted">
              {event.body}
            </span>
          </span>
          <span aria-hidden className="ml-1 size-1.5 shrink-0 rounded-full bg-brand-signal" />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

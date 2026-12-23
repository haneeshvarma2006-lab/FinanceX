'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { animate, MotionConfig, useInView, useReducedMotion, type Transition } from 'framer-motion';
import { cn } from '@/lib/cn';

/**
 * Motion for the landing page: charts draw and figures count once, when they
 * scroll into view. Text never waits for an animation, so the page reads the
 * same to a search engine, a slow phone and someone with JavaScript off.
 */

const EASE: Transition['ease'] = [0.22, 1, 0.36, 1];

export function MotionRoot({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

/**
 * A landing card: a solid surface with a crisp border. It marks itself
 * `data-inview` once it scrolls into view so the charts inside can play their
 * entrance in plain CSS.
 */
export function Surface({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <InView
      className={cn(
        'overflow-hidden rounded-[var(--radius-card)] border border-brand-line bg-brand-card',
        className,
      )}
    >
      {children}
    </InView>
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

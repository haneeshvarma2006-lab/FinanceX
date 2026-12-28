'use client';

import { useState, type PointerEvent } from 'react';
import Link from 'next/link';
import { MotionConfig, motion } from 'framer-motion';
import { sliceAt, type Look } from '@nestedflow/domain/finance';
import { cn } from '@/lib/cn';
import { BrandTile, shade } from './brand-tile';

export type WheelPart = {
  id: string;
  name: string;
  amount: string;
  from: number;
  share: number;
  look: Look;
  /** Its payments, where the ledger can show exactly those. */
  href?: string;
};
type View = { id: string; label: string; parts: WheelPart[] };

const R = 40;
const WIDTH = 13;
const ROUND = 2 * Math.PI * R;

/** Spending as a ring of colours. Point at a part, or press its name, to read it. */
export function SpendingWheel({ views, total }: { views: View[]; total: string }) {
  const [viewId, setView] = useState(views[0]!.id);
  const [pressed, setPressed] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const { parts } = views.find((v) => v.id === viewId) ?? views[0]!;
  const part = parts.find((p) => p.id === (over ?? pressed));

  const under = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const dx = (e.clientX - box.left) / box.width - 0.5;
    const dy = (e.clientY - box.top) / box.height - 0.5;
    const away = Math.hypot(dx, dy) * 100;
    return away > R - WIDTH && away < 50 ? (sliceAt(parts, dx, dy)?.id ?? null) : null;
  };
  const press = (id: string | null) => setPressed(id === pressed ? null : id);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex flex-col gap-6 px-5 pt-2 pb-6 md:flex-row md:items-center md:gap-10">
        <div className="relative mx-auto aspect-square w-full max-w-72 shrink-0">
          <motion.svg
            key={viewId}
            aria-hidden
            viewBox="0 0 100 100"
            className="size-full cursor-pointer touch-pan-y"
            initial={{ rotate: -120, scale: 0.8 }}
            animate={{ rotate: 0, scale: 1 }}
            transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
            onPointerMove={(e) => e.pointerType === 'mouse' && setOver(under(e))}
            onPointerLeave={() => setOver(null)}
            onPointerUp={(e) => press(under(e))}
          >
            {parts.map((p) => (
              <circle
                key={p.id}
                cx={50}
                cy={50}
                r={R}
                fill="none"
                stroke={p.look.light.fill}
                strokeDasharray={`${parts.length === 1 ? ROUND : Math.max(p.share * ROUND - 1, 0.5)} ${ROUND}`}
                strokeDashoffset={-p.from * ROUND}
                transform="rotate(-90 50 50)"
                className="transition-[stroke-width,opacity] duration-[var(--duration-fast)] ease-(--ease-out-soft)"
                style={{
                  stroke: shade(p.look, 'fill'),
                  strokeWidth: p === part ? WIDTH + 4 : WIDTH,
                  opacity: part && p !== part ? 0.35 : 1,
                }}
              />
            ))}
          </motion.svg>
          <div
            aria-live="polite"
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-16 text-center"
          >
            <p
              className="line-clamp-2 text-sm font-semibold text-text-primary"
              style={part && { color: shade(part.look, 'word') }}
            >
              {part?.name ?? 'All of it'}
            </p>
            <p className="numeric text-xl font-bold tracking-tight whitespace-nowrap text-text-primary">
              {part?.amount ?? total}
            </p>
            {part && (
              <p className="numeric text-xs text-text-muted">
                {Math.round(part.share * 100)}% of the month
              </p>
            )}
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div role="group" aria-label="How closely to look" className="flex gap-2">
            {views.map((v) => (
              <button
                key={v.id}
                type="button"
                aria-pressed={v.id === viewId}
                onClick={() => {
                  setView(v.id);
                  setPressed(null);
                }}
                className={cn(
                  'h-10 rounded-full px-4 text-sm font-semibold transition-colors duration-[var(--duration-fast)]',
                  v.id === viewId
                    ? 'bg-accent text-accent-contrast'
                    : 'bg-surface-overlay text-text-secondary hover:text-text-primary',
                )}
              >
                {v.label}
              </button>
            ))}
          </div>
          <ul className="flex flex-col">
            {parts.map((p) => (
              <li
                key={p.id}
                className={cn(
                  'flex items-center gap-2 border-b border-border-subtle transition-opacity duration-[var(--duration-fast)] last:border-b-0',
                  part && p !== part && 'opacity-50',
                )}
              >
                <button
                  type="button"
                  aria-pressed={p.id === pressed}
                  onClick={() => press(p.id)}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && setOver(p.id)}
                  onPointerLeave={() => setOver(null)}
                  className="flex min-h-12 min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <BrandTile name={p.name} look={p.look} />
                  <span
                    className="min-w-0 flex-1 truncate text-sm font-semibold text-text-primary"
                    style={{ color: shade(p.look, 'word') }}
                  >
                    {p.name}
                  </span>
                  <span className="numeric text-sm font-semibold tracking-tight whitespace-nowrap text-text-primary">
                    {p.amount}
                  </span>
                </button>
                {p.href && (
                  <Link
                    href={p.href as '/finance'}
                    aria-label={`See ${p.name} payments`}
                    className="inline-flex h-10 items-center rounded-[var(--radius-control)] px-2 text-sm font-medium text-accent hover:bg-surface-overlay"
                  >
                    See
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </MotionConfig>
  );
}

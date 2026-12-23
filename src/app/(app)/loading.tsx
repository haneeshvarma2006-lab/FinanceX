import { Skeleton } from '@/components/ui/states';

/**
 * Shown the instant a tab is tapped, while the server renders the page.
 *
 * Without it the old screen stays put until the new one is ready, and the
 * app feels like it ignored the tap. The shape matches a real page — a title,
 * a line under it, and a card of rows — so nothing jumps when the content
 * arrives.
 */
export default function Loading() {
  return (
    <div aria-busy="true" aria-live="polite" className="flex flex-col gap-8">
      <span className="sr-only">Loading…</span>
      <div>
        <Skeleton className="h-9 w-40 bg-border-subtle" />
        <Skeleton className="mt-3 h-4 w-72 max-w-full bg-border-subtle" />
      </div>
      <div className="ui-card rounded-[var(--radius-card)]">
        <div className="px-5 pt-5 pb-4">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="mt-4 h-10 w-full rounded-[var(--radius-control)]" />
        </div>
        {['w-2/5', 'w-1/2', 'w-1/3', 'w-2/5', 'w-1/4'].map((width, i) => (
          <div
            key={i}
            className="flex items-center justify-between gap-4 border-t border-border-subtle px-5 py-4"
          >
            <div className="min-w-0 flex-1">
              <Skeleton className={`h-4 ${width}`} />
              <Skeleton className="mt-2.5 h-3 w-24" />
            </div>
            <Skeleton className="h-4 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}

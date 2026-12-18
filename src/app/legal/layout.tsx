import Link from 'next/link';
import { Wordmark } from '@/components/ui/wordmark';
import { LogoMark } from '@/components/ui/logo-mark';
import { cn } from '@/lib/cn';

/**
 * The notices read like a well-set document: a serif title, serif section
 * heads over a hairline, and body copy held to a comfortable measure.
 */
const ARTICLE = cn(
  'flex max-w-prose flex-col gap-5 text-base leading-relaxed text-pretty text-text-secondary',
  // Section heads: serif, over a hairline, with room above.
  '[&_h2]:mt-8 [&_h2]:border-t [&_h2]:border-border-subtle [&_h2]:pt-10',
  '[&_h2]:font-serif [&_h2]:text-3xl [&_h2]:leading-[1.1] [&_h2]:font-normal [&_h2]:tracking-display [&_h2]:text-text-primary',
  '[&_ul]:flex [&_ul]:flex-col [&_ul]:gap-2.5',
  '[&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_li]:marker:text-text-muted',
  '[&_strong]:font-semibold [&_strong]:text-text-primary',
  '[&_code]:rounded-md [&_code]:bg-surface-overlay [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-sm [&_code]:text-text-primary',
);

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative isolate min-h-dvh">
      <div
        aria-hidden
        className="nf-canvas pointer-events-none absolute inset-x-0 top-0 -z-10 h-144"
      />

      <header className="ui-glass sticky top-0 z-20 border-x-0 border-t-0">
        <div className="mx-auto flex h-16 max-w-3xl items-center px-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 rounded-[var(--radius-control)] text-text-primary"
          >
            <LogoMark />
            <Wordmark className="text-sm" />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-14 pb-24 sm:px-6 sm:pt-20">
        <article className={ARTICLE}>{children}</article>
      </main>
    </div>
  );
}

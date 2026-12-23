import Link from 'next/link';
import { Wordmark } from '@/components/ui/wordmark';
import { LogoMark } from '@/components/ui/logo-mark';
import { cn } from '@/lib/cn';

/**
 * The notices read like a well-set document: a large title, plain bold section
 * heads, and one narrow column (about 70 characters) under the wordmark.
 */
const ARTICLE = cn(
  'flex flex-col gap-4 text-base leading-relaxed text-pretty text-text-secondary',
  '[&_h2]:mt-7 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-text-primary',
  '[&_ul]:flex [&_ul]:flex-col [&_ul]:gap-2.5',
  '[&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_li]:marker:text-text-muted',
  '[&_strong]:font-semibold [&_strong]:text-text-primary',
  '[&_code]:rounded-md [&_code]:bg-surface-overlay [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-sm [&_code]:text-text-primary',
);

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative isolate min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-border-subtle bg-surface-raised">
        <div className="mx-auto flex h-16 max-w-xl items-center px-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex min-h-10 items-center gap-2.5 rounded-[var(--radius-control)] text-text-primary"
          >
            <LogoMark />
            <Wordmark className="text-sm" />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 pt-10 pb-24 sm:px-6 sm:pt-16">
        <article className={ARTICLE}>{children}</article>
      </main>
    </div>
  );
}

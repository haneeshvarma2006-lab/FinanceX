'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { ArrowRight, Menu, X } from 'lucide-react';
import { LogoMark } from '@/components/ui/logo-mark';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { Wordmark } from '@/components/ui/wordmark';
import { ButtonLink, SECTIONS } from './primitives';

/**
 * The phone's menu: a full-screen sheet with the section links set large.
 *
 * A native <dialog> opened with showModal(), like the app's own sheets, so
 * focus stays inside, Escape closes it and the page behind is inert.
 */
export function MobileMenu({ signedIn }: { signedIn: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          dialog.current?.showModal();
          document.body.style.overflow = 'hidden';
        }}
        aria-label="Open menu"
        aria-haspopup="dialog"
        className="-mr-2 inline-flex size-10 items-center justify-center rounded-[var(--radius-control)] text-brand-ink transition-colors hover:bg-brand-ink/5 md:hidden"
      >
        <Menu aria-hidden className="size-5" />
      </button>

      <dialog
        ref={dialog}
        aria-label="Menu"
        onClose={() => {
          document.body.style.overflow = '';
        }}
        // Any link followed from here leaves the menu behind.
        onClick={(event) => {
          if ((event.target as Element).closest('a')) dialog.current?.close();
        }}
        className="fixed inset-0 m-0 size-full max-h-none max-w-none overscroll-contain bg-brand-canvas text-brand-ink md:hidden"
      >
        <div className="flex min-h-full flex-col px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {/* Lines up with the bar underneath, so only the page changes. */}
          <div className="flex h-14 items-center justify-between">
            <Link href="/" aria-label="Home" className="inline-flex h-10 items-center gap-2">
              <LogoMark />
              <Wordmark className="text-base text-brand-ink" />
            </Link>
            <div className="-mr-2 flex items-center gap-1">
              <ThemeToggle className="size-10 text-brand-ink-muted hover:bg-brand-ink/5 hover:text-brand-ink" />
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                aria-label="Close menu"
                className="inline-flex size-10 items-center justify-center rounded-[var(--radius-control)] text-brand-ink hover:bg-brand-ink/5"
              >
                <X aria-hidden className="size-5" />
              </button>
            </div>
          </div>

          <nav aria-label="Sections" className="mt-4 mb-8 flex flex-col">
            {SECTIONS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="flex items-center justify-between border-b border-brand-line py-4 font-display text-3xl leading-tight font-bold tracking-display"
              >
                {link.label}
                <ArrowRight aria-hidden className="size-5 text-brand-ink-subtle" />
              </a>
            ))}
          </nav>

          <div className="mt-auto flex flex-col gap-3">
            {signedIn ? (
              <ButtonLink href="/today" className="h-13 text-base">
                Open your dashboard <ArrowRight aria-hidden className="size-4" />
              </ButtonLink>
            ) : (
              <>
                <ButtonLink href="/sign-up" className="h-13 text-base">
                  Get early access <ArrowRight aria-hidden className="size-4" />
                </ButtonLink>
                <ButtonLink href="/sign-in" variant="secondary" className="h-13 text-base">
                  Sign in
                </ButtonLink>
              </>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}

import Link from 'next/link';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { Wordmark } from '@/components/ui/wordmark';
import { LogoMark } from '@/components/ui/logo-mark';
import { MobileMenu } from './mobile-menu';
import { ButtonLink, SECTIONS } from './primitives';

/** The same flat bar as the app's own. */
export function SiteNav({ signedIn = false }: { signedIn?: boolean }) {
  return (
    <header className="sticky top-0 z-50 border-b border-brand-line bg-brand-canvas">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 sm:gap-6 sm:px-6">
        {/* On the narrowest phones the name wraps out of sight and the mark stays. */}
        <Link
          href="/"
          aria-label="Home"
          className="flex h-10 min-w-0 flex-wrap content-start gap-x-2 overflow-hidden rounded-md"
        >
          <LogoMark className="my-1.5" />
          <Wordmark className="text-base leading-10 text-brand-ink" />
        </Link>

        <nav aria-label="Sections" className="hidden items-center gap-1 md:flex">
          {SECTIONS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="rounded-[var(--radius-control)] px-3 py-2.5 text-sm text-brand-ink-muted transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:bg-brand-ink/6 hover:text-brand-ink"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1">
          {/* On a phone the theme switch lives in the menu, so the bar
                holds only the brand, the one call to action and the menu. */}
          <ThemeToggle className="hidden size-10 text-brand-ink-muted hover:bg-brand-ink/5 hover:text-brand-ink sm:inline-flex" />
          {signedIn ? (
            <ButtonLink href="/today" variant="secondary" className="h-10 px-4">
              Open app
            </ButtonLink>
          ) : (
            <>
              <Link
                href="/sign-in"
                className="hidden h-10 items-center rounded-[var(--radius-control)] px-3 text-sm text-brand-ink-muted transition-colors hover:text-brand-ink sm:inline-flex"
              >
                Sign in
              </Link>
              <ButtonLink href="/sign-up" className="h-10 px-3 whitespace-nowrap sm:px-4">
                Get early access
              </ButtonLink>
            </>
          )}
          <MobileMenu signedIn={signedIn} />
        </div>
      </div>
    </header>
  );
}

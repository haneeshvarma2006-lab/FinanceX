import { ArrowRight } from 'lucide-react';
import { FadeUp, WordReveal } from './motion';
import { ButtonLink, Container } from './primitives';

/**
 * The closing ask.
 *
 * Early access is open, so the email field does not feed a waitlist that
 * nobody reads: it carries the address straight into sign-up. A plain GET
 * form, so it works before JavaScript loads and with it disabled. Someone
 * already signed in gets the way back into the app instead.
 */
export function FinalCta({ signedIn = false }: { signedIn?: boolean }) {
  return (
    <section className="py-20 sm:py-28">
      <Container>
        <div className="relative isolate flex flex-col items-center gap-9 overflow-hidden rounded-[var(--radius-sheet)] border border-brand-line bg-brand-card px-6 py-20 text-center shadow-[var(--shadow-raised),var(--shadow-edge)] sm:py-28">
          {/* The hero's dot grid, returning at the end — texture, not light. */}
          <div
            aria-hidden
            className="lp-dots lp-dots-panel pointer-events-none absolute inset-0 -z-10"
          />

          <FadeUp className="flex flex-col items-center gap-6">
            <h2 className="max-w-4xl font-serif text-6xl leading-[1] font-normal tracking-display text-brand-ink sm:text-7xl lg:text-8xl">
              <WordReveal
                onMount={false}
                lines={[
                  [
                    { text: 'Build', className: 'lp-ink' },
                    { text: 'a', className: 'lp-ink' },
                    { text: 'more', className: 'lp-ink' },
                  ],
                  [
                    {
                      text: 'intentional',
                      className: 'lp-ink-soft',
                    },
                    { text: 'life.', className: 'lp-ink-soft' },
                  ],
                ]}
              />
            </h2>
            <p className="max-w-lg text-lg text-pretty text-brand-ink-muted">
              {signedIn
                ? 'Your tasks, money and trading are waiting where you left them.'
                : 'Early access is open. Be among the first to run your tasks, money and trading from the personal wealth operating system.'}
            </p>
          </FadeUp>

          {signedIn ? (
            <FadeUp delay={0.08}>
              <ButtonLink href="/today" className="h-12 px-6">
                Open your dashboard <ArrowRight aria-hidden className="size-4" />
              </ButtonLink>
            </FadeUp>
          ) : (
            <FadeUp delay={0.08} className="w-full max-w-md">
              <form
                action="/sign-up"
                method="get"
                className="flex flex-col gap-2 sm:flex-row sm:rounded-full sm:border sm:border-brand-line sm:bg-brand-canvas sm:p-1.5 sm:shadow-[var(--shadow-edge)]"
              >
                <label htmlFor="cta-email" className="sr-only">
                  Email address
                </label>
                <input
                  id="cta-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  className="h-12 w-full min-w-0 rounded-full border border-brand-line bg-brand-canvas sm:w-auto sm:flex-1 px-5 text-sm text-brand-ink transition-colors placeholder:text-brand-ink-subtle focus:border-brand-ink-subtle sm:h-11 sm:border-0 sm:bg-transparent sm:pl-4"
                />
                <button
                  type="submit"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand-signal px-6 text-sm font-semibold text-accent-contrast transition-[background-color] duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:bg-brand-signal/90 sm:h-11 sm:px-5"
                >
                  Get early access <ArrowRight aria-hidden className="size-4" />
                </button>
              </form>
              <p className="mt-4 text-xs text-brand-ink-subtle">
                No card required. No ads, no tracking, and your data is not shared with anyone.
              </p>
            </FadeUp>
          )}
        </div>
      </Container>
    </section>
  );
}

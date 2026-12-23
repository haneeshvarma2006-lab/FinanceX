import { ArrowRight } from 'lucide-react';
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
    <section className="bg-slab py-20 text-slab-ink sm:py-28">
      <Container className="grid gap-10 lg:grid-cols-2 lg:items-end">
        <div>
          <h2 className="font-display text-5xl leading-none font-bold tracking-display text-balance sm:text-6xl">
            Start with one account.
          </h2>
          <p className="mt-5 max-w-md text-lg text-pretty opacity-90">
            {signedIn
              ? 'Your tasks, money and trading are where you left them.'
              : 'Add a balance and you have a net worth. Budgets, goals and trades can come later.'}
          </p>
        </div>

        {signedIn ? (
          <ButtonLink href="/today" variant="onSlab" className="h-13 w-fit px-7 text-base">
            Open your dashboard <ArrowRight aria-hidden className="size-4" />
          </ButtonLink>
        ) : (
          <form action="/sign-up" method="get">
            <label htmlFor="cta-email" className="text-sm font-medium">
              Email address
            </label>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                id="cta-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                className="h-13 w-full min-w-0 rounded-[var(--radius-control)] border border-slab-ink/60 bg-transparent px-4 text-base placeholder:text-slab-ink/75 focus-visible:outline-slab-ink sm:flex-1"
              />
              <button
                type="submit"
                className="inline-flex h-13 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-slab-ink px-7 text-base font-semibold text-slab transition-colors duration-[var(--duration-fast)] hover:bg-slab-ink/90 focus-visible:outline-slab-ink"
              >
                Get early access <ArrowRight aria-hidden className="size-4" />
              </button>
            </div>
            <p className="mt-3 text-sm opacity-80">
              No card required. No ads, no tracking, and your data is not shared with anyone.
            </p>
          </form>
        )}
      </Container>
    </section>
  );
}

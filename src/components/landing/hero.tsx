import { ArrowRight } from 'lucide-react';
import { DashboardMockup } from './dashboard-mockup';
import { EXAMPLE_NOTE } from './data';
import { ButtonLink, Container } from './primitives';

/**
 * The hero: one solid block of cobalt, the promise set wide across it, and
 * the product itself standing half on the block and half on the page.
 */
export function Hero({ signedIn = false }: { signedIn?: boolean }) {
  return (
    <section>
      <div className="bg-slab pt-14 pb-56 text-slab-ink sm:pt-20 sm:pb-72">
        <Container>
          <h1 className="max-w-5xl font-display text-5xl leading-none font-bold tracking-display text-balance sm:text-7xl lg:text-8xl">
            One system for tasks, money &amp; trading.
          </h1>
          <div className="mt-8 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <p className="max-w-xl text-lg text-pretty opacity-90 sm:text-xl">
              Know what you own, what you owe and what to do next. Add your accounts, log your
              trades, plan your day, and see it all on one screen.
            </p>
            <div className="shrink-0">
              <ButtonLink
                href={signedIn ? '/today' : '/sign-up'}
                variant="onSlab"
                className="h-13 px-7 text-base lg:w-full"
              >
                {signedIn ? 'Open your dashboard' : 'Get early access'}
                <ArrowRight aria-hidden className="size-4" />
              </ButtonLink>
              <p className="mt-3 text-sm opacity-80">No card and no bank login needed.</p>
            </div>
          </div>
        </Container>
      </div>

      <Container className="relative -mt-44 sm:-mt-56">
        <DashboardMockup />
        <p className="mt-3 text-xs text-brand-ink-subtle">{EXAMPLE_NOTE}</p>
      </Container>
    </section>
  );
}

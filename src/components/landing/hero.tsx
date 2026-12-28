import { ArrowRight } from 'lucide-react';
import { CanBuy } from '@/components/can-buy';
import { DashboardMockup } from './dashboard-mockup';
import { EXAMPLE_NOTE } from './data';
import { ButtonLink, Container } from './primitives';

/**
 * The hero: the promise on a block of cobalt, and right under it the product's
 * one question, answered before anyone signs up.
 */
export function Hero({ signedIn = false }: { signedIn?: boolean }) {
  return (
    <section>
      <div className="bg-slab pt-14 pb-56 text-slab-ink sm:pt-20 sm:pb-72">
        <Container>
          <h1 className="max-w-5xl font-display text-5xl leading-none font-bold tracking-display text-balance sm:text-7xl lg:text-8xl">
            Know before you spend.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-pretty opacity-90 sm:text-xl">
            Type a price. See if you can afford it after your bills. No sign-up.
          </p>
          <div id="can-i-buy-it" className="mt-8 scroll-mt-20 text-text-primary sm:mt-10">
            <CanBuy currency="INR" />
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4">
            <ButtonLink
              href={signedIn ? '/finance/can-buy' : '/sign-up'}
              variant="onSlab"
              className="h-13 px-7 text-base"
            >
              {signedIn ? 'Use my own numbers' : 'Create a free account'}
              <ArrowRight aria-hidden className="size-4" />
            </ButtonLink>
            <p className="max-w-md text-sm text-pretty opacity-85">
              What you type here stays in this page. An account counts your bills and payday for
              you. No card and no bank login.
            </p>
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

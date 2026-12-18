import { ArrowRight, BellRing, Flame, ListChecks, Wallet } from 'lucide-react';
import { brand } from '@/lib/brand';
import { DashboardMockup } from './dashboard-mockup';
import { EXAMPLE_NOTE } from './data';
import { EventStream, FadeUp, WordReveal, type StreamEvent } from './motion';
import { ButtonLink, Container, Eyebrow, TONE_SOFT } from './primitives';

/**
 * Events the product raises, cycling in one slot beside the dashboard. Each
 * is something a rule or a screen really does, inside the example-data frame
 * like the dashboard itself.
 */
const EVENTS: readonly StreamEvent[] = [
  {
    key: 'rule',
    icon: <BellRing aria-hidden className="size-4" strokeWidth={1.75} />,
    chip: TONE_SOFT.trading,
    title: 'Rule fired',
    body: '3 losses in a row → review task',
  },
  {
    key: 'budget',
    icon: <Wallet aria-hidden className="size-4" strokeWidth={1.75} />,
    chip: TONE_SOFT.finance,
    title: 'Budget passed',
    body: 'Dining is 18% over plan',
  },
  {
    key: 'streak',
    icon: <Flame aria-hidden className="size-4" strokeWidth={1.75} />,
    chip: TONE_SOFT.tasks,
    title: 'Streak kept',
    body: 'Morning walk · 12 days',
  },
  {
    key: 'task',
    icon: <ListChecks aria-hidden className="size-4" strokeWidth={1.75} />,
    chip: TONE_SOFT.tasks,
    title: 'Task scheduled',
    body: 'Pay credit card · repeats monthly',
  },
];

const INK = 'lp-ink';
const SOFT = 'lp-ink-soft';
const SIGNAL = 'lp-signal';

/**
 * The hero, centred and calm: a faint dot grid, one restrained light of
 * Signal lime above, a sentence set large in Instrument Serif, and the
 * product below it, flat and crisp in its frame. Everything arrives once,
 * on load, then holds still.
 */
export function Hero({ signedIn = false }: { signedIn?: boolean }) {
  return (
    // Pulled up under the floating nav so the light starts at the very top
    // of the window rather than at a line below the bar.
    <section className="relative -mt-18 overflow-hidden pt-36 sm:-mt-19 sm:pt-44">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-200">
        <div className="lp-dots absolute inset-0" />
        <div className="lp-horizon lp-breathe absolute inset-0" />
      </div>

      <Container className="relative flex flex-col items-center text-center">
        <FadeUp onMount>
          <Eyebrow>
            <span aria-hidden className="size-1.5 rounded-full bg-brand-signal" />
            {brand.category}
          </Eyebrow>
        </FadeUp>

        <h1 className="mt-8 max-w-5xl font-serif text-6xl leading-[0.98] font-normal tracking-display text-balance text-brand-ink sm:text-7xl lg:text-8xl">
          <WordReveal
            delay={0.1}
            lines={[
              [
                { text: 'One', className: INK },
                { text: 'system', className: INK },
                { text: 'for', className: INK },
              ],
              [
                { text: 'tasks,', className: SOFT },
                { text: 'money', className: SOFT },
                { text: '&', className: SIGNAL },
                { text: 'trading.', className: SOFT },
              ],
            ]}
          />
        </h1>

        <FadeUp onMount delay={0.5}>
          <p className="mt-8 max-w-xl text-lg text-pretty text-brand-ink-muted sm:text-xl">
            Manage your work, finances, and trading performance from one intelligent command center.
          </p>
        </FadeUp>

        <FadeUp onMount delay={0.62} className="mt-10 flex flex-wrap justify-center gap-3">
          <ButtonLink href={signedIn ? '/today' : '/sign-up'} className="group h-12 px-6">
            {signedIn ? 'Open your dashboard' : 'Get early access'}
            <ArrowRight
              aria-hidden
              className="size-4 transition-transform duration-[var(--duration-base)] group-hover:translate-x-0.5"
            />
          </ButtonLink>
          <ButtonLink href="#connected" variant="secondary" className="h-12 px-6">
            See how it works
          </ButtonLink>
        </FadeUp>

        <FadeUp onMount delay={0.74}>
          <p className="mt-6 text-xs text-brand-ink-subtle">
            No card required · Your data, exportable any time · Black &amp; White themes
          </p>
        </FadeUp>
      </Container>

      {/* The product, in a quiet frame: a bezel of hairline and surface
          around the dashboard, the way a device holds a screen. */}
      <Container className="relative mt-16 sm:mt-20">
        <FadeUp onMount delay={0.4} className="relative mx-auto max-w-6xl">
          <div className="lp-fade-bottom">
            <div className="rounded-[var(--radius-sheet)] border border-brand-line/70 bg-brand-card/50 p-1.5 shadow-[var(--shadow-sheet)] sm:p-2">
              <DashboardMockup />
            </div>
          </div>

          {/* Wide screens only: on a phone it would cover the dashboard. It
              sits over the faded lower edge, where it hides nothing. */}
          <div
            aria-hidden
            className="pointer-events-none absolute right-10 bottom-16 z-20 hidden lg:block"
          >
            <EventStream events={EVENTS} />
          </div>
        </FadeUp>
        <p className="mt-2 pb-6 text-center text-2xs text-brand-ink-subtle">{EXAMPLE_NOTE}</p>
      </Container>
    </section>
  );
}

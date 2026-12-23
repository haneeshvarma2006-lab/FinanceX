import type { ReactNode } from 'react';
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/current-user';
import { Container } from '@/components/landing/primitives';
import { CALCULATORS } from './catalog';
import { SignupCta } from './signup-cta';

/**
 * The frame every calculator page shares: a heading written for the search
 * the page answers, the tool itself, a plain explanation of the maths, a few
 * questions people actually type, and the ask to sign up.
 */
export async function CalculatorPage({
  href,
  title,
  intro,
  calculator,
  explainer,
  faqs,
  pitch,
}: {
  href: string;
  title: string;
  intro: string;
  calculator: ReactNode;
  explainer: ReactNode;
  faqs: { q: string; a: ReactNode }[];
  pitch: string;
}) {
  const signedIn = Boolean(await getCurrentUser());
  const others = CALCULATORS.filter((c) => c.href !== href);

  return (
    <Container className="flex flex-col gap-12 py-12 sm:py-16">
      <header className="flex flex-col items-start gap-4">
        <Link href="/calculators">
          <p className="text-sm font-medium text-brand-ink-muted">Free money calculators</p>
        </Link>
        <h1 className="max-w-4xl pb-1 font-display font-bold tracking-display text-4xl leading-[1.05] text-balance sm:text-5xl">
          {title}
        </h1>
        <p className="max-w-2xl text-base text-pretty text-brand-ink-muted sm:text-lg">{intro}</p>
      </header>

      {calculator}

      <SignupCta signedIn={signedIn} pitch={pitch} />

      <section className="flex max-w-3xl flex-col gap-4 text-pretty text-brand-ink-muted [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-brand-ink [&_strong]:text-brand-ink">
        {explainer}
      </section>

      <section className="flex max-w-3xl flex-col gap-4">
        <h2 className="text-2xl font-semibold tracking-tight text-brand-ink">Common questions</h2>
        {faqs.map((faq) => (
          <details
            key={faq.q}
            className="border border-brand-line bg-brand-card group rounded-[var(--radius-card)] px-5 py-4"
          >
            <summary className="cursor-pointer font-medium text-brand-ink">{faq.q}</summary>
            <div className="mt-3 text-sm text-pretty text-brand-ink-muted">{faq.a}</div>
          </details>
        ))}
      </section>

      <nav aria-label="More calculators" className="flex flex-col gap-4">
        <h2 className="text-2xl font-semibold tracking-tight text-brand-ink">
          More free calculators
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {others.map((c) => (
            <Link
              key={c.href}
              href={c.href as '/'}
              className="border border-brand-line bg-brand-card flex flex-col gap-1 rounded-[var(--radius-card)] p-5 transition-colors hover:text-brand-ink"
            >
              <span className="font-medium text-brand-ink">{c.name}</span>
              <span className="text-sm text-brand-ink-muted">{c.blurb}</span>
            </Link>
          ))}
        </div>
      </nav>

      <p className="max-w-3xl text-xs text-brand-ink-subtle">
        These calculators give estimates for planning only. They are not financial, investment or
        tax advice. Returns on investments are not guaranteed, and your actual loan terms or tax may
        differ.
      </p>
    </Container>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { brand } from '@/lib/brand';
import { CALCULATORS } from '@/components/calculators/catalog';
import { Container, Eyebrow } from '@/components/landing/primitives';

export const metadata: Metadata = {
  title: 'Free money calculators: SIP, EMI and income tax',
  description:
    'Free, no-login calculators for Indian investors and borrowers: SIP returns, loan EMI, and old vs new income tax regime for FY 2026-27.',
};

export default function CalculatorsIndex() {
  return (
    <Container className="flex flex-col gap-10 py-12 sm:py-16">
      <header className="flex flex-col items-start gap-4">
        <Eyebrow>Free, no sign-up needed</Eyebrow>
        <h1 className="lp-ink max-w-4xl pb-1 text-4xl leading-[1.05] font-semibold tracking-tighter text-balance sm:text-6xl">
          Free money calculators
        </h1>
        <p className="max-w-2xl text-base text-pretty text-brand-ink-muted sm:text-lg">
          Quick answers to everyday money questions, worked out in your browser. When you want to
          track the real numbers, {brand.name} keeps your accounts, budgets and goals in one place.
        </p>
      </header>
      <div className="grid gap-4 md:grid-cols-3">
        {CALCULATORS.map((c) => (
          <Link
            key={c.href}
            href={c.href as '/'}
            className="lp-card group flex flex-col gap-3 rounded-3xl p-6 transition-colors"
          >
            <h2 className="text-xl font-semibold tracking-tight text-brand-ink">{c.name}</h2>
            <p className="text-sm text-pretty text-brand-ink-muted">{c.blurb}</p>
            <span className="mt-auto inline-flex items-center gap-1.5 text-sm font-medium text-brand-ink">
              Open calculator
              <ArrowRight
                aria-hidden
                className="size-4 transition-transform group-hover:translate-x-0.5"
              />
            </span>
          </Link>
        ))}
      </div>
    </Container>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { brand } from '@/lib/brand';
import { CALCULATORS } from '@/components/calculators/catalog';
import { Container } from '@/components/landing/primitives';

export const metadata: Metadata = {
  title: 'Free money calculators: SIP, EMI and income tax',
  description:
    'Free, no-login calculators for Indian investors and borrowers: SIP returns, loan EMI, and old vs new income tax regime for FY 2026-27.',
};

export default function CalculatorsIndex() {
  return (
    <Container className="flex flex-col gap-10 py-12 sm:py-16">
      <header className="flex flex-col items-start gap-4">
        <p className="text-sm font-medium text-brand-ink-muted">Free, no sign-up needed</p>
        <h1 className="max-w-4xl pb-1 font-display font-bold tracking-display text-4xl leading-[1.05] text-balance sm:text-6xl">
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
            className="border border-brand-line bg-brand-card group flex flex-col gap-3 rounded-[var(--radius-card)] p-6 transition-colors"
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

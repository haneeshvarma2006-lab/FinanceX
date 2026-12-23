import type { Metadata } from 'next';
import { brand } from '@/lib/brand';

export const metadata: Metadata = { title: 'Terms of use' };

export default function TermsPage() {
  return (
    <>
      <h1 className="font-display text-5xl leading-[1.05] font-bold tracking-display text-balance text-text-primary sm:text-6xl">
        Terms of use
      </h1>
      <p className="numeric order-first inline-flex w-fit items-center gap-2 rounded-[var(--radius-control)] border border-border-subtle bg-surface-raised py-1 pr-3 pl-2.5 text-xs text-text-muted ">
        <span aria-hidden className="size-1.5 rounded-full bg-warning" />
        Version 2026-09-20 · Draft
      </p>

      <p className="mt-2 rounded-[var(--radius-card)] border border-l-2 border-border-subtle border-l-warning bg-surface-raised px-5 py-4 text-sm leading-relaxed sm:px-6">
        <strong>This is a draft, not reviewed by a lawyer.</strong> It describes how {brand.name} is
        intended to work and is published so the product does not ship with nothing in its place. It
        must be reviewed by a qualified legal adviser for the jurisdictions {brand.name} will
        operate in before any public launch.
      </p>

      <h2>What {brand.name} is</h2>
      <p>
        {brand.name} is a personal record-keeping tool. It helps you organise tasks, track money you
        have already spent or received, and keep a journal of trades you have already placed
        elsewhere.
      </p>

      <h2>What {brand.name} is not</h2>
      <ul>
        <li>
          <strong>Not financial, investment or tax advice.</strong> Nothing in {brand.name} is a
          recommendation to buy, sell or hold anything.
        </li>
        <li>
          <strong>Not a broker and not connected to one.</strong> {brand.name} cannot place, modify
          or cancel an order. It has no connection to any exchange or broker.
        </li>
        <li>
          <strong>Not a source of market data.</strong> Every price in {brand.name} was typed in by
          you.
        </li>
        <li>
          <strong>Not a bank and not connected to one.</strong> No account is linked and no balance
          is fetched.
        </li>
      </ul>

      <h2>Your data is yours</h2>
      <p>
        Everything in {brand.name} is entered by you. You can export all of it at any time from
        Settings, and you can delete your account and its contents permanently.
      </p>

      <h2>Accuracy</h2>
      <p>
        {brand.name} calculates from the figures you enter. If a figure is wrong, every total
        derived from it is wrong. Nothing here is a substitute for your own records or for
        statements from your bank or broker.
      </p>

      <h2>No guarantee of outcomes</h2>
      <p>
        Statistics shown in the trading journal — win rate, profit factor, expectancy, R-multiples,
        equity curves — describe trades you have already recorded. They do not predict future
        results, and past performance does not indicate future performance.
      </p>

      <h2>Age</h2>
      <p>
        {brand.name} is for people aged 18 and over. See the age policy for how this is applied and
        what it does and does not amount to.
      </p>

      <h2>Availability</h2>
      <p>
        This is an early build. It may change, break, or be taken offline. Keep your own copies of
        anything you cannot afford to lose.
      </p>
    </>
  );
}

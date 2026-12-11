import type { Metadata } from 'next';
import { getCurrentUser } from '@/lib/auth/current-user';
import { cn } from '@/lib/cn';
import { MotionRoot } from '@/components/landing/motion';
import { SiteFooter } from '@/components/landing/site-footer';
import { SiteNav } from '@/components/landing/site-nav';

/**
 * The public calculators: the one part of the site written to be found by
 * search, so it opts back in to indexing that the root layout turns off.
 */
export const metadata: Metadata = {
  robots: { index: true, follow: true },
};

export default async function CalculatorsLayout({ children }: { children: React.ReactNode }) {
  const signedIn = Boolean(await getCurrentUser());

  return (
    <div
      className={cn(
        'min-h-dvh bg-brand-canvas font-display text-brand-ink antialiased',
        'selection:bg-brand-tasks/30',
      )}
    >
      <MotionRoot>
        <SiteNav signedIn={signedIn} />
        <main id="main">{children}</main>
        <SiteFooter signedIn={signedIn} />
      </MotionRoot>
    </div>
  );
}

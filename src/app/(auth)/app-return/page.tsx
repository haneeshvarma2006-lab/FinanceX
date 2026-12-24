import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { brand } from '@/lib/brand';

export const metadata: Metadata = { title: 'Back to the app', robots: { index: false } };

/** Where the phone's browser ends up after Google: it opens the app, or waits for a tap to. */
export default async function AppReturnPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const { code } = await searchParams;
  if (typeof code !== 'string' || !/^[\w-]{43}$/.test(code)) redirect('/sign-in');
  const app = `nestedflow://signed-in?code=${code}`;

  return (
    <>
      <meta httpEquiv="refresh" content={`0;url=${app}`} />
      <h1 className="font-display text-4xl leading-[1.05] font-bold tracking-display text-text-primary">
        You are signed in
      </h1>
      <p className="mt-3 mb-6 text-sm text-pretty text-text-secondary sm:mb-8">
        Go back to {brand.name} to carry on. This works for five minutes.
      </p>
      <a
        href={app}
        className="inline-flex h-11 w-full items-center justify-center rounded-[var(--radius-control)] bg-accent px-4.5 text-sm font-medium text-accent-contrast"
      >
        Open the app
      </a>
    </>
  );
}

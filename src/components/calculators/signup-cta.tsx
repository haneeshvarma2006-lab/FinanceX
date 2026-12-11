import { ArrowRight } from 'lucide-react';
import { brand } from '@/lib/brand';
import { ButtonLink } from '@/components/landing/primitives';

/**
 * The ask at the foot of every calculator: the answer is a one-off, so the
 * pitch is to keep tracking the real numbers. A plain GET form into sign-up,
 * the same as the landing page's closing call to action, so it works before
 * JavaScript loads.
 */
export function SignupCta({ signedIn, pitch }: { signedIn: boolean; pitch: string }) {
  return (
    <section className="border border-brand-line bg-brand-card flex flex-col items-start gap-5 rounded-[var(--radius-card)] p-6 sm:p-10">
      <div className="flex flex-col gap-2">
        <h2 className="text-2xl font-semibold tracking-tight text-brand-ink sm:text-3xl">
          {signedIn ? `Put this into ${brand.name}` : `Track the real numbers in ${brand.name}`}
        </h2>
        <p className="max-w-2xl text-pretty text-brand-ink-muted">{pitch}</p>
      </div>
      {signedIn ? (
        <ButtonLink href="/finance" className="h-12 px-6">
          Open your finances <ArrowRight aria-hidden className="size-4" />
        </ButtonLink>
      ) : (
        <div className="w-full max-w-md">
          <form action="/sign-up" method="get" className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor="calc-cta-email" className="sr-only">
              Email address
            </label>
            <input
              id="calc-cta-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              className="h-12 min-w-0 flex-1 rounded-[var(--radius-control)] border border-brand-line bg-brand-card/70 px-5 text-sm text-brand-ink placeholder:text-brand-ink-subtle backdrop-blur transition-colors focus:border-brand-ink-subtle"
            />
            <button
              type="submit"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-brand-ink px-6 text-sm font-medium text-brand-canvas transition-[background-color,box-shadow] duration-[var(--duration-fast)] hover:bg-brand-ink/90 hover:shadow-[var(--shadow-overlay)]"
            >
              Create free account <ArrowRight aria-hidden className="size-4" />
            </button>
          </form>
          <p className="mt-3 text-xs text-brand-ink-subtle">
            Early access is open. No card required.
          </p>
        </div>
      )}
    </section>
  );
}

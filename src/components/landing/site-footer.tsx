import Link from 'next/link';
import { brand } from '@/lib/brand';
import { Wordmark } from '@/components/ui/wordmark';
import { Container } from './primitives';

const ACCOUNT_LINKS = {
  signedOut: [
    { href: '/sign-up', label: 'Get early access' },
    { href: '/sign-in', label: 'Sign in' },
  ],
  signedIn: [
    { href: '/today', label: 'Open app' },
    { href: '/settings', label: 'Settings' },
  ],
} as const;

const COLUMNS = [
  {
    title: 'Product',
    links: [
      { href: '/#features', label: 'Features' },
      { href: '/#connected', label: 'How it connects' },
      { href: '/#analytics', label: 'Analytics' },
    ],
  },
  {
    title: 'Free tools',
    links: [
      { href: '/calculators/sip-calculator', label: 'SIP calculator' },
      { href: '/calculators/emi-calculator', label: 'EMI calculator' },
      { href: '/calculators/old-vs-new-tax-regime', label: 'Tax regime calculator' },
    ],
  },
  { title: 'Account', links: ACCOUNT_LINKS.signedOut },
  {
    title: 'Legal',
    links: [
      { href: '/legal/terms', label: 'Terms' },
      { href: '/legal/privacy', label: 'Privacy' },
    ],
  },
] as const;

export function SiteFooter({ signedIn = false }: { signedIn?: boolean }) {
  return (
    <footer className="border-t border-brand-line/60">
      <Container className="flex flex-col gap-10 py-12">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-4 lg:grid-cols-6">
          <div className="col-span-full flex flex-col gap-3 lg:col-span-2">
            <Wordmark className="text-base text-brand-ink" />
            <p className="max-w-xs text-sm text-brand-ink-muted">{brand.tagline}</p>
          </div>
          {COLUMNS.map((column) => (
            <nav key={column.title} aria-label={column.title} className="flex flex-col">
              <p className="mb-1 text-xs font-medium text-brand-ink-subtle">{column.title}</p>
              {(column.title === 'Account' && signedIn ? ACCOUNT_LINKS.signedIn : column.links).map(
                (link) => (
                  <Link
                    key={link.href}
                    href={link.href as '/'}
                    className="flex min-h-10 items-center text-sm text-brand-ink-muted transition-colors hover:text-brand-ink"
                  >
                    {link.label}
                  </Link>
                ),
              )}
            </nav>
          ))}
        </div>

        <div className="flex flex-col gap-3 border-t border-brand-line/60 pt-6 text-xs text-brand-ink-subtle sm:flex-row sm:items-start sm:justify-between">
          <p>
            © {new Date().getFullYear()} {brand.name}
          </p>
          <p className="max-w-xl sm:text-right">
            {brand.name} records what you enter. It does not place trades, connect to a broker, or
            give financial advice, and past results say nothing about future ones.
          </p>
        </div>
      </Container>
    </footer>
  );
}

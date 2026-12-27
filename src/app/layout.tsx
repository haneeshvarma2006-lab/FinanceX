import type { Metadata, Viewport } from 'next';
import { cookies, headers } from 'next/headers';
// Self-hosted Inter (SIL OFL-1.1). Bundled as local woff2 by the build — no
// request ever leaves the origin for a font. See docs/LICENSES.md.
import '@fontsource-variable/inter';
// Geist (SIL OFL-1.1), self-hosted by next/font/local. The variables live on
// <html> because the --font-display token that reads them resolves at the
// root; declared any lower, the token sees nothing and falls back to Inter.
import { GeistMono } from 'geist/font/mono';
import { GeistSans } from 'geist/font/sans';
// Anek Latin (SIL OFL-1.1), self-hosted from @fontsource: titles and headline
// figures. The width axis is what sets it wide.
import '@fontsource-variable/anek-latin/wdth.css';
import './globals.css';
import { barColor } from '@nestedflow/tokens';
import { Splash } from '@/components/splash';
import { brand } from '@/lib/brand';
import { getEnv } from '@/lib/env';
import { parseTheme, THEME_COOKIE } from '@/lib/theme';

export const generateMetadata = (): Metadata => ({
  metadataBase: new URL(getEnv().APP_URL),
  title: { default: brand.name, template: `%s · ${brand.name}` },
  description: brand.description,
  applicationName: brand.name,
  robots: { index: false, follow: false },
  // The card a chat shows under a shared link.
  openGraph: {
    type: 'website',
    siteName: brand.name,
    title: brand.name,
    description: brand.tagline,
    images: [{ url: '/share.png', width: 1200, height: 630, alt: 'See where your money goes.' }],
  },
  // iPhones read their home-screen icon and full-screen mode from these.
  icons: { apple: '/icons/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: brand.shortName, statusBarStyle: 'default' },
});

export async function generateViewport(): Promise<Viewport> {
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  return { themeColor: barColor[theme] };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // White unless the visitor chose Black; rendered on the server so the
  // first paint is already the right theme.
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  // The proxy's per-request CSP nonce, which the splash's one inline script needs.
  const nonce = (await headers()).get('x-nonce') ?? undefined;

  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-theme={theme === 'light' ? 'light' : undefined}
      className={`${GeistSans.variable} ${GeistMono.variable}`}
    >
      <body className="min-h-dvh antialiased">
        <Splash nonce={nonce} />
        {children}
      </body>
    </html>
  );
}

import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';
import type { NextConfig } from 'next';

// Gives `next dev` the local database and bucket from wrangler.jsonc.
if (process.env.NODE_ENV === 'development')
  void initOpenNextCloudflareForDev({ environment: 'local' });

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  typedRoutes: true,
  /**
   * The bill reader's engine (Tesseract, compiled to WebAssembly) runs in a
   * worker loaded from /ocr. That worker gets its own policy: it may load its
   * own scripts, compile WebAssembly and fetch its language data from this
   * origin — and nothing else. The app's pages never get 'wasm-unsafe-eval'.
   */
  // Cloudflare serves these files before the app runs: keep public/_headers in step.
  async headers() {
    return [
      {
        source: '/ocr/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'",
          },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Cache-Control', value: 'public, max-age=604800' },
        ],
      },
      {
        // The service worker: served fresh every time, so an update reaches
        // phones on the next visit, and allowed to control the whole site.
        source: '/sw.js',
        headers: [
          { key: 'Content-Type', value: 'text/javascript; charset=utf-8' },
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
          { key: 'Content-Security-Policy', value: "default-src 'self'" },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
        ],
      },
      {
        // The statement PDF reader's worker and character maps: it may fetch
        // the maps from this origin and nothing else.
        source: '/pdf/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: "default-src 'none'; script-src 'self'; connect-src 'self'",
          },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Cache-Control', value: 'public, max-age=604800' },
        ],
      },
    ];
  },
  async redirects() {
    return [
      // Lifestyle was removed; Goals became a tab of Tasks. Old links and
      // bookmarks still land somewhere that exists.
      { source: '/habits', destination: '/today', permanent: false },
      { source: '/lifestyle/:path*', destination: '/today', permanent: false },
      { source: '/lifestyle', destination: '/today', permanent: false },
      { source: '/goals', destination: '/tasks/goals', permanent: true },
    ];
  },
  experimental: {
    // Server Actions already enforce an Origin check; this narrows it explicitly.
    serverActions: { bodySizeLimit: '2mb' },
  },
};

export default config;

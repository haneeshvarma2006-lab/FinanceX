# Nested Flow — Asset & Dependency License Inventory

**Compiled: 2026-12-11**, by reading the `license` field of each installed
package from `node_modules`. Every entry below was read from the package
actually installed, not assumed from memory.

## Summary

Every direct dependency but one is under a permissive licence — MIT,
Apache-2.0, ISC, BSD-2-Clause, BSD-3-Clause, or SIL OFL-1.1. The exception is
`web-push`, under **MPL-2.0**, a weak copyleft that applies file by file: it
runs only on the server, unmodified, and its terms ask for changes to its own
files to be shared only if those files are modified and distributed, neither
of which happens here. **No GPL, AGPL or LGPL licence appears among the direct
dependencies**, and nothing here restricts commercial use.

## Fonts

| Asset                                                       | Version | Licence         | How it is served                           |
| ----------------------------------------------------------- | ------- | --------------- | ------------------------------------------ |
| Inter (variable) via `@fontsource-variable/inter`           | 5.3.0   | **SIL OFL-1.1** | Self-hosted `.woff2`, bundled by the build |
| Geist Sans and Geist Mono via `geist`                       | 1.7.2   | **SIL OFL-1.1** | Self-hosted by `next/font/local`           |
| Geist in the phone app via `@expo-google-fonts/geist`       | 0.4.2   | **SIL OFL-1.1** | Bundled in the app, never downloaded       |
| Anek Latin (variable) via `@fontsource-variable/anek-latin` | 5.3.1   | **SIL OFL-1.1** | Self-hosted `.woff2`, bundled by the build |

The OFL permits bundling and commercial use. Its conditions — the font must not
be sold on its own, and a derivative must not use the reserved name — are both
satisfied: Inter, Geist and Anek Latin are shipped unmodified as part of
an application.

**No remote font loading.** Nothing is fetched from Google Fonts or any other
third-party font host at runtime. This is both a privacy property (no request
carrying the user's IP leaves the origin) and a Content Security Policy one —
`font-src` is `'self'`, so a remote font could not load even if one were added
by mistake.

## Icons

| Asset                 | Version | Licence | Notes                                              |
| --------------------- | ------- | ------- | -------------------------------------------------- |
| `lucide-react`        | 1.47.0  | **ISC** | Consistent stroke weight, used as React components |
| `lucide-react-native` | 1.96.0  | **ISC** | The same icons in the phone app                    |

Emoji are **not** used as interface icons anywhere. Icons are rendered as
inline SVG from the library, so no icon request leaves the origin either.

## Runtime dependencies

| Package                           | Version | Licence      |
| --------------------------------- | ------- | ------------ |
| `@fontsource-variable/inter`      | 5.3.0   | OFL-1.1      |
| `@fontsource-variable/anek-latin` | 5.3.1   | OFL-1.1      |
| `@noble/hashes`                   | 2.5.1   | MIT          |
| `@opennextjs/cloudflare`          | 1.21.2  | MIT          |
| `@tesseract.js-data/eng`          | 1.0.0   | MIT          |
| `arctic`                          | 3.7.0   | MIT          |
| `clsx`                            | 2.1.1   | MIT          |
| `date-fns`                        | 4.4.0   | MIT          |
| `drizzle-orm`                     | 0.45.2  | Apache-2.0   |
| `framer-motion`                   | 13.4.4  | MIT          |
| `geist`                           | 1.7.2   | OFL-1.1      |
| `jose`                            | 6.2.12  | MIT          |
| `lucide-react`                    | 1.47.0  | ISC          |
| `next`                            | 16.5.3  | MIT          |
| `pdfjs-dist`                      | 6.4.299 | Apache-2.0   |
| `perfect-freehand`                | 1.2.3   | MIT          |
| `react`                           | 19.3.0  | MIT          |
| `react-dom`                       | 19.3.0  | MIT          |
| `rrule`                           | 2.8.1   | BSD-3-Clause |
| `tailwind-merge`                  | 3.7.0   | MIT          |
| `tesseract.js`                    | 7.0.0   | Apache-2.0   |
| `uuidv7`                          | 1.2.1   | Apache-2.0   |
| `web-push`                        | 3.6.7   | MPL-2.0      |
| `zod`                             | 4.6.7   | MIT          |

In the phone app only:

| Package                                  | Version | Licence |
| ---------------------------------------- | ------- | ------- |
| `@react-native-community/datetimepicker` | 9.2.1   | MIT     |
| `@react-navigation/bottom-tabs`          | 7.24.0  | MIT     |
| `@react-navigation/native`               | 7.5.5   | MIT     |
| `@react-navigation/native-stack`         | 7.22.0  | MIT     |
| `expo`                                   | 58.1.5  | MIT     |
| `expo-font`                              | 58.0.12 | MIT     |
| `expo-haptics`                           | 58.0.8  | MIT     |
| `expo-secure-store`                      | 58.0.4  | MIT     |
| `expo-splash-screen`                     | 58.0.16 | MIT     |
| `expo-status-bar`                        | 58.0.6  | MIT     |
| `expo-system-ui`                         | 58.0.7  | MIT     |
| `react-native`                           | 0.88.2  | MIT     |
| `react-native-safe-area-context`         | 5.11.1  | MIT     |
| `react-native-screens`                   | 4.31.0  | MIT     |
| `react-native-svg`                       | 15.16.0 | MIT     |

### The bill reader

Scanning a bill runs Tesseract entirely in the browser. `tesseract.js`
(Apache-2.0) and its WebAssembly engine `tesseract.js-core` 7.0.0
(Apache-2.0, installed with it) are copied into `public/ocr` by
`scripts/copy-ocr-assets.mjs` at build time and served from this origin.
The English model is `eng.traineddata` from Tesseract's `tessdata_best`
(Apache-2.0), packaged by `@tesseract.js-data/eng` (MIT). Nothing is loaded
from a CDN, and no bill, photo or text is sent anywhere to be read.

Keeping a bill photo is separate and optional: the browser re-encodes it as a
smaller JPEG (which drops location and camera metadata) and it is stored in a
private Cloudflare R2 bucket.

### The statement reader

Reading a bank statement PDF also happens entirely in the browser. PDF.js
(`pdfjs-dist`, Apache-2.0, by Mozilla) and its worker are copied into
`public/pdf` by `scripts/copy-ocr-assets.mjs` at build time, with the Adobe
character maps some bank PDFs need to give back their text (BSD-3-Clause,
Adobe Systems, included in `pdfjs-dist`). The PDF and its password never leave
the device; only the rows a person chooses to import are sent.

### Push notifications

`web-push` (MPL-2.0) encrypts and signs push notifications on the server,
under `src/modules/push`. It is used as published, never modified, and never
sent to a browser; the browser side is the app's own service worker
(`public/sw.js`). The app icons in `public/icons` are rendered from the app's
own logo by `scripts/make-icons.mjs`.

## Installed but unused

`@vercel/blob`, `pg`, `@types/pg`, `@node-rs/argon2` and
`@fontsource/instrument-serif` are left from earlier versions. No code imports
them; `pnpm remove` them.

## Development dependencies

| Package                | Version | Licence           |
| ---------------------- | ------- | ----------------- |
| `@playwright/test`     | 1.63.0  | Apache-2.0        |
| `@tailwindcss/postcss` | 4.3.3   | MIT               |
| `@types/node`          | 26.6.2  | MIT               |
| `@types/react`         | 19.3.0  | MIT               |
| `@types/react-dom`     | 19.3.0  | MIT               |
| `@types/web-push`      | 3.6.4   | MIT               |
| `dotenv`               | 18.0.1  | BSD-2-Clause      |
| `drizzle-kit`          | 0.31.10 | MIT               |
| `eslint`               | 9.39.5  | MIT               |
| `eslint-config-next`   | 16.5.3  | MIT               |
| `postcss`              | 8.5.28  | MIT               |
| `prettier`             | 3.9.8   | MIT               |
| `tailwindcss`          | 4.3.3   | MIT               |
| `tsx`                  | 4.23.15 | MIT               |
| `typescript`           | 5.9.3   | Apache-2.0        |
| `vite`                 | 8.3.8   | MIT               |
| `vitest`               | 5.0.5   | MIT               |
| `wrangler`             | 4.177.0 | MIT OR Apache-2.0 |

## Vulnerability audit

`pnpm audit` — **no known vulnerabilities** as of 2026-09-20.

One moderate advisory was present before it was fixed: `esbuild <=0.25.0`
([GHSA-67mh-4wv8-2f99](https://github.com/advisories/GHSA-67mh-4wv8-2f99)),
reached transitively through `drizzle-kit → @esbuild-kit/*`. It is a
development-server issue and never reaches production, but it is resolved
rather than merely triaged, via a pnpm override pinning `esbuild >=0.25.0`.

## Original work

All UI design, layout, component styling, colour tokens, type scale, and copy in
this repository are original.

**From the supplied reference image**, only the general visual _direction_ was
taken: a dark foundation with restrained blue, mint, green and violet accents,
generous spacing, subtle borders. Deliberately **not** reproduced:

- its wordmark, logotype, or any lettering;
- its illustrations or decorative artwork;
- its icon set;
- its specific layout compositions;
- any marketing copy or taglines.

No screenshots, mockups, templates, stock imagery, or third-party design assets
have been copied into this repository. There are no image assets at all — every
visual element is CSS or an inline SVG icon from the ISC-licensed library above.

## Not verified

- Transitive dependency licences were **not** enumerated. Only direct
  dependencies were checked. A full tree audit (e.g. `license-checker`) should
  run before public release.
- No patent review of any kind has been performed.
- No legal review of licence compatibility has been performed. The observation
  that these licences are permissive and mutually compatible is a developer's
  reading, not advice.

## Maintenance

Re-run before each release:

```bash
pnpm audit            # vulnerability advisories
pnpm outdated         # version drift
```

Adding a dependency means adding it to this inventory and checking its licence
first, not afterwards.

## Added for the landing page (2026-09-27)

| Package         | Version | Licence                                              | Use                                                                                       |
| --------------- | ------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `geist`         | 1.7.2   | SIL Open Font License 1.1 (`npm view geist license`) | Geist Sans and Geist Mono, self-hosted via `next/font/local`; no third-party font request |
| `framer-motion` | 13.4.4  | MIT                                                  | Tabs, navigation, figures                                                                 |

Satoshi was requested alongside Geist and Inter but is **not** used: it is not
distributed on npm and ships under the Indian Type Foundry's own free-font
licence rather than an OSI or OFL licence, which was not reviewed.

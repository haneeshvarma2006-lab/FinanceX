/**
 * Nested Flow design tokens — the single source of truth.
 *
 * Authored as data, not as CSS, because React Native has no CSS. The web's
 * custom properties are *generated* from this file; a future mobile client
 * imports the same objects directly. Changing a value here changes both
 * clients, which is the only way two clients stay visually identical without
 * someone remembering to.
 *
 * Colour is OKLCH because it is perceptually uniform: two tokens with the same
 * lightness read as equally bright regardless of hue, so the domain accents
 * can differ in colour without one of them shouting over the others.
 */

export const typography = {
  /**
   * Geist first, everywhere — the app and the marketing page are one product
   * and read as one. Inter stays as the fallback while Geist loads and for
   * any glyph Geist does not cover.
   */
  fontSans:
    "var(--font-geist-sans), 'Inter Variable', 'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  fontMono: "ui-monospace, 'SF Mono', 'Cascadia Code', Menlo, monospace",

  /**
   * Geist, self-hosted from the `geist` package (SIL OFL 1.1) through
   * next/font/local — no request leaves the origin. The whole product is
   * set in it; these aliases exist so the landing components can name intent.
   */
  fontDisplay: "var(--font-geist-sans), 'Inter Variable', ui-sans-serif, system-ui, sans-serif",
  /**
   * Figures on the landing page: Geist Sans, set with tabular numerals by the
   * components. Proportional, not monospace — money set in a code face reads
   * as a terminal, not a finance product. Geist Mono is kept for rule text.
   */
  fontFigures: "var(--font-geist-sans), 'Inter Variable', ui-sans-serif, system-ui, sans-serif",
  fontCode: "var(--font-geist-mono), ui-monospace, 'SF Mono', Menlo, monospace",
  /**
   * Instrument Serif (SIL OFL 1.1, self-hosted from @fontsource): page titles
   * and the large headline figures only. One weight exists, so nothing set in
   * it is ever bolded — a synthesised bold serif is the fastest way to look
   * cheap.
   */
  fontSerif: "'Instrument Serif', ui-serif, Georgia, 'Times New Roman', serif",

  /**
   * Eight sizes. Enough for an information-dense product, few enough that
   * hierarchy has to come from weight, colour and space rather than from
   * ever-larger text.
   */
  size: {
    /** Only for a count inside a badge, where nothing smaller would fit. */
    '3xs': { size: '0.625rem', line: '1rem' },
    '2xs': { size: '0.6875rem', line: '1rem' },
    xs: { size: '0.75rem', line: '1.125rem' },
    sm: { size: '0.875rem', line: '1.375rem' },
    base: { size: '1rem', line: '1.5rem' },
    lg: { size: '1.125rem', line: '1.625rem' },
    xl: { size: '1.375rem', line: '1.75rem' },
    '2xl': { size: '1.75rem', line: '2.125rem' },
    '3xl': { size: '2.25rem', line: '2.5rem' },
    /** Serif page titles on a phone, and standalone headline figures. */
    display: { size: '2.75rem', line: '1.02' },
  },

  tracking: {
    tight: '-0.015em',
    wide: '0.08em',
    /** The wordmark and the eyebrows above it. Wide enough to read as set. */
    brand: '0.2em',
    /** Uppercase eyebrows and small labels in chips. */
    eyebrow: '0.14em',
    /** Large serif display type, drawn a touch tighter. */
    display: '-0.02em',
  },
} as const;

export const radius = {
  /** A single pixel, for cells too small for a real corner. */
  hairline: '1px',
  control: '0.75rem',
  card: '1.25rem',
  sheet: '1.5rem',
  /** The floating phone dock and its items. */
  dock: '1.75rem',
  dockItem: '1.375rem',
} as const;

/**
 * Elevation on the Midnight theme: near-black, soft and wide. A tight grey
 * shadow on a dark surface reads as a smudge, not as height.
 */
export const shadow = {
  /** A one-pixel lit top edge: what makes a dark panel read as a material. */
  edge: 'inset 0 1px 0 oklch(1 0 0 / 0.045)',
  raised: '0 1px 2px oklch(0% 0 0 / 0.45)',
  overlay: '0 10px 30px -6px oklch(0% 0 0 / 0.55), 0 2px 6px oklch(0% 0 0 / 0.3)',
  sheet: '0 28px 72px -12px oklch(0% 0 0 / 0.65), 0 8px 20px oklch(0% 0 0 / 0.35)',
} as const;

export const shadowLight = {
  /** On paper the highlight would be invisible, so light gets a rim instead. */
  edge: 'inset 0 1px 0 oklch(1 0 0 / 0.85)',
  raised: '0 1px 2px oklch(0.25 0.02 265 / 0.07)',
  overlay: '0 10px 30px -8px oklch(0.25 0.02 265 / 0.16), 0 2px 6px oklch(0.25 0.02 265 / 0.06)',
  sheet: '0 28px 72px -16px oklch(0.25 0.02 265 / 0.24), 0 8px 20px oklch(0.25 0.02 265 / 0.08)',
} as const;

/** Short, decelerating, never decorative. Past ~200ms reads as latency. */
export const motion = {
  /** How far a surface travels when it lifts. One pixel is the whole effect. */
  liftDistance: '1px',
  easeOutSoft: 'cubic-bezier(0.22, 1, 0.36, 1)',
  easeInOutSoft: 'cubic-bezier(0.4, 0, 0.2, 1)',
  durationInstant: '80ms',
  durationFast: '140ms',
  durationBase: '200ms',
} as const;

/** Named for the device class each one serves, not for a round number. */
export const breakpoints = {
  sm: '40rem',
  md: '48rem',
  lg: '64rem',
  xl: '80rem',
} as const;

/**
 * Midnight — the dark theme, and the default.
 *
 * Neutrals carry a trace of ink-blue (hue 265, chroma ~0.01), so the canvas
 * reads as deep night rather than as a switched-off screen. One signature
 * colour, Signal lime, marks what the person can act on — the primary
 * action, the active place, focus. The three domain accents and the money
 * signals keep their meanings and stay off everything else.
 */
export const dark = {
  surfaceSunken: 'oklch(0.13 0.008 265)',
  surfaceBase: 'oklch(0.155 0.009 265)',
  surfaceRaised: 'oklch(0.185 0.01 265)',
  surfaceOverlay: 'oklch(0.225 0.012 265)',
  surfaceInset: 'oklch(0.115 0.008 265)',

  borderSubtle: 'oklch(0.27 0.012 265)',
  borderStrong: 'oklch(0.36 0.014 265)',

  // Contrast on surfaceRaised: primary ~16:1, secondary ~11:1, muted ~6:1.
  textPrimary: 'oklch(0.97 0.004 265)',
  textSecondary: 'oklch(0.82 0.01 265)',
  textMuted: 'oklch(0.66 0.014 265)',

  accentTasks: 'oklch(0.7 0.15 245)',
  accentHabits: 'oklch(0.76 0.12 185)',
  accentFinance: 'oklch(0.76 0.15 162)',
  accentTrading: 'oklch(0.7 0.17 300)',

  /** Signal lime: the product's own colour. `--accent` points here. */
  accentBrand: 'oklch(0.9 0.19 122)',
  // What sits on lime: a near-black olive, ~14:1.
  accentContrast: 'oklch(0.2 0.04 125)',
  accentSoft: 'oklch(0.9 0.19 122 / 0.12)',

  positive: 'oklch(0.78 0.16 155)',
  positiveSoft: 'oklch(0.78 0.16 155 / 0.14)',
  negative: 'oklch(0.7 0.19 22)',
  negativeSoft: 'oklch(0.7 0.19 22 / 0.14)',
  warning: 'oklch(0.83 0.15 78)',
  warningSoft: 'oklch(0.83 0.15 78 / 0.14)',

  focusRing: 'oklch(0.9 0.19 122)',
} as const;

/**
 * Paper — the light theme. Warm off-white canvas with pure-white cards that
 * lift from it, cool ink for text. Lime would vanish on paper, so the signal
 * colour drops to a leaf green that holds AA under white text and as text.
 */
export const light = {
  surfaceSunken: 'oklch(0.972 0.005 90)',
  surfaceBase: 'oklch(0.985 0.003 90)',
  surfaceRaised: 'oklch(1 0 0)',
  surfaceOverlay: 'oklch(0.962 0.005 90)',
  surfaceInset: 'oklch(0.955 0.006 90)',

  borderSubtle: 'oklch(0.91 0.007 90)',
  borderStrong: 'oklch(0.84 0.01 90)',

  // Contrast on white: primary ~16:1, secondary ~9:1, muted ~5:1.
  textPrimary: 'oklch(0.2 0.015 265)',
  textSecondary: 'oklch(0.4 0.015 265)',
  textMuted: 'oklch(0.53 0.015 265)',

  accentTasks: 'oklch(0.53 0.19 255)',
  accentHabits: 'oklch(0.54 0.11 185)',
  accentFinance: 'oklch(0.55 0.13 162)',
  accentTrading: 'oklch(0.52 0.22 300)',

  accentBrand: 'oklch(0.5 0.15 135)',
  accentContrast: 'oklch(1 0 0)',
  accentSoft: 'oklch(0.5 0.15 135 / 0.1)',

  positive: 'oklch(0.52 0.14 155)',
  positiveSoft: 'oklch(0.52 0.14 155 / 0.1)',
  negative: 'oklch(0.54 0.2 25)',
  negativeSoft: 'oklch(0.54 0.2 25 / 0.1)',
  warning: 'oklch(0.58 0.14 70)',
  warningSoft: 'oklch(0.58 0.14 70 / 0.12)',

  focusRing: 'oklch(0.5 0.15 135)',
} as const;

/**
 * The shape both themes satisfy. Widened to `string` on purpose: the literal
 * type of `dark` would make `light` — a different set of values for the same
 * names — fail to be a `ColorScheme` at all.
 */
/**
 * The marketing palette, in both themes. The landing page reads these as
 * `--brand-*`; they follow `data-theme` exactly as the app's tokens do, so
 * the whole site switches together.
 */
export const brandPalette = {
  canvas: 'oklch(0.13 0.008 265)',
  card: 'oklch(0.175 0.01 265)',
  line: 'oklch(0.27 0.012 265)',
  ink: 'oklch(0.97 0.004 265)',
  inkMuted: 'oklch(0.72 0.012 265)',
  inkSubtle: 'oklch(0.56 0.014 265)',
  tasks: 'oklch(0.7 0.15 245)',
  finance: 'oklch(0.76 0.15 162)',
  trading: 'oklch(0.7 0.17 300)',
  signal: 'oklch(0.9 0.19 122)',
} as const;

export const brandPaletteLight: Record<keyof typeof brandPalette, string> = {
  canvas: 'oklch(0.972 0.005 90)',
  card: 'oklch(1 0 0)',
  line: 'oklch(0.9 0.007 90)',
  ink: 'oklch(0.2 0.015 265)',
  inkMuted: 'oklch(0.42 0.015 265)',
  inkSubtle: 'oklch(0.55 0.015 265)',
  tasks: 'oklch(0.53 0.19 255)',
  finance: 'oklch(0.55 0.13 162)',
  trading: 'oklch(0.52 0.22 300)',
  signal: 'oklch(0.5 0.15 135)',
};

export type ColorScheme = Record<keyof typeof dark, string>;
export const themes = { dark, light } as const;

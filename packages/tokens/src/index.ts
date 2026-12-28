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
   * Anek Latin (Ek Type, SIL OFL 1.1, self-hosted from @fontsource): page
   * titles and headline figures. Chosen because it was drawn alongside the
   * Indian scripts, so the rupee sign is its own and not a fallback glyph.
   */
  fontDisplay:
    "'Anek Latin Variable', var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif",
  /**
   * Figures on the landing page: Geist Sans, set with tabular numerals by the
   * components. Proportional, not monospace — money set in a code face reads
   * as a terminal, not a finance product. Geist Mono is kept for rule text.
   */
  fontFigures: "var(--font-geist-sans), 'Inter Variable', ui-sans-serif, system-ui, sans-serif",
  fontCode: "var(--font-geist-mono), ui-monospace, 'SF Mono', Menlo, monospace",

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
    /** Standalone headline figures. */
    display: { size: '2.75rem', line: '1.02' },
  },

  tracking: {
    tight: '-0.015em',
    wide: '0.08em',
    /** The wordmark and the eyebrows above it. Wide enough to read as set. */
    brand: '0.2em',
    /** Large display type, drawn a touch tighter. */
    display: '-0.02em',
  },
} as const;

export const radius = {
  /** A single pixel, for cells too small for a real corner. */
  hairline: '1px',
  control: '0.5rem',
  card: '0.75rem',
  sheet: '1rem',
} as const;

/**
 * Elevation on the dark theme: near-black, soft and wide. A tight grey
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
  raised: '0 1px 2px oklch(0.25 0.02 264 / 0.07)',
  overlay: '0 10px 30px -8px oklch(0.25 0.02 264 / 0.16), 0 2px 6px oklch(0.25 0.02 264 / 0.06)',
  sheet: '0 28px 72px -16px oklch(0.25 0.02 264 / 0.24), 0 8px 20px oklch(0.25 0.02 264 / 0.08)',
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
 * Graphite — the dark theme.
 *
 * One accent in the whole product: cobalt. It marks what a person can act on
 * and the one figure that matters on a screen. The area colours are steps of
 * the same blue, for telling chart segments apart, so red and green are left
 * to mean only one thing: money lost and money made.
 */
export const dark = {
  surfaceSunken: 'oklch(0.165 0.008 262)',
  surfaceBase: 'oklch(0.185 0.008 262)',
  surfaceRaised: 'oklch(0.205 0.009 262)',
  surfaceOverlay: 'oklch(0.255 0.011 262)',
  surfaceInset: 'oklch(0.18 0.008 262)',

  borderSubtle: 'oklch(0.29 0.011 262)',
  borderStrong: 'oklch(0.42 0.014 262)',

  textPrimary: 'oklch(0.97 0.003 262)',
  textSecondary: 'oklch(0.82 0.008 262)',
  textMuted: 'oklch(0.69 0.012 262)',

  accentTasks: 'oklch(0.72 0.15 264)',
  accentHabits: 'oklch(0.8 0.08 230)',
  accentFinance: 'oklch(0.8 0.1 240)',
  accentTrading: 'oklch(0.66 0.16 275)',

  /** Cobalt: the product's own colour. `--accent` points here. */
  accentBrand: 'oklch(0.72 0.15 264)',
  accentContrast: 'oklch(0.16 0.04 264)',
  accentSoft: 'oklch(0.72 0.15 264 / 0.14)',
  /** The solid block behind the number that matters. Deep in both themes. */
  slab: 'oklch(0.45 0.21 264)',
  slabInk: 'oklch(1 0 0)',
  /** The sun in the sky on Today. A picture only, never a meaning. */
  sun: 'oklch(0.88 0.14 90)',

  positive: 'oklch(0.78 0.16 155)',
  positiveSoft: 'oklch(0.78 0.16 155 / 0.14)',
  negative: 'oklch(0.72 0.17 22)',
  negativeSoft: 'oklch(0.72 0.17 22 / 0.14)',
  warning: 'oklch(0.83 0.15 78)',
  warningSoft: 'oklch(0.83 0.15 78 / 0.14)',

  focusRing: 'oklch(0.72 0.15 264)',
} as const;

/** Paper — the light theme, and the default: a clean white statement. */
export const light = {
  surfaceSunken: 'oklch(0.972 0.004 262)',
  surfaceBase: 'oklch(0.985 0.002 262)',
  surfaceRaised: 'oklch(1 0 0)',
  surfaceOverlay: 'oklch(0.95 0.006 262)',
  surfaceInset: 'oklch(0.982 0.003 262)',

  borderSubtle: 'oklch(0.905 0.007 262)',
  borderStrong: 'oklch(0.78 0.012 262)',

  textPrimary: 'oklch(0.19 0.025 264)',
  textSecondary: 'oklch(0.4 0.02 264)',
  textMuted: 'oklch(0.52 0.018 264)',

  accentTasks: 'oklch(0.47 0.23 264)',
  accentHabits: 'oklch(0.51 0.1 230)',
  accentFinance: 'oklch(0.52 0.13 245)',
  accentTrading: 'oklch(0.36 0.12 270)',

  accentBrand: 'oklch(0.47 0.23 264)',
  accentContrast: 'oklch(1 0 0)',
  accentSoft: 'oklch(0.47 0.23 264 / 0.08)',
  slab: 'oklch(0.47 0.23 264)',
  slabInk: 'oklch(1 0 0)',
  sun: 'oklch(0.88 0.14 90)',

  positive: 'oklch(0.5 0.13 155)',
  positiveSoft: 'oklch(0.5 0.13 155 / 0.1)',
  negative: 'oklch(0.53 0.2 25)',
  negativeSoft: 'oklch(0.53 0.2 25 / 0.1)',
  warning: 'oklch(0.53 0.12 70)',
  warningSoft: 'oklch(0.53 0.12 70 / 0.12)',

  focusRing: 'oklch(0.47 0.23 264)',
} as const;

/** `surfaceBase` as sRGB, for browser bars and installers that cannot read OKLCH. */
export const barColor = { light: '#f9fafb', dark: '#111316' } as const;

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
  canvas: dark.surfaceSunken,
  card: dark.surfaceRaised,
  line: dark.borderSubtle,
  ink: dark.textPrimary,
  inkMuted: dark.textSecondary,
  inkSubtle: dark.textMuted,
  tasks: dark.accentTasks,
  finance: dark.accentFinance,
  trading: dark.accentTrading,
  signal: dark.accentBrand,
} as const;

export const brandPaletteLight: Record<keyof typeof brandPalette, string> = {
  canvas: light.surfaceRaised,
  card: light.surfaceSunken,
  line: light.borderSubtle,
  ink: light.textPrimary,
  inkMuted: light.textSecondary,
  inkSubtle: light.textMuted,
  tasks: light.accentTasks,
  finance: light.accentFinance,
  trading: light.accentTrading,
  signal: light.accentBrand,
};

export type ColorScheme = Record<keyof typeof dark, string>;
export const themes = { dark, light } as const;

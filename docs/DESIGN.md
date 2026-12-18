# NestedFlow design language: "Midnight Ledger"

This is the design system the app is built on. The token values themselves
live in `packages/tokens/src/index.ts`; this page explains how to use them.

## The idea

A calm, editorial, premium finance product. It should look like a well-made
ledger at night, not like a gaming dashboard. There is one signature colour,
**Signal lime**. It marks what you can act on: the primary action, where you
are in the app, and keyboard focus. Everything else is quiet ink on layered
surfaces.

## Themes

- **Midnight** (dark, the default). The neutrals carry a trace of ink-blue
  (hue 265), so the screen reads as night rather than as a monitor that is
  switched off.
- **Paper** (light). A warm off-white page, pure-white cards and cool ink
  text. On paper, lime becomes a leaf green so it still passes AA contrast.

## Colour (Tailwind utilities)

| Use                                                           | Utility                                                                         |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Page canvas                                                   | `bg-surface-sunken` (set on body; do not repeat it)                             |
| Card / panel                                                  | `bg-surface-raised` + `border border-border-subtle` (or the `ui-card` utility)  |
| Hover / pressed well, chips                                   | `bg-surface-overlay` (often `/60`)                                              |
| Inputs, sunken wells, tracks                                  | `bg-surface-inset`                                                              |
| Floating chrome (dock, popovers)                              | `ui-glass` utility                                                              |
| Text                                                          | `text-text-primary`, `text-text-secondary`, `text-text-muted`                   |
| Signal (primary action, active, focus)                        | `bg-accent text-accent-contrast`, `text-accent`, `bg-accent-soft`               |
| Domain colours (only to mark which area something belongs to) | `text-tasks`/`bg-tasks/14`, `finance`, `trading`, `habits`; goals use `warning` |
| Money direction                                               | `text-positive` / `text-negative` (always with a sign or label too)             |

Rules:

- Never put a raw hex value or a one-off colour in a component.
- No radial "wash" glows behind cards or titles, and no gradient text. Those
  were the old look.
- Domain colour appears in small doses: an icon chip, a dot, a 2px top edge,
  a chart series. It never tints a whole card's background.
- Lime marks only the single most important action in a view. Secondary
  actions use the `secondary` or `ghost` Button styles.

## Type

- **Instrument Serif** (`font-serif`) is for page titles (`PageHeader` already
  does this), big hero figures that stand alone (for example a net-worth
  number), sheet titles and section-level display headings. It comes in one
  weight only: always use `font-normal` and never bold it. Sizes:
  `text-display` (2.75rem) up to `text-6xl`, with `tracking-display`.
- **Geist** (the default sans) is for everything else. Card titles are
  `text-base font-semibold tracking-tight`. Body text is `text-sm`. Labels are
  `text-xs text-text-muted`. Eyebrows are
  `text-2xs font-semibold tracking-eyebrow uppercase`.
- Money in rows and tables always uses the `numeric` class (tabular figures),
  in Geist.

## Shape and space

- Radii: cards use `rounded-[var(--radius-card)]` (1.25rem); controls use
  `rounded-[var(--radius-control)]` (0.75rem); buttons, chips and segmented
  tabs are pills (`rounded-full`); inner tiles use `rounded-2xl`/`rounded-xl`.
- Spacing is generous. Cards are padded `px-5 sm:px-6` with `py-5`. Gaps
  between sections are `gap-6` to `gap-8`.
- Layout is bento-style on wide screens: use `grid gap-4 lg:grid-cols-3` (or
  12 columns) and let the important tile span two columns. Stack into one
  column on a phone.
- Rows inside cards are separated by `divide-y divide-border-subtle/70`. Row
  hover is `hover:bg-surface-overlay/40`.

## Elevation

- Use `shadow-[var(--shadow-raised),var(--shadow-edge)]` on cards and
  `shadow-(--shadow-overlay)` on popovers and menus.
- Avoid heavy shadows on content.

## Motion

- Motion is short and decelerating: `duration-[var(--duration-fast)]` and
  `ease-(--ease-out-soft)`.
- Nothing loops on a screen that is used all day.
- Respect `prefers-reduced-motion`: the existing `.enter`, `.cascade` and
  `.stat-roll` classes already do.

## Shared building blocks (in `src/components/ui`)

- `PageHeader`: a serif title, the eyebrow in a chip, and an action slot.
- `Card`, `CardHeader`, `CardBody`, `CardAction`.
- `StatRow` and `Stat`.
- `Button`, with variants primary (lime), secondary, ghost and danger. All are
  pills.
- `Badge`, `Progress`, `Money`, `SegmentTabs`, `Sheet`, form fields, and
  `EmptyState`/`states`.

Prefer these over hand-rolled copies. A hand-styled link that acts as a
primary button uses
`inline-flex h-10 items-center gap-2 rounded-full bg-accent px-4.5 text-sm font-semibold text-accent-contrast hover:bg-accent/90`.

## App frame

- Desktop (from `lg`): a fixed 16rem sidebar. It holds the wordmark, the main
  navigation with a coloured active bar, and the signed-in person. Utility
  controls (theme, bell, account) sit at the top right.
- Phone and tablet: a glass top bar and a floating glass tab dock at the
  bottom, with "More" for the secondary sections.

## Invariants (enforced by `tests/unit/architecture.test.ts`)

- Never use an arbitrary Tailwind length (`text-[13px]`, `h-[36rem]`). Use the
  type scale, the spacing scale or a token, and add a token in
  `packages/tokens` when nothing fits.
- Never write a raw colour outside `packages/tokens`.

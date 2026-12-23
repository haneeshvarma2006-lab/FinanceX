# NestedFlow design language: cobalt on white

The token values live in `packages/tokens/src/index.ts`; this page explains
how to use them.

## The idea

A clean printed statement. White pages, near-black ink, thin rules, and one
colour: **cobalt**. Cobalt marks what you can act on and, as one solid block
per screen, the figure that matters most. White is the default theme; Black is
the same design on near-black, with a lighter cobalt so it stays readable.

## Colour (Tailwind utilities)

| Use                                     | Utility                                                           |
| --------------------------------------- | ----------------------------------------------------------------- |
| Page                                    | `bg-surface-sunken` (set on body; do not repeat it)               |
| Card / panel                            | `bg-surface-raised` + `border border-border-subtle`               |
| Hover, chips                            | `bg-surface-overlay`                                              |
| Inputs, tracks                          | `bg-surface-inset`                                                |
| The one solid block                     | `bg-slab text-slab-ink`                                           |
| Primary action, active, focus           | `bg-accent text-accent-contrast`, `text-accent`, `bg-accent-soft` |
| Text                                    | `text-text-primary`, `text-text-secondary`, `text-text-muted`     |
| Which area something belongs to (small) | `text-tasks`, `text-finance`, `text-trading`, `text-habits`       |
| Money direction                         | `text-positive`, `text-negative`, always with a sign or label too |

- One slab per screen, one primary button per view.
- Every text colour keeps a contrast of at least 4.5 on every surface.
- No gradients, glows, or glass.

## Type

- **Anek Latin** (`font-display`), wide and heavy: page titles and the big
  figures, with `tracking-display`.
- **Geist** (the default): everything else. Money in rows and tables uses the
  `numeric` class.

## Shape

- Radii are 0.5, 0.75 and 1 rem. Only avatars and dots are round.
- Panels sit edge to edge, separated by one-pixel rules rather than gaps and
  shadows. Shadows are for things that float: menus and sheets.

## App frame

- Desktop: one bar across the top.
- Phone: a flat tab bar at the bottom, with a More sheet for the rest.

## Motion

Short and decelerating, nothing loops, and `prefers-reduced-motion` is
respected (`.enter`, `.cascade` and `.stat-roll` already do).

## Invariants (enforced by `tests/unit/architecture.test.ts`)

- Never use an arbitrary Tailwind length (`text-[13px]`, `h-[36rem]`). Use the
  type scale, the spacing scale or a token, and add a token in
  `packages/tokens` when nothing fits.
- Never write a raw colour outside `packages/tokens`.

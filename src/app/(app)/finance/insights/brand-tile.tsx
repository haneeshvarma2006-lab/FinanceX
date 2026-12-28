import type { Look, Paint } from '@nestedflow/domain/finance';

/** Each theme's own colour. A browser too old for it keeps the text's colour, or the light fill. */
export const shade = (look: Look, part: keyof Paint) =>
  `light-dark(${look.light[part]}, ${look.dark[part]})`;

/** A name's first letter, on the colour people know it by. */
export function BrandTile({ name, look }: { name: string; look: Look }) {
  return (
    <span
      aria-hidden
      className="grid size-8 shrink-0 place-items-center rounded-[var(--radius-control)] text-sm font-semibold text-text-primary"
      style={{ backgroundColor: shade(look, 'fill'), color: shade(look, 'ink') }}
    >
      {[...name.trim()][0]?.toUpperCase()}
    </span>
  );
}

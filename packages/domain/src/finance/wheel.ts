import { brandColour } from './categorize';

/** A fill, what is written on it, and the same colour dark or light enough to be read as words. */
export type Paint = { fill: string; ink: string; word: string };
export type Look = { light: Paint; dark: Paint };

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const brightness = (hex: string) =>
  channels(hex)
    .map((c) => c / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i]!, 0);
export function contrast(a: string, b: string): number {
  const [low, high] = [brightness(a), brightness(b)].sort((x, y) => x - y);
  return (high! + 0.05) / (low! + 0.05);
}

const apart = (a: string, b: string) =>
  Math.hypot(...channels(a).map((c, i) => c - channels(b)[i]!));

/** Moves a colour away from what is behind it, just until it can be told apart. */
function seenOn(hex: string, behind: string, least: number): string {
  const end = brightness(behind) > 0.5 ? 0 : 255;
  for (let step = 0; step < 20; step += 1) {
    const mixed = channels(hex).map((c) => Math.round(c + ((end - c) * step) / 20));
    const colour = `#${mixed.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
    if (contrast(colour, behind) >= least) return colour;
  }
  return end ? '#ffffff' : '#000000';
}

function paint(hex: string, behind: string): Paint {
  const fill = seenOn(hex, behind, 1.5);
  return {
    fill,
    ink: contrast(fill, '#ffffff') >= 3 ? '#ffffff' : '#14171f',
    word: seenOn(hex, behind, 4.5),
  };
}
const look = (light: string, dark = light): Look => ({
  light: paint(light, '#ffffff'),
  dark: paint(dark, '#1c1e24'),
});

/** Zomato in red, Swiggy in orange. Undefined for a place with no colour of its own. */
export function brandLook(name: string): Look | undefined {
  const colour = brandColour(name);
  return colour ? look(colour) : undefined;
}

/** For everything else: eight that stay apart for colour-blind eyes too, on white and on black. */
const OTHERS = [
  ['#257de0', '#338ced'],
  ['#f47230', '#e76624'],
  ['#00b894', '#00a888'],
  ['#f2a600', '#d28e05'],
  ['#ee7fac', '#e24d8b'],
  ['#008a17', '#0aac23'],
  ['#6a4ce2', '#9887ef'],
  ['#ec4647', '#eb6263'],
].map(([light, dark]) => look(light!, dark));
/** For what is not one thing: no category, and all the small ones together. */
export const PLAIN_LOOK = look('#9aa1af', '#6b7280');

export type Slice = {
  id: string;
  name: string;
  spentMinor: bigint;
  /** Where it starts and how much of the wheel it takes, from 0 to 1. */
  from: number;
  share: number;
  look: Look;
};

const NAMED = 6;

/**
 * Spending as a wheel, biggest first: the first six by name, the rest as one.
 * `id: 'none'` is what has no category, which gets no colour either.
 */
export function wheelOf(
  rows: readonly { id: string; name: string; spentMinor: bigint }[],
): Slice[] {
  const spent = rows.filter((r) => r.spentMinor > 0n);
  const total = spent.reduce((sum, r) => sum + r.spentMinor, 0n);
  // One left over keeps its name.
  const cut = spent.length <= NAMED + 1 ? spent.length : NAMED;
  const rest = spent.slice(cut).reduce((sum, r) => sum + r.spentMinor, 0n);
  const shown = spent.slice(0, cut);
  if (rest > 0n) shown.push({ id: 'rest', name: 'Everything else', spentMinor: rest });

  // A colour too like one of the brands here would be mistaken for it.
  const brands = shown.flatMap((row) => brandLook(row.name) ?? []);
  const taken = new Set(
    OTHERS.flatMap((other, n) =>
      brands.some((b) => apart(b.light.fill, other.light.fill) < 110) ? [n] : [],
    ),
  );
  const colour = ({ id, name }: { id: string; name: string }) => {
    if (id === 'none' || id === 'rest') return PLAIN_LOOK;
    const own = brandLook(name);
    if (own) return own;
    // A name keeps its colour from month to month, unless a bigger one has it.
    let n = [...name.toLowerCase()].reduce((h, c) => (h * 31 + c.codePointAt(0)!) % 9973, 7);
    while (taken.size < OTHERS.length && taken.has(n % OTHERS.length)) n += 1;
    taken.add(n % OTHERS.length);
    return OTHERS[n % OTHERS.length]!;
  };

  let from = 0;
  return shown.map((row) => {
    const share = Number((row.spentMinor * 1_000_000n) / total) / 1_000_000;
    const slice = { ...row, from, share, look: colour(row) };
    from += share;
    return slice;
  });
}

/** The slice under a finger `dx` right of the middle and `dy` below it. The wheel starts at the top. */
export function sliceAt<T extends { from: number }>(
  slices: readonly T[],
  dx: number,
  dy: number,
): T | undefined {
  const turn = (Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1;
  return [...slices].reverse().find((s) => turn >= s.from);
}

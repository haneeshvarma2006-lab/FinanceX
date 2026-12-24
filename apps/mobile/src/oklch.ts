/** The shared colours are OKLCH, which React Native cannot read: `oklch(L C H / A)` to rgba(). */
export function toRgb(oklch: string): string {
  const [l = 0, c = 0, h = 0, alpha = 1] = (oklch.match(/[\d.]+/g) ?? []).map(Number);
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const channel = (linear: number) => {
    const v = linear <= 0.0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055;
    return Math.round(Math.min(1, Math.max(0, v)) * 255);
  };
  const r = channel(4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S);
  const g = channel(-1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S);
  const blue = channel(-0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S);
  return `rgba(${r}, ${g}, ${blue}, ${alpha})`;
}

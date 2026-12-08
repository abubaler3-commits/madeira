import { hexToLinear } from './util';

// The whole video lives in a restrained palette: ink, bone, and one signal colour.
// One rare accent (acid, the shrooms moment) — see docs/TREATMENT.md.
export const HEX = {
  ink: '#060A13', // background black (slightly warm)
  ink2: '#0D1422', // raised black (panels, paper-in-the-dark)
  graphite: '#2B3850', // dim lines, secondary text
  ash: '#7D8AA2', // mid grey
  bone: '#F2ECDF', // paper white, primary text
  signal: '#F0B54A', // hazard orange: the spark, the fuse, P(doom)
  ember: '#FFD98E', // hotter, lighter orange for cores/highlights
  blood: '#A9622A', // deep red-orange for shadows of signal
  acid: '#7ED3C1', // acid: only for the shrooms moment
} as const;

export type PaletteKey = keyof typeof HEX;

/** Linear RGB triplets for GL uniforms. */
export const LIN: Record<PaletteKey, [number, number, number]> = Object.fromEntries(
  Object.entries(HEX).map(([k, v]) => [k, hexToLinear(v)]),
) as Record<PaletteKey, [number, number, number]>;

/** CSS rgba() for Canvas2D. */
export function rgba(key: PaletteKey | string, a = 1): string {
  const hex = (HEX as Record<string, string>)[key] ?? key;
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// Plotter geometry for the "drafting sheet" style: strokes are polylines in a station's local
// coordinates (y down, drawing centred on 0,0, roughly within radius 440). Pure functions only.
import { LIN } from '../engine/palette';
import { TAU, clamp, lerp, hash, noise1 } from '../engine/util';

export type RGB = [number, number, number];
export interface Stroke { p: number[]; w: number; c: RGB; a: number; inst?: boolean }

const k = (c: RGB, s: number): RGB => [c[0] * s, c[1] * s, c[2] * s];
export const COL = {
  gold: k(LIN.signal, 1.9),
  ember: k(LIN.ember, 2.4),
  bone: k(LIN.bone, 0.95),
  ash: k(LIN.ash, 0.55),
  teal: k(LIN.acid, 1.15),
  dim: k(LIN.graphite, 1.4),
  blood: k(LIN.blood, 1.6),
};
export const mixC = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Collects strokes in plotting order. */
export class Pen {
  s: Stroke[] = [];
  line(p: number[], w = 3, c: RGB = COL.gold, a = 1) { if (p.length >= 4 && a > 0.002) this.s.push({ p, w, c, a }); return this; }
  /** Appears whole when the pen reaches it (dots, tiny marks). */
  dot(x: number, y: number, r = 3, c: RGB = COL.gold, a = 1) { if (a > 0.002) this.s.push({ p: [x, y, x + 0.01, y], w: r * 2, c, a, inst: true }); return this; }
}

// ------------------------------------------------------------------ shapes (flat [x,y,...] arrays)
export function arc(cx: number, cy: number, r: number, a0 = 0, a1 = TAU, n = 64, ry = r) {
  const o: number[] = [];
  for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); o.push(cx + Math.cos(a) * r, cy + Math.sin(a) * ry); }
  return o;
}
export const circle = (cx: number, cy: number, r: number, n = 72) => arc(cx, cy, r, 0, TAU, n);
export function poly(pts: [number, number][], close = false) {
  const o: number[] = [];
  for (const [x, y] of pts) o.push(x, y);
  if (close && pts.length) o.push(pts[0]![0], pts[0]![1]);
  return o;
}
export function rect(x: number, y: number, w: number, h: number) { return poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true); }
export function seg(ax: number, ay: number, bx: number, by: number) { return [ax, ay, bx, by]; }
/** Sample f(s) for s in 0..1. */
export function fn(n: number, f: (s: number) => [number, number]) {
  const o: number[] = [];
  for (let i = 0; i <= n; i++) { const [x, y] = f(i / n); o.push(x, y); }
  return o;
}
export function star(cx: number, cy: number, R: number, r: number, n: number, rot = 0) {
  const o: number[] = [];
  for (let i = 0; i <= n * 2; i++) {
    const a = rot + (i * Math.PI) / n - Math.PI / 2, rr = i % 2 ? r : R;
    o.push(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  return o;
}
/** Eight-pointed star built from two squares (khatam). Returns two closed polylines. */
export function khatam(cx: number, cy: number, R: number, rot = 0) {
  const sq = (a0: number) => { const o: number[] = []; for (let i = 0; i <= 4; i++) { const a = a0 + i * TAU / 4; o.push(cx + Math.cos(a) * R, cy + Math.sin(a) * R); } return o; };
  return [sq(rot + Math.PI / 4), sq(rot)];
}
export function quad(ax: number, ay: number, cx: number, cy: number, bx: number, by: number, n = 24) {
  return fn(n, (s) => [(1 - s) * (1 - s) * ax + 2 * (1 - s) * s * cx + s * s * bx, (1 - s) * (1 - s) * ay + 2 * (1 - s) * s * cy + s * s * by]);
}
/** Transform a flat array. */
export function xf(p: number[], dx = 0, dy = 0, rot = 0, sc = 1) {
  const c = Math.cos(rot) * sc, s = Math.sin(rot) * sc, o = new Array(p.length);
  for (let i = 0; i < p.length; i += 2) { o[i] = p[i]! * c - p[i + 1]! * s + dx; o[i + 1] = p[i]! * s + p[i + 1]! * c + dy; }
  return o as number[];
}
/** Keep the part of a polyline in [f0, f1] of its length. */
export function sub(p: number[], f0: number, f1: number) {
  f0 = clamp(f0); f1 = clamp(f1);
  if (f1 <= f0) return [];
  const L = plen(p); const a = f0 * L, b = f1 * L; const o: number[] = [];
  let acc = 0;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const x0 = p[i]!, y0 = p[i + 1]!, x1 = p[i + 2]!, y1 = p[i + 3]!; const l = Math.hypot(x1 - x0, y1 - y0);
    const s0 = acc, s1 = acc + l; acc = s1;
    if (s1 < a || s0 > b || l === 0) continue;
    const u0 = clamp((a - s0) / l), u1 = clamp((b - s0) / l);
    if (!o.length) o.push(lerp(x0, x1, u0), lerp(y0, y1, u0));
    o.push(lerp(x0, x1, u1), lerp(y0, y1, u1));
  }
  return o;
}
export function plen(p: number[]) { let L = 0; for (let i = 0; i + 3 < p.length; i += 2) L += Math.hypot(p[i + 2]! - p[i]!, p[i + 3]! - p[i + 1]!); return L; }
/** Hand-drawn wobble (deterministic). */
export function wob(p: number[], amp = 1.2, seed = 1) {
  const o = p.slice();
  for (let i = 0; i < o.length; i += 2) { o[i] += noise1(i * 0.07, seed) * amp; o[i + 1] += noise1(i * 0.07, seed + 9) * amp; }
  return o;
}
export const rnd = (...xs: number[]) => hash(...xs);
export { TAU, clamp, lerp };

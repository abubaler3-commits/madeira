// Shared Arabic overlay for every concept: header, the recited verse (words lit as recited, with a
// verse-end marker) and Ibn Kathir's tafsir (verbatim Arabic from al-Yasir) in a panel. Screen space.
import type { Lyrics } from '../engine/lyrics';
import { W, H } from '../engine/gl';
import { rgba } from '../engine/palette';
import { clamp, ease } from '../engine/util';

export const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
export const toAr = (n: number) => String(n).split('').map((d) => AR_DIGITS[+d]).join('');
const st = (a: number, b: number, x: number) => clamp((x - a) / (b - a));
const TAU = Math.PI * 2;

export interface Seg { n: number; vn: number; T: number; E: number; words: { w: string; start: number; end: number }[]; rows: { i: number; x: number; w: number; y: number }[]; tf: string[]; rep: boolean }
export type Theme = 'dark' | 'paper';

let SEGS: Seg[] | null = null;
let OUT = 0;

/** Segment table (index 0 = basmala, 1..33 = recited segments), built once and shared by all scenes. */
export async function segs(ly: Lyrics): Promise<Seg[]> {
  if (SEGS) return SEGS;
  const tf = (await (await fetch('data/tafsir_ar.json')).json()) as Record<string, string[]>;
  const L = ly.lines as any[];
  const mc = document.createElement('canvas').getContext('2d')!;
  const out: Seg[] = [];
  L.forEach((l, i) => {
    const size = 84; mc.font = `${size}px "AmiriQuran"`; mc.direction = 'rtl';
    const words = l.words.map((w: any) => ({ w: w.w, start: w.start, end: w.end }));
    const ws = words.map((w: any) => mc.measureText(w.w).width), gap = size * 0.32;
    const rows: number[][] = [[]]; let rw = 0;
    ws.forEach((w: number, k: number) => { const r = rows[rows.length - 1]!; if ((rw + w > 900 || r.length >= 5) && r.length) { rows.push([]); rw = 0; } rows[rows.length - 1]!.push(k); rw += w + gap; });
    const lh = 148, placed: Seg['rows'] = [];
    rows.forEach((rr, ri) => { const tot = rr.reduce((s, k) => s + ws[k]!, 0) + gap * (rr.length - 1); let xr = W / 2 + tot / 2; for (const k of rr) { placed.push({ i: k, x: xr, w: ws[k]!, y: ri * lh }); xr -= ws[k]! + gap; } });
    out.push({ n: i, vn: l.vn ?? 0, T: i === 0 ? l.start - 0.05 : l.start, E: 0, words, rows: placed, tf: i ? tf[String(i)] ?? [] : [], rep: false });
  });
  out.forEach((s, i) => { s.E = i + 1 < out.length ? out[i + 1]!.T : L[L.length - 1].end + 0.35; s.rep = out.some((o) => o.n < s.n && o.vn === s.vn && o.vn > 0); });
  OUT = out[out.length - 1]!.E;
  SEGS = out;
  return out;
}
export const outroStart = () => OUT;
export function segAt(S: Seg[], t: number) { let k = -1; for (const s of S) if (t >= s.T - 0.0001) k = s.n; return k; }

const C = {
  dark: { txt: 'bone', fut: 'ash', cur: 'ember', acc: 'signal', panel: 'ink', panelA: 0.8, rule: 'graphite', shadow: 'rgba(0,0,0,0.65)' },
  paper: { txt: '#1B1A1F', fut: '#8A8478', cur: '#C2401A', acc: '#C2401A', panel: '#EFE8DA', panelA: 0.92, rule: '#B9B0A0', shadow: 'rgba(0,0,0,0)' },
};

/** Draw header + verse + tafsir for time t. `vy` = baseline of the first verse line. */
export function drawUI(x: CanvasRenderingContext2D, S: Seg[], t: number, theme: Theme, o: { vy?: number; header?: number; tafsir?: boolean; verse?: number } = {}) {
  const P = C[theme]; const k = segAt(S, t); if (k < 0) return;
  const s = S[k]!; const vy = o.vy ?? 1185;
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.textBaseline = 'alphabetic';
  // header
  const hv = (o.header ?? 1) * st(3.3, 4.0, t);
  if (hv > 0) {
    x.direction = 'rtl'; x.textAlign = 'center'; x.font = '46px "Amiri"'; x.fillStyle = rgba(P.txt, 0.9 * hv);
    x.fillText('سورة التكوير', W / 2, 88);
    x.font = '28px "Amiri"'; x.fillStyle = rgba(P.fut, hv);
    x.fillText(s.vn ? `الآية ${toAr(s.vn)} من ${toAr(29)}` : 'البسملة', W / 2, 132);
    const pr = clamp((t - 3.6) / (OUT - 3.6));
    x.fillStyle = rgba(P.rule, 0.8 * hv); x.fillRect(W / 2 - 220, 150, 440, 2);
    x.fillStyle = rgba(P.acc, 0.95 * hv); x.fillRect(W / 2 + 220 - 440 * pr, 150, 440 * pr, 2);
  }
  // verse
  const vis = (o.verse ?? 1) * st(s.T - 0.35, s.T + 0.05, t) * (1 - st(s.E - 0.12, s.E + 0.05, t) * (k + 1 < S.length ? 1 : 0));
  if (vis > 0.003) {
    x.font = `84px "AmiriQuran"`; x.direction = 'rtl'; x.textAlign = 'right';
    x.shadowColor = P.shadow; x.shadowBlur = theme === 'dark' ? 14 : 0;
    for (const R of s.rows) {
      const w = s.words[R.i]!, y = vy + R.y;
      const p = clamp((t - w.start) / Math.max(0.05, w.end - w.start));
      const on = t >= w.start - 0.02 && t < w.end + 0.06 && t < s.E;
      const pop = on ? 1 + 0.07 * Math.sin(Math.PI * clamp(p * 1.6)) : 1;
      x.save(); const cx = R.x - R.w / 2; x.translate(cx, y); x.scale(pop, pop); x.translate(-cx, -y);
      x.fillStyle = t < w.start ? rgba(P.fut, 0.6 * vis) : on ? rgba(P.cur, vis) : rgba(P.txt, 0.95 * vis);
      x.fillText(w.w, R.x, y); x.restore();
      if (on || (t >= w.end && t < s.E)) { const q = on ? p : 1; x.fillStyle = rgba(P.acc, (on ? 0.95 : 0.35) * vis); x.fillRect(R.x - R.w * q, y + 36, R.w * q, 3); }
    }
    x.shadowBlur = 0;
    if (s.vn) { // verse-end marker: number in an eight-pointed star
      const last = s.rows[s.rows.length - 1]!; const mx = last.x - last.w - 60, my = vy + last.y - 24;
      x.strokeStyle = rgba(P.acc, 0.85 * vis); x.lineWidth = 2.2;
      for (const rot of [0, Math.PI / 4]) { x.beginPath(); for (let i = 0; i < 4; i++) { const an = rot + i * TAU / 4; const px = mx + Math.cos(an) * 30, py = my + Math.sin(an) * 30; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.closePath(); x.stroke(); }
      x.font = '34px "Amiri"'; x.textAlign = 'center'; x.fillStyle = rgba(P.txt, vis); x.fillText(toAr(s.vn), mx, my + 12);
    }
  }
  // tafsir panel
  if ((o.tafsir ?? true) && s.tf.length) {
    const end = k + 1 < S.length ? s.E : OUT - 0.3;
    const a = st(s.T + 0.05, s.T + 0.4, t) * (1 - st(end - 0.18, end + 0.02, t));
    if (a > 0) {
      x.direction = 'rtl';
      let fs = 38, lines: string[] = [];
      for (; fs >= 30; fs--) { x.font = `${fs}px "Amiri"`; lines = []; for (const p of s.tf) lines.push(...wrap(x, p, 920)); if (lines.length <= 5) break; }
      const lh = fs * 1.55, h = 84 + lines.length * lh + 18, y0 = 1842 - h, x0 = 56, w = W - 112;
      x.fillStyle = rgba(P.panel, P.panelA * a); x.fillRect(x0, y0, w, h);
      const g = ease.inOutCubic(st(s.T + 0.05, s.T + 0.55, t));
      x.fillStyle = rgba(P.acc, 0.9 * a); x.fillRect(x0 + w * (1 - g), y0, w * g, 2); x.fillRect(x0, y0 + h - 2, w * g, 2);
      x.fillStyle = rgba(P.rule, a); x.fillRect(x0, y0, 2, h * g); x.fillRect(x0 + w - 2, y0 + h * (1 - g), 2, h * g);
      x.textAlign = 'right'; x.font = '30px "AmiriBold"'; x.fillStyle = rgba(P.acc, a);
      x.fillText(`تفسير ابن كثير · الآية ${toAr(s.vn)}`, x0 + w - 28, y0 + 50);
      x.textAlign = 'left'; x.font = '24px "Amiri"'; x.fillStyle = rgba(P.fut, 0.9 * a); x.fillText('اليسير في اختصار تفسير ابن كثير', x0 + 28, y0 + 48);
      x.textAlign = 'center'; x.font = `${fs}px "Amiri"`;
      lines.forEach((l, i) => { const la = a * st(s.T + 0.12 + i * 0.05, s.T + 0.4 + i * 0.05, t); x.fillStyle = rgba(P.txt, 0.97 * la); x.fillText(l, W / 2, y0 + 84 + i * lh + fs * 0.75); });
    }
  }
  x.restore();
}

export function wrap(x: { measureText(s: string): TextMetrics }, s: string, maxW: number) {
  const out: string[] = []; let line = '';
  for (const w of s.split(/\s+/).filter(Boolean)) { const tl = line ? line + ' ' + w : w; if (x.measureText(tl).width > maxW && line) { out.push(line); line = w; } else line = tl; }
  if (line) out.push(line);
  return out;
}
export { st };
export const SCREEN = { W, H };

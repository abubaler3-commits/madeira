// Typography overlay for the reel, both editions (?lang=ar | ?lang=da). Screen space, Canvas2D.
// Layout respects Instagram's Reel chrome: nothing important above y≈150 or below y≈1580, and the
// right-hand buttons (x > 960, y 1100–1700) only ever overlap the scrim.
import type { Lyrics } from '../engine/lyrics';
import { W, H } from '../engine/gl';
import { clamp, ease } from '../engine/util';

export const LANG: 'ar' | 'da' = new URLSearchParams(location.search).get('lang') === 'da' ? 'da' : 'ar';
export const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
export const toAr = (n: number) => String(n).split('').map((d) => AR_DIGITS[+d]).join('');
export const st = (a: number, b: number, x: number) => clamp((x - a) / (b - a));

export interface Word { w: string; start: number; end: number }
export interface Row { i: number; x: number; w: number; y: number }
export interface Seg { n: number; vn: number; T: number; E: number; words: Word[]; rows: Row[]; nRows: number; tf: string[]; da: string; tfda: string; rep: boolean }

const VSIZE = 96, VLH = 150, VMAX = 930;
let SEGS: Seg[] | null = null;
export let META = { id: 'takwir', num: 81, nameAr: 'سورة التكوير', nameLat: 'AT-TAKWIR', verses: 29 };
let OUT = 0;

export async function segs(ly: Lyrics): Promise<Seg[]> {
  if (SEGS) return SEGS;
  try { const m = await fetch('data/surah.json'); if (m.ok) META = { ...META, ...(await m.json()) }; } catch {}
  const tfr = await fetch(META.id === 'takwir' ? 'data/tafsir_ar.json' : `data/tafsir_ar_${META.id}.json`);
  const tf = (tfr.ok ? await tfr.json().catch(() => ({})) : {}) as Record<string, string[]>;
  const txr = await fetch(META.id === 'takwir' ? 'data/text.json' : `data/text_${META.id}.json`);
  const tx = (txr.ok ? await txr.json().catch(() => ({ da: {}, tf: {} })) : { da: {}, tf: {} }) as { da: Record<string, string>; tf: Record<string, string> };
  const L = ly.lines as any[];
  const mc = document.createElement('canvas').getContext('2d')!;
  mc.font = `${VSIZE}px "AmiriQuran"`; mc.direction = 'rtl';
  const out: Seg[] = [];
  L.forEach((l, i) => {
    const words: Word[] = l.words.map((w: any) => ({ w: w.w, start: w.start, end: w.end }));
    const ws = words.map((w) => mc.measureText(w.w).width), gap = VSIZE * 0.3;
    const marker = l.vn ? mc.measureText('۝' + toAr(l.vn)).width + gap : 0;
    // balanced rows: as few rows as fit, then split so the rows are about equally wide
    const total = ws.reduce((a, b) => a + b, 0) + gap * (ws.length - 1) + marker;
    const nr = Math.max(1, Math.ceil(total / VMAX)), target = total / nr;
    const rows: number[][] = [[]]; let rw = 0;
    ws.forEach((w, k) => { const r = rows[rows.length - 1]!; if (r.length && rows.length < nr && rw + w / 2 > target) { rows.push([]); rw = 0; } rows[rows.length - 1]!.push(k); rw += w + gap; });
    const placed: Row[] = [];
    rows.forEach((rr, ri) => {
      const last = ri === rows.length - 1;
      const tot = rr.reduce((s, k) => s + ws[k]!, 0) + gap * (rr.length - 1) + (last ? marker : 0);
      let xr = W / 2 + tot / 2;
      for (const k of rr) { placed.push({ i: k, x: xr, w: ws[k]!, y: ri * VLH }); xr -= ws[k]! + gap; }
    });
    out.push({ n: i, vn: l.vn ?? 0, T: i === 0 ? l.start - 0.05 : l.start, E: 0, words, rows: placed, nRows: rows.length, tf: i ? tf[String(i)] ?? [] : [], da: l.vn ? tx.da[String(l.vn)] ?? '' : '', tfda: l.vn ? tx.tf[String(l.vn)] ?? '' : '', rep: false });
  });
  out.forEach((s, i) => { s.E = i + 1 < out.length ? out[i + 1]!.T : L[L.length - 1].end + 0.35; s.rep = out.some((o) => o.n < s.n && o.vn === s.vn && o.vn > 0); });
  OUT = out[out.length - 1]!.E;
  SEGS = out;
  return out;
}
export const outroStart = () => OUT;
export const LEAD = 0.22; // the plate (and its text) cut this long before the first word
export function segAt(S: Seg[], t: number) { let k = -1; for (const s of S) if (t >= (s.n ? s.T - LEAD : s.T - 0.45) - 0.0001) k = s.n; return k; }

// concept 3 (al-ʿĀdiyāt desert documentary, daylight): warm white and sand instead of gold, no rules or boxes
const CONCEPT3 = ['3', '4', '5'].includes(new URLSearchParams(location.search).get('concept') ?? '');
const GOLD = CONCEPT3 ? [255, 214, 158] : [243, 198, 107], BONE = [255, 252, 246], DIM = [246, 240, 228];
const SAND = [236, 196, 146];
const c = (rgb: number[], a: number) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${Math.max(0, Math.min(1, a))})`;

/** Wrap a paragraph to lines no wider than maxW. */
export function wrap(x: { measureText(s: string): TextMetrics }, s: string, maxW: number) {
  const out: string[] = []; let line = '';
  for (const w of s.split(/\s+/).filter(Boolean)) { const tl = line ? line + ' ' + w : w; if (x.measureText(tl).width > maxW && line) { out.push(line); line = w; } else line = tl; }
  if (line) out.push(line);
  return out;
}

function scrim(x: CanvasRenderingContext2D, a: number) {
  if (a <= 0) return;
  if (CONCEPT3) { // documentary: the picture stays clean; a warm dusk-brown fall at the foot and a light one at the top
    const g = x.createLinearGradient(0, 860, 0, H);
    g.addColorStop(0, 'rgba(14,10,7,0)'); g.addColorStop(0.12, `rgba(14,10,7,${0.62 * a})`);
    g.addColorStop(0.3, `rgba(14,10,7,${0.8 * a})`); g.addColorStop(1, `rgba(14,10,7,${0.9 * a})`);
    x.fillStyle = g; x.fillRect(0, 860, W, H - 860);
    const t = x.createLinearGradient(0, 0, 0, 420);
    t.addColorStop(0, `rgba(14,10,7,${0.5 * a})`); t.addColorStop(1, 'rgba(14,10,7,0)');
    x.fillStyle = t; x.fillRect(0, 0, W, 420);
    return;
  }
  // a global cinematic vignette: the edges and corners fall to dark so the eye and the text sit in the middle
  const v = x.createRadialGradient(W / 2, H * 0.5, H * 0.28, W / 2, H * 0.5, H * 0.62);
  v.addColorStop(0, 'rgba(2,3,7,0)'); v.addColorStop(1, `rgba(2,3,7,${0.5 * a})`);
  x.fillStyle = v; x.fillRect(0, 0, W, H);
  const g = x.createLinearGradient(0, 820, 0, H);
  g.addColorStop(0, 'rgba(3,5,10,0)');
  g.addColorStop(0.14, `rgba(3,5,10,${0.5 * a})`);
  g.addColorStop(0.4, `rgba(3,5,10,${0.66 * a})`);
  g.addColorStop(1, `rgba(3,5,10,${0.8 * a})`);
  x.fillStyle = g; x.fillRect(0, 820, W, H - 820);
  const t = x.createLinearGradient(0, 0, 0, 340);
  t.addColorStop(0, `rgba(3,5,10,${0.7 * a})`); t.addColorStop(0.6, `rgba(3,5,10,${0.42 * a})`); t.addColorStop(1, 'rgba(3,5,10,0)');
  x.fillStyle = t; x.fillRect(0, 0, W, 340);
}
/** A soft dark ellipse behind a block of text (legibility over suns, water, gold). */
function glow(x: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, a: number) {
  if (a <= 0) return;
  x.save(); x.translate(cx, cy); x.scale(1, ry / rx);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(2,3,7,${0.7 * a})`); g.addColorStop(0.55, `rgba(2,3,7,${0.5 * a})`); g.addColorStop(1, 'rgba(2,3,7,0)');
  x.fillStyle = g; x.fillRect(-rx, -rx, 2 * rx, 2 * rx); x.restore();
}

/** Verse block: each word fills with gold right-to-left as it is recited, then settles to bone. */
function verse(x: CanvasRenderingContext2D, s: Seg, t: number, vy: number, vis: number) {
  x.font = `${VSIZE}px "AmiriQuran"`; x.direction = 'rtl'; x.textAlign = 'right'; x.textBaseline = 'alphabetic';
  const rise = (1 - ease.outCubic(st(s.T - 0.4, s.T + 0.3, t))) * 26;
  for (const R of s.rows) {
    const w = s.words[R.i]!, y = vy + R.y + rise;
    const dur = Math.max(0.12, w.end - w.start);
    const p = ease.inOutQuad(st(w.start - 0.03, w.start + dur * 0.85, t));
    const on = t >= w.start - 0.03 && t < w.end + 0.05;
    const done = t >= w.end + 0.05;
    const settle = st(w.end, w.end + 0.6, t);
    // glow under the word while it is recited
    if (on || (done && settle < 1)) {
      const ga = vis * (on ? 0.85 : 0.85 * (1 - settle));
      x.save(); x.shadowColor = c(GOLD, 0.75 * ga); x.shadowBlur = 34; x.fillStyle = c(GOLD, 0.0001 + 0.35 * ga); x.fillText(w.w, R.x, y); x.restore();
    }
    if (p <= 0) { x.fillStyle = c(DIM, 0.36 * vis); x.fillText(w.w, R.x, y); continue; }
    if (p >= 1 && done) { // settled: gold fading to bone
      const col = [0, 1, 2].map((k) => GOLD[k]! + (BONE[k]! - GOLD[k]!) * settle);
      x.fillStyle = c(col, 0.97 * vis); x.fillText(w.w, R.x, y); continue;
    }
    // wipe: right edge (start of the word, RTL) to left edge
    const x1 = R.x, x0 = R.x - R.w, edge = x1 - (x1 - x0) * p;
    const g = x.createLinearGradient(x1, 0, x0 - 1, 0);
    const e = clamp((x1 - edge) / Math.max(1, x1 - x0));
    const soft = 0.12;
    g.addColorStop(0, c(GOLD, vis));
    g.addColorStop(clamp(e - soft), c(GOLD, vis));
    g.addColorStop(clamp(e), c([255, 236, 190], vis));
    g.addColorStop(clamp(e + soft * 0.5), c(DIM, 0.36 * vis));
    g.addColorStop(1, c(DIM, 0.36 * vis));
    x.fillStyle = g; x.fillText(w.w, R.x, y);
  }
  if (s.vn) { // verse-end marker (U+06DD with Arabic-Indic digits, drawn by Amiri Quran)
    const last = s.rows[s.rows.length - 1]!; const mx = last.x - last.w - VSIZE * 0.3;
    const lastW = s.words[s.words.length - 1]!;
    const lit = st(lastW.end - 0.1, lastW.end + 0.4, t);
    x.fillStyle = c([0, 1, 2].map((k) => DIM[k]! + (GOLD[k]! - DIM[k]!) * (0.5 + 0.5 * lit)), (0.55 + 0.4 * lit) * vis);
    x.fillText('۝' + toAr(s.vn), mx, vy + last.y + rise);
  }
}

function tafsirAr(x: CanvasRenderingContext2D, s: Seg, t: number, end: number, y0: number) {
  const a = st(s.T - 0.1, s.T + 0.25, t) * (t < end ? 1 : 0);
  if (a <= 0 || !s.tf.length) return;
  x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  let fs = 38, lines: string[] = [];
  for (; fs >= 29; fs--) { x.font = `${fs}px "Amiri"`; lines = []; for (const p of s.tf) lines.push(...wrap(x, p, 900)); if (lines.length <= 4) break; }
  const lh = fs * 1.62;
  // label: a thin gold rule with the source between two hairlines
  x.font = '27px "AmiriBold"'; x.fillStyle = c(CONCEPT3 ? SAND : GOLD, 0.92 * a);
  x.fillText('تفسير ابن كثير', W / 2, y0);
  if (!CONCEPT3) {
  const lw = x.measureText('تفسير ابن كثير').width / 2 + 24, g = ease.outCubic(st(s.T + 0.25, s.T + 0.9, t)) * 150;
  x.fillStyle = c(GOLD, 0.55 * a); x.fillRect(W / 2 + lw, y0 - 9, g, 1.5); x.fillRect(W / 2 - lw - g, y0 - 9, g, 1.5);
  }
  x.font = `${fs}px "Amiri"`;
  lines.forEach((l, i) => { const la = a * st(s.T - 0.05 + i * 0.05, s.T + 0.3 + i * 0.05, t); x.fillStyle = c(BONE, 0.9 * la); x.fillText(l, W / 2, y0 + 30 + (i + 0.75) * lh); });
  x.font = '22px "Amiri"'; x.fillStyle = c(DIM, 0.6 * a);
  x.fillText('اليسير في اختصار تفسير ابن كثير', W / 2, y0 + 30 + (lines.length + 0.55) * lh);
}

function daBlock(x: CanvasRenderingContext2D, s: Seg, t: number, end: number, y0: number) {
  const a = st(s.T + 0.1, s.T + 0.55, t) * (1 - st(end - 0.25, end, t));
  if (a <= 0) return y0;
  x.direction = 'ltr'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.font = '48px "Cormorant-600"';
  const tl = wrap(x, s.da, 920);
  tl.forEach((l, i) => { x.fillStyle = c(BONE, 0.95 * a); x.fillText(l, W / 2, y0 + i * 58); });
  let y = y0 + tl.length * 58 + 40;
  const b = st(s.T + 0.45, s.T + 0.95, t) * (1 - st(end - 0.25, end, t));
  if (s.tfda && b > 0 && s.tfda.length) {
    x.font = '24px "Plex-500"'; x.fillStyle = c(GOLD, 0.85 * b);
    if ('letterSpacing' in x) (x as any).letterSpacing = '3px';
    x.fillText(`IBN KATHIR · VERS ${s.vn}`, W / 2, y);
    if ('letterSpacing' in x) (x as any).letterSpacing = '0px';
    const g = ease.outCubic(st(s.T + 0.45, s.T + 1.1, t)) * 130, lw = x.measureText(`IBN KATHIR · VERS ${s.vn}`).width / 2 + 40;
    x.fillStyle = c(GOLD, 0.5 * b); x.fillRect(W / 2 + lw, y - 8, g, 1.5); x.fillRect(W / 2 - lw - g, y - 8, g, 1.5);
    let fs = 40, ls: string[] = [];
    for (; fs >= 32; fs--) { x.font = `${fs}px "CormorantItalic-400"`; ls = wrap(x, s.tfda, 900); if (ls.length <= 4) break; }
    ls.forEach((l, i) => { const la = b * st(s.T + 0.55 + i * 0.08, s.T + 0.95 + i * 0.08, t); x.fillStyle = c(BONE, 0.82 * la); x.fillText(l, W / 2, y + 30 + (i + 0.8) * fs * 1.32); });
  }
  return y;
}

function header(x: CanvasRenderingContext2D, s: Seg, t: number, a: number) {
  if (a <= 0) return;
  if (CONCEPT3) { // right-aligned, like a field film's location caption
    x.save(); x.direction = 'rtl'; x.textAlign = 'right'; x.textBaseline = 'alphabetic';
    x.shadowColor = 'rgba(0,0,0,0.6)'; x.shadowBlur = 18;
    x.font = '50px "AmiriBold"'; x.fillStyle = c(BONE, 0.95 * a); x.fillText(META.nameAr, W - 84, 205);
    x.font = '30px "Amiri"'; x.fillStyle = c(SAND, 0.9 * a);
    x.fillText(s.vn ? `الآية ${toAr(s.vn)} من ${toAr(META.verses)}` : 'البسملة', W - 84, 252);
    x.restore(); return;
  }
  x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.font = '44px "Amiri"'; x.fillStyle = c(BONE, 0.88 * a);
  x.fillText(META.nameAr, W / 2, 196);
  const label = LANG === 'da' ? (s.vn ? `VERS ${s.vn} / ${META.verses}` : 'BASMALA') : (s.vn ? `الآية ${toAr(s.vn)} من ${toAr(META.verses)}` : 'البسملة');
  if (LANG === 'da') { x.direction = 'ltr'; x.font = '21px "Plex-500"'; if ('letterSpacing' in x) (x as any).letterSpacing = '4px'; }
  else x.font = '27px "Amiri"';
  x.fillStyle = c(GOLD, 0.8 * a); x.fillText(label, W / 2, 238);
  if ('letterSpacing' in x) (x as any).letterSpacing = '0px';
  const pr = clamp((t - 3.6) / (OUT - 3.6));
  x.fillStyle = c(BONE, 0.16 * a); x.fillRect(W / 2 - 160, 260, 320, 1.5);
  x.fillStyle = c(GOLD, 0.8 * a); x.fillRect(W / 2 + 160 - 320 * pr, 260, 320 * pr, 1.5);
}

/** Brand card: intro (with the surah name) and outro (with the handle). */
function brand(x: CanvasRenderingContext2D, t: number, a: number, outro: boolean, lt: number) {
  if (a <= 0) return;
  x.textBaseline = 'alphabetic'; x.textAlign = 'center'; x.direction = 'rtl';
  const y = outro ? 900 : 860;
  const r = ease.outCubic(st(0.1, 1.4, lt));
  x.save(); x.shadowColor = c(GOLD, 0.6 * a); x.shadowBlur = 40;
  x.font = '150px "AmiriBold"'; x.fillStyle = c([255, 226, 160], a * r);
  x.fillText('نور الهداية', W / 2, y + (1 - r) * 20);
  x.restore();
  const g = ease.inOutCubic(st(0.5, 1.6, lt)) * 300;
  x.fillStyle = c(GOLD, 0.7 * a); x.fillRect(W / 2 - g / 2, y + 70, g, 2);
  const b = st(0.9, 1.7, lt) * a;
  if (!outro) {
    x.font = '72px "Amiri"'; x.fillStyle = c(BONE, 0.95 * b); x.fillText(META.nameAr, W / 2, y + 190);
    x.direction = 'ltr'; x.font = '30px "Plex-400"'; if ('letterSpacing' in x) (x as any).letterSpacing = '8px';
    x.fillStyle = c(GOLD, 0.75 * b); x.fillText(`${META.nameLat} · ${LANG === 'da' ? META.num : toAr(META.num)}`, W / 2, y + 260);
  } else {
    x.direction = 'ltr'; x.font = '54px "Cormorant-600"'; if ('letterSpacing' in x) (x as any).letterSpacing = '3px';
    x.fillStyle = c(BONE, 0.95 * b); x.fillText('@nuuralhidayaa', W / 2, y + 170);
  }
  if ('letterSpacing' in x) (x as any).letterSpacing = '0px';
}


// concept 2 (al-ʿĀdiyāt studio ad): a kinetic headline under the header, a verbatim phrase of the tafsir that names what
// the picture shows; it resolves from a blur at the key word and holds (word index k of the segment)
const CONCEPT2 = new URLSearchParams(location.search).get('concept') === '2';
const TAGS: Record<number, [string, number]> = {
  1: ['الصوت الذي يسمع من الفرس حين تعدو', 1], 2: ['تقدح منه النار', 1], 3: ['الإغارة وقت الصباح', 1],
  4: ['غباراً في مكان معترك الخيول', 2], 5: ['توسطن ذلك المكان كلهن جمع', 2], 6: ['يعد المصائب وينسى نعم ربه', 3],
  7: ['وإن الله على ذلك لشهيد', 3], 8: ['الخير وهو المال', 2], 9: ['أخرج ما فيها من الأموات', 3], 10: ['بعثر ما في القبور', 3],
  11: ['أبرز وأظهر', 3], 12: ['ما كانوا يسرون في نفوسهم', 3], 13: ['ولا يظلم مثقال ذرة', 4],
};
function tagLine(x: CanvasRenderingContext2D, s: Seg, t: number, end: number) {
  const tg = TAGS[s.n]; if (!(CONCEPT2 || CONCEPT3) || META.id !== 'adiyat' || !tg) return;
  if (CONCEPT3) { // a quiet caption, right-aligned under the header, fading in letter-soft at the key word
    const t0 = (s.words[tg[1]] ?? s.words[0]!).start - 0.15;
    const a = st(t0, t0 + 0.6, t) * (1 - st(end - 0.2, end, t)); if (a <= 0) return;
    const e = ease.outCubic(st(t0, t0 + 0.8, t));
    x.save(); x.direction = 'rtl'; x.textAlign = 'right'; x.textBaseline = 'alphabetic';
    let fs = 46; x.font = `${fs}px "Amiri"`; while (x.measureText('«' + tg[0] + '»').width > 820 && fs > 34) { fs -= 2; x.font = `${fs}px "Amiri"`; }
    x.shadowColor = 'rgba(0,0,0,0.75)'; x.shadowBlur = 24;
    x.filter = `blur(${((1 - e) * 8).toFixed(2)}px)`;
    x.fillStyle = c(BONE, 0.94 * a); x.fillText('«' + tg[0] + '»', W - 84 - (1 - e) * 30, 330);
    x.restore(); return;
  }
  const t0 = (s.words[tg[1]] ?? s.words[0]!).start - 0.15;
  const a = st(t0, t0 + 0.45, t) * (1 - st(end - 0.2, end, t)); if (a <= 0) return;
  const e = ease.outCubic(st(t0, t0 + 0.6, t));
  glow(x, W / 2, 345, 600, 110, a);
  x.save(); x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  let fs = 60; x.font = `${fs}px "AmiriBold"`; while (x.measureText(tg[0]).width > 880 && fs > 40) { fs -= 2; x.font = `${fs}px "AmiriBold"`; }
  const y = 360;
  x.filter = `blur(${((1 - e) * 14).toFixed(2)}px)`;
  x.shadowColor = 'rgba(0,0,0,0.85)'; x.shadowBlur = 30;
  x.fillStyle = c(GOLD, 0.96 * a); x.fillText(tg[0], W / 2, y + (1 - e) * 18);
  x.filter = 'none'; x.shadowBlur = 0;
  const hw = (x.measureText(tg[0]).width / 2) * e;
  x.fillStyle = c(GOLD, 0.6 * a); x.fillRect(W / 2 - hw, y + 26, hw * 2, 2);
  x.restore();
}
export function drawUI(x: CanvasRenderingContext2D, S: Seg[], t: number, endT: number) {
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0);
  const k = segAt(S, t);
  // intro brand: 0 .. 3.5
  const ia = t < S[0]!.T - 0.45 ? 1 : 0;
  const oa = st(OUT, OUT + 0.45, t);
  scrim(x, (t >= S[0]!.T - 0.45 ? 1 : 0.6) * (1 - oa));
  if (ia > 0) { glow(x, W / 2, 1000, 560, 330, 1); brand(x, t, ia, false, t); }
  if (k >= 0 && t < OUT + 0.6) {
    const s = S[k]!; const end = k + 1 < S.length ? S[k + 1]!.T - LEAD : OUT;
    header(x, s, t, (t < OUT ? 1 : 0));
    if (k > 0 && t < OUT) tagLine(x, s, t, end);
    const vis = st(s.T - 0.3, s.T - 0.1, t) * (t < OUT ? 1 : 0);
    const vy = LANG === 'da' ? (s.nRows > 1 ? 1000 : 1060) : (s.nRows > 1 ? 1070 : 1130);
    if (vis > 0.003) verse(x, s, t, vy, vis);
    const below = vy + (s.nRows - 1) * VLH + 100;
    if (vis > 0.003 && !CONCEPT3) glow(x, W / 2, (vy - 60 + below + (k > 0 ? 230 : 0)) / 2, 640, (below + (k > 0 ? 230 : 0) - vy + 260) / 2, vis);
    if (k > 0) {
      const fo = t < OUT ? 1 : 0;
      x.globalAlpha = fo;
      if (LANG === 'ar') tafsirAr(x, s, t, end, below + 20);
      else daBlock(x, s, t, end, below);
      x.globalAlpha = 1;
    }
  }
  if (oa > 0) { const ob = oa * (1 - st(endT - 0.6, endT - 0.05, t)); glow(x, W / 2, 980, 600, 300, ob * 1.25); brand(x, t, ob, true, t - OUT - 0.1); }
  x.restore();
}

// Concept 2 — ATOMS: 16 000 points of light that flow from one formation to the next. Each verse
// has two formations (before / after its action); between verses every particle travels on its own
// curved path with its own delay. Serves three timeline entries: intro (+ basmala), mid (7–14), final (29 + outro).
import * as THREE from 'three';
import { Scene, type Frame } from '../engine/scene';
import { FSPass, Layer2D, W, H } from '../engine/gl';
import { LineBatch } from '../engine/lines';
import { rgba } from '../engine/palette';
import { clamp, lerp, ease, hash, noise1 } from '../engine/util';
import { Pen, COL, circle, rect, arc, seg, fn, khatam, star, quad, poly, xf, plen, TAU, type RGB } from './geo';
import { segs, drawUI, st, outroStart, type Seg } from './ar-ui';

const N = 16000, CX = 540, CY = 600;
interface Form { x: Float32Array; y: Float32Array; c: Float32Array /* rgb */ }

function fromPen(P: Pen, seed: number, jitter = 1.2): Form {
  const lens = P.s.map((s) => (s.inst ? 6 : plen(s.p)) * Math.max(0.4, s.w / 2.5));
  const tot = lens.reduce((a, b) => a + b, 0);
  const f: Form = { x: new Float32Array(N), y: new Float32Array(N), c: new Float32Array(N * 3) };
  // cumulative table, then stratified sampling so every stroke is populated evenly
  const cum: number[] = []; let acc = 0; for (const l of lens) { acc += l; cum.push(acc); }
  let si = 0;
  for (let i = 0; i < N; i++) {
    const r = ((i + hash(i, seed)) / N) * tot;
    while (si < cum.length - 1 && cum[si]! < r) si++;
    const s = P.s[si]!; const local = (r - (cum[si]! - lens[si]!)) / lens[si]!;
    const L = plen(s.p); let want = local * L, x = s.p[0]!, y = s.p[1]!;
    for (let j = 0; j + 3 < s.p.length; j += 2) {
      const l = Math.hypot(s.p[j + 2]! - s.p[j]!, s.p[j + 3]! - s.p[j + 1]!);
      if (want <= l || j + 4 >= s.p.length) { const q = l ? Math.min(1, want / l) : 0; x = lerp(s.p[j]!, s.p[j + 2]!, q); y = lerp(s.p[j + 1]!, s.p[j + 3]!, q); break; }
      want -= l;
    }
    const jj = s.inst ? s.w * 0.6 : jitter * (s.w / 2);
    f.x[i] = x + (hash(i, seed, 1) - 0.5) * 2 * jj; f.y[i] = y + (hash(i, seed, 2) - 0.5) * 2 * jj;
    f.c[i * 3] = s.c[0] * s.a; f.c[i * 3 + 1] = s.c[1] * s.a; f.c[i * 3 + 2] = s.c[2] * s.a;
  }
  return f;
}
/** Filled glyphs: sample lit pixels of text drawn on a canvas. */
function fromText(txt: string, font: string, y: number, seed: number, extra?: Pen, share = 0.7): Form {
  const cv = document.createElement('canvas'); cv.width = 1000; cv.height = 360; const x = cv.getContext('2d')!;
  x.fillStyle = '#fff'; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl'; x.fillText(txt, 500, 180);
  const d = x.getImageData(0, 0, 1000, 360).data; const pts: number[] = [];
  for (let yy = 0; yy < 360; yy += 2) for (let xx = 0; xx < 1000; xx += 2) if (d[(yy * 1000 + xx) * 4 + 3]! > 128) pts.push(xx - 500, yy - 180 + y);
  const f = extra ? fromPen(extra, seed) : { x: new Float32Array(N), y: new Float32Array(N), c: new Float32Array(N * 3) };
  const M = pts.length / 2;
  for (let i = 0; i < N; i++) {
    if (extra && hash(i, seed, 8) > share) continue;
    const k = Math.floor(hash(i, seed, 5) * M);
    f.x[i] = pts[k * 2]! + (hash(i, seed, 6) - 0.5) * 1.6; f.y[i] = pts[k * 2 + 1]! + (hash(i, seed, 7) - 0.5) * 1.6;
    f.c[i * 3] = COL.bone[0]; f.c[i * 3 + 1] = COL.bone[1]; f.c[i * 3 + 2] = COL.bone[2];
  }
  return f;
}
function dust(seed: number, c: RGB = COL.ash, spread = 1): Form {
  const f: Form = { x: new Float32Array(N), y: new Float32Array(N), c: new Float32Array(N * 3) };
  for (let i = 0; i < N; i++) {
    f.x[i] = (hash(i, seed) - 0.5) * W * 1.1 * spread; f.y[i] = (hash(i, seed, 3) - 0.5) * H * 1.05 * spread + (H / 2 - CY);
    const b = 0.25 + 0.5 * hash(i, seed, 4); f.c[i * 3] = c[0] * b; f.c[i * 3 + 1] = c[1] * b; f.c[i * 3 + 2] = c[2] * b;
  }
  return f;
}

// ------------------------------------------------------------------ formations
const F = {
  rosette(P: Pen) { for (const q of khatam(0, -60, 330, 0)) P.line(q, 2.4, COL.gold); P.line(circle(0, -60, 360, 140), 1.6, COL.gold, 0.8); P.line(circle(0, -60, 250, 120), 1.2, COL.ash); },
  mihrab(P: Pen) {
    const arch = (w: number, h: number) => [...fn(40, (s) => [-w, 380 - s * h]), ...fn(60, (s) => { const an = Math.PI + s * Math.PI; return [Math.cos(an) * w, 380 - h + Math.sin(an) * w * 1.25]; }), ...fn(40, (s) => [w, 380 - h + s * h])];
    P.line(arch(330, 460), 3, COL.gold); P.line(arch(290, 440), 1.4, COL.bone, 0.8);
    for (let i = 0; i < 9; i++) P.line(star(-240 + i * 60, 380, 14, 6, 4), 1.4, COL.gold, 0.8);
    for (const q of khatam(0, -300, 60, 0)) P.line(q, 2, COL.gold);
    for (let i = 0; i < 20; i++) P.line(circle((hash(i, 5) - 0.5) * 460, (hash(i, 6) - 0.2) * 500, 3, 6), 2, COL.bone, 0.6);
  },
  pairsA(P: Pen) { for (let i = 0; i < 36; i++) P.line(circle((hash(i, 71) - 0.5) * 840, (hash(i, 72) - 0.5) * 820 - 20, 15, 24), 2.4, i % 2 ? COL.gold : COL.teal); },
  pairsB(P: Pen) { for (let i = 0; i < 18; i++) { const cx = -300 + (i % 3) * 300, cy = -380 + Math.floor(i / 3) * 150; P.line(circle(cx - 13, cy, 15, 24), 2.4, COL.gold); P.line(circle(cx + 13, cy, 15, 24), 2.4, COL.teal); P.line(arc(cx, cy, 52, 0, TAU, 40, 30), 1.2, COL.ash, 0.7); } },
  strata(P: Pen, risen: boolean) {
    for (let j = 0; j < 11; j++) P.line(fn(90, (s) => [lerp(-450, 450, s), -60 + j * 42 + Math.sin(s * 5 + j * 0.7) * 14]), j ? 1.6 : 3, j ? COL.ash : COL.bone, j ? 0.75 : 1);
    if (!risen) P.line(circle(40, 330, 9, 18), 5, COL.ember);
    else { P.line(seg(40, 340, 40, -230), 3.4, COL.ember); for (let r = 1; r <= 3; r++) P.line(arc(40, -230, r * 34, Math.PI, TAU, 40), 2, COL.gold, 1 - r * 0.2); }
  },
  scale(P: Pen, tilt: number) {
    P.line(seg(0, 330, 0, -200), 4, COL.bone); P.line(seg(-130, 330, 130, 330), 4, COL.bone); P.line(star(0, -230, 28, 10, 4), 2, COL.gold);
    const bx = Math.cos(tilt) * 300, by = Math.sin(tilt) * 300; P.line(seg(-bx, -180 - by, bx, -180 + by), 4, COL.gold);
    for (const g of [-1, 1]) { const px = g * bx, py = -180 + g * by; P.line(seg(px, py, px - 85, py + 190), 1.6, COL.ash); P.line(seg(px, py, px + 85, py + 190), 1.6, COL.ash); P.line(arc(px, py + 190, 100, 0, Math.PI, 40, 36), 3.4, g > 0 ? COL.gold : COL.bone); }
  },
  pages(P: Pen, f: number) {
    for (let i = 0; i < 9; i++) { const ang = (i - 4) * 0.33 * f, r = 340 * f; const cx = Math.sin(ang) * r, cy = 160 - Math.cos(ang) * r * 0.9 + 60 * (1 - f); P.line(xf(rect(-72, -98, 144, 196), cx, cy, ang * 0.8), 2.4, i === 4 ? COL.gold : COL.bone); for (let l = 0; l < 5; l++) P.line(xf(seg(-50, -60 + l * 30, 50, -60 + l * 30), cx, cy, ang * 0.8), 1.2, COL.ash, 0.7); }
  },
  dome(P: Pen, peel: number) {
    P.line(seg(-450, 280, 450, 280), 3, COL.bone, 1);
    for (let m = 0; m < 11; m++) { const ph = (m / 10) * Math.PI, f = clamp(peel * 1.5 - (1 - m / 10) * 0.5); P.line(xf(fn(40, (s) => { const an = Math.PI + s * Math.PI; return [Math.cos(an) * 400 * Math.cos(ph - Math.PI / 2), 280 + Math.sin(an) * 400]; }), f * 260, -f * 560, -f * 0.7), 1.8, COL.teal, 1 - f * 0.4); }
    for (let p = 1; p < 6; p++) { const yy = 280 - Math.sin((p / 6) * Math.PI / 2) * 400, rr = Math.cos((p / 6) * Math.PI / 2) * 400, f = clamp(peel * 1.5 - (p / 6) * 0.4); P.line(xf(arc(0, yy, rr, Math.PI, TAU, 50, rr * 0.18), f * 240, -f * 520, -f * 0.5), 1.8, COL.teal, 1 - f * 0.4); }
  },
  pit(P: Pen, fire: number) {
    P.line(arc(0, 200, 320, 0, TAU, 90, 70), 3, COL.bone);
    for (let i = 0; i < 40; i++) { const x = lerp(-290, 290, i / 39), h = (60 + 520 * fire) * (0.45 + 0.55 * hash(i, 121)) * (1 - Math.abs(x) / 460); P.line(fn(16, (s) => [x + Math.sin(s * 6 + i) * 16 * s, 200 - s * h]), i % 3 ? 1.6 : 2.6, fire > 0.5 ? COL.ember : COL.gold, 0.4 + 0.6 * fire); }
  },
  garden(P: Pen, z: number) {
    const X = (x: number, y: number): [number, number] => [x * z, -20 + (y + 20) * z];
    for (const g of [-1, 1]) P.line(fn(40, (s) => X(g * lerp(30, 400, s) + Math.sin(s * 8) * 20, lerp(-220, 400, s))), 2.4, COL.teal);
    P.line(fn(60, (s) => X(Math.sin(s * 14) * 26 * s, lerp(-220, 420, s))), 2, COL.teal, 0.9);
    for (let i = 0; i < 12; i++) { const g = i % 2 ? 1 : -1, k = Math.floor(i / 2); const [bx, by] = X(g * (420 - k * 30), -200 + k * 110); const S = (0.55 + k * 0.13) * z; P.line(seg(bx, by, bx, by - 70 * S), 2.4, COL.bone); P.line(fn(60, (q) => { const an = q * TAU * 3; const rr = 48 * S * (0.6 + 0.4 * Math.abs(Math.sin(an * 2.5 + i))); return [bx + Math.cos(an) * rr, by - 110 * S + Math.sin(an) * rr * 0.8]; }), 2, COL.gold); }
  },
  book(P: Pen, open: boolean) {
    if (!open) { P.line(rect(-200, -260, 400, 540), 3.4, COL.bone); P.line(seg(-170, -260, -170, 280), 2, COL.ash); P.line(star(15, 10, 70, 30, 8), 2.4, COL.gold); return; }
    P.line(poly([[-420, -240], [-20, -200], [-20, 300], [-420, 260]], true), 3, COL.bone); P.line(poly([[420, -240], [20, -200], [20, 300], [420, 260]], true), 3, COL.bone);
    for (let l = 0; l < 22; l++) { const side = l < 11 ? -1 : 1, r = l % 11, y = -165 + r * 40; P.line(fn(30, (s) => [lerp(side * 50, side * (370 - (r === 10 ? 160 : 0)), s), y + 8 + Math.sin(s * 30 + l) * 3]), 2, COL.gold); }
  },
  chaosRings(P: Pen) { for (let i = 0; i < 9; i++) P.line(circle((hash(i, 141) - 0.5) * 600, (hash(i, 142) - 0.5) * 600, 60 + hash(i, 143) * 200, 90), 1.8, i % 2 ? COL.ash : COL.teal); },
  oneCircle(P: Pen) { P.line(circle(0, -40, 380, 240), 3.6, COL.gold); P.line(circle(0, -40, 330, 200), 1.2, COL.bone, 0.6); P.line(circle(0, -40, 10, 20), 6, COL.ember); },
};
const mk = (f: (P: Pen) => void) => { const P = new Pen(); f(P); return P; };

interface Key { t: number; d: number; f: Form; wob?: number }

export default class Atoms extends Scene {
  bg = new FSPass(`void main(){ vec2 uv = vUv; float g = exp(-pow(distance(uv, vec2(0.5, 0.66)) * 2.2, 2.0)); fragColor = vec4(C_INK + C_INK2 * 0.8 * g + C_SIGNAL * 0.006 * g, 1.0); }`);
  lb = new LineBatch(N + 64, { screen2D: true, blend: 'add' });
  text = new Layer2D();
  S: Seg[] = []; K: Key[] = []; part = 'mid';
  override async init() {
    this.S = await segs(this.ctx.lyrics); const S = this.S; this.part = this.ctx.params.part;
    const title = () => fromText('نور الهداية', '150px "AmiriBold"', -60, 11, mk(F.rosette), 0.55);
    const K: Key[] = [];
    const pair = (k: number, a: Form, b: Form, wob = 0) => { const s = S[k]!, d = s.E - s.T; K.push({ t: s.T - 0.45, d: 0.95, f: a, wob }); K.push({ t: s.T + d * 0.4, d: Math.max(0.8, d * 0.5), f: b, wob }); };
    if (this.part === 'intro') {
      K.push({ t: -10, d: 0.1, f: dust(1) }, { t: 0.2, d: 1.8, f: title() }, { t: S[0]!.T - 0.45, d: 1.0, f: fromPen(mk(F.mihrab), 12) }, { t: S[1]!.T - 0.4, d: 0.9, f: dust(2, COL.gold, 1.3) });
    } else if (this.part === 'mid') {
      K.push({ t: -10, d: 0.1, f: dust(3, COL.bone) });
      pair(7, fromPen(mk(F.pairsA), 21), fromPen(mk(F.pairsB), 22));
      pair(8, fromPen(mk((P) => F.strata(P, false)), 23), fromPen(mk((P) => F.strata(P, true)), 24));
      pair(9, fromPen(mk((P) => F.scale(P, 0)), 25), fromPen(mk((P) => F.scale(P, 0.36)), 26));
      pair(10, fromPen(mk((P) => F.pages(P, 0)), 27), fromPen(mk((P) => F.pages(P, 1)), 28));
      pair(11, fromPen(mk((P) => F.dome(P, 0)), 29), fromPen(mk((P) => F.dome(P, 1)), 30));
      pair(12, fromPen(mk((P) => F.pit(P, 0)), 31), fromPen(mk((P) => F.pit(P, 1)), 32), 1);
      pair(13, fromPen(mk((P) => F.garden(P, 0.38)), 33), fromPen(mk((P) => F.garden(P, 1.05)), 34));
      pair(14, fromPen(mk((P) => F.book(P, false)), 35), fromPen(mk((P) => F.book(P, true)), 36));
    } else {
      const s = S[33]!; K.push({ t: -10, d: 0.1, f: dust(4, COL.teal) });
      K.push({ t: s.T - 0.3, d: 1.2, f: fromPen(mk(F.chaosRings), 41) }, { t: s.T + 3.2, d: 2.4, f: fromPen(mk(F.oneCircle), 42) }, { t: outroStart() + 0.3, d: 1.8, f: title() });
    }
    this.K = K;
  }
  pos(i: number, t: number, o: { x: number; y: number; r: number; g: number; b: number }) {
    const K = this.K; let j = 0; while (j + 1 < K.length && t >= K[j + 1]!.t) j++;
    const a = K[Math.max(0, j - 1)]!, b = K[j]!;
    const delay = hash(i, 9) * 0.4 * b.d, e = ease.inOutCubic(clamp((t - b.t - delay) / (b.d * 0.6)));
    const ax = j === 0 ? b.f.x[i]! : a.f.x[i]!, ay = j === 0 ? b.f.y[i]! : a.f.y[i]!;
    const bx = b.f.x[i]!, by = b.f.y[i]!;
    const bend = Math.sin(Math.PI * e) * (hash(i, 8) - 0.5) * 260;
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
    let x = lerp(ax, bx, e) - (dy / L) * bend, y = lerp(ay, by, e) + (dx / L) * bend;
    const sh = 1.6 + (b.wob ? 6 * e : 0);
    x += noise1(t * 0.7 + i * 0.13, i % 97) * sh; y += noise1(t * 0.7 + i * 0.17, (i % 89) + 300) * sh - (b.wob ? Math.abs(noise1(t * 2 + i * 0.3, 7)) * 14 * e : 0);
    const ac = j === 0 ? b.f.c : a.f.c;
    o.x = x + CX; o.y = y + CY; o.r = lerp(ac[i * 3]!, b.f.c[i * 3]!, e); o.g = lerp(ac[i * 3 + 1]!, b.f.c[i * 3 + 1]!, e); o.b = lerp(ac[i * 3 + 2]!, b.f.c[i * 3 + 2]!, e);
  }
  render(f: Frame, out: THREE.WebGLRenderTarget) {
    const { renderer, comp } = this.ctx, t = f.t;
    this.bg.render(renderer, out);
    const lb = this.lb; lb.clear();
    const p0 = { x: 0, y: 0, r: 0, g: 0, b: 0 }, p1 = { x: 0, y: 0, r: 0, g: 0, b: 0 }, col: [number, number, number] = [0, 0, 0];
    const fadeOut = this.part === 'final' ? 1 - 0.0 : 1;
    for (let i = 0; i < N; i++) {
      this.pos(i, t - 0.018, p0); this.pos(i, t, p1);
      col[0] = p1.r * 0.34; col[1] = p1.g * 0.34; col[2] = p1.b * 0.34;
      lb.seg2(p0.x, p0.y, p1.x + 0.01, p1.y, 2.0, col, 0.9);
    }
    lb.render(renderer, out);
    this.text.clear(); const x = this.text.ctx as unknown as CanvasRenderingContext2D;
    if (this.part === 'intro') {
      const a = st(1.6, 2.3, t) * (1 - st(3.0, 3.5, t));
      x.save(); x.textAlign = 'center'; x.direction = 'rtl'; x.font = '64px "Amiri"'; x.fillStyle = rgba('signal', a); x.fillText('سورة التكوير', W / 2, 1180);
      x.font = '36px "Amiri"'; x.fillStyle = rgba('ash', a); x.fillText('بصوت الشيخ سعود الشريم', W / 2, 1250); x.restore();
    }
    if (this.part === 'final') {
      const a = st(outroStart() + 1.4, outroStart() + 2.2, t);
      x.save(); x.textAlign = 'center'; x.direction = 'ltr'; x.font = '38px "Plex-500"'; x.fillStyle = rgba('signal', a); x.fillText('@nuuralhidayaa', W / 2, 1150); x.restore();
    }
    const of = this.part === 'final' ? 1 - st(outroStart() - 0.3, outroStart() + 0.4, t) : 1;
    drawUI(x, this.S, t, 'dark', { header: of, verse: of });
    comp.draw(this.ctx.renderer, this.text.upload(), out);
    const fade = Math.max(this.part === 'intro' ? 1 - st(0, 0.5, t) : 0, this.part === 'final' ? st(this.ctx.end - 0.9, this.ctx.end, t) : 0);
    return { hud: 0, bloom: 0.8, bloomThreshold: 0.55, halation: 0.2, ca: 0.5, grain: 0.045, vignette: 0.45, fade };
  }
}

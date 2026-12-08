// at-Takwir on one drafting sheet. 35 stations (intro, basmala, 33 recited segments) laid out
// serpentine on an endless sheet of graph paper. A gold plotter pen draws each station's
// illustration while its verse is recited; the camera whips from station to station, the Arabic
// words live in the sheet itself (lit as they are recited) with the Danish rendering under them,
// and Ibn Kathir's tafsir (Danish) sits in a screen-space panel. At the last verse the camera pulls
// back until the whole sheet, every station, is in view. Pure function of time.
import * as THREE from 'three';
import { Scene, type Frame } from '../engine/scene';
import { FSPass, Layer2D, W, H } from '../engine/gl';
import { LineBatch } from '../engine/lines';
import { rgba } from '../engine/palette';
import { F } from '../engine/type';
import { clamp, lerp, ease, smoothstep, frameIdx } from '../engine/util';
import { sparkHead } from './_motifs';
import { Pen, COL, circle, plen, TAU, type Stroke } from './sheet-geo';
import { ART } from './sheet-art';

const AX = W / 2, AY = 690; // screen anchor of a station's centre
const COLS = 5, DX = 1320, DY = 1800;
const st = (a: number, b: number, x: number) => clamp((x - a) / (b - a));
const io = ease.inOutCubic;
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const toAr = (n: number) => String(n).split('').map((d) => AR_DIGITS[+d]).join('');

interface Word { w: string; start: number; end: number }
interface Station {
  k: number; x: number; y: number; r: number;
  T: number; E: number;          // arrival, leave
  u0: number; u1: number;        // plotting window
  a0: number; a1: number;        // action window
  vn: number;                    // real verse number (0 = none)
  words: Word[]; arLines: { x: number; w: number; wi: number; y: number }[];
  arSize: number; arFont: string;
  da: string; daLines: string[]; daY: number; tf: string;
}
interface Cam { x: number; y: number; z: number; r: number }

const BG = /* glsl */ `
uniform vec2 C; uniform float Z; uniform float R; uniform vec2 A; uniform float glow;
float gridLine(vec2 w, float step, float px) {
  vec2 g = abs(fract(w / step + 0.5) - 0.5) * step;
  vec2 fw = fwidth(w);
  vec2 l = 1.0 - smoothstep(vec2(0.0), fw * px, g);
  return max(l.x, l.y);
}
void main() {
  vec2 P = vec2(FRAG_PX.x, ${H.toFixed(1)} - FRAG_PX.y);
  vec2 d = (P - A) / Z;
  float c = cos(R), s = sin(R);
  vec2 w = C + vec2(c * d.x - s * d.y, s * d.x + c * d.y);
  vec2 uv = P / vec2(${W.toFixed(1)}, ${H.toFixed(1)});
  vec3 col = mix(C_INK, C_INK2, 0.55 * (1.0 - length((uv - vec2(0.5, 0.36)) * vec2(1.0, 0.7))));
  float lodMinor = smoothstep(0.22, 0.55, Z), lodMajor = smoothstep(0.08, 0.2, Z);
  col += C_GRAPHITE * 0.10 * gridLine(w, 50.0, 1.1) * lodMinor;
  col += C_GRAPHITE * 0.22 * gridLine(w, 250.0, 1.3) * lodMajor;
  col += C_GRAPHITE * 0.12 * gridLine(w, 1250.0, 2.0);
  col += C_SIGNAL * 0.012 * glow * exp(-dot(P - A, P - A) / 300000.0);
  fragColor = vec4(col, 1.0);
}`;

export default class Sheet extends Scene {
  bg = new FSPass(BG, { C: { value: new THREE.Vector2() }, Z: { value: 1 }, R: { value: 0 }, A: { value: new THREE.Vector2(AX, AY) }, glow: { value: 0 } });
  lb = new LineBatch(260000, { screen2D: true, blend: 'add' });
  spark = new LineBatch(64, { screen2D: true, blend: 'add' });
  text = new Layer2D();
  S: Station[] = [];
  whole!: Cam;
  DUR = 0; OUT = 0;

  override async init() {
    const { lyrics, audio } = this.ctx;
    const tx = await (await fetch('data/text.json')).json() as { da: Record<string, string>; tf: Record<string, string> };
    this.DUR = audio.duration;
    const L = lyrics.lines as any[];
    const mc = document.createElement('canvas').getContext('2d')!;
    const n = ART.length;
    const T: number[] = [0, L[0].start - 0.05];
    for (let i = 1; i < L.length; i++) T.push(L[i].start);
    const lastEnd = L[L.length - 1].end;
    this.OUT = lastEnd + 0.35;
    let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
    for (let k = 0; k < n; k++) {
      const row = Math.floor(k / COLS), c0 = k % COLS, col = row % 2 ? COLS - 1 - c0 : c0;
      const x = col * DX + (Math.sin(k * 12.9) * 70), y = row * DY + (Math.cos(k * 7.3) * 60);
      const r = Math.sin(k * 3.7) * 0.05;
      const Tk = T[k]!, Ek = k + 1 < n ? T[k + 1]! : this.OUT;
      const dur = Ek - Tk;
      const line = k >= 1 ? L[k - 1] : null;
      const vn = k >= 2 ? (line.vn as number) : 0;
      const st: Station = {
        k, x, y, r, T: Tk, E: Ek,
        u0: k === 0 ? 0.15 : Tk - 0.2, u1: k === 0 ? 2.7 : Tk - 0.2 + clamp(dur * 0.62, 1.1, 3.0),
        a0: k === 0 ? 1.2 : Tk + clamp(dur * 0.42, 0.7, 2.2), a1: k === 0 ? 3.6 : (k === n - 1 ? Tk + 6.5 : Tk + dur + 0.35),
        vn, words: line ? line.words.map((w: any) => ({ w: w.w, start: w.start, end: w.end })) : [],
        arLines: [], arSize: k === 1 ? 74 : 70, arFont: '', da: '', daLines: [], daY: 0, tf: '',
      };
      st.arFont = `${st.arSize}px "AmiriQuran"`;
      // Arabic layout: words right-to-left, wrapped at 940
      mc.font = st.arFont; mc.direction = 'rtl';
      const ws = st.words.map((w) => mc.measureText(w.w).width), gap = st.arSize * 0.32;
      const rows: number[][] = [[]]; let rw = 0;
      ws.forEach((w, i) => { if ((rw + w > 860 || rows[rows.length - 1]!.length >= 5) && rows[rows.length - 1]!.length) { rows.push([]); rw = 0; } rows[rows.length - 1]!.push(i); rw += w + gap; });
      const lh = st.arSize * 1.75, y0 = k === 1 ? -10 - (rows.length - 1) * lh / 2 : 515;
      rows.forEach((rr, ri) => {
        const tot = rr.reduce((s, i) => s + ws[i]!, 0) + gap * (rr.length - 1);
        let xr = tot / 2;
        for (const i of rr) { st.arLines.push({ x: xr, w: ws[i]!, wi: i, y: y0 + ri * lh }); xr -= ws[i]! + gap; }
      });
      if (k === 1) st.da = 'I Allahs navn, den Nådige, den Barmhjertige';
      if (vn) { st.da = tx.da[String(vn)] ?? ''; st.tf = tx.tf[String(vn)] ?? ''; }
      mc.font = `46px "${F.serif(600)}"`; mc.direction = 'ltr';
      st.daLines = wrap(mc, st.da, 930);
      st.daY = k === 1 ? 255 : y0 + (rows.length - 1) * lh + 112;
      this.S.push(st);
      minx = Math.min(minx, x - 520); maxx = Math.max(maxx, x + 520); miny = Math.min(miny, y - 520); maxy = Math.max(maxy, y + 760);
    }
    const z = Math.min(W / (maxx - minx) * 0.94, H / (maxy - miny) * 0.9);
    // world point at screen anchor so that the bbox centre lands at screen centre
    const cx = (minx + maxx) / 2, cy = (miny + maxy) / 2 - (H / 2 - AY) / z;
    this.whole = { x: cx, y: cy, z, r: 0 };
  }

  /** Station index whose window contains t. */
  at(t: number) { let k = 0; for (const s of this.S) if (t >= s.T - 0.0001) k = s.k; return k; }

  cam(t: number): Cam {
    const S = this.S, n = S.length;
    const home = (s: Station, tt: number): Cam => ({ x: s.x, y: s.y, z: (s.k === 0 ? lerp(1.12, 1.0, io(st(0, 3.4, tt))) : 1 + 0.045 * st(s.T, s.E, tt)), r: s.r * 0.85 });
    let k = this.at(t);
    // incoming transition window of the next station
    const nx = S[k + 1];
    let c: Cam;
    const tw = (s: Station) => (s.k === 1 ? [3.05, 3.9] : [s.T - 0.42, s.T + 0.28]) as [number, number];
    if (nx && t >= tw(nx)[0]) { k = k + 1; }
    const s = S[k]!; const [w0, w1] = tw(s);
    if (k > 0 && t < w1) {
      const p = io(st(w0, w1, t)), a = home(S[k - 1]!, w0), b = home(s, w1);
      const dip = 1 - 0.32 * Math.sin(Math.PI * p);
      c = { x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), z: Math.exp(lerp(Math.log(a.z), Math.log(b.z), p)) * dip, r: lerp(a.r, b.r, p) };
    } else c = home(s, t);
    if (k === n - 1) { // the final pull-back over the whole sheet
      const p = io(st(s.T + 2.5, s.T + 7.8, t));
      if (p > 0) c = { x: lerp(c.x, this.whole.x, p), y: lerp(c.y, this.whole.y, p), z: Math.exp(lerp(Math.log(c.z), Math.log(this.whole.z), p)), r: lerp(c.r, 0, p) };
      const q = st(this.OUT, this.DUR, t); if (q > 0) c.z *= 1 + 0.05 * q;
    }
    return c;
  }

  /** 2x3 matrix (a,b,c,d,e,f as Canvas setTransform) mapping station-local coords to screen. */
  mat(s: Station, c: Cam) {
    const m = c.z * Math.cos(s.r - c.r), nn = c.z * Math.sin(s.r - c.r);
    const dx = s.x - c.x, dy = s.y - c.y, cr = Math.cos(-c.r), sr = Math.sin(-c.r);
    return [m, nn, -nn, m, AX + c.z * (cr * dx - sr * dy), AY + c.z * (sr * dx + cr * dy)] as const;
  }

  render(f: Frame, out: THREE.WebGLRenderTarget) {
    const { renderer, comp } = this.ctx; const t = f.t;
    const c = this.cam(t), cur = this.at(t), S = this.S, last = S.length - 1;
    // background
    const u = this.bg.u; (u.C!.value as THREE.Vector2).set(c.x, c.y); u.Z!.value = c.z; u.R!.value = c.r; u.glow!.value = 1;
    this.bg.render(renderer, out);

    const lb = this.lb; lb.clear(); this.spark.clear();
    const T = this.text, x = T.ctx; T.clear();
    let head: [number, number] | null = null;
    const outro = st(this.OUT, this.OUT + 1.6, t);
    for (const s of S) {
      const M = this.mat(s, c);
      const sx = M[4], sy = M[5], rad = 1100 * c.z;
      if (sx < -rad || sx > W + rad || sy < -rad || sy > H + rad) continue;
      const started = t >= s.u0;
      // drafting marks: registration cross and corner ticks (always), pencil circle on blank stations
      const g = 0.5 * (1 - 0.6 * outro);
      this.addStroke(M, [-30, 0, 30, 0], 1.2, COL.dim, g); this.addStroke(M, [0, -30, 0, 30], 1.2, COL.dim, g);
      for (const [ax, ay, bx, by] of [[-1, -1, 1, 0], [1, -1, -1, 0], [1, 1, -1, 0], [-1, 1, 1, 0]] as const) {
        const X0 = ax * 500, Y0 = ay > 0 ? 840 : -480;
        this.addStroke(M, [X0 + bx * 40, Y0, X0, Y0, X0, Y0 + (ay > 0 ? -40 : 40)], 1.4, COL.dim, g * 1.3);
      }
      if (!started) { this.addStroke(M, circle(0, 0, 430, 90), 1, COL.dim, 0.45); continue; }
      // the illustration, plotted progressively
      const P = new Pen();
      const a = io(st(s.a0, s.a1, t));
      ART[s.k]!(P, a, t);
      const up = s.k === last ? 1 : st(s.u0, s.u1, t);
      const prog = s.k === last ? st(s.u0, s.u1, t) : up;
      const h = this.plot(M, P.s, ease.inOutQuad(prog), (1 - 0.45 * outro) * (s.k === cur || s.k === last ? 1 : 0.85), c.z);
      if (h && prog > 0 && prog < 1 && s.k === cur) head = h;
      this.stationText(x, s, M, t, c.z, outro);
    }
    // the whole-sheet circle at the very end
    if (t > this.OUT - 0.3) {
      const p = io(st(this.OUT - 0.3, this.OUT + 2.4, t)); const w = this.whole;
      const rx = 0.47 * W / w.z, ry = 0.455 * H / w.z;
      const cx = w.x, cy = w.y + (H / 2 - AY) / w.z;
      const pts: number[] = []; for (let i = 0; i <= 240 * p; i++) { const an = -Math.PI / 2 + (i / 240) * TAU; pts.push(cx + Math.cos(an) * rx, cy + Math.sin(an) * ry); }
      const M = this.mat({ x: 0, y: 0, r: 0 } as Station, c);
      this.addStroke(M, pts, 3.2 / c.z, COL.gold, 1);
    }
    lb.render(renderer, out);
    if (head) { sparkHead(this.spark, head[0], head[1], t, 0.9, 1); this.spark.render(renderer, out); }

    this.screenText(x, t, cur);
    comp.draw(renderer, T.upload(), out);
    const fade = Math.max(1 - st(0, 0.45, t), st(this.DUR - 0.9, this.DUR, t));
    return { hud: 0, bloom: 0.75, bloomThreshold: 0.62, bloomRadius: 0.7, halation: 0.18, ca: 0.6, grain: 0.045, vignette: 0.42, fade };
  }

  addStroke(M: readonly number[], p: number[], w: number, col: [number, number, number], alpha: number) {
    const lb = this.lb; if (lb.count + p.length / 2 >= lb.capacity) return;
    const ww = Math.max(0.7, w * Math.hypot(M[0]!, M[1]!));
    let px = M[0]! * p[0]! + M[2]! * p[1]! + M[4]!, py = M[1]! * p[0]! + M[3]! * p[1]! + M[5]!;
    for (let i = 2; i + 1 < p.length; i += 2) {
      const qx = M[0]! * p[i]! + M[2]! * p[i + 1]! + M[4]!, qy = M[1]! * p[i]! + M[3]! * p[i + 1]! + M[5]!;
      lb.seg2(px, py, qx, qy, ww, col, alpha);
      px = qx; py = qy;
    }
  }

  /** Plot strokes up to fraction `u` of their total length; returns the pen head (screen) if mid-stroke. */
  plot(M: readonly number[], strokes: Stroke[], u: number, alpha: number, z: number): [number, number] | null {
    const lens = strokes.map((s) => (s.inst ? 8 : plen(s.p)));
    const total = lens.reduce((a, b) => a + b, 0); let left = u * total;
    let head: [number, number] | null = null;
    for (let i = 0; i < strokes.length; i++) {
      const s = strokes[i]!, L = lens[i]!;
      if (left <= 0) break;
      if (left >= L || s.inst) { this.addStroke(M, s.p, s.w, s.c, s.a * alpha); left -= L; continue; }
      // partial stroke
      const q: number[] = [s.p[0]!, s.p[1]!]; let acc = 0;
      for (let j = 0; j + 3 < s.p.length; j += 2) {
        const x0 = s.p[j]!, y0 = s.p[j + 1]!, x1 = s.p[j + 2]!, y1 = s.p[j + 3]!, l = Math.hypot(x1 - x0, y1 - y0);
        if (acc + l >= left) { const f = (left - acc) / (l || 1); q.push(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f); break; }
        q.push(x1, y1); acc += l;
      }
      this.addStroke(M, q, s.w, s.c, s.a * alpha);
      const hx = q[q.length - 2]!, hy = q[q.length - 1]!;
      head = [M[0]! * hx + M[2]! * hy + M[4]!, M[1]! * hx + M[3]! * hy + M[5]!];
      left = 0;
    }
    return head;
  }

  stationText(x: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D, s: Station, M: readonly number[], t: number, z: number, outro: number) {
    const last = this.S.length - 1;
    const pinned = s.k === last; // the last verse stays readable in screen space while the sheet recedes
    const A = pinned ? [1, 0, 0, 1, AX, AY] as const : M;
    const vis = st(s.T - 0.45, s.T + 0.05, t) * (pinned ? 1 - st(this.OUT - 0.2, this.OUT + 0.5, t) : (t < s.E + 0.2 ? 1 : 0.55) * (1 - 0.7 * outro));
    if (vis <= 0.003 || (!pinned && z < 0.2 && s.k > 0 && t > this.OUT)) return;
    x.save();
    if (pinned) {
      const pb = vis * io(st(s.T + 2.3, s.T + 4.0, t));
      if (pb > 0) { const yb = AY + s.arLines[0]!.y; const g = x.createLinearGradient(0, yb - 150, 0, yb + 330); g.addColorStop(0, rgba('ink', 0)); g.addColorStop(0.25, rgba('ink', 0.85 * pb)); g.addColorStop(0.75, rgba('ink', 0.85 * pb)); g.addColorStop(1, rgba('ink', 0)); x.fillStyle = g; x.fillRect(0, yb - 150, W, 480); }
    }
    x.setTransform(A[0], A[1], A[2], A[3], A[4], A[5]);
    x.textBaseline = 'alphabetic';
    if (s.k === 0) { // intro titles
      const a1 = st(0.6, 1.4, t), a2 = st(1.3, 2.0, t), a3 = st(1.9, 2.5, t);
      x.textAlign = 'center'; x.direction = 'rtl';
      x.font = `132px "AmiriBold"`; x.fillStyle = rgba('bone', a1 * vis); x.fillText('نور الهداية', 0, 470);
      x.font = `70px "Amiri"`; x.fillStyle = rgba('signal', a2 * vis); x.fillText('سورة التكوير', 0, 600);
      x.direction = 'ltr'; x.font = `30px "${F.mono(500)}"`; x.fillStyle = rgba('ash', a3 * vis);
      x.fillText('SURAH AT-TAKWIR · 81 · SAʿUD ASH-SHURAYM', 0, 670);
      x.restore(); return;
    }
    // Arabic words, lit as they are recited
    x.font = s.arFont; x.direction = 'rtl'; x.textAlign = 'right';
    for (const L of s.arLines) {
      const w = s.words[L.wi]!;
      const p = clamp((t - w.start) / Math.max(0.05, w.end - w.start));
      const on = t >= w.start - 0.02 && t < w.end + 0.06 && t < s.E;
      const pop = on ? 1 + 0.07 * Math.sin(Math.PI * clamp(p * 1.6)) : 1;
      const col = t < w.start ? rgba('ash', 0.55 * vis) : on ? rgba('ember', vis) : rgba('bone', 0.92 * vis);
      x.save(); x.translate(L.x - L.w / 2, L.y); x.scale(pop, pop); x.translate(-(L.x - L.w / 2), -L.y);
      x.fillStyle = col; x.fillText(w.w, L.x, L.y); x.restore();
      if (on || (t >= w.end && t < s.E)) { // underline drawn right-to-left with the recitation
        const q = on ? p : 1;
        x.fillStyle = rgba('signal', (on ? 0.95 : 0.35) * vis);
        x.fillRect(L.x - L.w * q, L.y + s.arSize * 0.42, L.w * q, 3);
      }
    }
    // verse marker (number in an eight-pointed star) at the end of the verse
    if (s.vn) {
      const lastL = s.arLines[s.arLines.length - 1]!; const mx = lastL.x - lastL.w - 62, my = lastL.y - s.arSize * 0.28;
      x.strokeStyle = rgba('signal', 0.8 * vis); x.lineWidth = 2;
      for (const rot of [0, Math.PI / 4]) { x.beginPath(); for (let i = 0; i < 4; i++) { const an = rot + i * TAU / 4; const px = mx + Math.cos(an) * 30, py = my + Math.sin(an) * 30; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.closePath(); x.stroke(); }
      x.font = `34px "Amiri"`; x.textAlign = 'center'; x.fillStyle = rgba('bone', vis); x.fillText(toAr(s.vn), mx, my + 12);
    }
    // Danish rendering under the Arabic
    x.direction = 'ltr'; x.textAlign = 'center'; x.font = `46px "${F.serif(600)}"`;
    const dv = vis * st(s.T - 0.2, s.T + 0.35, t);
    s.daLines.forEach((l, i) => { x.fillStyle = rgba('bone', 0.93 * dv); x.fillText(l, 0, s.daY + i * 56); });
    // station label on the sheet
    x.font = `22px "${F.mono(500)}"`; x.textAlign = 'left'; x.fillStyle = rgba('ash', 0.6 * vis);
    x.fillText(s.k === 1 ? '081 · BASMALA' : `081:${String(s.vn).padStart(2, '0')}${this.isRepeat(s) ? ' · GENTAGET' : ''}`, -490, -445);
    x.restore();
  }

  isRepeat(s: Station) { return this.S.some((o) => o.k < s.k && o.vn === s.vn && o.vn > 0); }

  screenText(x: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D, t: number, cur: number) {
    const S = this.S, s = S[cur]!, last = S.length - 1;
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0);
    // header
    const hv = st(3.4, 4.1, t) * (1 - st(S[last]!.T + 2.4, S[last]!.T + 3.4, t));
    if (hv > 0) {
      x.textAlign = 'center'; x.direction = 'rtl'; x.font = `44px "Amiri"`; x.fillStyle = rgba('bone', 0.88 * hv);
      x.fillText('سورة التكوير', W / 2, 86);
      x.direction = 'ltr'; x.font = `21px "${F.mono(500)}"`; x.fillStyle = rgba('ash', 0.9 * hv);
      const vtxt = s.vn ? `VERS ${String(s.vn).padStart(2, '0')} / 29` : 'BASMALA';
      x.fillText(`AT-TAKWIR · 81   ·   ${vtxt}`, W / 2, 128);
      // progress rule
      const pr = clamp((t - 3.6) / (this.OUT - 3.6));
      x.fillStyle = rgba('graphite', 0.9 * hv); x.fillRect(W / 2 - 220, 146, 440, 2);
      x.fillStyle = rgba('signal', 0.9 * hv); x.fillRect(W / 2 - 220, 146, 440 * pr, 2);
    }
    // tafsir panel
    if (s.tf) {
      const end = cur === last ? this.OUT - 0.3 : s.E;
      const a = st(s.T + 0.05, s.T + 0.4, t) * (1 - st(end - 0.18, end + 0.02, t));
      if (a > 0) this.tafsir(x, s, a, t);
    }
    // outro brand
    const ob = st(this.OUT + 0.6, this.OUT + 1.6, t);
    if (ob > 0) {
      const g = x.createRadialGradient(W / 2, 900, 0, W / 2, 900, 620);
      g.addColorStop(0, rgba('ink', 0.86 * ob)); g.addColorStop(1, rgba('ink', 0));
      x.fillStyle = g; x.fillRect(0, 250, W, 1300);
      x.textAlign = 'center'; x.direction = 'rtl'; x.font = `140px "AmiriBold"`; x.fillStyle = rgba('bone', ob);
      x.fillText('نور الهداية', W / 2, 900);
      x.direction = 'ltr'; x.font = `36px "${F.mono(500)}"`; x.fillStyle = rgba('signal', st(this.OUT + 1.2, this.OUT + 2.0, t));
      x.fillText('@nuuralhidayaa', W / 2, 1000);
    }
    x.restore();
  }

  tafsir(x: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D, s: Station, a: number, t: number) {
    let fs = 35, lines: string[] = [];
    x.direction = 'ltr';
    for (; fs >= 28; fs -= 1) { x.font = `${fs}px "${F.serif(400)}"`; lines = wrap(x, s.tf, 900); if (lines.length <= 6) break; }
    const lh = fs * 1.3, h = 86 + lines.length * lh + 24, y0 = 1840 - h, x0 = 60, w = W - 120;
    x.fillStyle = rgba('ink', 0.78 * a); x.fillRect(x0, y0, w, h);
    // plotter-drawn frame: lines grow from the corners
    const g = io(st(s.T + 0.05, s.T + 0.55, t));
    x.fillStyle = rgba('signal', 0.85 * a);
    x.fillRect(x0, y0, w * g, 2); x.fillRect(x0 + w * (1 - g), y0 + h - 2, w * g, 2);
    x.fillStyle = rgba('graphite', a); x.fillRect(x0, y0, 2, h * g); x.fillRect(x0 + w - 2, y0 + h * (1 - g), 2, h * g);
    x.textAlign = 'left'; x.font = `20px "${F.mono(500)}"`; x.fillStyle = rgba('signal', 0.95 * a);
    x.fillText(`TAFSIR IBN KATHIR · VERS ${s.vn}`, x0 + 28, y0 + 44);
    x.textAlign = 'right'; x.fillStyle = rgba('ash', 0.8 * a); x.fillText('AL-YASIR · S. 1914–1919', x0 + w - 28, y0 + 44);
    x.textAlign = 'center'; x.font = `${fs}px "${F.serif(400)}"`;
    lines.forEach((l, i) => { const la = a * st(s.T + 0.12 + i * 0.05, s.T + 0.4 + i * 0.05, t); x.fillStyle = rgba('bone', 0.96 * la); x.fillText(l, W / 2, y0 + 86 + i * lh + fs * 0.4); });
  }
}

function wrap(x: { measureText(s: string): TextMetrics; font: string }, s: string, maxW: number) {
  const out: string[] = []; let line = '';
  for (const w of s.split(/\s+/).filter(Boolean)) {
    const tryL = line ? line + ' ' + w : w;
    if (x.measureText(tryL).width > maxW && line) { out.push(line); line = w; } else line = tryL;
  }
  if (line) out.push(line);
  return out;
}

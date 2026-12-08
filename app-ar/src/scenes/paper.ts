// Concept 4 — PAPER: ink on engineering paper. Segments 21–32: the message (verses 19–28 and the
// repeated 25–26). A pen plots each instrument-drawing as its verse is recited; the camera slides
// across the sheet from drawing to drawing. Daylight after the night of the orrery.
import * as THREE from 'three';
import { Scene, type Frame } from '../engine/scene';
import { FSPass, Layer2D, W, H } from '../engine/gl';
import { LineBatch } from '../engine/lines';
import { clamp, lerp, ease } from '../engine/util';
import { Pen, plen, circle, type Stroke } from './geo';
import { PAPER_ART, INK, RED, GREY } from './paper-art';
import { segs, drawUI, st, segAt, toAr, type Seg } from './ar-ui';

const AX = W / 2, AY = 610, K0 = 21, K1 = 32;
const BG = /* glsl */ `
uniform vec2 C; uniform float Z;
float gl1(vec2 w, float step, float px) { vec2 g = abs(fract(w / step + 0.5) - 0.5) * step; vec2 fw = fwidth(w); vec2 l = 1.0 - smoothstep(vec2(0.0), fw * px, g); return max(l.x, l.y); }
void main() {
  vec2 P = vec2(FRAG_PX.x, ${H.toFixed(1)} - FRAG_PX.y);
  vec2 w = C + (P - vec2(${AX.toFixed(1)}, ${AY.toFixed(1)})) / Z;
  vec3 paper = vec3(0.86, 0.80, 0.70);
  vec3 blue = vec3(0.32, 0.45, 0.62);
  vec3 c = paper * (0.97 + 0.03 * snoise(w * 0.02)) * (1.0 - 0.06 * snoise(w * 0.0015));
  c = mix(c, blue, 0.10 * gl1(w, 40.0, 1.0));
  c = mix(c, blue, 0.20 * gl1(w, 200.0, 1.2));
  fragColor = vec4(c, 1.0);
}`;
interface St { k: number; x: number; y: number }

export default class Paper extends Scene {
  bg = new FSPass(BG, { C: { value: new THREE.Vector2() }, Z: { value: 1 } });
  lb = new LineBatch(120000, { screen2D: true, blend: 'normal' });
  text = new Layer2D();
  S: Seg[] = []; P: St[] = [];
  override async init() {
    this.S = await segs(this.ctx.lyrics);
    for (let k = K0; k <= K1; k++) { const i = k - K0, row = Math.floor(i / 3), c0 = i % 3, col = row % 2 ? 2 - c0 : c0; this.P.push({ k, x: col * 1250, y: row * 1500 }); }
  }
  cam(t: number) {
    const k = clamp(segAt(this.S, t), K0, K1); let j = k - K0;
    const nx = this.S[k + 1]; if (k < K1 && nx && t > nx.T - 0.45) j++;
    const s = this.S[K0 + j]!, cur = this.P[j]!, prev = this.P[Math.max(0, j - 1)]!;
    const p = j === 0 ? 1 : ease.inOutCubic(st(s.T - 0.45, s.T + 0.3, t));
    const z = (1 - 0.22 * Math.sin(Math.PI * p)) * (1 + 0.03 * st(s.T, s.E, t));
    return { x: lerp(prev.x, cur.x, p), y: lerp(prev.y, cur.y, p), z };
  }
  render(f: Frame, out: THREE.WebGLRenderTarget) {
    const { renderer, comp } = this.ctx, t = f.t, S = this.S;
    const c = this.cam(t);
    (this.bg.u.C!.value as THREE.Vector2).set(c.x, c.y); this.bg.u.Z!.value = c.z;
    this.bg.render(renderer, out);
    const lb = this.lb; lb.clear(); let head: [number, number] | null = null;
    const cur = segAt(S, t);
    for (const p of this.P) {
      const s = S[p.k]!; const ox = AX + (p.x - c.x) * c.z, oy = AY + (p.y - c.y) * c.z;
      if (ox < -700 || ox > W + 700 || oy < -800 || oy > H + 800) continue;
      const M = [c.z, 0, 0, c.z, ox, oy];
      this.add(M, [-40, 0, 40, 0], 1, GREY, 0.6); this.add(M, [0, -40, 0, 40], 1, GREY, 0.6);
      const d = s.E - s.T, u0 = s.T - 0.25, u1 = u0 + clamp(d * 0.6, 1.1, 2.6);
      if (t < u0) { this.add(M, circle(0, 0, 440, 80), 1, GREY, 0.25); continue; }
      const Pn = new Pen(); PAPER_ART[p.k - K0]!(Pn, ease.inOutCubic(st(s.T + d * 0.4, s.E + 0.3, t)), t);
      const h = this.plot(M, Pn.s, ease.inOutQuad(st(u0, u1, t)));
      if (h && p.k === cur) head = h;
    }
    lb.render(renderer, out);
    this.text.clear(); const x = this.text.ctx as unknown as CanvasRenderingContext2D;
    if (head) { x.fillStyle = 'rgba(194,64,26,0.95)'; x.beginPath(); x.arc(head[0], head[1], 5, 0, Math.PI * 2); x.fill(); x.strokeStyle = 'rgba(194,64,26,0.5)'; x.lineWidth = 1.5; x.beginPath(); x.arc(head[0], head[1], 14, 0, Math.PI * 2); x.stroke(); }
    // station label in the corner of the drawing
    const s = S[clamp(cur, K0, K1)]!;
    x.font = '26px "Amiri"'; x.direction = 'rtl'; x.textAlign = 'right'; x.fillStyle = `rgba(27,26,31,${0.6 * st(s.T - 0.2, s.T + 0.3, t)})`;
    x.fillText(`التكوير · ${toAr(s.vn)}${s.rep ? ' · تكرار' : ''}`, W - 70, 220);
    drawUI(x, S, t, 'paper');
    comp.draw(renderer, this.text.upload(), out);
    return { hud: 0, bloom: 0.15, bloomThreshold: 0.98, halation: 0.0, ca: 0.3, grain: 0.05, vignette: 0.3 };
  }
  add(M: number[], p: number[], w: number, col: [number, number, number], a: number) {
    const lb = this.lb; const ww = Math.max(1.1, w * M[0]! * 1.35);
    for (let i = 0; i + 3 < p.length; i += 2) lb.seg2(M[0]! * p[i]! + M[4]!, M[3]! * p[i + 1]! + M[5]!, M[0]! * p[i + 2]! + M[4]!, M[3]! * p[i + 3]! + M[5]!, ww, col, a);
  }
  plot(M: number[], strokes: Stroke[], u: number): [number, number] | null {
    const lens = strokes.map((s) => (s.inst ? 8 : plen(s.p))); let left = u * lens.reduce((a, b) => a + b, 0); let head: [number, number] | null = null;
    for (let i = 0; i < strokes.length && left > 0; i++) {
      const s = strokes[i]!, L = lens[i]!;
      if (left >= L || s.inst) { this.add(M, s.p, s.w, s.c, s.a); left -= L; continue; }
      const q: number[] = [s.p[0]!, s.p[1]!]; let acc = 0;
      for (let j = 0; j + 3 < s.p.length; j += 2) { const x0 = s.p[j]!, y0 = s.p[j + 1]!, x1 = s.p[j + 2]!, y1 = s.p[j + 3]!, l = Math.hypot(x1 - x0, y1 - y0); if (acc + l >= left) { const f = (left - acc) / (l || 1); q.push(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f); break; } q.push(x1, y1); acc += l; }
      this.add(M, q, s.w, s.c, s.a); head = [M[0]! * q[q.length - 2]! + M[4]!, M[3]! * q[q.length - 1]! + M[5]!]; left = 0;
    }
    return head;
  }
}

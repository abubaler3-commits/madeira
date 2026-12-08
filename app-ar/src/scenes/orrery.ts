// Concept 3 — ORRERY: 3D wireframe of the heavens, perspective camera in motion. Segments 15–20:
// the oath by the retreating planets, the stars that run and hide, the night, the dawn (and the repeats).
import * as THREE from 'three';
import { Scene, type Frame } from '../engine/scene';
import { FSPass, Layer2D, W, H } from '../engine/gl';
import { LineBatch } from '../engine/lines';
import { clamp, lerp, ease, hash, noise1 } from '../engine/util';
import { COL, type RGB } from './geo';
import { segs, segAt, drawUI, st, type Seg } from './ar-ui';

type V3 = [number, number, number];
const TAU = Math.PI * 2;
class B {
  constructor(public lb: LineBatch, public al: number) {}
  pl(p: V3[], w: number, c: RGB, a = 1) { const A = a * this.al; if (A <= 0.003) return; for (let i = 0; i + 1 < p.length; i++) { const u = p[i]!, v = p[i + 1]!; this.lb.seg(u[0], u[1], u[2], v[0], v[1], v[2], w, c[0], c[1], c[2], A); } }
  circ(cx: number, cy: number, cz: number, r: number, plane: 'xz' | 'xy' | 'yz', w: number, c: RGB, a = 1, a0 = 0, a1 = TAU, n = 72) {
    const p: V3[] = []; for (let i = 0; i <= n; i++) { const an = lerp(a0, a1, i / n), co = Math.cos(an) * r, si = Math.sin(an) * r; p.push(plane === 'xz' ? [cx + co, cy, cz + si] : plane === 'xy' ? [cx + co, cy + si, cz] : [cx, cy + co, cz + si]); }
    this.pl(p, w, c, a);
  }
  sphere(cx: number, cy: number, cz: number, r: number, w: number, c: RGB, a = 1, rot = 0) {
    for (let k = 1; k < 6; k++) { const la = -Math.PI / 2 + (k / 6) * Math.PI; this.circ(cx, cy + Math.sin(la) * r, cz, Math.cos(la) * r, 'xz', w, c, a); }
    for (let m = 0; m < 6; m++) { const lo = rot + (m / 6) * Math.PI; const p: V3[] = []; for (let i = 0; i <= 40; i++) { const la = -Math.PI / 2 + (i / 40) * Math.PI; p.push([cx + Math.cos(la) * Math.cos(lo) * r, cy + Math.sin(la) * r, cz + Math.cos(la) * Math.sin(lo) * r]); } this.pl(p, w, c, a); }
  }
  grid(y: number, ext: number, step: number, w: number, c: RGB, a: number) { for (let v = -ext; v <= ext + 0.1; v += step) { const f = 1 - Math.abs(v) / ext * 0.7; this.pl([[-ext, y, v], [ext, y, v]], w, c, a * f); this.pl([[v, y, -ext], [v, y, ext]], w, c, a * f); } }
}
const rotX = (p: V3, a: number): V3 => [p[0], p[1] * Math.cos(a) - p[2] * Math.sin(a), p[1] * Math.sin(a) + p[2] * Math.cos(a)];

function plate(k: number, b: B, A: number, T: number, lt: number, cam: THREE.PerspectiveCamera) {
  const look = (x: number, y: number, z: number, tx: number, ty: number, tz: number) => { cam.position.set(x, y, z); cam.lookAt(tx, ty, tz); };
  if (k === 15) { // the planets that retreat: epicycles seen from an orbiting eye
    const an = 0.6 + lt * 0.12; look(Math.cos(an) * 1050, 460, Math.sin(an) * 1050, 0, 30, 0);
    b.sphere(0, 0, 0, 34, 1.4, COL.bone, 1, T * 0.4);
    [[140, 40, 6, COL.teal], [230, 70, 5, COL.gold], [320, 45, 9, COL.ash]].forEach(([R, r, n, c], i) => {
      const tilt = 0.12 * (i - 1); const path: V3[] = [];
      for (let j = 0; j <= 360; j++) { const th = (j / 360) * TAU; path.push(rotX([Math.cos(th) * (R as number) + Math.cos(th * (n as number)) * (r as number), 0, Math.sin(th) * (R as number) + Math.sin(th * (n as number)) * (r as number)], tilt)); }
      b.pl(path, i === 1 ? 2 : 1.3, c as RGB, 0.85);
      b.circ(0, 0, 0, R as number, 'xz', 1, COL.dim, 0.7);
      const ph = (T * 0.04 * (i + 1) + i * 0.3) % 1, th = ph * TAU; const pp = rotX([Math.cos(th) * (R as number) + Math.cos(th * (n as number)) * (r as number), 0, Math.sin(th) * (R as number) + Math.sin(th * (n as number)) * (r as number)], tilt);
      b.sphere(pp[0], pp[1], pp[2], 12, 1.6, COL.ember, 0.4 + 0.6 * A);
    });
  } else if (k === 16) { // those that run and hide below the horizon
    look(0, 60, 1650 - lt * 40, 0, 150, 0);
    b.grid(0, 1400, 100, 1, COL.dim, 0.8);
    for (let i = 0; i < 7; i++) {
      const tilt = -0.5 + i * 0.07, R = 250 + i * 40; const arcp: V3[] = [];
      for (let j = 0; j <= 80; j++) { const th = Math.PI * (j / 80); arcp.push(rotX([Math.cos(th) * R, Math.sin(th) * R, 0], tilt)); }
      b.pl(arcp, 1, COL.ash, 0.55);
      for (let s = 0; s < 2; s++) {
        const ph = ((T * 0.07 + i * 0.13 + s * 0.5) % 1) * (0.3 + 0.7 * A) + 0.1, th = Math.PI * (ph * 1.25 - 0.1);
        const p = rotX([Math.cos(th) * R, Math.sin(th) * R, 0], tilt); if (p[1] < 0) continue;
        const sz = 9; b.pl([[p[0] - sz, p[1], p[2]], [p[0] + sz, p[1], p[2]]], 2, COL.gold); b.pl([[p[0], p[1] - sz, p[2]], [p[0], p[1] + sz, p[2]]], 2, COL.gold);
      }
    }
    b.pl([[-2400, 0, 0], [2400, 0, 0]], 2.4, COL.bone);
  } else if (k === 17) { // the night as it comes on: rings of dark close over the dome
    look(Math.sin(lt * 0.15) * 200, 60, 1250, 0, 190, 0);
    b.grid(0, 1200, 100, 1, COL.dim, 0.6);
    for (let r = 0; r < 18; r++) { const la = (r / 18) * Math.PI / 2, f = clamp(A * 1.4 - (1 - r / 18) * 0.5); b.circ(0, Math.sin(la) * 420, 0, Math.cos(la) * 420, 'xz', 1.2, COL.teal, 0.25 + 0.6 * f); }
    for (let m = 0; m < 12; m++) { const lo = (m / 12) * Math.PI; const p: V3[] = []; for (let i = 0; i <= 30; i++) { const la = (i / 30) * Math.PI / 2; p.push([Math.cos(la) * Math.cos(lo) * 420, Math.sin(la) * 420, Math.cos(la) * Math.sin(lo) * 420]); } b.pl(p, 1, COL.teal, 0.35); }
    const my = 120 + 160 * A; const moon: V3[] = []; for (let i = 0; i <= 40; i++) { const an = -1.1 + (i / 40) * 3.9; moon.push([180 + Math.cos(an) * 60, my + Math.sin(an) * 60, -200]); } b.pl(moon, 2.4, COL.bone);
  } else if (k === 18) { // the dawn as it breathes
    look(0, 70, 1150, 0, 150, -420);
    b.grid(0, 1400, 100, 1, COL.dim, 0.7);
    const sy = -60 + 110 * A; b.sphere(0, sy, -420, 70, 1.6, COL.gold, 1, T * 0.2);
    for (let r = 0; r < 7; r++) { const br = (T * 0.32 + r / 7) % 1; b.circ(0, 1, -420, 90 + br * 620, 'xz', 1.4, COL.gold, (1 - br) * (0.25 + 0.75 * A)); }
    for (let i = 0; i < 16; i++) { const an = Math.PI * (0.05 + 0.9 * i / 15); b.pl([[Math.cos(an) * 90, sy + Math.sin(an) * 90, -420], [Math.cos(an) * (160 + 140 * A), sy + Math.sin(an) * (160 + 140 * A), -420]], 1.6, COL.ember, 0.7 * A); }
    b.pl([[-1000, 0, -420], [1000, 0, -420]], 2.4, COL.bone);
  } else if (k === 19) { // the night again: star trails wheeling round the pole, seen looking up
    look(0, 0, 0.1, 0, 1000, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 1000, 0);
    const sweep = 0.3 + 1.9 * A;
    for (let i = 0; i < 34; i++) { const r = 40 + i * 21 + hash(i, 5) * 10, a0 = hash(i, 6) * TAU; b.circ(0, 3000, 0, r, 'xz', i % 5 ? 1.2 : 2.2, i % 4 ? COL.ash : COL.gold, 0.9, a0, a0 + sweep, 40); }
    b.circ(0, 3000, 0, 5, 'xz', 4, COL.bone, 1);
  } else if (k === 20) { // the dawn again: flying low over wireframe dunes, first light on the rim
    const z0 = -lt * 90; look(0, 120, 300 + z0, 0, 60, -400 + z0);
    const h = (x: number, z: number) => 40 * Math.sin(x * 0.006 + z * 0.002) + 26 * Math.sin(x * 0.013 - z * 0.004) + 30 * Math.max(0, Math.sin(x * 0.004 + z * 0.006));
    for (let zz = -1500; zz <= 400; zz += 50) { const z = zz + Math.floor(z0 / 50) * 50; const p: V3[] = []; for (let x = -900; x <= 900; x += 30) p.push([x, h(x, z), z]); b.pl(p, 1.1, COL.ash, 0.45); }
    for (let x = -900; x <= 900; x += 60) { const p: V3[] = []; for (let zz = -1500; zz <= 400; zz += 40) { const z = zz + Math.floor(z0 / 50) * 50; p.push([x, h(x, z), z]); } b.pl(p, 1, COL.dim, 0.4); }
    b.pl([[-2000, 80, -1500 + Math.floor(z0 / 50) * 50], [2000, 80, -1500 + Math.floor(z0 / 50) * 50]], 3, COL.gold, 0.3 + 0.7 * A);
    for (let w = 0; w < 8; w++) { const off = ((T * 120 + w * 220) % 1800) - 900; const p: V3[] = []; for (let s = 0; s <= 30; s++) { const x = off - 200 + s * 14, z = -300 - w * 120 + z0; p.push([x, h(x, z) + 30 + Math.sin(s * 0.5 + T * 2 + w) * 8, z]); } b.pl(p, 1.4, COL.teal, 0.5 + 0.4 * A); }
  }
}

export default class Orrery extends Scene {
  bg = new FSPass(`void main(){ vec2 uv = vUv; vec3 c = mix(C_INK, C_INK2 * 1.4, smoothstep(0.0, 1.0, uv.y)); c += C_ACID * 0.012 * exp(-pow(distance(uv, vec2(0.5, 0.68)) * 2.0, 2.0)); fragColor = vec4(c, 1.0); }`);
  lbA = new LineBatch(60000, { screen2D: false, blend: 'add' });
  lbB = new LineBatch(60000, { screen2D: false, blend: 'add' });
  camA = new THREE.PerspectiveCamera(70, W / H, 1, 40000);
  camB = new THREE.PerspectiveCamera(70, W / H, 1, 40000);
  text = new Layer2D();
  S: Seg[] = [];
  override async init() {
    this.S = await segs(this.ctx.lyrics);
    for (const c of [this.camA, this.camB]) { c.setViewOffset(W, H + 720, 0, 720, W, H); c.updateProjectionMatrix(); }
  }
  draw(k: number, lb: LineBatch, cam: THREE.PerspectiveCamera, t: number, al: number) {
    const s = this.S[k]!; const d = s.E - s.T;
    const A = ease.inOutCubic(st(s.T + d * 0.3, s.E + 0.2, t));
    lb.clear(); cam.up.set(0, 1, 0);
    plate(k, new B(lb, al), A, t, t - s.T, cam);
    cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  }
  render(f: Frame, out: THREE.WebGLRenderTarget) {
    const { renderer, comp } = this.ctx, t = f.t, S = this.S;
    this.bg.render(renderer, out);
    const k = clamp(segAt(S, t), 15, 20), s = S[k]!;
    const x = clamp((t - (s.T - 0.4)) / 0.6);
    // the plate itself fades in (and the previous one out) across the cut
    const grow = ease.outCubic(x);
    if (k > 15 && x < 1) { this.draw(k - 1, this.lbA, this.camA, t, 1 - x); this.lbA.render(renderer, out, this.camA); }
    this.draw(k, this.lbB, this.camB, t, k === 15 ? 1 : grow);
    this.lbB.render(renderer, out, this.camB);
    this.text.clear();
    drawUI(this.text.ctx as unknown as CanvasRenderingContext2D, S, t, 'dark');
    comp.draw(renderer, this.text.upload(), out);
    return { hud: 0, bloom: 0.75, bloomThreshold: 0.6, halation: 0.2, ca: 0.8, grain: 0.045, vignette: 0.5 };
  }
}

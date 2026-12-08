// Concept 1 — GRAVURE (scratchboard engraving), segments 1–6: the cosmic upheaval.
// One full-screen shader computes a brightness field per verse and renders it as engraved hatching:
// light lines scratched into black, the line weight carrying the tone. The plate is "scratched in"
// by a sweeping front as the verse starts, then the verse's action plays (sun folds, stars fall...).
import * as THREE from 'three';
import { Scene, type Frame } from '../engine/scene';
import { FSPass, Layer2D, H } from '../engine/gl';
import { clamp, ease } from '../engine/util';
import { segs, segAt, drawUI, st, type Seg } from './ar-ui';

const FRAG = /* glsl */ `
uniform float T; uniform int M0; uniform int M1; uniform float MIX;
uniform float A0; uniform float A1; uniform float R0; uniform float R1;
float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float K(float L) { return 0.03 + 0.97 * L * L; }
float lines(vec2 p, float L, float ang) { return engrave(p, L, 1.0 / 8.0, ang) * K(L); }
float rings(float r, float L) { return hatch(r / 8.0, L) * K(L); }

// returns vec3(coverage, warmth, unused)
vec2 plate(int m, vec2 p, float A, float R) {
  float L = 0.0, cov = 0.0, warm = 0.0;
  if (m == 1) { // the sun is wrapped and its light goes
    vec2 c = vec2(0.0, -40.0); float Rr = 230.0 * (1.0 - 0.22 * A); vec2 q = p - c; float d = length(q);
    float an = atan(q.y, q.x);
    if (d < Rr) {
      vec2 nn = q / Rr; float z = sqrt(max(0.0, 1.0 - dot(nn, nn)));
      float lam = max(0.0, dot(normalize(vec3(nn, z)), normalize(vec3(-0.45, -0.55, 0.7))));
      L = (0.2 + 0.85 * lam) * (1.0 - 0.8 * A);
      float wrapF = A * 1.25 - (an / TAU + 0.5);            // bands sweeping round the disc
      if (wrapF > 0.0) { float band = fract(d / 34.0 - an / TAU * 2.0); L = mix(L, 0.18 + 0.4 * smoothstep(0.1, 0.5, band) * (1.0 - A), smoothstep(0.0, 0.1, wrapF)); cov = lines(p, L, 0.9 + an); }
      else cov = lines(vec2(asin(clamp(nn.x, -1.0, 1.0)) * Rr, q.y), L, 0.12);
      warm = 0.6 * (1.0 - A);
    } else {
      float ray = pow(abs(cos(an * 12.0 + T * 0.15)), 6.0) * exp(-(d - Rr) / (130.0 + 80.0 * (1.0 - A)));
      L = (0.85 * ray + 0.25 * exp(-(d - Rr) / 260.0)) * (1.0 - 0.9 * A);
      cov = hatchD(an * 70.0 / TAU, L, 70.0 / TAU / max(d, 1.0)) * K(L);
      cov = max(cov, lines(p, 0.06, 0.0) * 0.6);
      warm = 0.4 * (1.0 - A);
    }
  } else if (m == 2) { // the stars fall and scatter
    float Ls = 0.10 + 0.06 * fbm(p * 0.004, 3);
    cov = lines(p, Ls, 0.0);
    float best = 0.0;
    for (int i = 0; i < 34; i++) {
      float fi = float(i);
      vec2 sp = vec2(h1(fi + 1.3) * 880.0 - 440.0, h1(fi + 7.7) * 420.0 - 470.0);
      float f = smoothstep(h1(fi + 3.1) * 0.5, h1(fi + 3.1) * 0.5 + 0.45, A);
      vec2 s1 = sp + vec2((h1(fi + 9.0) - 0.5) * 160.0 * f, f * (520.0 + 300.0 * h1(fi + 5.0)));
      float d = length(p - s1), r = 16.0 * (1.0 - 0.5 * f);
      best = max(best, rings(d, smoothstep(r * 2.2, 0.0, d)) * (1.0 - 0.5 * f));
      float twinkle = 0.75 + 0.25 * sin(T * 3.0 + fi);
      best = max(best, (1.0 - smoothstep(0.0, r * 0.6, d)) * twinkle);
      // the streak behind a falling star
      vec2 a = mix(sp, s1, 0.15), b = s1; vec2 ab = b - a; float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1.0), 0.0, 1.0);
      float ds = length(p - a - ab * h);
      best = max(best, (1.0 - smoothstep(0.0, 2.6, ds)) * h * f * 0.9);
    }
    cov = max(cov, best); warm = 0.3;
  } else if (m == 3) { // the mountains are set moving
    cov = lines(p, 0.05, 0.0);
    for (int j = 0; j < 3; j++) {
      float fj = float(j);
      float lift = smoothstep(0.08 + 0.15 * fj, 0.85, A);
      float rx = p.x - lift * (fj - 1.0) * 120.0;
      float base = 140.0 + fj * 80.0 - lift * (90.0 + 40.0 * fj);
      float hgt = (0.5 + 0.5 * fbm(vec2(rx * 0.0035 + fj * 3.0, fj), 4)) * 300.0 + 140.0 * exp(-pow(rx - (fj - 1.0) * 170.0, 2.0) / 40000.0);
      float ridge = base - hgt;
      float hgt2 = (0.5 + 0.5 * fbm(vec2((rx + 3.0) * 0.0035 + fj * 3.0, fj), 4)) * 300.0 + 140.0 * exp(-pow(rx + 3.0 - (fj - 1.0) * 170.0, 2.0) / 40000.0);
      float slope = (hgt2 - hgt) / 3.0;
      if (p.y > ridge && p.y < base + 30.0) {
        float erode = step(0.5 + 0.5 * snoise(p * 0.03 + fj * 7.0 + T * 0.2), 1.0 - lift * 1.05);
        float Lm = clamp(0.35 + 0.9 * slope, 0.05, 1.0) * (1.0 - 0.5 * smoothstep(0.0, 260.0, p.y - ridge));
        Lm *= erode; float rim = 1.0 - smoothstep(0.0, 3.0, p.y - ridge);
        cov = max(lines(p, Lm, atan(slope) * 0.8 + 1.2), rim * erode);
        if (erode < 0.5) cov = max(cov, step(0.985, h1(floor(p.x / 4.0) * 31.0 + floor(p.y / 4.0))) * lift);
      }
    }
    if (p.y > 340.0) cov = max(cov, lines(p, 0.12 + 0.3 * A, 0.0));
    warm = 0.15;
  } else if (m == 4) { // the she-camels left untended: an empty desert, a loose tether
    float dune = p.y + 40.0 * sin(p.x * 0.007 + 1.0) + 25.0 * sin(p.x * 0.019);
    float Ld = dune > -60.0 ? 0.22 + 0.35 * (0.5 + 0.5 * sin(dune * 0.025 + p.x * 0.004)) : 0.08;
    cov = lines(vec2(p.x, dune), Ld, 0.0);
    vec2 stake = vec2(230.0, 40.0);
    float dS = abs(p.x - stake.x) + max(0.0, abs(p.y - (stake.y - 60.0)) - 60.0);
    cov = max(cov, 1.0 - smoothstep(3.0, 5.0, dS));
    float slip = smoothstep(0.2, 0.9, A);
    float rope = 1e9;
    for (int i = 0; i < 24; i++) { float s = float(i) / 23.0; vec2 rp = vec2(stake.x - s * 200.0 * (1.0 + slip), stake.y - 70.0 + s * s * 110.0 + slip * s * 40.0 + sin(s * 9.0 + T * 2.0) * 8.0 * (1.0 - s)); rope = min(rope, length(p - rp)); }
    cov = max(cov, 1.0 - smoothstep(1.5, 3.5, rope));
    for (int i = 0; i < 14; i++) { // hoof prints leading away, fading
      float s = float(i) / 13.0; float show = smoothstep(s * 0.85, s * 0.85 + 0.12, A);
      vec2 hp = vec2(120.0 - s * 520.0 + sin(s * 7.0) * 60.0, 150.0 + s * 160.0);
      for (int k = 0; k < 2; k++) { vec2 o = hp + vec2(float(k) * 22.0 - 11.0, 0.0); float e = length((p - o) / vec2(8.0, 11.0)); cov = max(cov, (1.0 - smoothstep(0.8, 1.0, e)) * (1.0 - s * 0.6) * show * 0.9); }
    }
    warm = 0.35;
  } else if (m == 5) { // the wild beasts gathered: everything converging
    float r = length(p), an = atan(p.y, p.x);
    float sp = an / TAU * 6.0 + log(max(r, 1.0)) * 2.2 - T * 0.25 * (0.3 + A);
    float Lr = 0.12 + 0.55 * A * smoothstep(460.0, 40.0, r);
    cov = hatchD(sp * 6.0, Lr, fwidth(sp) * 6.0) * K(Lr);
    float core = smoothstep(90.0 + 30.0 * A, 20.0, r);
    cov = max(cov, rings(r, core));
    for (int k = 0; k < 12; k++) { // tracks moving inward along the arms
      for (int n = 0; n < 8; n++) {
        float f = fract(float(n) / 8.0 - T * 0.12 - float(k) * 0.07);
        float rr = mix(70.0, 460.0, f), aa = (float(k) / 12.0) * TAU + (-log(rr) * 2.2 + T * 0.25 * (0.3 + A)) / 6.0 * TAU;
        vec2 dp = vec2(cos(aa), sin(aa)) * rr;
        cov = max(cov, (1.0 - smoothstep(2.0, 4.5, length(p - dp))) * (0.3 + 0.7 * A) * (1.0 - f * 0.5));
      }
    }
    warm = 0.25;
  } else if (m == 6) { // the seas set ablaze
    float row = floor((p.y + 400.0) / 46.0);
    float wv = sin(p.x * 0.018 + row * 1.7 + T * 1.6) * 9.0;
    float Lw = 0.16 + 0.55 * pow(0.5 + 0.5 * sin(p.x * 0.018 + row * 1.7 + T * 1.6 + 1.3), 4.0) * smoothstep(0.0, 18.0, mod(p.y + 400.0, 46.0)) * (1.0 - smoothstep(28.0, 46.0, mod(p.y + 400.0, 46.0)));
    float sea = lines(vec2(p.x, p.y + wv), Lw * smoothstep(-260.0, -200.0, p.y), 0.0);
    float f = fbm(vec2(p.x * 0.006, p.y * 0.008 + T * 0.9), 4);
    float fire = smoothstep(0.0, 0.25, f + 0.25 + (A * 1.3 - 0.75) - (p.y + 300.0) / 1600.0) * smoothstep(-470.0, -300.0, p.y + 200.0 * (1.0 - A));
    float Lf = fire * (0.45 + 0.55 * (0.5 + 0.5 * f));
    float fl = hatch((p.x + 30.0 * f) / 8.0, Lf) * K(Lf);
    cov = max(sea * (1.0 - fire * 0.8), fl); warm = mix(0.1, 1.0, fire * smoothstep(0.0, 0.3, A));
  }
  // the plate is scratched in by a sweeping front
  float s = (p.y + 520.0 + p.x * 0.25) / 1150.0;
  cov *= smoothstep(s - 0.06, s, R);
  return vec2(cov, warm);
}
vec3 shade(vec2 pc) {
  vec3 bg = C_INK;
  vec3 cool = C_BONE * 0.95, hot = mix(C_SIGNAL * 1.6, C_EMBER * 2.2, 0.5);
  vec2 c = pc; vec3 col = bg;
  return col;
}
void main() {
  vec2 P = vec2(FRAG_PX.x, ${H.toFixed(1)} - FRAG_PX.y);
  vec2 p = P - vec2(540.0, 610.0);
  vec2 a = plate(M1, p, A1, R1);
  if (MIX < 1.0) a = mix(plate(M0, p, A0, R0), a, MIX);
  float fade = 1.0 - smoothstep(380.0, 470.0, p.y) * 0.85;
  vec3 line = mix(C_BONE * 0.92, mix(C_SIGNAL * 1.7, C_EMBER * 2.4, 0.4), a.y);
  vec3 col = mix(C_INK, line, a.x * fade);
  fragColor = vec4(col, 1.0);
}`;

export default class Gravure extends Scene {
  pass = new FSPass(FRAG, { T: { value: 0 }, M0: { value: 1 }, M1: { value: 1 }, MIX: { value: 1 }, A0: { value: 0 }, A1: { value: 0 }, R0: { value: 1 }, R1: { value: 0 } });
  text = new Layer2D();
  S: Seg[] = [];
  override async init() { this.S = await segs(this.ctx.lyrics); }
  ar(s: Seg, t: number) { const d = s.E - s.T; return { A: ease.inOutCubic(st(s.T + d * 0.38, s.E + 0.3, t)), R: st(s.T - 0.35, s.T + Math.min(1.4, d * 0.5), t) }; }
  render(f: Frame, out: THREE.WebGLRenderTarget) {
    const { renderer, comp } = this.ctx, t = f.t, S = this.S;
    const k = clamp(segAt(S, t), 1, 6), s = S[k]!;
    const u = this.pass.u;
    const cur = this.ar(s, t);
    u.T!.value = t; u.M1!.value = k; u.A1!.value = cur.A; u.R1!.value = cur.R;
    const prev = S[k - 1]!;
    if (k > 1) { const p = this.ar(prev, t); u.M0!.value = k - 1; u.A0!.value = p.A; u.R0!.value = 1; u.MIX!.value = st(s.T - 0.35, s.T + 0.25, t); }
    else u.MIX!.value = 1;
    this.pass.render(renderer, out);
    this.text.clear();
    drawUI(this.text.ctx as unknown as CanvasRenderingContext2D, S, t, 'dark');
    comp.draw(renderer, this.text.upload(), out);
    return { hud: 0, bloom: 0.6, bloomThreshold: 0.7, halation: 0.2, ca: 0.5, grain: 0.05, vignette: 0.45 };
  }
}

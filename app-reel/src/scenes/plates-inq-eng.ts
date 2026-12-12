// al-Inshiqaq, concept "eng": one engraving in gold lines on dark paper. Every verse is a new part of the same
// drawing; the crimson thread is the pen line that draws it as the verse is recited. No 3D, no hard cuts:
// the tone of each picture is carried by the weight of engraved lines that follow its forms.
import type { Plate } from './plates';
import { INQ_HEAD } from './inq3d';

export const ENG: Record<string, Plate> = {};

const HEAD = INQ_HEAD + /* glsl */ `
const vec3 PAPER = vec3(0.011, 0.0085, 0.006);
const vec3 GOLD = vec3(1.0, 0.70, 0.33);
const vec3 PEN = vec3(1.0, 0.07, 0.03);
vec3 paper(vec2 p) {
  float f = vfbm(p * 0.004, 4), g = vn(p * 0.9);
  return PAPER * (0.75 + 0.5 * f) + vec3(0.004, 0.003, 0.002) * g;
}
// gold ink over the paper; L = tone (0 paper .. 1 full light), cov = line coverage
vec3 ink(vec3 c, float cov, float L) { return mix(c, GOLD * (0.30 + 0.55 * L), clamp(cov, 0.0, 1.0)); }
// flowing engraved lines: u in line units, tone L; crosshatch b in the brightest parts
float lines(float u, float L) { return hatch(u, 0.06 + 0.9 * L); }
float cross2(vec2 p, float L, float ang) { return hatch((rot2(ang) * p).y / 7.0, sat(L * 1.6 - 0.75)); }
float segD(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
// a clean outline stroke of width w px
float stroke(float d, float w) { return 1.0 - smoothstep(w * 0.5 - 0.8, w * 0.5 + 0.8, d); }
`;

// the pen line: a plate defines vec2 tp(float s) (screen px) and calls pen(p, drawn) — returns colour to add
const PEN_FN = (n = 64) => /* glsl */ `
vec3 pen(vec2 p, float drawn, float hide) {
  float d = 1e9, sd = 0.0; vec2 a = tp(0.0);
  for (int i = 1; i <= ${n}; i++) {
    float s = float(i) / ${n}.0; if (s - 1.0 / ${n}.0 > drawn) break;
    vec2 b = tp(min(s, drawn)); float di = segD(p, a, b); if (di < d) { d = di; sd = s; } a = b;
  }
  float w = 3.0 + 1.1 * vn(vec2(sd * 30.0, 2.0));
  vec3 c = PEN * (stroke(d, w) * 1.5 + exp(-d / 9.0) * 0.35) * (1.0 - hide);
  vec2 nib = tp(drawn); float dn = length(p - nib);
  c += vec3(1.0, 0.45, 0.2) * (exp(-dn * dn / 18.0) * 2.0 + exp(-dn / 22.0) * 0.4) * step(0.001, drawn) * (1.0 - ss(0.985, 1.0, drawn));
  return c;
}`;

// ================================================================ 1 — إذا السماء انشقت
ENG.s1 = { note: 'engraving: a heavy ceiling of cloud in flowing lines; a seam tears it open and light rays down; the pen runs over the plain to it', glsl: HEAD + /* glsl */ `
const float HZ = 60.0;
float seamX(float y) { return 30.0 * sin(y * 0.006 + 0.5) + 28.0 * (vfbm(vec2(y * 0.012, 3.0), 3) - 0.5); }
vec2 tp(float s) { float y = mix(-960.0, HZ, pow(s, 0.55)); return vec2(seamX(HZ) * s + 26.0 * sin(s * 5.0) * (1.0 - s), y); }
` + PEN_FN(48) + /* glsl */ `
vec3 shade(vec2 p) {
  float open = ease_(ss(wAt(2) - 0.4, D, L)) * 0.9 + 0.1 * ss(wAt(0), wAt(2), L);
  vec3 col = paper(p);
  float cov = 0.0, Lt = 0.0;
  if (p.y > HZ) {
    // the ceiling: billows whose contours the lines follow
    vec2 q = vec2(p.x * 0.0028, (p.y - HZ) * 0.0045) + vec2(T * 0.004, 0.0);
    float c = vfbm(q, 5);
    float warp = 70.0 * vfbm(q * 1.3 + 4.0, 3);
    float u = (p.y + warp + 40.0 * c) / 7.5;
    float sx = abs(p.x - seamX(p.y));
    float w = open * (16.0 + 0.32 * (p.y - HZ));
    float near = exp(-max(sx - w, 0.0) / (70.0 + 120.0 * open));
    Lt = 0.10 + 0.35 * ss(0.42, 0.72, c) + 0.55 * near * open;
    Lt *= 0.75 + 0.25 * ss(HZ, HZ + 500.0, p.y);
    cov = lines(u, Lt);
    float rim = ss(0.02, 0.0, abs(c - 0.56)) ; // contour outlines of the billows
    cov = max(cov, rim * 0.8 * (0.4 + 0.6 * near));
    cov = max(cov, cross2(p, Lt, 0.5) * 0.7);
    // the gap: pure light, with rays fanning down from it
    float gap = ss(w, w * 0.4, sx) * ss(0.0, 0.05, open);
    vec2 f = vec2(seamX(900.0), 1100.0); vec2 r = p - f;
    float an = atan(r.x, -r.y);
    float ray = hatchD(an * 160.0 / TAU, 0.5 * open * exp(-length(r) / 1800.0), 160.0 / TAU / max(length(r), 1.0));
    col = ink(col, max(cov, ray * near * 0.8), Lt);
    float top = 1.0 - 0.75 * ss(560.0, 900.0, p.y); // keep the header readable
    col = mix(col, GOLD * 1.05 * top, gap);
    col += GOLD * 0.22 * near * open * near * top;
  } else {
    // the plain in perspective: lines closing toward the horizon, lit along the seam's light
    float z = 1.0 / (HZ - p.y + 18.0);
    float u = 1800.0 * z;
    float gx = p.x * z * 60.0;
    float lit = exp(-abs(gx - seamX(HZ) * z * 60.0) * 0.4) * open;
    Lt = 0.06 + 0.10 * vfbm(vec2(gx * 0.3, u * 0.2), 3) + 0.6 * lit;
    cov = hatchD(u, 0.06 + 0.9 * Lt, fwidth(u)) * ss(HZ - 420.0, HZ - 30.0, p.y) * ss(28.0, 6.0, 1.0 / max(fwidth(u), 1e-4));
    col = ink(col, cov, Lt);
  }
  // the horizon rule
  col = ink(col, stroke(abs(p.y - HZ), 1.6), 0.6);
  col += pen(p, ease_(ss(0.0, D * 0.9, L)), 0.0);
  return col;
}` };

// ================================================================ 6 — يا أيها الإنسان إنك كادح إلى ربك كدحاً فملاقيه
ENG.s6 = { note: 'engraving: a terraced mountain drawn in contour rings; the pen spirals up it ring after ring; dawn rays behind the summit', glsl: HEAD + /* glsl */ `
const float YB = -20.0, HH = 640.0, RB = 520.0, KB = 0.26;
float ra(float e) { return RB * (1.0 - e); }
float yc(float e) { return YB + e * HH; }
// height e of the front surface seen at p (or -1 outside the mountain)
float elev(vec2 p) {
  float lo = 0.0, hi = 1.0;
  if (p.y < YB - KB * RB) return -1.0;
  for (int i = 0; i < 16; i++) {
    float e = 0.5 * (lo + hi); float a = ra(e); float x = p.x / max(a, 1e-3);
    float g = abs(x) >= 1.0 ? yc(e) : yc(e) - KB * a * sqrt(1.0 - x * x);
    if (abs(x) >= 1.0 || g > p.y) hi = e; else lo = e;
  }
  float e = 0.5 * (lo + hi); float a = ra(e), x = p.x / max(a, 1e-3);
  float g = yc(e) - KB * a * sqrt(max(0.0, 1.0 - x * x));
  return abs(x) < 1.0 && abs(g - p.y) < 3.0 && e < 0.999 ? e : -1.0;
}
float prog() { return ease_(ss(0.0, wAt(8) + 0.6, L)); }
vec3 tp3(float s) { float e = s * 0.97; float th = s * TAU * 3.5 + 0.4; float a = ra(e); return vec3(a * sin(th), yc(e) - KB * a * cos(th), cos(th)); }
vec2 tp(float s) { return tp3(s).xy; }
vec3 shade(vec2 p) {
  float meet = ss(wAt(8) - 0.3, wAt(8) + 1.0, L);
  vec3 col = paper(p);
  vec2 sun = vec2(230.0, 760.0);
  float e = elev(p);
  if (e >= 0.0) {
    float a = ra(e); float x = p.x / a;
    // terraces: 14 rings, a bright riser line at each, shading lines between that follow the ring
    float N = 14.0, k = e * N, f = fract(k);
    float riser = ss(0.86, 0.94, f) * (1.0 - ss(0.97, 1.0, f));
    float side = 0.5 + 0.5 * x; // lit from the right (the dawn)
    float Lt = 0.08 + 0.22 * side + (0.5 * side + 0.25) * meet * ss(0.9 - 0.7 * meet, 1.0, e + 0.05);
    float u = k * 4.0;
    float cov = lines(u, Lt * (1.0 - 0.6 * riser));
    cov = max(cov, riser * (0.35 + 0.65 * side));
    cov = max(cov, cross2(p, (1.0 - side) * 0.55, 1.2) * 0.6 * (1.0 - side));
    col = ink(col, cov, Lt);
  } else if (p.y > YB - KB * RB + KB * RB * sqrt(max(0.0, 1.0 - p.x * p.x / (RB * RB)))) {
    // sky: dawn rays engraved round the sun behind the peak; stars fading
    vec2 r = p - sun; float d = length(r), an = atan(r.y, r.x);
    float ray = pow(abs(cos(an * 7.0)), 6.0);
    float Lt = (0.35 * ray * exp(-d / 420.0)) * meet + 0.3 * exp(-d / 200.0) * meet;
    float cov = hatchD(an * 120.0 / TAU, 0.9 * Lt, 120.0 / TAU / max(d, 1.0)) * ss(0.02, 0.08, Lt);
    cov = max(cov, hatch(d / 14.0, 0.25 * exp(-d / 300.0) * meet));
    cov = max(cov, lines(p.y / 11.0, 0.02) * 0.35);
    col = ink(col, cov, Lt);
    col += GOLD * stars(p, 0.5 * (1.0 - meet)) * 0.5;
  } else {
    float z = 1.0 / (YB - KB * RB - p.y + 18.0); float u = 1600.0 * z;
    col = ink(col, hatchD(u, 0.12, fwidth(u)) * ss(YB - KB * RB - 260.0, YB - KB * RB, p.y), 0.1);
  }
  // the pen spirals up: the ring behind the mountain is hidden, its front drawn
  float pr = prog();
  vec3 pc = vec3(0.0); float d = 1e9; vec3 a = tp3(0.0); float onBack = 0.0;
  for (int i = 1; i <= 140; i++) {
    float s = float(i) / 140.0; if (s - 1.0 / 140.0 > pr) break;
    vec3 b = tp3(min(s, pr)); float di = segD(p, a.xy, b.xy);
    if (di < d) { d = di; onBack = step(0.0, -(a.z + b.z)); }
    a = b;
  }
  col += PEN * (stroke(d, 3.4) * 1.5 + exp(-d / 9.0) * 0.3) * (1.0 - 0.8 * onBack);
  vec2 nib = tp(pr); float dn = length(p - nib);
  col += vec3(1.0, 0.55, 0.25) * (exp(-dn * dn / 30.0) * 2.4 + exp(-dn / 30.0) * 0.5);
  return col;
}` };

// ================================================================ 18 — والقمر إذا اتسق
ENG.s18 = { note: 'engraving: the full moon rising over engraved dunes, its sphere drawn in curved lines; in the pool its broken reflection draws together', glsl: HEAD + /* glsl */ `
float duneY(float x, float i) { return 150.0 + 70.0 * i + 55.0 * sin(x * (0.004 + 0.002 * i) + i * 2.1) + 25.0 * vfbm(vec2(x * 0.006, i), 3); }
vec2 tp(float s) { float x = mix(-560.0, 560.0, s); return vec2(x, 18.0 + 10.0 * sin(x * 0.01) - 0.00012 * x * x); }
` + PEN_FN(32) + /* glsl */ `
vec3 shade(vec2 p) {
  float rise = ease_(ss(0.0, 0.8, A)), still = ss(0.25, 0.9, A);
  vec3 col = paper(p);
  vec2 mc = vec2(0.0, mix(330.0, 560.0, rise)); float R = 210.0;
  vec2 q = p - mc; float r = length(q) / R;
  float cov = 0.0, Lt = 0.0;
  if (p.y > 40.0) {
    if (r < 1.0) {
      vec2 n = q / R; float z = sqrt(1.0 - r * r);
      float mar = ss(0.47, 0.6, vfbm(n * 1.8 + 4.0, 4));
      Lt = (0.92 - 0.45 * mar) * (0.55 + 0.45 * z);
      float u = (q.y / max(sqrt(1.0 - n.x * n.x), 0.05)) / 6.0; // latitude lines bending round the sphere
      cov = lines(u, Lt);
      cov = max(cov, hatch((q.x / max(sqrt(1.0 - n.y * n.y), 0.05)) / 6.0, mar * 0.55) * 0.8);
      cov = max(cov, stroke(abs(r - 1.0) * R, 2.0));
    } else {
      // halo: rings round the moon, the night sky in fine hairlines
      float h = exp(-(r - 1.0) * 2.2);
      Lt = 0.04 + 0.4 * h;
      cov = max(hatch(length(q) / 9.0, 0.05 + 0.6 * h * h) * h, lines(p.y / 8.0, 0.03) * 0.6);
      col += GOLD * stars(p, 0.45) * 0.6 * (1.0 - h);
    }
    // dunes in front of the sky, each with lines following its slope
    for (int i = 0; i < 3; i++) {
      float fi = float(i); float y = duneY(p.x, 2.0 - fi) - 130.0;
      if (p.y < y) {
        float dz = (y - p.y);
        float sl = duneY(p.x + 2.0, 2.0 - fi) - duneY(p.x - 2.0, 2.0 - fi);
        Lt = 0.05 + 0.12 * fi + 0.2 * ss(0.0, 2.0, -sl) * (0.6 + 0.4 * rise);
        cov = lines((dz + 0.4 * p.x * sl * 0.05) / (6.0 + fi), Lt);
        cov = max(cov, stroke(dz, 1.6) * (0.5 + 0.2 * fi));
      }
    }
    col = ink(col, cov, Lt);
  } else {
    // the pool: still water in long horizontal strokes; the moon's reflection, broken, drawing together
    float z = 1.0 / (40.0 - p.y + 16.0); float u = 1400.0 * z;
    float wob = (1.0 - still) * 60.0 * sin(u * 2.3 + T * 2.0) * vn(vec2(u * 3.0, T));
    float mx = abs(p.x + wob) / (R * (0.9 + 0.5 * (1.0 - still)));
    float refl = (1.0 - ss(0.2, 1.0, mx)) * ss(-300.0, 30.0, p.y) * (0.45 + 0.25 * rise);
    float brk = ss(0.25 + 0.35 * (1.0 - still), 0.6 + 0.3 * (1.0 - still), vn(vec2(p.x * 0.04 + floor(u) * 7.0, floor(u))));
    Lt = 0.05 + refl * brk;
    cov = hatchD(u, 0.06 + 0.85 * Lt, fwidth(u)) * ss(-420.0, 10.0, p.y) * ss(28.0, 6.0, 1.0 / max(fwidth(u), 1e-4));
    col = ink(col, cov, Lt);
  }
  col += pen(p, ease_(ss(0.0, D * 0.9, L)), 0.0);
  return col;
}` };

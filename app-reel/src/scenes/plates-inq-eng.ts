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
vec3 ink(vec3 c, float cov, float L) { return mix(c, GOLD * (0.14 + 0.72 * L), clamp(cov, 0.0, 1.0)); }
// flowing engraved lines: u in line units, tone L; crosshatch b in the brightest parts
float lines(float u, float L) { return hatch(u, 0.06 + 0.9 * L); }
float cross2(vec2 p, float L, float ang) { return hatch((rot2(ang) * p).y / 7.0, sat(L * 1.6 - 0.75)); }
float segD(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
// a clean outline stroke of width w px
float stroke(float d, float w) { return 1.0 - smoothstep(w * 0.5 - 0.8, w * 0.5 + 0.8, d); }
// lines whose spacing grows past ~28 px fade out (perspective ground close to the lens): no fat bars
float fadeU(float u) { return ss(28.0, 6.0, 1.0 / max(fwidth(u), 1e-4)); }
// ground in perspective below horizon hz: receding lines, tone Lt
float ground(vec2 p, float hz, float Lt) { float z = 1.0 / (hz - p.y + 18.0); float u = 1600.0 * z; return hatchD(u, 0.06 + 0.9 * Lt, fwidth(u)) * ss(hz - 380.0, hz - 20.0, p.y) * fadeU(u); }
// fine night/sky hairlines
float hair(vec2 p, float Lt) { return lines(p.y / 10.0, 0.02 + Lt) * 0.45; }
// rays fanning from c: n lines round the circle
float rays(vec2 p, vec2 c, float n, float Lt) { vec2 r = p - c; float d = length(r); return hatchD(atan(r.y, r.x) * n / TAU, sat(Lt), n / TAU / max(d, 1.0)); }
// an engraved sphere (latitude lines bent round it); returns coverage, sets Lt
float sphere(vec2 p, vec2 c, float R, vec2 ld, out float Lt) {
  vec2 q = (p - c) / R; float r = length(q); Lt = 0.0; if (r >= 1.0) return 0.0;
  vec3 n = vec3(q, sqrt(1.0 - r * r)); Lt = 0.12 + 0.8 * max(dot(n, normalize(vec3(ld, 0.6))), 0.0);
  float u = (q.y / max(sqrt(1.0 - q.x * q.x), 0.05)) * R / 6.5;
  return max(lines(u, Lt), stroke(abs(r - 1.0) * R, 1.8));
}
// a small lantern bead (the toiler) at c
vec3 bead(vec2 p, vec2 c, float k) { float d = length(p - c); return vec3(1.0, 0.55, 0.25) * (exp(-d * d / 26.0) * 2.2 + exp(-d / 26.0) * 0.45) * k; }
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

// ================================================================ BASMALA — still water before dawn; the pen draws one level line
ENG.basmala = { note: 'engraving: a still lake under low hills before dawn; the pen draws one calm level line across it', glsl: HEAD + /* glsl */ `
vec2 tp(float s) { return vec2(mix(-560.0, 560.0, s), 120.0 + 6.0 * sin(s * 6.0)); }
` + PEN_FN(24) + /* glsl */ `
vec3 shade(vec2 p) {
  vec3 col = paper(p); float cov = 0.0, Lt = 0.0;
  float hill = 230.0 + 70.0 * vfbm(vec2(p.x * 0.004, 2.0), 4);
  if (p.y > hill) { Lt = 0.05 + 0.25 * exp(-(p.y - hill) / 220.0); cov = hair(p, Lt); col += GOLD * stars(p, 0.3) * 0.5; }
  else if (p.y > 150.0) { Lt = 0.08; cov = lines((p.y - hill * 0.4) / 6.0, Lt); cov = max(cov, stroke(hill - p.y, 1.6)); }
  else { Lt = 0.05 + 0.2 * exp(-abs(p.x) / 300.0) * ss(-300.0, 150.0, p.y); cov = ground(p, 150.0, Lt); }
  col = ink(col, cov, Lt);
  col += pen(p, ease_(ss(0.2, D * 0.9, L)), 0.0) * 0.8;
  return col * ss(0.0, 0.8, L + 0.3);
}` };

// ================================================================ 2 — وأذنت لربها وحقت: the banks draw back and stop exactly on their marks
ENG.s2 = { note: 'engraving: the torn sky seen from below, its two banks drawing back evenly and stopping exactly on two engraved marks', glsl: HEAD + /* glsl */ `
vec2 tp(float s) { return vec2(18.0 * sin(s * 4.0) * (1.0 - s), mix(-960.0, 760.0, s)); }
` + PEN_FN(40) + /* glsl */ `
vec3 shade(vec2 p) {
  float settle = 1.0 - pow(1.0 - ss(0.0, 0.75, A), 3.0);
  float gap = 40.0 + 200.0 * settle; // half-width
  vec3 col = paper(p); float cov = 0.0, Lt = 0.0;
  float edge = gap + 22.0 * (vfbm(vec2(p.y * 0.01, sign(p.x)), 3) - 0.5);
  float ax = abs(p.x);
  if (ax > edge && p.y > -60.0) {
    float c = vfbm(vec2(ax * 0.004, p.y * 0.005), 5);
    float u = (p.y + 80.0 * c) / 7.0;
    float rim = exp(-(ax - edge) / 40.0);
    Lt = 0.1 + 0.3 * ss(0.4, 0.7, c) + 0.5 * rim;
    cov = max(lines(u, Lt), stroke(ax - edge, 2.0));
  } else if (p.y > -60.0) {
    Lt = 0.35 + 0.3 * ss(-60.0, 700.0, p.y);
    cov = lines(p.y / 7.0, Lt * 0.6);
  } else { Lt = 0.08; cov = ground(p, -60.0, Lt); }
  col = ink(col, cov, Lt);
  // the two marks the banks come to rest on: engraved ticks
  for (int i = -1; i <= 1; i += 2) { float mx = float(i) * 240.0; float d = segD(p, vec2(mx, 640.0), vec2(mx, 700.0)); col = ink(col, stroke(d, 2.2) * (0.5 + 0.5 * settle), 0.9); }
  col += pen(p, ease_(ss(0.0, D * 0.8, L)), 0.0);
  return col;
}` };

// ================================================================ 3 — وإذا الأرض مدت: hills sink and the land spreads level
ENG.s3 = { note: 'engraving: contour lines of rolling hills flatten into straight level lines spreading outwards; the pen pulls straight', glsl: HEAD + /* glsl */ `
float FL;
vec2 tp(float s) { float y = mix(-960.0, 320.0, pow(s, 0.6)); return vec2(mix(70.0 * sin(s * 9.0), 0.0, FL) * (1.0 - s), y); }
` + PEN_FN(40) + /* glsl */ `
vec3 shade(vec2 p) {
  FL = ease_(ss(0.0, 0.9, A));
  vec3 col = paper(p); float cov = 0.0, Lt = 0.0;
  const float HZ = 320.0;
  if (p.y > HZ) { Lt = 0.18 * exp(-(p.y - HZ) / 300.0) + 0.04; cov = hair(p, Lt); }
  else {
    float z = 1.0 / (HZ - p.y + 18.0); float u = 1600.0 * z; float gx = p.x * z;
    float h = (1.0 - FL) * (vfbm(vec2(gx * 3.0, u * 0.05), 4) - 0.4) * 2.6;
    float uu = u + h;
    float sl = (1.0 - FL) * (vfbm(vec2(gx * 3.0 + 0.05, u * 0.05), 4) - vfbm(vec2(gx * 3.0 - 0.05, u * 0.05), 4)) * 4.0;
    Lt = 0.08 + 0.25 * sat(0.5 + sl) * (1.0 - FL) + 0.18 * FL;
    cov = hatchD(uu, 0.06 + 0.9 * Lt, fwidth(uu)) * ss(HZ - 420.0, HZ - 20.0, p.y) * fadeU(u);
  }
  col = ink(col, max(cov, stroke(abs(p.y - HZ), 1.4)), Lt);
  // the land spreading: arrows of lines pushing out to both edges
  col += pen(p, ease_(ss(0.0, D * 0.8, L)), 0.0);
  return col;
}` };

// ================================================================ 4 — وألقت ما فيها وتخلت: the ground opens and gives up what was in it
ENG.s4 = { note: 'engraving: a section through the earth in strata; chambers open one after another and points of light rise out of them; empty hollows remain', glsl: HEAD + /* glsl */ `
vec2 tp(float s) { float x = mix(-560.0, 560.0, s); return vec2(x, 130.0 + 14.0 * sin(x * 0.012)); }
` + PEN_FN(32) + /* glsl */ `
vec3 shade(vec2 p) {
  vec3 col = paper(p); float cov = 0.0, Lt = 0.0;
  float surf = 130.0 + 14.0 * sin(p.x * 0.012);
  if (p.y > surf) {
    Lt = 0.05; cov = hair(p, 0.02);
    // rising lights: one column per chamber
    for (int i = 0; i < 9; i++) {
      float fi = float(i); float cx = -440.0 + fi * 110.0 + 20.0 * hash12(vec2(fi, 3.0));
      float ph = clamp(A * 1.5 - 0.15 - hash12(vec2(fi, 1.0)) * 0.6, 0.0, 1.0);
      float y = surf + ph * ph * 760.0;
      vec2 d = p - vec2(cx + 8.0 * sin(p.y * 0.02 + fi), y);
      float trail = stroke(abs(p.x - cx - 8.0 * sin(p.y * 0.02 + fi)), 1.4) * ss(y - 140.0, y, p.y) * step(p.y, y) * step(0.01, ph);
      col += GOLD * (exp(-dot(d, d) / 40.0) * 2.0 * step(0.01, ph) * (1.0 - ss(0.85, 1.0, ph)) + trail * 0.5 * (1.0 - ph));
    }
  } else {
    // strata, and the chambers in them
    float u = (p.y + 25.0 * vfbm(vec2(p.x * 0.004, 1.0), 3)) / 8.0;
    Lt = 0.1 + 0.08 * vfbm(p * 0.01, 3);
    cov = lines(u, Lt);
    for (int i = 0; i < 9; i++) {
      float fi = float(i); float cx = -440.0 + fi * 110.0 + 20.0 * hash12(vec2(fi, 3.0));
      float ph = clamp(A * 1.5 - 0.15 - hash12(vec2(fi, 1.0)) * 0.6, 0.0, 1.0);
      vec2 q = (p - vec2(cx, surf - 70.0)) / vec2(38.0, 30.0); float r = length(q);
      float glow = (1.0 - ss(0.2, 0.6, ph)) * (1.0 - r);
      if (r < 1.0) { cov = mix(cov, hatch(length(p - vec2(cx, surf - 70.0)) / 5.0, 0.3 + 0.6 * glow), 1.0); Lt = 0.2 + 0.7 * glow; }
      cov = max(cov, stroke(abs(r - 1.0) * 34.0, 1.6) * ss(0.0, 0.3, ph));
      // the opened shaft to the surface
      cov = max(cov, stroke(abs(p.x - cx), 1.2) * step(surf - 40.0, p.y) * ss(0.2, 0.4, ph));
    }
  }
  col = ink(col, cov, Lt);
  col += pen(p, ease_(ss(0.0, D * 0.6, L)), 0.0);
  return col;
}` };

// ================================================================ 5 — وأذنت لربها وحقت (الأرض): rings of tremor die away to stillness
ENG.s5 = { note: 'engraving: the emptied plain in perspective, rings of tremor running through it die away ring by ring until it lies still', glsl: HEAD + /* glsl */ `
const float HZ = 300.0;
vec2 tp(float s) { float x = mix(-560.0, 560.0, s); return vec2(x, 40.0 + 30.0 * sin(s * 3.0)); }
` + PEN_FN(28) + /* glsl */ `
vec3 shade(vec2 p) {
  float amp = 1.0 - ss(0.0, 0.85, A);
  vec3 col = paper(p); float cov = 0.0, Lt = 0.0;
  if (p.y > HZ) { Lt = 0.06; cov = hair(p, 0.03); col = ink(col, cov, Lt); col += GOLD * 0.25 * exp(-length(p - vec2(0.0, HZ)) / 160.0); }
  else {
    float z = 1.0 / (HZ - p.y + 18.0); vec2 g = vec2(p.x * z * 300.0, 1600.0 * z);
    float r = length((g - vec2(0.0, 6.0)) * vec2(1.0, 18.0));
    float wave = sin(r * 0.08 - T * 4.0) * amp * exp(-r * 0.004);
    float u = g.y + wave * 0.5;
    Lt = 0.08 + 0.35 * max(wave, 0.0);
    cov = hatchD(u, 0.06 + 0.9 * Lt, fwidth(u)) * ss(HZ - 420.0, HZ - 20.0, p.y) * fadeU(g.y);
    col = ink(col, max(cov, stroke(abs(p.y - HZ), 1.4)), Lt);
  }
  col += pen(p, 1.0, 0.0) * 0.9;
  return col;
}` };

// ================================================================ 7 — فأما من أوتي كتابه بيمينه
ENG.s7 = { note: 'engraving: the road runs up the page; on its RIGHT a closed book; at «بيمينه» it opens and light fans out of its pages', glsl: HEAD + /* glsl */ `
vec2 tp(float s) { return vec2(-40.0 + 20.0 * sin(s * 5.0), mix(-960.0, 420.0, s)); }
` + PEN_FN(36) + /* glsl */ `
vec3 shade(vec2 p) {
  float op = ease_(ss(wAt(4) - 0.2, wAt(4) + 0.9, L));
  vec3 col = paper(p); float cov = hair(p, 0.02), Lt = 0.04;
  vec2 bc = vec2(220.0, 360.0); vec2 q = p - bc;
  // the book: two leaves hinged at the spine (x = 0), the right leaf turning open
  float a = mix(0.0, 3.0, op);
  float wL = 190.0, hB = 250.0;
  float inL = step(-wL, q.x) * step(q.x, 0.0) * step(abs(q.y), hB * 0.5);
  float cr = cos(a); float xr = q.x / max(abs(cr), 0.02); float inR = step(0.0, q.x * sign(cr)) * step(abs(xr), wL) * step(abs(q.y), hB * 0.5);
  if (cr < 0.0) inR = step(q.x, 0.0) * step(-wL * (-cr), q.x) * step(abs(q.y), hB * 0.5);
  float page = max(inL, inR);
  if (page > 0.0) {
    Lt = 0.25 + 0.6 * op;
    float bend = 10.0 * sin(3.1416 * clamp(abs(q.x) / wL, 0.0, 1.0)) * op;
    float row = (q.y - bend) / 14.0; float dash = step(0.35, vn(vec2(floor(q.x / 9.0), floor(row)) * 1.7));
    cov = lines(row, 0.1) * dash * op * step(abs(q.x), wL - 18.0) * step(12.0, abs(q.x)) * step(abs(q.y), hB * 0.5 - 18.0);
    cov = max(cov, lines(q.y / 5.0, Lt * 0.35) * (1.0 - op));
    cov = max(cov, stroke(abs(abs(q.y) - hB * 0.5 + 10.0), 1.0) * (1.0 - op));
    cov = max(cov, stroke(abs(q.x), 2.0));
    cov = max(cov, stroke(abs(abs(q.y) - hB * 0.5), 2.0));
    cov = max(cov, stroke(abs(q.x + wL), 2.0) * inL);
  } else {
    // light fanning from the open pages
    Lt = 0.5 * op * exp(-length(q) / 380.0);
    cov = max(cov, rays(p, bc, 110.0, Lt) * step(-hB * 0.3, q.y));
  }
  col = ink(col, cov, Lt);
  col = ink(col, ground(p, -40.0, 0.06), 0.06);
  col += GOLD * 0.5 * op * exp(-length(q) / 90.0);
  float dr = ease_(ss(0.0, wAt(4), L)) * 0.98;
  col += pen(p, dr, 0.0);
  col += bead(p, tp(dr), 1.0);
  return col;
}` };

// ================================================================ 8 — فسوف يحاسب حساباً يسيراً
ENG.s8 = { note: 'engraving: an arcade in one-point perspective, arch within arch; each door swings open as the lantern reaches it, light at the end', glsl: HEAD + /* glsl */ `
const vec2 VP = vec2(0.0, 300.0);
float sc(float i) { return pow(0.8, i); }
float archD(vec2 p, float i) { float s = sc(i); vec2 q = p - vec2(0.0, VP.y - 560.0 * s); float w = 400.0 * s, sp = 520.0 * s;
  return q.y < sp ? max(abs(q.x) - w, -q.y) : length(vec2(q.x, q.y - sp)) - w; }
vec2 tp(float s) { return mix(vec2(0.0, -960.0), VP + vec2(0.0, -40.0), pow(s, 0.5)); }
` + PEN_FN(36) + /* glsl */ `
vec3 shade(vec2 p) {
  vec3 col = paper(p); float cov = 0.0, Lt = 0.0;
  float prog = ease_(ss(0.0, D, L)), N = 14.0;
  float reg = -1.0;
  for (int k = 0; k < 14; k++) { if (archD(p, float(k)) < 0.0) reg = float(k); }
  if (reg < 0.0) {
    // the facade around the first arch: dressed stone courses
    Lt = 0.1; cov = max(lines(p.y / 9.0, 0.14), stroke(abs(fract(p.x / 90.0 + 0.5 * floor(p.y / 36.0)) - 0.5) * 90.0 - 44.0, 1.2) * 0.5);
  } else {
    float s = sc(reg); float open = ss(reg - 0.5, reg + 0.5, prog * N);
    float depth = reg / N;
    Lt = 0.12 + 0.75 * depth * depth + 0.25 * open;
    // the door leaves of this arch: closed = dark crosshatch, open = folded back to the sides
    float leaf = step(abs(p.x), 400.0 * s * (1.0 - 0.85 * open)) * step(archD(p, reg + 1.0), 0.0) * 0.0;
    float inNext = step(archD(p, reg + 1.0), 0.0);
    float doorZone = (1.0 - inNext);
    cov = lines((p.y - VP.y) / (7.0 * max(s, 0.25)) , Lt * 0.7);
    float closed = doorZone * (1.0 - open);
    cov = mix(cov, max(cross2(p, 0.95, 0.785), lines(p.x / 5.0, 0.5)), closed * step(abs(p.x), 400.0 * s));
    Lt = mix(Lt, 0.1, closed);
  }
  for (int k = 0; k < 14; k++) cov = max(cov, stroke(abs(archD(p, float(k))), 2.2 * sqrt(sc(float(k)))) * (0.6 + 0.4 * sc(float(k))));
  col = ink(col, cov, Lt);
  col += GOLD * 0.7 * exp(-length(p - VP - vec2(0.0, 40.0)) / 60.0);
  float dr = 0.05 + 0.93 * prog;
  col += pen(p, dr, 0.0) + bead(p, tp(dr), 1.0);
  return col;
}` };

// ================================================================ 9 — وينقلب إلى أهله مسروراً
ENG.s9 = { note: 'engraving: domes against a low golden sun; a ring of small lanterns waits; the lantern arrives and they all brighten and rise together', glsl: HEAD + /* glsl */ `
vec2 tp(float s) { return vec2(-380.0 * (1.0 - s) + 30.0 * sin(s * 6.0), mix(-200.0, 200.0, s)); }
` + PEN_FN(30) + /* glsl */ `
vec3 shade(vec2 p) {
  float arr = ease_(ss(0.0, wAt(2) + 0.3, L)), joy = ss(wAt(3) - 0.3, wAt(3) + 1.2, L);
  vec3 col = paper(p); float cov = 0.0, Lt = 0.0;
  vec2 sun = vec2(120.0, 330.0);
  float sky = 1.0;
  // domes: three, on a base line
  float base = 250.0; float dome = -1.0;
  for (int i = 0; i < 3; i++) { float fi = float(i); vec2 c = vec2(-260.0 + fi * 240.0, base); float R = 120.0 - 25.0 * abs(fi - 1.0);
    vec2 q = p - c; if (q.y > 0.0 && length(q) < R) dome = fi;
    if (abs(q.x) < R && q.y < 0.0 && q.y > -120.0) dome = fi + 10.0; }
  if (dome >= 10.0) { Lt = 0.1; cov = lines(p.x / 6.0, 0.12); }
  else if (dome >= 0.0) { float fi = dome; vec2 c = vec2(-260.0 + fi * 240.0, base); float lt; cov = sphere(p, c, 120.0 - 25.0 * abs(fi - 1.0), normalize(sun - c) * 0.6, lt); Lt = lt * 0.6; }
  else if (p.y > 130.0) { Lt = 0.08 + 0.6 * exp(-length(p - sun) / 260.0); cov = max(rays(p, sun, 90.0, Lt * 0.8), hair(p, 0.02)); }
  else { Lt = 0.06; cov = ground(p, 130.0, Lt); }
  col = ink(col, cov, Lt);
  col += GOLD * 0.6 * exp(-length(p - sun) / 60.0);
  // the waiting lanterns in a ring, rising together with joy
  for (int i = 0; i < 9; i++) { float fi = float(i); float an = fi / 9.0 * TAU; vec2 c = vec2(0.0, 200.0) + vec2(cos(an) * 170.0, sin(an) * 40.0) + vec2(0.0, joy * (60.0 + 30.0 * hash12(vec2(fi)))); col += bead(p, c, 0.5 + 0.7 * joy); }
  col += pen(p, 0.98 * arr, 0.0) + bead(p, tp(0.98 * arr) + vec2(0.0, joy * 70.0), 1.0 + 0.6 * joy);
  return col;
}` };

// ================================================================ 10 — وأما من أوتي كتابه وراء ظهره
ENG.s10 = { note: 'engraving, cold: the road seen from behind the dim lantern; a dark closed book falls behind it on its LEFT; the line behind it turns ash-grey', glsl: HEAD + /* glsl */ `
vec2 tp(float s) { return vec2(30.0 * sin(s * 4.0) * s, mix(560.0, -960.0, s)); }
` + PEN_FN(36) + /* glsl */ `
vec3 shade(vec2 p) {
  float drop = ss(wAt(4) - 0.6, wAt(5) + 0.6, L);
  vec3 col = paper(p) * 0.8; float cov = 0.0, Lt = 0.0;
  const float HZ = 560.0;
  if (p.y > HZ) { Lt = 0.05; cov = hair(p, 0.04); }
  else { Lt = 0.05 + 0.03 * vfbm(p * 0.01, 2); cov = ground(p, HZ, Lt); }
  col = ink(col, cov, Lt) * vec3(0.75, 0.8, 0.9);
  // the dark book: falls from above the lantern to the ground on its left and lies there
  vec2 lpos = vec2(0.0, 300.0);
  vec2 bc = mix(lpos + vec2(-60.0, 260.0), lpos + vec2(-210.0, -40.0), drop * drop);
  float ang = drop * 2.4;
  vec2 q = rot2(ang) * (p - bc);
  vec2 bd = abs(q) - vec2(70.0, 48.0);
  float inB = step(max(bd.x, bd.y), 0.0);
  col = mix(col, PAPER * 0.4, inB);
  col = ink(col, max(cross2(p, 0.8, 0.6) * inB * 0.6, stroke(abs(max(bd.x, bd.y)), 2.0)), 0.25);
  // the line: red ahead of the lantern, ash-grey behind it (toward us)
  float sL = 0.3;
  vec3 ahead = pen(p, sL, 0.0);
  float d = 1e9; vec2 a = tp(sL);
  for (int i = 1; i <= 24; i++) { vec2 b = tp(mix(sL, 1.0, float(i) / 24.0)); d = min(d, segD(p, a, b)); a = b; }
  vec3 grey = vec3(0.35, 0.33, 0.32) * (stroke(d, 3.0) * 0.8 + exp(-d / 8.0) * 0.1) * ss(0.0, 1.0, drop + 0.3);
  vec3 red = PEN * (stroke(d, 3.0) * 1.5 + exp(-d / 9.0) * 0.3) * (1.0 - ss(0.0, 1.0, drop + 0.3));
  col += ahead * 0.8 + grey + red;
  col += bead(p, lpos, 0.45);
  return col;
}` };

// ================================================================ 11 — فسوف يدعو ثبوراً
ENG.s11 = { note: 'engraving, violet dusk: the pen line frays into whipping fibres in a hard wind, ash streaming across; the lantern gutters', glsl: HEAD + /* glsl */ `
vec2 tp(float s) { return vec2(mix(-560.0, 560.0, s), 260.0 + 30.0 * sin(s * 4.0)); }
vec3 shade(vec2 p) {
  float fray = ss(0.0, 0.7, A) + 0.15;
  vec3 col = paper(p); float cov = 0.0, Lt = 0.0;
  // wind: the whole sky engraved in streaming diagonal lines
  vec2 w = vec2(p.x + T * 220.0, p.y + 0.35 * p.x);
  float g = vfbm(w * vec2(0.002, 0.02), 4);
  Lt = 0.05 + 0.18 * g;
  cov = lines((p.y + 0.35 * p.x + 30.0 * g) / 9.0, Lt);
  col = ink(col, cov, Lt) * vec3(0.95, 0.85, 1.0);
  // fibres: several strands leaving the line, whipping in the wind
  vec3 acc = vec3(0.0);
  for (int k = 0; k < 7; k++) {
    float fk = float(k); float d = 1e9; vec2 a = tp(0.0);
    for (int i = 1; i <= 28; i++) {
      float s = float(i) / 28.0; vec2 b = tp(s);
      float sep = fray * s * s * (40.0 + 25.0 * fk) * sin(T * (5.0 + fk) + s * 9.0 + fk * 1.7);
      b += vec2(0.0, sep + (fk - 3.0) * 3.0 * fray * s);
      d = min(d, segD(p, a, b)); a = b;
    }
    acc = max(acc, PEN * (stroke(d, 1.6) * 1.3 + exp(-d / 6.0) * 0.2) * (1.0 - 0.1 * fk));
  }
  col += acc;
  // ash flakes
  vec2 c = floor((p + vec2(T * 260.0, -T * 30.0)) / 34.0); vec2 o = hash22(c) * 34.0;
  float df = length(mod(p + vec2(T * 260.0, -T * 30.0), 34.0) - o);
  col += vec3(0.25, 0.2, 0.22) * exp(-df * df / 3.0) * step(hash12(c + 2.0), 0.25) * fray;
  col += bead(p, tp(0.08), 0.5 + 0.3 * sin(T * 13.0) * sin(T * 7.0));
  return col;
}` };

// ================================================================ 12 — ويصلى سعيراً
ENG.s12 = { note: 'engraving, night: a vast pit drawn in rings descending into the dark; fire runs along the line like a fuse, over the rim and down', glsl: HEAD + /* glsl */ `
const vec2 PC = vec2(0.0, 300.0);
vec2 tp(float s) { float a = s * TAU * 1.6 + 2.6; float r = mix(420.0, 40.0, s); return PC + vec2(cos(a) * r, sin(a) * r * 0.42 - s * 60.0); }
` + PEN_FN(60) + /* glsl */ `
vec3 shade(vec2 p) {
  float burn = ease_(ss(0.0, D, L));
  vec3 col = paper(p); float cov = 0.0, Lt = 0.0;
  vec2 q = (p - PC) / vec2(1.0, 0.42); float r = length(q);
  if (r < 460.0) {
    float depth = 1.0 - r / 460.0;
    Lt = 0.06 + 0.55 * depth * depth * burn;
    cov = hatch(r / 9.0, 0.06 + 0.9 * Lt);
    // flames: lines climbing the walls
    float an = atan(q.y, q.x);
    float fl = pow(abs(sin(an * 18.0 + vfbm(vec2(an * 3.0, r * 0.01 - T * 1.5), 3) * 4.0)), 8.0) * depth * burn;
    cov = max(cov, fl);
    Lt = max(Lt, fl);
    col = ink(col, cov, Lt);
    col += vec3(1.0, 0.4, 0.12) * 0.5 * depth * depth * depth * burn;
  } else { Lt = 0.04; col = ink(col, hair(p, 0.02), Lt); col += GOLD * stars(p, 0.3) * 0.4; }
  col = ink(col, stroke(abs(r - 460.0), 2.2), 0.4);
  col += pen(p, 1.0, 0.0) * 0.7;
  vec2 f = tp(burn); float df = length(p - f);
  col += vec3(1.0, 0.6, 0.2) * (exp(-df * df / 40.0) * 3.0 + exp(-df / 30.0) * 0.6);
  return col;
}` };

// ================================================================ 13 — إنه كان في أهله مسروراً
ENG.s13 = { note: 'engraving, night: a canopy strung with lanterns, crowded and merry; the drawing widens and shows it all on the lip of a cliff', glsl: HEAD + /* glsl */ `
vec2 tp(float s) { return vec2(mix(-560.0, 120.0, s), 150.0 + 20.0 * sin(s * 5.0)); }
` + PEN_FN(30) + /* glsl */ `
vec3 shade(vec2 p) {
  float k = ease_(ss(0.15, 1.0, A));
  vec2 F = vec2(0.0, 260.0); vec2 pp = F + (p - F) * mix(0.6, 1.25, k); // the view widens
  vec3 col = paper(p); float cov = 0.0, Lt = 0.0;
  float cliffX = 240.0, top = 150.0;
  if (pp.y < top && pp.x < cliffX + 30.0 * vfbm(vec2(pp.y * 0.01, 1.0), 3)) { Lt = 0.09; cov = lines((pp.x * 0.3 + pp.y) / 8.0, Lt); cov = max(cov, cross2(pp, 0.5, 0.3) * 0.5); }
  else if (pp.y < top) { Lt = 0.02; cov = hair(pp, 0.0) * 0.3; }
  else { Lt = 0.04; cov = hair(pp, 0.02); col += GOLD * stars(pp, 0.4) * 0.4; }
  // the canopy: a scalloped awning on poles
  vec2 c = pp - vec2(-40.0, top); float aw = 230.0;
  float sc = 150.0 - 18.0 * abs(sin(c.x * 3.1416 / 46.0));
  if (abs(c.x) < aw && c.y > sc - 10.0 && c.y < 200.0 - abs(c.x) * 0.25) { Lt = 0.35; cov = lines(c.x / 6.0, 0.4); }
  cov = max(cov, stroke(abs(abs(c.x) - aw + 5.0), 2.0) * step(0.0, c.y) * step(c.y, sc));
  col = ink(col, max(cov, stroke(abs(pp.y - top), 1.6) * step(pp.x, cliffX)), Lt);
  for (int i = 0; i < 12; i++) { float fi = float(i); vec2 lc = vec2(-40.0 - aw + 20.0 + fi * 40.0, top + sc * 0.0 + 120.0 - 14.0 * abs(sin((fi * 40.0 - aw) * 3.1416 / 46.0)));
    lc += vec2(0.0, 4.0 * sin(T * 3.0 + fi)); col += bead(F + (lc - F) / mix(0.6, 1.25, k), lc, 0.0) + bead(p, F + (lc - F) / mix(0.6, 1.25, k), 0.6); }
  col += pen(p, 1.0, 0.0) * 0.7;
  return col;
}` };

// ================================================================ 14 — إنه ظن أن لن يحور
ENG.s14 = { note: 'engraving, salt flat at dusk: the line runs straight to the horizon; its loose end lifts off and drifts away, tied to nothing', glsl: HEAD + /* glsl */ `
const float HZ = 330.0;
vec2 tp(float s) { float y = mix(-960.0, HZ, pow(s, 0.5)); float lift = ss(0.8, 1.0, s) * (1.0 + 0.6 * A); return vec2(90.0 * lift * sin(T * 0.8 + s * 6.0) + 160.0 * lift, y + 230.0 * lift * lift); }
` + PEN_FN(48) + /* glsl */ `
vec3 shade(vec2 p) {
  vec3 col = paper(p); float cov = 0.0, Lt = 0.0;
  if (p.y > HZ) { Lt = 0.05 + 0.15 * exp(-(p.y - HZ) / 200.0); cov = hair(p, Lt * 0.5); }
  else {
    // salt crust: polygon cells in perspective, rims engraved
    float z = 1.0 / (HZ - p.y + 18.0); vec2 g = vec2(p.x * z * 6.0, 60.0 * z * 30.0);
    vec2 cc = floor(g), f = fract(g); float md = 9.0, md2 = 9.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(float(i), float(j)); float d = length(o + hash22(cc + o) - f); if (d < md) { md2 = md; md = d; } else if (d < md2) md2 = d; }
    float rim = 1.0 - ss(0.0, 0.08, md2 - md);
    Lt = 0.07 + 0.2 * rim;
    cov = max(ground(p, HZ, 0.05), rim * 0.7 * ss(HZ - 500.0, HZ - 20.0, p.y));
  }
  col = ink(col, max(cov, stroke(abs(p.y - HZ), 1.4)), Lt);
  col += pen(p, 1.0, 0.0);
  return col;
}` };

// ================================================================ 15 — بلى إن ربه كان به بصيراً
ENG.s15 = { note: 'engraving, from straight above: the line swings back in a great arc and closes into a perfect circle; the circle fills with an even light', glsl: HEAD + /* glsl */ `
float CL;
vec2 tp(float s) { float a = -1.5708 + s * TAU * CL; return vec2(0.0, 300.0) + vec2(cos(a), sin(a)) * 330.0; }
` + PEN_FN(72) + /* glsl */ `
vec3 shade(vec2 p) {
  CL = 0.08 + 0.92 * ease_(ss(0.05, 0.75, A));
  vec3 col = paper(p); float cov = 0.0, Lt = 0.0;
  float r = length(p - vec2(0.0, 300.0));
  float full = ss(0.95, 1.0, CL) * ss(0.75, 1.0, A);
  Lt = 0.05 + 0.4 * full * step(r, 330.0);
  cov = max(lines((p.x + p.y) / 9.0, Lt * 0.8), hatch(r / 11.0, 0.05) * 0.4);
  col = ink(col, cov, Lt);
  col += pen(p, 1.0, 0.0);
  return col;
}` };

// ================================================================ 16 — فلا أقسم بالشفق
ENG.s16 = { note: 'engraving after sunset at sea: long swell lines; the red afterglow band engraved in red over the horizon; the line runs out and merges with it', glsl: HEAD + /* glsl */ `
const float HZ = 300.0;
vec2 tp(float s) { float y = mix(-960.0, HZ + 2.0, pow(s, 0.45)); return vec2(140.0 * sin(s * 2.2) * (1.0 - s), y); }
` + PEN_FN(40) + /* glsl */ `
vec3 shade(vec2 p) {
  vec3 col = paper(p); float cov = 0.0, Lt = 0.0;
  if (p.y > HZ) {
    float band = exp(-(p.y - HZ) / 110.0);
    Lt = 0.05 + 0.7 * band;
    cov = lines((p.y + 10.0 * vfbm(vec2(p.x * 0.004, 1.0), 3)) / 6.0, Lt);
    col = mix(col, PEN * (0.12 + 0.9 * Lt) * 0.9, cov * band); col = ink(col, cov * (1.0 - band), Lt);
    col += GOLD * stars(p, 0.4) * ss(HZ + 300.0, HZ + 600.0, p.y) * 0.5;
  } else {
    float z = 1.0 / (HZ - p.y + 18.0); float u = 1400.0 * z;
    float sw = u + 0.25 * sin(p.x * z * 20.0 + T * 1.5);
    Lt = 0.06 + 0.35 * exp(-(HZ - p.y) / 90.0);
    cov = hatchD(sw, 0.06 + 0.9 * Lt, fwidth(sw)) * fadeU(u) * ss(HZ - 420.0, HZ - 10.0, p.y);
    col = mix(col, mix(GOLD, PEN, 0.7) * (0.14 + 0.72 * Lt), cov);
  }
  col += pen(p, 1.0, 0.0);
  return col;
}` };

// ================================================================ 17 — والليل وما وسق
ENG.s17 = { note: 'engraving, nightfall: skeins of birds from every side gather into one great tree on a hill; the dark gathers; stars come out one by one', glsl: HEAD + /* glsl */ `
vec2 tp(float s) { return mix(vec2(-560.0, -40.0), vec2(0.0, 165.0), s) + vec2(0.0, 40.0 * sin(s * 3.1416)); }
` + PEN_FN(24) + /* glsl */ `
float hillY(float x) { return 160.0 - 0.0008 * x * x; }
vec3 shade(vec2 p) {
  float dark = ss(0.0, 0.9, A);
  vec3 col = paper(p); float cov = 0.0, Lt = 0.0;
  vec2 crown = vec2(0.0, 440.0);
  float tq = length((p - crown) / vec2(1.0, 0.75)) - 200.0 - 30.0 * vfbm((p - crown) * 0.02, 3);
  float trunk = max(abs(p.x - 8.0 * sin(p.y * 0.02)) - 14.0 + (p.y - 160.0) * 0.02, p.y - 400.0);
  if (tq < 0.0 || (trunk < 0.0 && p.y > hillY(p.x) - 4.0)) { Lt = 0.08; cov = max(cross2(p, 0.95, 0.5), lines((p.x + p.y) / 5.0, 0.5)); cov = max(cov, stroke(abs(tq), 1.6)); }
  else if (p.y < hillY(p.x)) { Lt = 0.06; cov = lines((hillY(p.x) - p.y) / 7.0 + 0.0, 0.1); cov = max(cov, stroke(hillY(p.x) - p.y, 1.6)); }
  else { Lt = 0.05 * (1.0 - dark) + 0.02; cov = hair(p, Lt); col += GOLD * stars(p, 0.6 * dark) * 0.6; }
  col = ink(col, cov, Lt) * mix(1.0, 0.6, dark);
  // birds converging on the crown
  for (int k = 0; k < 6; k++) { float fk = float(k); float ang = fk * 1.05 + 0.3; vec2 from = crown + vec2(cos(ang) * 700.0, 250.0 + sin(ang) * 300.0);
    for (int j = 0; j < 7; j++) { float fj = float(j); float ph = fract(A * 0.9 + fj * 0.13 + fk * 0.07); float e = ph * ph;
      vec2 bp = mix(from, crown + vec2(0.0, 40.0), e) + vec2(0.0, 30.0 * sin(e * 3.1416));
      vec2 d = p - bp; float flap = sin(T * 14.0 + fj * 2.0 + fk);
      float wing = min(segD(d, vec2(0.0), vec2(-9.0, 5.0 * flap)), segD(d, vec2(0.0), vec2(9.0, 5.0 * flap)));
      col = ink(col, stroke(wing, 1.8) * (1.0 - ss(0.85, 1.0, ph)), 0.5); } }
  col += pen(p, 1.0, 0.0) * 0.8;
  return col;
}` };

// ================================================================ 19 — لتركبن طبقاً عن طبق
ENG.s19 = { note: 'engraving: stages stacked one on another, each engraved in its own direction and weight (state after state); the line climbs them in steps', glsl: HEAD + /* glsl */ `
float tierY(float i) { return -40.0 + i * 120.0; }
float tierW(float i) { return 440.0 - i * 60.0; }
vec2 tp(float s) { float fi = s * 6.0; float i = floor(min(fi, 5.999)), f = fract(fi); float w = tierW(i) - 30.0;
  float x = mix(-w, w, mod(i, 2.0) < 0.5 ? f : 1.0 - f); return vec2(x, tierY(i) + 18.0 + ss(0.85, 1.0, f) * 120.0); }
` + PEN_FN(96) + /* glsl */ `
vec3 shade(vec2 p) {
  vec3 col = paper(p); float cov = 0.0, Lt = 0.0;
  float prog = ease_(ss(0.0, D, L));
  float i = floor((p.y + 40.0) / 120.0);
  if (i >= 0.0 && i < 6.0 && abs(p.x) < tierW(i)) {
    float ang = i * 0.52; float reached = step(i / 6.0, prog);
    Lt = 0.1 + 0.08 * i + 0.25 * reached;
    cov = engrave(p, 0.06 + 0.8 * Lt, 1.0 / (6.0 + i), ang);
    cov = max(cov, stroke(abs(p.y - tierY(i)), 2.0));
    cov = max(cov, stroke(abs(abs(p.x) - tierW(i)), 2.0));
  } else { Lt = 0.04; cov = hair(p, 0.02); }
  col = ink(col, cov, Lt);
  col += pen(p, prog * 0.995, 0.0) + bead(p, tp(prog * 0.995) + vec2(0.0, 14.0), 1.0);
  return col;
}` };

// ================================================================ 20 — فما لهم لا يؤمنون
ENG.s20 = { note: 'engraving, night rain: rain falls in fine strokes on a smooth black stone and runs straight off; at its foot the soaked earth opens a green-gold shoot', glsl: HEAD + /* glsl */ `
vec2 tp(float s) { return vec2(mix(-560.0, 560.0, s), 70.0 + 8.0 * sin(s * 7.0)); }
` + PEN_FN(24) + /* glsl */ `
vec3 shade(vec2 p) {
  float grow = ss(0.25, 1.0, A);
  vec3 col = paper(p); float cov = 0.0, Lt = 0.0;
  vec2 sc = vec2(-90.0, 250.0); vec2 q = (p - sc) / vec2(230.0, 180.0); float r = length(q);
  // rain everywhere: short slanted strokes
  vec2 rp = vec2(p.x + p.y * 0.12, p.y + T * 900.0); vec2 c = floor(rp / vec2(14.0, 70.0));
  float rf = fract(rp.y / 70.0), rx = fract(rp.x / 14.0);
  float rain = stroke(abs(rx - 0.5) * 14.0, 1.0) * ss(0.0, 0.1, rf) * ss(0.45, 0.3, rf) * step(hash12(c), 0.3);
  if (r < 1.0 && p.y > 70.0) {
    // the stone: deep black crosshatch with one cold highlight; water sheets off its edge
    vec3 n = vec3(q, sqrt(1.0 - r * r)); float hl = pow(max(dot(n, normalize(vec3(0.4, 0.6, 0.7))), 0.0), 30.0);
    Lt = 0.04 + 0.7 * hl;
    cov = max(engrave(p, 0.9, 1.0 / 5.0, 0.8) * 0.5, hl);
    cov = max(cov, stroke(abs(r - 1.0) * 200.0, 2.0));
    float run = stroke(abs(fract((atan(q.y, q.x) * 6.0) + T * 0.0) - 0.5) * 30.0, 1.0) * ss(0.8, 1.0, r);
    cov = max(cov, run * 0.6);
    col = ink(col, cov, Lt);
  } else {
    if (p.y < 70.0) { Lt = 0.08 + 0.1 * exp(-length(p - vec2(170.0, 70.0)) / 120.0) * grow; cov = lines((70.0 - p.y) / 7.0, Lt); }
    else { Lt = 0.03; cov = hair(p, 0.01); }
    col = ink(col, max(cov, rain * 0.7), Lt);
  }
  // the shoot at the foot of the stone
  vec2 sp = vec2(170.0, 70.0); float h = 150.0 * grow;
  float stem = segD(p, sp, sp + vec2(10.0 * sin(p.y * 0.03), h));
  vec2 l1 = rot2(-0.8) * (p - sp - vec2(0.0, h * 0.75)); float leaf1 = length(l1 * vec2(1.0, 3.2) - vec2(40.0 * grow, 0.0)) - 38.0 * grow;
  vec2 l2 = rot2(0.8) * (p - sp - vec2(0.0, h * 0.55)); float leaf2 = length(l2 * vec2(1.0, 3.2) + vec2(36.0 * grow, 0.0)) - 34.0 * grow;
  float sh = max(stroke(stem, 3.0), max(stroke(abs(leaf1), 2.0), stroke(abs(leaf2), 2.0)));
  sh = max(sh, (step(leaf1, 0.0) + step(leaf2, 0.0)) * lines(p.x / 4.0, 0.5));
  col = mix(col, vec3(0.55, 0.75, 0.25) * 0.9, sat(sh) * step(0.02, grow));
  col += pen(p, 1.0, 0.0) * 0.8;
  return col;
}` };

// ================================================================ 21 — وإذا قرئ عليهم القرآن لا يسجدون
ENG.s21 = { note: 'engraving, moonlight: a field of reeds; a wave passes and every reed bows low and stays bowed; three black pillars stand rigid in it', glsl: HEAD + /* glsl */ `
vec2 tp(float s) { return vec2(mix(-560.0, 560.0, s), -20.0 + 10.0 * sin(s * 5.0)); }
` + PEN_FN(24) + /* glsl */ `
vec3 shade(vec2 p) {
  float bow = ss(0.05, 0.75, A);
  vec3 col = paper(p); float cov = 0.0, Lt = 0.0;
  vec2 moon = vec2(-260.0, 640.0);
  float front = bow * 1300.0 - 600.0; // the wave moves right to left
  if (p.y > 380.0) { Lt = 0.05 + 0.35 * exp(-length(p - moon) / 120.0); cov = hair(p, 0.02); float lt; cov = max(cov, sphere(p, moon, 60.0, vec2(0.0, 0.0), lt)); Lt = max(Lt, lt * 0.9); col += GOLD * stars(p, 0.4) * 0.4; }
  else if (p.y > -20.0) {
    // reeds: each a stroke from the ground, bending at its top when the wave has passed it
    float cell = 13.0; float cx = floor(p.x / cell); float fx = p.x - (cx + 0.5) * cell;
    float hgt = 260.0 + 90.0 * hash12(vec2(cx, 1.0));
    float bent = ss(0.0, 120.0, front - (540.0 - (cx + 0.5) * cell + 540.0) * 0.5 + 300.0) ;
    float y = p.y + 20.0; float t = y / hgt;
    float xoff = bent * pow(t, 2.0) * 160.0 + (1.0 - bent) * 6.0 * sin(T * 1.5 + cx) * t;
    float top = mix(hgt, hgt * 0.55, bent);
    float d = abs(fx - xoff + 0.0) ;
    float reed = stroke(d, 2.0) * step(y, top) ;
    Lt = 0.18 + 0.2 * t;
    cov = max(reed, lines(y / 40.0, 0.02) * 0.3);
  } else { Lt = 0.05; cov = ground(p, -20.0, 0.05); }
  col = ink(col, cov, Lt);
  // three pillars, unbowed
  for (int i = 0; i < 3; i++) { float fi = float(i); float px = -300.0 + fi * 260.0 + 40.0 * fi * fi; float hh = 520.0 - fi * 70.0;
    if (abs(p.x - px) < 26.0 - fi * 4.0 && p.y > -20.0 && p.y < hh) { col = mix(col, PAPER * 0.3, 0.9); col = ink(col, stroke(abs(abs(p.x - px) - 24.0 + fi * 4.0), 1.6), 0.3); } }
  col += pen(p, 1.0, 0.0) * 0.8;
  return col;
}` };

// ================================================================ 22 — بل الذين كفروا يكذبون
ENG.s22 = { note: 'engraving, night: a ring of standing stones in perspective, every one with its back turned on the line that ends glowing at the centre', glsl: HEAD + /* glsl */ `
const vec2 RC = vec2(0.0, 250.0);
vec2 tp(float s) { return mix(vec2(-560.0, -100.0), RC, s) + vec2(0.0, 40.0 * sin(s * 3.0)); }
` + PEN_FN(28) + /* glsl */ `
vec3 shade(vec2 p) {
  vec3 col = paper(p); float cov = hair(p, 0.02), Lt = 0.04;
  col = ink(col, cov, Lt);
  if (p.y < RC.y + 40.0) col = ink(col, ground(p, RC.y + 40.0, 0.05), 0.05);
  // the stones, drawn back to front
  for (int i = 0; i < 11; i++) {
    float fi = float(i); float an = fi / 11.0 * TAU + 0.3;
    vec2 base = RC + vec2(cos(an) * 360.0, sin(an) * 110.0);
    float sc = 0.75 + 0.25 * (-sin(an));
    vec2 q = (p - base) / sc; float w = 42.0, h = 150.0 + 25.0 * hash12(vec2(fi, 2.0));
    float d = max(abs(q.x) - w + q.y * 0.08, max(-q.y, q.y - h - 8.0 * sin(q.x * 0.1 + fi)));
    if (d < 0.0) { col = PAPER * 0.6; float back = sin(an) > 0.0 ? 1.0 : 0.0;
      col = ink(col, max(lines(q.y / 6.0, 0.15 + 0.15 * back), cross2(p, 0.7, 0.4) * 0.6), 0.12); }
    col = ink(col, stroke(abs(d), 1.8), 0.35);
  }
  col += pen(p, 1.0, 0.0) * 0.8;
  float dc = length(p - RC); col += GOLD * (exp(-dc * dc / 300.0) * 2.0 + exp(-dc / 60.0) * 0.4);
  return col;
}` };

// ================================================================ 23 — والله أعلم بما يوعون
ENG.s23 = { note: 'engraving, moonlight: sealed jars half buried in rows; one turns translucent and dark smoke is seen coiling inside it', glsl: HEAD + /* glsl */ `
vec2 tp(float s) { return vec2(mix(-560.0, 560.0, s), 20.0 + 12.0 * sin(s * 6.0)); }
` + PEN_FN(24) + /* glsl */ `
float jarD(vec2 q, float s) { q /= s; float body = length(q * vec2(1.0, 0.8)) - 70.0; float neck = max(abs(q.x) - 24.0, abs(q.y - 70.0) - 26.0); float lip = max(abs(q.x) - 32.0, abs(q.y - 98.0) - 6.0); return min(body, min(neck, lip)) * s; }
vec3 shade(vec2 p) {
  float k = ss(0.15, 0.85, A);
  vec3 col = paper(p); col = ink(col, hair(p, 0.02), 0.04);
  col = ink(col, ground(p, 120.0, 0.05) * step(p.y, 120.0), 0.05);
  for (int i = 0; i < 9; i++) {
    float fi = float(i); float row = floor(fi / 3.0), cl = mod(fi, 3.0);
    float s = 0.55 + 0.25 * row; vec2 c = vec2(-300.0 + cl * 300.0 + 40.0 * row, 420.0 - row * 150.0);
    vec2 q = p - c; float d = jarD(q, s);
    bool hero = i == 7;
    if (d < 0.0 && q.y > -40.0 * s) {
      float lt = 0.15 + 0.25 * ss(-60.0, 60.0, q.x * -1.0);
      if (hero) {
        // translucent: fine outline-only engraving, and inside, the coiling smoke
        col = mix(col, PAPER, k);
        float sm = vfbm(q * 0.03 + vec2(T * 0.3, -T * 0.4), 4);
        float coil = hatch((length(q) + 40.0 * sm) / 7.0, 0.4) * ss(0.3, 0.7, sm);
        col = ink(col, mix(lines(q.y / 5.0, lt), coil * 0.7, k), mix(lt, 0.18, k));
        col = mix(col, vec3(0.03, 0.025, 0.03), coil * k * 0.6);
      } else col = ink(col, lines((q.y + 0.3 * q.x) / 5.0, lt), lt);
    }
    if (q.y > -40.0 * s) col = ink(col, stroke(abs(d), 1.8), 0.4);
    // the ground line they are buried in
    if (abs(q.y + 40.0 * s) < 2.0 && abs(q.x) < 80.0 * s) col = ink(col, 1.0, 0.25);
  }
  col += pen(p, 1.0, 0.0) * 0.8;
  return col;
}` };

// ================================================================ 24 — فبشرهم بعذاب أليم
ENG.s24 = { note: 'engraving, night storm: bruised clouds split by lightning over a black sea; the line runs to the cliff edge and stops there', glsl: HEAD + /* glsl */ `
vec2 tp(float s) { return vec2(mix(-560.0, 90.0, s), 140.0 + 12.0 * sin(s * 7.0)); }
` + PEN_FN(24) + /* glsl */ `
vec3 shade(vec2 p) {
  vec3 col = paper(p); float cov = 0.0, Lt = 0.0;
  float fl = pow(max(sin(T * 1.7) * sin(T * 4.3 + 1.0), 0.0), 6.0) * 3.0;
  float cliffTop = 140.0, edge = 100.0 + 20.0 * vfbm(vec2(p.y * 0.02, 2.0), 3);
  if (p.x < edge && p.y < cliffTop) { Lt = 0.07; cov = max(lines((p.y + 0.5 * p.x) / 7.0, 0.2), cross2(p, 0.6, 0.9) * 0.6); }
  else if (p.y < -60.0) { float z = 1.0 / (-60.0 - p.y + 18.0); float u = 1400.0 * z; float w = u + 0.3 * sin(p.x * z * 30.0 + T * 3.0); Lt = 0.05 + 0.2 * fl * 0.3; cov = hatchD(w, 0.1 + 0.6 * Lt, fwidth(w)) * fadeU(u); }
  else if (p.y < cliffTop || p.x >= edge) {
    float c = vfbm(vec2(p.x * 0.003 + T * 0.02, p.y * 0.004), 5);
    Lt = 0.05 + 0.25 * ss(0.45, 0.75, c) * (0.5 + fl);
    cov = lines((p.y + 90.0 * c) / 8.0, Lt);
  }
  col = ink(col, max(cov, stroke(abs(p.x - edge), 1.8) * step(p.y, cliffTop) * step(-60.0, p.y)), Lt);
  // the bolt
  float d = 1e9; vec2 a = vec2(260.0, 900.0);
  for (int i = 1; i <= 10; i++) { float fi = float(i); vec2 b = vec2(260.0 + 70.0 * (hash12(vec2(fi, floor(T * 0.27))) - 0.5) + fi * 6.0, 900.0 - fi * 90.0); d = min(d, segD(p, a, b)); a = b; }
  col += GOLD * (stroke(d, 3.0) * 2.0 + exp(-d / 30.0) * 0.4) * step(0.3, fl) * step(-60.0, p.y);
  col += pen(p, ease_(ss(0.0, D * 0.6, L)), 0.0);
  return col;
}` };

// ================================================================ 25 — إلا الذين آمنوا وعملوا الصالحات لهم أجر غير ممنون
ENG.s25 = { note: 'engraving, morning: a river winds up the page to a sunrise; the line runs beside it, past the horizon and on off the page, never cut', glsl: HEAD + /* glsl */ `
const float HZ = 420.0;
float rx(float z) { return 220.0 * sin(z * 2.6) * (1.0 - z * 0.7); }
vec2 tp(float s) { float y = mix(-960.0, 760.0, s); float z = clamp((y + 960.0) / (HZ + 960.0), 0.0, 1.0); float x = y < HZ ? rx(pow(z, 0.7)) * (1.0 - z) + 70.0 * (1.0 - z) : 0.0; return vec2(x, y); }
` + PEN_FN(60) + /* glsl */ `
vec3 shade(vec2 p) {
  vec3 col = paper(p); float cov = 0.0, Lt = 0.0;
  vec2 sun = vec2(0.0, HZ + 20.0);
  if (p.y > HZ) { Lt = 0.08 + 0.6 * exp(-length(p - sun) / 260.0); cov = max(rays(p, sun, 100.0, Lt * 0.9), hair(p, 0.03)); }
  else {
    float z = clamp((p.y + 960.0) / (HZ + 960.0), 0.0, 1.0);
    float w = mix(150.0, 4.0, pow(z, 0.8));
    float riv = abs(p.x - rx(pow(z, 0.7)) * (1.0 - z));
    float zz = 1.0 / (HZ - p.y + 18.0); float u = 1600.0 * zz;
    if (riv < w) { Lt = 0.2 + 0.55 * exp(-abs(p.x) / 200.0) * z; cov = hatchD(u * 1.5, 0.08 + 0.9 * Lt, fwidth(u * 1.5)) * fadeU(u); }
    else { Lt = 0.08 + 0.06 * z; cov = max(ground(p, HZ, Lt), lines((p.x + 0.0) / 9.0, 0.06) * 0.3 * ss(-500.0, HZ, p.y)); cov = max(cov, stroke(riv - w, 1.6)); }
  }
  col = ink(col, max(cov, stroke(abs(p.y - HZ), 1.4)), Lt);
  col += GOLD * 0.8 * exp(-length(p - sun) / 50.0);
  col += pen(p, ease_(ss(0.0, D * 0.8, L)), 0.0);
  return col;
}` };

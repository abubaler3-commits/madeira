// The remaining plates (see plates.ts for the conventions and PLAN.md for the idea of each).
import type { Plate } from './plates';

export const P2: Record<string, Plate> = {};
const P = P2;

// 2 — the stars scatter and fall (انتثرت); as they fall their light changes. Night sky, no ground.
P.s2 = { note: 'stars come loose and fall in streaks', glsl: /* glsl */ `
vec3 fallLayer(vec2 p, float k, float dens, float seed) {
  vec3 c = vec3(0.0);
  float cx = floor(p.x / k);
  for (int j = -1; j <= 14; j++) {
    float cy = floor(p.y / k) + float(j);
    vec2 cell = vec2(cx, cy);
    float h = h21(cell + seed);
    if (h > dens) continue;
    vec2 o = (hash22(cell + seed) * 0.8 + 0.1) * k + cell * k;
    float t0 = 0.05 + 0.75 * h21(cell + seed + 4.0); // when it lets go
    float s = max(0.0, A - t0);
    float fall = 2600.0 * s * s + 120.0 * s;
    float v = 5200.0 * s + 120.0;
    vec2 sp = o - vec2(80.0 * s * (h21(cell + 8.0) - 0.5), fall);
    float tail = s > 0.0 ? min(v * 0.05, 220.0) : 0.0;
    vec2 d = p - sp;
    float along = clamp(d.y / max(tail, 0.001), 0.0, 1.0);
    float dx = d.x + 80.0 * (h21(cell + 8.0) - 0.5) * 0.08 * along;
    float lat = abs(dx);
    float head = exp(-dot(d, d) / 4.0);
    float streak = d.y > 0.0 && d.y < tail ? exp(-lat * lat / 1.5) * (1.0 - along) : 0.0;
    float b = 0.4 + 2.2 * pow(h21(cell + seed + 2.0), 3.0);
    vec3 tint = mix(vec3(0.8, 0.88, 1.0), vec3(1.3, 0.45, 0.15), ss(0.0, 0.35, s));
    c += tint * (head * b * (1.0 - 0.6 * ss(0.2, 0.6, s)) + streak * 0.8 * b);
  }
  return c;
}
vec3 shade(vec2 p) {
  vec3 col = mix(vec3(0.003, 0.004, 0.01), vec3(0.01, 0.014, 0.03), ss(-900.0, 900.0, p.y));
  vec2 nq = rot2(-0.4) * p;
  col += vec3(0.03, 0.025, 0.05) * ss(220.0, 0.0, abs(nq.y - 300.0 + 80.0 * fbm(nq * 0.002, 3))) * (0.5 + fbm(nq * 0.008, 4)) * (1.0 - 0.7 * A);
  col += fallLayer(p, 48.0, 0.22, 3.0) * 0.8 + fallLayer(p + 17.0, 110.0, 0.45, 11.0) * 1.2 + stars(p, 0.5);
  return col;
}` };

// 3 — the mountains are moved from their places and blown to dust. Pale hazy day.
P.s3 = { note: 'a mountain range breaking into drifting dust', glsl: /* glsl */ `
float ridge(float x, float i) {
  float r = 1.0 - abs(snoise(vec2(x * 0.0026 + i * 5.0, i)));
  return r * r * (260.0 - i * 50.0) + 60.0 * fbm(vec2(x * 0.008 + i * 3.0, i), 4);
}
float mtn(vec2 p, out float shadeV, out float layer) {
  shadeV = 0.0; layer = -1.0;
  for (int i = 2; i >= 0; i--) {
    float fi = float(i);
    float base = 120.0 + fi * 110.0;
    float y = base + ridge(p.x, fi);
    if (p.y < y) {
      float e = 3.0; float sl = (ridge(p.x + e, fi) - ridge(p.x - e, fi)) / (2.0 * e);
      shadeV = clamp(0.55 + 0.6 * sl + 0.2 * fbm(p * 0.02, 3), 0.0, 1.0);
      layer = fi;
    }
  }
  return layer;
}
vec3 shade(vec2 p) {
  vec3 sky = mix(vec3(0.62, 0.62, 0.6), vec3(0.32, 0.36, 0.42), ss(100.0, 960.0, p.y));
  vec3 col = sky;
  // the dust: what has come away drifts up and to the right
  float a = ss(0.05, 1.0, A);
  vec2 drift = vec2(260.0, 210.0) * a + vec2(40.0, 30.0) * vec2(fbm(p * 0.004 + T * 0.1, 3), fbm(p * 0.004 + 9.0, 3)) * a;
  float sv, ly; float src = mtn(p - drift, sv, ly);
  float gone = 0.0;
  float dustAmt = 0.0;
  if (src >= 0.0) {
    float heightN = (p.y - drift.y - 120.0) / 600.0;
    float n = fbm((p - drift) * 0.012, 4) * 0.5 + 0.5;
    gone = ss(n - 0.05, n + 0.05, a * 1.6 - (1.0 - heightN) * 0.8);
    dustAmt = gone * (0.55 + 0.45 * fbm(p * 0.02 - T * 0.3, 3));
  }
  col = mix(col, vec3(0.5, 0.47, 0.44), dustAmt * 0.7);
  float sv2, ly2; float here = mtn(p, sv2, ly2);
  if (here >= 0.0) {
    float heightN = (p.y - 120.0) / 600.0;
    float n = fbm(p * 0.012, 4) * 0.5 + 0.5;
    float g = ss(n - 0.05, n + 0.05, a * 1.6 - (1.0 - heightN) * 0.8);
    vec3 rock = mix(vec3(0.07, 0.07, 0.075), vec3(0.42, 0.4, 0.38), sv2);
    rock = mix(rock, sky, 0.25 + 0.2 * (2.0 - ly2) / 2.0); // haze
    col = mix(rock, col, g);
    col += vec3(0.25, 0.22, 0.2) * g * (1.0 - g) * 4.0 * 0.15; // crumbling edge
  }
  if (p.y < 120.0) col = mix(vec3(0.24, 0.23, 0.22), vec3(0.4, 0.39, 0.37), ss(-900.0, 120.0, p.y)) * (0.9 + 0.1 * fbm(vec2(p.x * 0.01, p.y * 0.05), 3));
  return col * 0.9;
}` };

// 4 — the she-camels left untended: a well-side camp at noon, empty, ropes loose in the hot wind.
P.s4 = { note: 'empty well-side camp at noon: loose tethers, troughs, tracks filling', glsl: /* glsl */ `
float rope(vec2 p, vec2 a, vec2 b, float sag, float sway) {
  float best = 1e9;
  for (int i = 0; i <= 16; i++) {
    float s = float(i) / 16.0;
    vec2 q = mix(a, b, s) + vec2(sway * sin(s * PI) , -sag * sin(s * PI));
    best = min(best, length(p - q));
  }
  return best;
}
vec3 shade(vec2 p) {
  float shimmer = 2.0 * sin(p.y * 0.09 + T * 7.0) * ss(200.0, 120.0, p.y);
  vec2 q = p + vec2(shimmer, 0.0);
  float hor = 160.0;
  vec3 sky = mix(vec3(1.1, 1.0, 0.86), vec3(0.42, 0.55, 0.75), ss(hor, 960.0, q.y));
  vec3 col = sky;
  if (q.y < hor) {
    float k = hor - q.y; float z = 500.0 / max(k, 1.0); vec2 w = vec2(q.x / 500.0 * z, z);
    float rip = 0.5 + 0.5 * sin(w.y * 14.0 + w.x * 3.0 + fbm(w * 1.5, 3) * 4.0);
    col = mix(vec3(0.85, 0.66, 0.42), vec3(1.0, 0.82, 0.58), rip) * (0.75 + 0.25 * fbm(w * 4.0, 3));
    col = mix(col, sky * 0.95, exp(-k / 35.0) * 0.7);
    // hoof tracks leading away from the well, filling with blown sand as A grows
    for (int i = 0; i < 14; i++) {
      float fi = float(i);
      vec2 tp = vec2(-0.6 - fi * 0.18 + sin(fi * 1.3) * 0.12, 2.2 + fi * 0.65);
      for (int s = 0; s < 2; s++) {
        vec2 hp = tp + vec2(float(s) * 0.14 - 0.07, 0.0);
        float e = length((w - hp) / vec2(0.05, 0.08) * vec2(1.0, 1.0 / max(1.0, z * 0.25)));
        float fill = ss(fi / 14.0 * 0.6, fi / 14.0 * 0.6 + 0.35, A);
        col *= 1.0 - 0.35 * ss(1.0, 0.6, e) * (1.0 - fill);
      }
    }
  }
  // distant dunes on the horizon
  float dn = hor + 22.0 + 18.0 * sin(q.x * 0.008) + 10.0 * fbm(vec2(q.x * 0.01, 1.0), 3);
  if (q.y < dn && q.y > hor - 2.0) col = mix(col, vec3(0.95, 0.78, 0.6), 0.6);
  // the well: a round stone wall, two posts, a crossbar with a pulley; a trough beside it
  vec2 wc = vec2(-60.0, 40.0);
  float wall = sdBox(p - wc - vec2(0.0, 25.0), vec2(120.0, 45.0)) - 8.0;
  float lip = abs(length((p - wc - vec2(0.0, 70.0)) / vec2(1.0, 0.28)) - 118.0);
  vec3 stone = vec3(0.62, 0.48, 0.34) * (0.7 + 0.3 * fbm(p * 0.04, 3));
  float bricks = ss(0.06, 0.12, abs(fract((p.y - wc.y) / 22.0 + 0.5 * step(0.5, fract((p.x) / 80.0))) - 0.5)) ;
  if (wall < 0.0) col = stone * (0.85 + 0.15 * bricks) * (0.75 + 0.25 * ss(-120.0, 120.0, p.x - wc.x));
  col = mix(col, vec3(0.18, 0.12, 0.07), ss(4.0, 1.0, lip));
  float post1 = sdBox(p - wc - vec2(-110.0, 160.0), vec2(9.0, 110.0));
  float post2 = sdBox(p - wc - vec2(110.0, 160.0), vec2(9.0, 110.0));
  float bar = sdBox(p - wc - vec2(0.0, 268.0), vec2(135.0, 8.0));
  float wood = min(min(post1, post2), bar);
  col = mix(col, vec3(0.28, 0.18, 0.1) * (0.8 + 0.2 * fbm(p * vec2(0.3, 0.02), 2)), ss(1.0, -1.0, wood));
  float pul = abs(length(p - wc - vec2(0.0, 252.0)) - 16.0);
  col = mix(col, vec3(0.2, 0.13, 0.08), ss(3.0, 1.0, pul));
  // the rope from the pulley, hanging slack, and a loose tether trailing from a stake
  float r1 = rope(p, wc + vec2(0.0, 236.0), wc + vec2(30.0, 90.0), 0.0, 14.0 * sin(T * 1.7));
  vec2 stake = vec2(230.0, -60.0);
  float st = sdBox(p - stake - vec2(0.0, 30.0), vec2(5.0, 32.0));
  float r2 = rope(p, stake + vec2(0.0, 55.0), stake + vec2(170.0 + 40.0 * sin(T * 1.3), -10.0), 30.0, 10.0 * sin(T * 2.1 + 1.0));
  col = mix(col, vec3(0.35, 0.25, 0.15), ss(2.6, 1.2, min(r1, r2)));
  col = mix(col, vec3(0.22, 0.14, 0.08), ss(1.0, -1.0, st));
  // trough: an empty wooden box, cracked dry
  float tr = sdBox(p - vec2(150.0, -10.0), vec2(80.0, 18.0)) - 3.0;
  col = mix(col, vec3(0.34, 0.22, 0.12) * (0.8 + 0.2 * fbm(p * vec2(0.2, 0.05), 2)), ss(1.0, -1.0, tr));
  // shadows on the sand (sun high and slightly right)
  float sh = min(sdBox(p - wc - vec2(-30.0, -32.0), vec2(120.0, 10.0)), sdBox(p - vec2(130.0, -34.0), vec2(80.0, 6.0)));
  col *= 1.0 - 0.35 * ss(8.0, -6.0, sh);
  return col * 0.85;
}` };

// 5 — the wild beasts gathered ("everything is gathered, even the fly"): countless specks spiral in.
P.s5 = { note: 'countless specks converging in a spiral under a storm-grey day sky', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 sky = mix(vec3(0.42, 0.44, 0.47), vec3(0.18, 0.2, 0.24), ss(-700.0, 960.0, p.y));
  sky *= 0.85 + 0.25 * fbm(p * 0.0025 + vec2(T * 0.02, 0.0), 5);
  vec3 col = sky;
  vec2 c = vec2(0.0, 240.0); vec2 q = p - c;
  float r = length(q), an = atan(q.y, q.x);
  float a = ss(0.0, 1.0, A);
  // log-polar flow: rows of specks move inward and twist as they come
  float u = log(max(r, 4.0)) * 9.0 + T * (2.5 + 5.0 * a);
  float tw = an * 30.0 / TAU * 3.0 + u * 0.9;
  vec2 cell = vec2(floor(u), floor(tw));
  float dens = 0.0;
  for (int dy = 0; dy <= 1; dy++) for (int dx = 0; dx <= 1; dx++) {
    vec2 cc = cell + vec2(float(dx), float(dy));
    float h = h21(cc);
    if (h > 0.25 + 0.6 * a) continue;
    vec2 o = hash22(cc) * 0.7 + 0.15;
    vec2 d = (vec2(u, tw) - cc - o);
    d.x *= 1.0; d.y *= 1.0;
    float sz = 0.06 + 0.06 * h21(cc + 3.0);
    dens = max(dens, ss(sz * 2.0, sz, length(d)));
  }
  float reach = ss(560.0, 120.0, r) * (0.3 + 0.7 * a) + ss(980.0, 400.0, r) * 0.35;
  col = mix(col, vec3(0.02, 0.02, 0.025), dens * reach * 0.95);
  // the dark mass at the centre where they gather
  float core = exp(-r * r / (2000.0 + 18000.0 * a)) * a;
  col = mix(col, vec3(0.01, 0.01, 0.012), core * 0.95);
  return col;
}` };

// 7 — souls paired: each with its like among the people of the Garden (gold), each with its like among the people of the Fire (ember).
P.s7 = { note: 'pairs of lights finding their like (gold with gold, ember with ember), locking into twin orbits', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 col = vec3(0.002, 0.003, 0.007) + stars(p, 0.25);
  float a = ease_(ss(0.0, 0.75, A));
  for (int i = 0; i < 18; i++) {
    float fi = float(i);
    bool gold = hash11(fi * 3.7) > 0.45;
    vec2 home = vec2((hash11(fi + 1.0) - 0.5) * 900.0, 120.0 + hash11(fi + 2.0) * 700.0);
    float sep0 = 140.0 + 160.0 * hash11(fi + 5.0);
    float sep = mix(sep0, 16.0 + 6.0 * hash11(fi + 9.0), a);
    float ang = hash11(fi + 7.0) * TAU + T * (0.6 + a * 2.5) * (hash11(fi + 4.0) > 0.5 ? 1.0 : -1.0);
    vec2 off = vec2(cos(ang), sin(ang)) * sep * 0.5;
    vec3 tint = gold ? vec3(1.3, 0.95, 0.55) : vec3(1.4, 0.35, 0.12);
    float sz = gold ? 1.0 : 0.85;
    for (int k = 0; k < 2; k++) {
      vec2 sp = home + (k == 0 ? off : -off);
      vec2 d = p - sp; float dd = dot(d, d);
      col += tint * (exp(-dd / (6.0 * sz)) * 2.4 + exp(-sqrt(dd) / (14.0 * sz)) * 0.25);
    }
    // the orbit they now share, faint
    float ring = abs(length(p - home) - sep * 0.5);
    col += tint * exp(-ring * ring / 1.2) * 0.25 * a;
  }
  return col;
}` };

// 9 — "for what sin was she killed": a threat to the killer. Cracked night earth glowing red at the cracks; one white bloom untouched.
P.s9 = { note: 'cracked night earth, red-lit cracks; one white bloom untouched', glsl: /* glsl */ `
vec2 vor(vec2 x) { // distance to the nearest cell edge, and a cell id
  vec2 n = floor(x), f = fract(x); vec2 mg, mr; float md = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)); vec2 o = hash22(n + g); vec2 r = g + o - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } }
  md = 8.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = mg + vec2(float(i), float(j)); vec2 o = hash22(n + g); vec2 r = g + o - f; if (dot(mr - r, mr - r) > 0.00001) md = min(md, dot(0.5 * (mr + r), normalize(r - mr))); }
  return vec2(md, h21(n + mg));
}
vec3 shade(vec2 p) {
  float hor = 520.0;
  vec3 col = mix(vec3(0.004, 0.004, 0.008), vec3(0.01, 0.008, 0.012), ss(hor, 960.0, p.y)) + stars(p, 0.4) * ss(hor, hor + 80.0, p.y);
  if (p.y < hor) {
    float k = hor - p.y; float z = 700.0 / max(k, 1.0); vec2 w = vec2(p.x / 700.0 * z, z);
    vec2 v = vor(w * 3.2);
    float px = fwidth(w.x * 3.2) + 0.002;
    float crack = 1.0 - ss(0.0, px * 2.5 + 0.015, v.x);
    float glow = ss(0.0, 0.8, A) * (0.6 + 0.4 * sin(T * 2.0 + v.y * 20.0));
    vec3 ground = vec3(0.05, 0.04, 0.035) * (0.6 + 0.4 * v.y) * (0.8 + 0.2 * fbm(w * 6.0, 3));
    ground *= ss(0.0, 0.08, v.x) * 0.5 + 0.5;
    col = ground + vec3(0.9, 0.12, 0.03) * crack * glow * (0.6 + 0.4 * exp(-z / 8.0)) + vec3(0.3, 0.04, 0.01) * exp(-v.x * 12.0) * glow * 0.4;
    col *= ss(0.0, 40.0, k) * 0.8 + 0.2;
  }
  // the bloom, small, white, at the centre of the near ground (five soft petals and a core)
  vec2 bc = vec2(0.0, 230.0); vec2 b = p - bc; float br = length(b), ba = atan(b.y, b.x);
  float petal = 30.0 * (0.55 + 0.45 * pow(abs(cos(ba * 2.5 + 0.3)), 0.7));
  float fl = ss(1.5, -1.5, br - petal) * (1.0 - 0.3 * br / petal);
  col = mix(col, vec3(1.3, 1.25, 1.15) * (0.7 + 0.3 * (1.0 - br / petal)), fl);
  col += vec3(1.0, 0.95, 0.8) * exp(-br / 45.0) * 0.25 + vec3(1.4, 1.1, 0.5) * exp(-br * br / 40.0);
  float stem = sdSegment(p, bc, bc + vec2(-6.0, -60.0));
  col = mix(col, vec3(0.08, 0.14, 0.06), ss(2.5, 1.0, stem) * (1.0 - fl));
  return col;
}` };

// 10 — the records spread open (Qatada: your record is written, rolled up, then spread open before you).
P.s10 = { note: 'scrolls unrolling through dark space, their lines lit', glsl: /* glsl */ `
vec3 scroll(vec2 p, float y0, float hgt, float dir, float t0, float depth, inout float hit) {
  vec3 c = vec3(0.0);
  float u = ease_(ss(t0, t0 + 0.55, A));
  float x0 = -dir * 520.0, len = 1100.0 * u;
  float x1 = x0 + dir * len; // the roll's position
  float lo = min(x0, x1), hi = max(x0, x1);
  vec2 q = p - vec2(0.0, y0);
  float wob = 6.0 * sin(q.x * 0.01 + y0);
  float inBand = ss(1.0, -1.0, abs(q.y - wob) - hgt);
  if (p.x > lo && p.x < hi && inBand > 0.0 && hit < 0.5) {
    float sheen = 0.75 + 0.25 * sin(q.x * 0.02 + y0);
    vec3 parch = vec3(0.34, 0.25, 0.14) * sheen * depth * (0.75 + 0.25 * fbm(q * 0.02, 3)) * (0.6 + 0.4 * ss(hgt, hgt * 0.3, abs(q.y - wob)));
    // lines of writing: abstract strokes, no letters
    float row = (q.y - wob + hgt) / (2.0 * hgt) * 7.0;
    float rf = fract(row), ri = floor(row);
    float stroke = ss(0.12, 0.0, abs(rf - 0.5 - 0.18 * sin(q.x * 0.08 + ri * 5.0) * step(0.4, h21(vec2(floor(q.x / 26.0), ri + y0)))));
    stroke *= step(0.5, ri) * step(ri, 5.5) * step(0.18, h21(vec2(floor(q.x / 90.0), ri + y0 * 3.0)));
    float lit = ss(0.0, 160.0, (p.x - x1) * -dir); // lit just behind the roll
    parch = mix(parch, vec3(0.06, 0.035, 0.02), stroke * 0.85);
    c = parch + vec3(1.2, 0.8, 0.4) * stroke * (1.0 - lit) * 0.9;
    hit = 1.0;
  }
  // the roll itself: a cylinder seen side-on
  float dx = (p.x - x1);
  if (abs(dx) < 22.0 && abs(q.y - wob) < hgt + 6.0 && hit < 0.5) {
    float cy = sqrt(max(0.0, 1.0 - dx * dx / 484.0));
    c = vec3(0.45, 0.33, 0.2) * (0.3 + 0.7 * cy) * depth + vec3(0.6, 0.4, 0.2) * pow(cy, 12.0) * 0.4;
    hit = 1.0;
  }
  return c;
}
vec3 shade(vec2 p) {
  vec3 col = vec3(0.006, 0.004, 0.004) + vec3(0.03, 0.02, 0.012) * fbm(p * 0.003 + T * 0.02, 4) * ss(-500.0, 700.0, p.y);
  col += stars(p, 0.15);
  float hit = 0.0;
  vec3 s = vec3(0.0);
  s += scroll(p, 700.0, 70.0, 1.0, 0.0, 0.8, hit);
  s += scroll(p, 480.0, 96.0, -1.0, 0.12, 1.0, hit);
  s += scroll(p, 230.0, 110.0, 1.0, 0.24, 1.15, hit);
  return mix(col, s, hit);
}` };

// 11 — the sky is stripped away (Mujahid: drawn off): the starry sky peels from the top like a skin.
P.s11 = { note: 'the star-sky peeling off from the top like a skin; nothing behind it', glsl: /* glsl */ `
vec3 skyTex(vec2 p) {
  vec3 c = mix(vec3(0.01, 0.014, 0.03), vec3(0.004, 0.006, 0.014), ss(-400.0, 960.0, p.y)) + stars(p, 1.0);
  vec2 mq = rot2(-0.7) * (p - vec2(0.0, 300.0));
  c += vec3(0.07, 0.065, 0.09) * ss(200.0, 0.0, abs(mq.y + 70.0 * fbm(mq * 0.003, 3))) * (0.4 + 0.6 * fbm(mq * 0.012, 4));
  return c;
}
vec3 shade(vec2 p) {
  float a = ease_(ss(0.05, 1.0, A));
  float line = 960.0 - a * 1350.0 + 40.0 * sin(p.x * 0.006 + 1.0) + 20.0 * fbm(vec2(p.x * 0.01, 2.0), 2);
  float R = 70.0; // curl radius
  vec3 col;
  if (p.y < line) col = skyTex(p);
  else {
    float d = p.y - line;
    col = vec3(0.0005); // nothing behind it
    if (d < R * 2.0) { // the curled-back part: the sheet's back, catching starlight, the stars mirrored
      float k = d / (2.0 * R);
      float cy = sin(k * PI);
      vec2 src = vec2(p.x, line - (PI * R * (1.0 - k)));
      col = skyTex(src) * 0.35 * cy + vec3(0.08, 0.09, 0.14) * pow(cy, 6.0) * 0.6 + vec3(0.02, 0.025, 0.04) * cy;
    }
  }
  col += vec3(0.2, 0.22, 0.32) * exp(-abs(p.y - line) / 3.0) * 0.4;
  return col;
}` };

// 12 — hellfire set ablaze (Qatada: what kindles it is the anger of Allah and the sins of the children of Adam). A pit of fire.
P.s12 = { note: 'a pit of fire flaring higher, embers rising', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  float a = ss(0.0, 0.9, A);
  vec2 c = vec2(0.0, 100.0);
  vec3 col = vec3(0.006, 0.002, 0.002);
  // the pit: an ellipse of fire seen from above at an angle
  vec2 e = (p - c) / vec2(1.0, 0.32);
  float er = length(e);
  float rim = 470.0;
  // walls of flame rising out of it
  float h = 260.0 + 420.0 * a;
  vec2 fq = vec2(p.x * 0.006, (p.y - c.y) * 0.004 - T * 1.6);
  fq += 0.5 * vec2(fbm(fq * 1.3 + T * 0.4, 3), fbm(fq * 1.3 + 7.0, 3));
  float n = fbm(fq, 5) * 0.5 + 0.5;
  float width = rim * (1.0 - ss(0.0, h, p.y - c.y) * 0.55);
  float inside = ss(width, width - 60.0, abs(p.x));
  float f = inside * ss(1.0, 0.0, (p.y - c.y + 80.0) / h - n * 0.9) * ss(-120.0, -40.0, p.y - c.y + (1.0 - (p.x * p.x) / (rim * rim)) * 140.0);
  col += heat(f * 0.85) * f * (0.55 + 0.5 * a);
  // the pit's mouth glowing white-hot
  float mouth = ss(rim, rim - 40.0, er);
  col += vec3(0.7, 0.2, 0.05) * mouth * (0.4 + 0.6 * n) * (0.4 + 0.8 * a) * ss(c.y + 40.0, c.y - 140.0, p.y);
  // the ground around: black, its edge lit red
  float ground = ss(rim - 10.0, rim + 10.0, er) * step(p.y, c.y + 160.0);
  col = mix(col, vec3(0.02, 0.006, 0.004) + vec3(0.6, 0.12, 0.03) * exp(-(er - rim) / 60.0) * (0.4 + 0.6 * a), ground * ss(c.y + 160.0, c.y + 60.0, p.y));
  // embers
  for (int i = 0; i < 40; i++) {
    float fi = float(i), ph = fract(hash11(fi) + T * (0.15 + 0.2 * hash11(fi + 2.0)));
    vec2 ep = vec2((hash11(fi + 4.0) - 0.5) * 800.0 + sin(ph * 9.0 + fi) * 40.0, c.y + ph * (700.0 + 300.0 * a));
    col += vec3(2.0, 0.6, 0.1) * exp(-dot(p - ep, p - ep) / 5.0) * (1.0 - ph) * a;
  }
  col += vec3(0.25, 0.05, 0.01) * fbm(p * 0.003 - vec2(0.0, T * 0.15), 4) * ss(c.y, 960.0, p.y) * a; // smoke lit red
  return col;
}` };

// 13 — the Garden brought near to its people. Luminous, no sun: trees of light, a river, the view drawing closer.
P.s13 = { note: 'a garden of light, a river winding toward the viewer, the view drawing near', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  float hor = 360.0;
  float dolly = ease_(A) * 3.2;
  vec3 col = mix(vec3(0.9, 0.95, 0.85), vec3(0.25, 0.42, 0.42), ss(hor, 960.0, p.y)) * 0.8;
  col += vec3(1.0, 0.95, 0.7) * exp(-(p.y - hor) / 80.0) * 0.6;
  if (p.y < hor) {
    float k = hor - p.y; float z = 500.0 / max(k, 1.0); float zw = z + dolly; float x = p.x / 500.0 * z;
    float riverX = 0.6 * sin(zw * 0.5) ;
    float rd = abs(x - riverX) - 0.28;
    vec3 grass = mix(vec3(0.03, 0.12, 0.05), vec3(0.22, 0.42, 0.14), 0.5 + 0.5 * fbm(vec2(x * 3.0, zw * 2.0), 4));
    grass = mix(grass, vec3(0.1, 0.24, 0.09), ss(1.5, 6.0, z));
    grass += vec3(1.0, 0.9, 0.5) * pow(max(0.0, fbm(vec2(x, zw) * 4.0, 3)), 6.0) * 2.0 * ss(4.0, 1.5, z); // flowers of light, near
    col = mix(grass, col * 0.9, exp(-k / 50.0));
    float water = ss(0.02, -0.02, rd);
    vec3 wcol = mix(vec3(0.08, 0.3, 0.35), vec3(0.9, 0.95, 0.85), exp(-k / 120.0)) * (0.8 + 0.2 * sin(zw * 12.0 - T * 3.0 + x * 4.0)) + vec3(1.0) * pow(max(0.0, sin(zw * 20.0 - T * 4.0 + x * 9.0)), 30.0) * 0.12 * ss(4.0, 1.0, z);
    col = mix(col, wcol, water);
  }
  // trees: rows on both banks, soft round canopies, light within
  for (int r = 0; r < 12; r++) {
    float fz = floor(dolly / 0.9) * 0.9 + float(r) * 0.9;
    float z = fz - dolly + 0.9;
    if (z < 0.35) continue;
    for (int sd = 0; sd < 2; sd++) {
      float side = sd == 0 ? -1.0 : 1.0;
      float riverX = 0.6 * sin(fz * 0.5);
      float tx = riverX + side * (0.75 + 0.6 * hash11(fz * 7.0 + float(sd)));
      vec2 base = vec2(tx * 500.0 / z, hor - 500.0 / z);
      float sc = 1.0 / z;
      float trunk = sdBox(p - base - vec2(0.0, 110.0 * sc), vec2(10.0 * sc, 110.0 * sc));
      vec2 cc = base + vec2(0.0, 300.0 * sc);
      float cr = length((p - cc) / vec2(1.0, 0.85)) - 190.0 * sc * (0.9 + 0.1 * fbm((p - cc) * 0.02 / sc, 2));
      float depthF = exp(-z * 0.12);
      if (trunk < 0.0) col = mix(col, vec3(0.2, 0.16, 0.1) * depthF + col * (1.0 - depthF), 0.9);
      if (cr < 0.0) {
        float inner = fbm((p - cc) * 0.04 / sc + fz, 3) * 0.5 + 0.5;
        vec3 leaf = mix(vec3(0.05, 0.2, 0.08), vec3(0.6, 0.85, 0.4), inner) * (0.7 + 0.5 * ss(-100.0 * sc, 0.0, cr));
        leaf += vec3(1.2, 1.0, 0.6) * pow(inner, 6.0) * 0.8; // fruit-like points of light
        col = mix(col, leaf, 0.95 * (0.5 + 0.5 * depthF));
      }
    }
  }
  return col * 0.85;
}` };

// 14 — every soul will know what it has brought: countless points stream in and gather into one crystal.
P.s14 = { note: 'points streaming in from everywhere into one crystal whose facets light', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec2 c = vec2(0.0, 260.0); vec2 q = p - c; float r = length(q), an = atan(q.y, q.x);
  vec3 col = vec3(0.002, 0.003, 0.008) + stars(p, 0.2);
  float a = ss(0.0, 0.85, A);
  // streaks travelling straight in along their rays
  float sector = floor(an / TAU * 220.0);
  float h = h21(vec2(sector, 1.0));
  float aCentre = (sector + 0.5) / 220.0 * TAU;
  float lat = abs(r * sin(an - aCentre));
  float ph = fract(h * 7.0 + T * (0.35 + 0.4 * h) + a * 0.5);
  float pos = mix(1000.0, 60.0, ph);
  float streak = exp(-lat * lat / 1.2) * ss(pos + 120.0, pos, r) * ss(pos - 4.0, pos, r) * step(h, 0.55);
  col += vec3(0.7, 0.85, 1.2) * streak * 1.2 * (0.3 + 0.7 * a) * ss(60.0, 140.0, r);
  // the crystal: a rotating octahedron's silhouette
  float rot = T * 0.4;
  vec3 V[6]; V[0] = vec3(0, 1, 0); V[1] = vec3(0, -1, 0); V[2] = vec3(1, 0, 0); V[3] = vec3(-1, 0, 0); V[4] = vec3(0, 0, 1); V[5] = vec3(0, 0, -1);
  float S = 70.0 + 50.0 * a;
  vec2 P2[6];
  for (int i = 0; i < 6; i++) { vec3 v = V[i]; float cs = cos(rot), sn = sin(rot); v = vec3(cs * v.x + sn * v.z, v.y * 1.4, -sn * v.x + cs * v.z); float tl = 0.35; v = vec3(v.x, cos(tl) * v.y - sin(tl) * v.z, sin(tl) * v.y + cos(tl) * v.z); P2[i] = v.xy * S; }
  float e = 1e9;
  int E0[12] = int[12](0,0,0,0,1,1,1,1,2,4,3,5); int E1[12] = int[12](2,3,4,5,2,3,4,5,4,3,5,2);
  for (int i = 0; i < 12; i++) e = min(e, sdSegment(q, P2[E0[i]], P2[E1[i]]));
  float inside = ss(S * 1.1, S * 0.2, length(q / vec2(1.0, 1.4)));
  col += vec3(0.5, 0.7, 1.0) * inside * (0.2 + 0.9 * a) * (0.6 + 0.4 * fbm(q * 0.03 + T, 3));
  col += vec3(1.2, 1.3, 1.6) * (exp(-e * e / 2.0) * 1.2 + exp(-e / 12.0) * 0.15) * (0.4 + 0.6 * a);
  col += vec3(1.0, 1.0, 1.3) * exp(-r / 90.0) * 0.25 * a;
  return col;
}` };

// 15 — the planets that retreat (al-khunnas): retrograde loops traced across the night sky over a low hill.
P.s15 = { note: 'planets tracing retrograde loops across the night sky', glsl: /* glsl */ `
vec2 path(float s, float k, float y0) { return vec2(-620.0 + s * 1240.0 - 90.0 * sin(s * TAU * k), y0 + 60.0 * sin(s * TAU * k * 0.5) - 70.0 * cos(s * TAU * k)); }
vec3 shade(vec2 p) {
  vec3 col = mix(vec3(0.008, 0.012, 0.03), vec3(0.002, 0.003, 0.01), ss(0.0, 960.0, p.y)) + stars(p, 0.8);
  // the ecliptic, faint
  col += vec3(0.04, 0.035, 0.05) * exp(-pow(p.y - 420.0 - p.x * 0.1, 2.0) / 9000.0);
  vec3 tints[3]; tints[0] = vec3(1.3, 0.6, 0.3); tints[1] = vec3(1.2, 1.1, 0.8); tints[2] = vec3(0.8, 0.9, 1.3);
  for (int j = 0; j < 3; j++) {
    float fj = float(j);
    float k = 2.0 + fj;
    float y0 = 300.0 + fj * 140.0;
    float head = 0.08 + 0.85 * A;
    float best = 1e9, bs = 0.0;
    for (int i = 0; i <= 60; i++) {
      float s = head - 0.5 * float(i) / 60.0; if (s < 0.0) break;
      vec2 a = path(s, k, y0), b = path(s + 0.5 / 60.0, k, y0);
      float d = sdSegment(p, a, b);
      if (d < best) { best = d; bs = float(i) / 60.0; }
    }
    col += tints[j] * exp(-best * best / 2.0) * (1.0 - bs) * 0.9;
    vec2 hp = path(head, k, y0);
    col += tints[j] * (exp(-dot(p - hp, p - hp) / 20.0) * 3.0 + exp(-length(p - hp) / 30.0) * 0.3);
  }
  float hill = 90.0 + 50.0 * sin(p.x * 0.004 + 1.0) + 15.0 * fbm(vec2(p.x * 0.01, 3.0), 3);
  if (p.y < hill) col = vec3(0.003, 0.003, 0.006) + vec3(0.01, 0.012, 0.02) * exp(-(hill - p.y) / 10.0);
  return col;
}` };

// 16 — those that run and hide (al-jawar al-kunnas): star trails wheel round the pole and set behind a rock arch.
P.s16 = { note: 'star trails wheeling round the pole, setting behind a natural rock arch', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec2 pole = vec2(-120.0, 760.0); vec2 q = p - pole; float r = length(q), an = atan(q.y, q.x);
  vec3 col = mix(vec3(0.01, 0.014, 0.03), vec3(0.003, 0.004, 0.012), ss(0.0, 960.0, p.y));
  float ring = floor(r / 6.0);
  float h = h21(vec2(ring, 3.0));
  if (h < 0.55) {
    float a0 = h21(vec2(ring, 9.0)) * TAU;
    float span = 0.15 + L * 0.22;
    float da = mod(an - a0 + TAU, TAU);
    float on = ss(span, span - 0.05, da) * ss(0.0, 0.02, da);
    float w = abs(fract(r / 6.0) - 0.5) * 6.0;
    float b = 0.25 + 1.4 * pow(h21(vec2(ring, 5.0)), 3.0);
    vec3 tint = mix(vec3(0.7, 0.8, 1.2), vec3(1.2, 0.85, 0.6), h21(vec2(ring, 7.0)));
    col += tint * exp(-w * w / 0.8) * on * b * (0.6 + 0.4 * ss(0.0, span, da)); // brighter at the head
  }
  col += vec3(1.0, 0.95, 0.9) * exp(-r * r / 6.0) * 1.5; // the pole star
  // the rock: a ridge with a natural arch, black against the sky, a faint rim
  float ridge = 120.0 + 80.0 * fbm(vec2(p.x * 0.004, 1.0), 4) + 140.0 * ss(400.0, 60.0, abs(p.x - 150.0));
  float archO = length((p - vec2(150.0, 120.0)) / vec2(1.0, 1.25)) - 150.0;
  float archI = length((p - vec2(150.0, 110.0)) / vec2(1.0, 1.35)) - 105.0 - 8.0 * fbm(p * 0.03, 2);
  float rock = (p.y < ridge && !(archI < 0.0 && p.y > 40.0)) ? 1.0 : 0.0;
  if (archO < 0.0 && archI > 0.0) rock = 1.0;
  if (rock > 0.5) col = vec3(0.004, 0.004, 0.006) + vec3(0.015, 0.02, 0.035) * exp(-abs(min(ridge - p.y, archI)) / 4.0);
  return col;
}` };

// 18 (first) — the dawn as it breathes: the first line of light on a flat horizon, swelling in slow breaths.
P.s18 = { note: 'first line of dawn on a flat plain, the sky swelling in slow breaths', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  float hor = 140.0;
  float br = 0.5 + 0.5 * sin(L / max(D, 0.1) * TAU * 1.0 - PI * 0.5); // two half breaths in, out
  float lift = ss(0.0, 1.0, A) * 0.5 + br * 0.5;
  float hgt = (p.y - hor) / 820.0;
  vec3 col = mix(vec3(0.55, 0.3, 0.25), vec3(0.08, 0.12, 0.3), ss(0.0, 0.35 + 0.25 * lift, hgt));
  col = mix(col, vec3(0.01, 0.015, 0.05), ss(0.3, 1.0, hgt));
  col += vec3(1.4, 0.7, 0.35) * exp(-max(hgt, 0.0) * (22.0 - 8.0 * lift)) * (0.4 + 0.6 * lift);
  col += stars(p, 0.5 * ss(0.4, 1.0, hgt) * (1.0 - 0.5 * lift));
  // thin clouds lit from below
  float cl = fbm(vec2(p.x * 0.002, p.y * 0.012), 5);
  float band = ss(0.05, 0.4, cl) * ss(560.0, 300.0, p.y) * ss(220.0, 320.0, p.y);
  col = mix(col, vec3(1.1, 0.55, 0.35) * (0.3 + 0.7 * lift) * (0.5 + 0.5 * ss(400.0, 240.0, p.y)), band * 0.7);
  if (p.y < hor) {
    float k = hor - p.y;
    col = vec3(0.012, 0.01, 0.014) + vec3(0.25, 0.12, 0.08) * exp(-k / 18.0) * (0.5 + 0.5 * lift);
    col += vec3(0.02, 0.015, 0.015) * fbm(vec2(p.x * 0.006 * (1.0 + k / 80.0), k * 0.05), 3);
  }
  col += vec3(2.2, 1.3, 0.7) * exp(-abs(p.y - hor) / 1.6) * (0.4 + 0.6 * lift); // the line of light
  return col;
}` };

// 19 (repeat of 17) — the night comes on over the open sea: dark settling down to the water, stars mirrored.
P.s19 = { note: 'night settling over a calm open sea, stars mirrored in the swell', glsl: /* glsl */ `
vec3 nightSky(vec2 p, float a) {
  float edge = 980.0 - a * 820.0;
  float cover = ss(edge + 300.0, edge - 300.0, p.y) ;
  vec3 c = mix(vec3(0.02, 0.03, 0.06), vec3(0.003, 0.005, 0.012), ss(260.0, 900.0, p.y));
  c = mix(c, vec3(0.0015, 0.002, 0.005), (1.0 - cover) * 0.8);
  c += stars(p, 0.2 + 1.0 * (1.0 - cover) + 0.3 * a);
  return c;
}
vec3 shade(vec2 p) {
  float hor = 260.0; float a = ss(0.0, 1.0, A);
  if (p.y > hor) return nightSky(p, a);
  float k = hor - p.y; float z = 600.0 / max(k, 1.0); vec2 w = vec2(p.x / 600.0 * z, z);
  float sw = sin(w.y * 4.0 - T * 0.8 + w.x * 0.5) * 0.5 + fbm(w * vec2(1.0, 2.5) + vec2(0.0, T * 0.15), 3);
  vec2 refl = vec2(p.x + sw * 30.0 * (1.0 + 2.0 / z), hor + k * 1.0 + sw * 12.0);
  vec3 col = nightSky(refl, a) * 0.55;
  col += vec3(0.015, 0.02, 0.035) * (0.5 + 0.5 * sw) * (1.0 - 0.6 * a);
  col *= ss(0.0, 3.0, k) * 0.6 + 0.4;
  return col;
}` };

// 21 (v19) — the word conveyed by a noble messenger: threads of light descending through the layers of the sky. No figure.
P.s21 = { note: 'threads of light descending through the layered sky', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 col = mix(vec3(0.002, 0.003, 0.008), vec3(0.01, 0.012, 0.03), ss(-900.0, 960.0, p.y)) + stars(p, 0.3);
  // seven layers: thin luminous strata, each rippling where light passes through
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float y = 860.0 - fi * 115.0;
    float rip = 0.0;
    for (int j = 0; j < 5; j++) { float x = (float(j) - 2.0) * 150.0 + 40.0 * sin(float(j) * 3.0); float pass = A * 1.25 - fi * 0.12; float d = abs(p.x - x); rip += exp(-d / 60.0) * sin(d * 0.08 - pass * 30.0) * ss(0.0, 0.1, pass) * exp(-max(pass, 0.0) * 2.0); }
    float yy = y + 10.0 * rip + 6.0 * sin(p.x * 0.006 + fi);
    float band = exp(-pow(p.y - yy, 2.0) / 3.0) * 0.5 + exp(-abs(p.y - yy) / 30.0) * 0.06;
    col += vec3(0.45, 0.55, 0.9) * band * (0.4 + 0.6 * (1.0 - fi / 7.0));
  }
  // descending threads
  for (int j = 0; j < 5; j++) {
    float x = (float(j) - 2.0) * 150.0 + 40.0 * sin(float(j) * 3.0);
    float headY = 960.0 - ease_(ss(0.0, 0.95, A - float(j) * 0.03)) * 1000.0;
    float d = abs(p.x - x - 3.0 * sin(p.y * 0.02 + T * 2.0 + float(j)));
    float on = step(headY, p.y);
    col += vec3(1.3, 1.05, 0.65) * (exp(-d * d / 1.2) * 0.9 + exp(-d / 14.0) * 0.08) * on * ss(960.0, 600.0, p.y - headY + 600.0);
    col += vec3(1.6, 1.3, 0.8) * exp(-dot(p - vec2(x, headY), p - vec2(x, headY)) / 30.0) * 1.5;
  }
  return col;
}` };

// 22 (v20) — of great strength, of high standing: seven nested celestial spheres seen from below. Nothing above them is drawn.
P.s22 = { note: 'seven nested heavens seen from below, turning', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 col = vec3(0.002, 0.002, 0.006);
  vec2 c = vec2(0.0, 300.0);
  for (int i = 6; i >= 0; i--) {
    float fi = float(i);
    float R = 520.0 - fi * 62.0; float tilt = 0.28;
    vec2 q = p - c - vec2(0.0, fi * 34.0);
    float e = length(q / vec2(1.0, tilt)) - R;
    float rim = exp(-e * e * tilt * tilt / 2.0);
    float an = atan(q.y / tilt, q.x) + T * (0.05 + fi * 0.02) * (mod(fi, 2.0) < 0.5 ? 1.0 : -1.0);
    float ticks = pow(0.5 + 0.5 * cos(an * (36.0 + fi * 12.0)), 40.0) * exp(-abs(e) / 3.0);
    float grow = ss(fi * 0.1, fi * 0.1 + 0.3, A + 0.15);
    vec3 tint = mix(vec3(1.2, 0.85, 0.45), vec3(0.6, 0.75, 1.2), fi / 6.0);
    col += tint * (rim * 0.8 + ticks * 0.6) * grow;
    if (e < 0.0) col += tint * 0.012 * grow * (0.5 + 0.5 * fbm(q * 0.01 + fi, 3)) + stars(q * (1.0 + fi * 0.3) + fi * 50.0, 0.08) * grow;
  }
  return col;
}` };

// 23 (v21) — obeyed there, trustworthy: a straight beam passing through every ring without deviating.
P.s23 = { note: 'a tunnel of rings; one straight beam passes through them all, each ring lighting', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec2 c = vec2(0.0, 260.0); vec2 q = p - c;
  vec3 col = vec3(0.002, 0.002, 0.005) + stars(p, 0.15);
  float head = ease_(ss(0.05, 0.95, A));
  for (int i = 0; i < 14; i++) {
    float fi = float(i);
    float z = fract(fi / 14.0 - T * 0.03) * 14.0 + 1.0;
    float R = 900.0 / z;
    float e = abs(length(q / vec2(1.0, 1.0)) - R);
    float passed = ss(z / 15.0 - 0.02, z / 15.0 + 0.02, head * 1.1);
    vec3 tint = mix(vec3(0.3, 0.35, 0.5), vec3(1.4, 1.05, 0.6), passed);
    col += tint * exp(-e * e / (1.0 + 4.0 / z)) * (0.6 / sqrt(z)) * (0.4 + 0.6 * passed);
  }
  // the beam: straight down the axis toward the vanishing point, its tip advancing
  float tipR = mix(900.0, 2.0, head);
  float r = length(q);
  float beam = exp(-r * r / 60.0) * step(tipR, 900.0);
  col += vec3(1.6, 1.3, 0.8) * (beam * 2.0 + exp(-r / 40.0) * 0.4 * head);
  return col;
}` };

// 24 (v22) — your companion is not mad: an eight-fold girih pattern drawing itself into perfect order.
P.s24 = { note: 'gold girih lines assembling on dark lapis tile', glsl: /* glsl */ `
float girih(vec2 q) { // distance to the lines of an 8-fold star-and-cross tiling, cell 180px
  vec2 f = mod(q, 180.0) - 90.0;
  vec2 a = abs(f);
  float d = 1e9;
  // eight-pointed star: two squares
  float s1 = abs(max(a.x, a.y) - 52.0);
  vec2 r = rot2(PI / 4.0) * f; vec2 ar = abs(r); float s2 = abs(max(ar.x, ar.y) - 52.0);
  float star = max(min(s1, s2), -min(max(a.x, a.y) - 52.0, max(ar.x, ar.y) - 52.0) - 0.0);
  d = min(s1, s2);
  // the cross between stars: lines from star tips to cell edges
  d = min(d, abs(a.x - a.y) * 0.7071 + max(0.0, 73.0 - max(a.x, a.y)) * 10.0);
  d = min(d, min(abs(a.x - 90.0), abs(a.y - 90.0)) + max(0.0, 90.0 - 22.0 - min(a.x, a.y)) * 10.0);
  return d;
}
vec3 shade(vec2 p) {
  vec2 q = p - vec2(0.0, 270.0);
  float r = length(q);
  vec3 col = vec3(0.012, 0.03, 0.08) * (0.7 + 0.3 * fbm(p * 0.01, 3)) * ss(900.0, 100.0, r) + vec3(0.004, 0.006, 0.014);
  float reach = ease_(ss(0.0, 0.9, A)) * 900.0;
  float d = girih(q + 90.0);
  float shown = ss(reach, reach - 80.0, r);
  float glaze = ss(3.0, 0.5, d);
  col = mix(col, vec3(0.9, 0.65, 0.3) * (0.7 + 0.3 * sin(r * 0.02 - T * 2.0)), glaze * shown);
  col += vec3(1.0, 0.7, 0.35) * exp(-d / 6.0) * 0.15 * shown;
  col += vec3(1.6, 1.2, 0.6) * exp(-abs(r - reach) / 8.0) * exp(-d / 4.0) * 1.5;
  return col;
}` };

// 25 (v23) — he saw him on the clear horizon: a vast, clear, bright horizon over a salt flat. No figure.
P.s25 = { note: 'a vast clear horizon over a mirroring salt flat, light filling it', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  float hor = 200.0; float a = ss(0.0, 1.0, A);
  float h = (p.y - hor) / 760.0;
  vec3 sky = mix(vec3(1.3, 1.25, 1.15), vec3(0.25, 0.45, 0.8), ss(0.0, 0.5, h));
  sky = mix(sky, vec3(0.08, 0.18, 0.42), ss(0.4, 1.0, h));
  sky += vec3(1.0, 0.95, 0.85) * exp(-abs(h) * (30.0 - 18.0 * a)) * (0.4 + 0.6 * a);
  if (p.y >= hor) return sky * 0.75;
  float k = hor - p.y; float z = 500.0 / max(k, 1.0); vec2 w = vec2(p.x / 500.0 * z, z);
  // salt flat: hexagonal crust, mirrored sky in a film of water
  vec2 hq = w * 6.0; vec2 cell = floor(hq + 0.5 * vec2(floor(hq.y), 0.0));
  float crust = ss(0.42, 0.48, length(fract(hq) - 0.5));
  vec3 refl = mix(vec3(1.3, 1.25, 1.15), vec3(0.25, 0.45, 0.8), ss(0.0, 0.5, k / 760.0)) * 0.8;
  vec3 col = mix(refl, vec3(0.95, 0.95, 0.92), crust * 0.25 * ss(1.2, 3.0, z) * ss(14.0, 5.0, z));
  col += vec3(1.0, 0.95, 0.85) * exp(-k * (0.08 - 0.05 * a)) * (0.5 + 0.5 * a);
  col *= 0.9 + 0.1 * fbm(w * 3.0, 3);
  return col * 0.72;
}` };

// 26 (v24) — he does not withhold the unseen (Qatada: he spread it to everyone who wanted it): a spring overflowing to every side.
P.s26 = { note: 'a stone basin overflowing, water running out along channels to every side', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec2 c = vec2(0.0, 220.0); vec2 q = (p - c) / vec2(1.0, 0.45); float r = length(q), an = atan(q.y, q.x);
  vec3 col = mix(vec3(0.55, 0.5, 0.42), vec3(0.8, 0.74, 0.62), ss(-900.0, 900.0, p.y)) * (0.8 + 0.2 * fbm(p * 0.01, 3)); // stone court, soft daylight
  // paving joints
  vec2 pv = q / 90.0; vec2 pj = abs(fract(vec2(r / 90.0, an / TAU * 24.0)) - 0.5);
  col *= 1.0 - 0.18 * ss(0.46, 0.5, max(pj.x, 0.0)) * ss(160.0, 200.0, r);
  // channels: eight radial runnels, water advancing along them
  float sect = abs(mod(an + PI / 8.0, PI / 4.0) - PI / 8.0) * r;
  float flow = ease_(ss(0.0, 1.0, A)) * 900.0 + 160.0;
  float ch = ss(16.0, 12.0, sect) * step(150.0, r);
  float wet = ch * ss(flow, flow - 30.0, r);
  vec3 water = vec3(0.35, 0.55, 0.65) + vec3(1.0) * pow(max(0.0, sin(r * 0.08 - T * 6.0 + sect * 0.1)), 20.0) * 0.6;
  col = mix(col, vec3(0.3, 0.27, 0.22), ch * 0.6);
  col = mix(col, water, wet);
  // the basin: a raised round rim and a brimming surface, rings spreading
  float rim = abs(r - 150.0) - 14.0;
  float surf = ss(140.0, 136.0, r);
  vec3 pool = vec3(0.3, 0.5, 0.62) * (0.8 + 0.2 * sin(r * 0.15 - T * 4.0)) + vec3(0.9, 0.95, 1.0) * pow(max(0.0, sin(r * 0.15 - T * 4.0)), 16.0) * 0.5;
  col = mix(col, pool, surf);
  col = mix(col, vec3(0.75, 0.7, 0.6) * (0.75 + 0.25 * ss(-1.0, 1.0, -q.y / 150.0)), ss(1.0, -1.0, rim));
  col += vec3(0.8, 0.9, 1.0) * exp(-abs(r - 162.0) / 3.0) * ss(0.0, 0.3, A) * 0.4 * (0.5 + 0.5 * sin(an * 20.0 + T * 3.0)); // spilling over the lip
  return col * 0.8;
}` };

// 27 (v25) — not the word of an accursed devil: a sphere of light in a shell; dark smoke curls toward it and cannot reach it.
P.s27 = { note: 'a light in a clear shell; dark smoke curls in and cannot reach it', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec2 c = vec2(0.0, 260.0); vec2 q = p - c; float r = length(q), an = atan(q.y, q.x);
  vec3 col = vec3(0.03, 0.025, 0.02) * fbm(p * 0.002, 3) + vec3(0.004, 0.004, 0.006);
  float R = 200.0;
  // smoke: dark curls drifting in from the edges, turned aside at the shell
  vec2 sq = p * 0.003 + vec2(T * 0.08, -T * 0.05);
  sq += 0.6 * vec2(fbm(sq * 2.0 + T * 0.1, 4), fbm(sq * 2.0 + 5.0 - T * 0.1, 4));
  float sm = ss(0.0, 0.6, fbm(sq, 5) + 0.2);
  float push = ss(R + 10.0, R + 120.0, r);
  vec3 smokeC = vec3(0.06, 0.05, 0.06) * (0.5 + 0.5 * fbm(sq * 3.0, 3));
  col = mix(col, smokeC, sm * push * 0.9 * ss(0.0, 0.4, A + 0.3));
  // the shell: a thin glassy sphere with a rim
  float shell = exp(-pow(r - R, 2.0) / 6.0) * 0.6 + exp(-abs(r - R) / 20.0) * 0.08;
  col += vec3(0.8, 0.85, 1.0) * shell;
  col += vec3(1.0, 1.0, 1.2) * pow(max(0.0, dot(normalize(q + 0.001), normalize(vec2(-0.6, 0.8)))), 30.0) * exp(-pow(r - R * 0.9, 2.0) / 200.0) * 0.6;
  // the light within, calm
  col += vec3(1.5, 1.15, 0.7) * (exp(-r * r / 900.0) * 1.6 + exp(-r / 90.0) * 0.4) * ss(R + 2.0, R - 2.0, r);
  col += vec3(0.6, 0.45, 0.25) * exp(-r / 260.0) * 0.15;
  return col;
}` };

// 28 (v26) — so where are you going?: night desert from above, tracks wandering off in every direction; one straight path lit.
P.s28 = { note: 'night sand from above: tracks wander off and fade; one straight lit path', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec2 w = p * 0.0025;
  vec3 col = vec3(0.03, 0.03, 0.045) * (0.7 + 0.3 * sin(p.x * 0.05 + p.y * 0.02 + fbm(w * 4.0, 3) * 8.0)) * (0.7 + 0.3 * fbm(w * 2.0, 4));
  // wandering tracks: contour lines of noise fields, broken and fading
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float n = fbm(w * (1.2 + fi * 0.25) + fi * 7.3 + vec2(0.0, 0.0), 4);
    float px = fwidth(n) + 1e-4;
    float line = 1.0 - ss(0.0, px * 1.4, abs(n));
    float broken = ss(0.3, 0.5, fbm(w * 6.0 + fi * 3.0, 2) + 0.5);
    float drawn = ss(fi * 0.12, fi * 0.12 + 0.4, A);
    col += vec3(0.22, 0.2, 0.22) * line * broken * drawn * (0.4 + 0.3 * h21(vec2(fi)));
  }
  // the straight path: bottom to top through the middle, drawn upward, softly lit
  float head = -960.0 + ease_(ss(0.15, 1.0, A)) * 1900.0;
  vec2 dir = normalize(vec2(0.42, 1.0)); float d = abs(dot(p - vec2(-20.0, 100.0), vec2(dir.y, -dir.x)));
  float along = dot(p - vec2(-20.0, 100.0), dir);
  float hd = head * 1.05;
  float on = ss(hd + 6.0, hd - 6.0, along);
  col += vec3(1.2, 0.95, 0.6) * (exp(-d * d / 2.5) * 1.2 + exp(-d / 20.0) * 0.15) * on;
  vec2 hp = vec2(-20.0, 100.0) + dir * hd;
  col += vec3(1.6, 1.3, 0.8) * exp(-dot(p - hp, p - hp) / 40.0) * 1.5;
  return col;
}` };

// 29 (repeat of 25) — it cannot carry it, nor wants it, nor is it fit for it: a pillar of light, storm clouds parting round it.
P.s29 = { note: 'a pillar of light; dark storm clouds wheel round it and part, unable to close on it', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 col = vec3(0.006, 0.006, 0.01);
  float px = abs(p.x);
  // clouds: dark, turning, held off the pillar
  vec2 cq = vec2(p.x * 0.0025, p.y * 0.004);
  float swirl = T * 0.12;
  cq = rot2(swirl * 0.3) * cq;
  cq += 0.5 * vec2(fbm(cq * 1.7 + T * 0.05, 4), fbm(cq * 1.7 - T * 0.05 + 3.0, 4));
  float cl = fbm(cq * 2.0, 5) * 0.5 + 0.5;
  float gap = ss(60.0, 240.0, px + 40.0 * fbm(vec2(p.y * 0.01, T * 0.2), 2));
  float cloud = ss(0.35, 0.75, cl) * gap;
  vec3 cc = mix(vec3(0.02, 0.022, 0.03), vec3(0.08, 0.075, 0.09), cl) + vec3(0.6, 0.5, 0.35) * exp(-px / 140.0) * cl * 0.5;
  col = mix(col, cc, cloud);
  // the pillar
  float beam = exp(-px * px / 300.0) * 1.6 + exp(-px / 60.0) * 0.35;
  col += vec3(1.3, 1.1, 0.75) * beam * (0.85 + 0.15 * sin(p.y * 0.01 - T * 2.0)) * ss(-900.0, -700.0, p.y);
  // ground: dark plain, lit at the foot of the pillar
  float g = -40.0;
  if (p.y < g) col = mix(col, vec3(0.01, 0.009, 0.01) + vec3(0.8, 0.6, 0.35) * exp(-length((p - vec2(0.0, g)) / vec2(1.0, 0.25)) / 120.0) * 0.4, ss(g, g - 4.0, p.y));
  return col;
}` };

// 30 (repeat of 26) — where are you going?: a compass needle swinging, then settling.
P.s30 = { note: 'a brass compass: the needle swings, then settles', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec2 c = vec2(0.0, 280.0); vec2 q = p - c; float r = length(q), an = atan(q.x, q.y);
  vec3 col = vec3(0.04, 0.025, 0.015) * (0.6 + 0.4 * fbm(vec2(p.x * 0.004, p.y * 0.05), 4)); // dark wood
  col *= 0.4 + 0.6 * exp(-r / 600.0);
  float R = 300.0;
  if (r < R + 26.0) {
    float bez = ss(R, R + 2.0, r) * ss(R + 26.0, R + 24.0, r);
    vec3 brass = vec3(0.6, 0.42, 0.18) * (0.6 + 0.4 * cos(an * 1.0 + 0.8)) + vec3(0.9, 0.7, 0.4) * pow(max(0.0, cos(an + 0.8)), 20.0) * 0.6;
    vec3 face = vec3(0.12, 0.1, 0.08) * (0.85 + 0.15 * fbm(q * 0.02, 3));
    col = mix(face, brass, bez);
    // ticks and a ring
    float tick = pow(0.5 + 0.5 * cos(an * 72.0), 60.0) * ss(R - 30.0, R - 26.0, r) * ss(R - 4.0, R - 6.0, r);
    float maj = pow(0.5 + 0.5 * cos(an * 8.0), 400.0) * ss(R - 60.0, R - 55.0, r) * ss(R - 4.0, R - 6.0, r);
    col += vec3(0.9, 0.75, 0.5) * (tick * 0.6 + maj);
    col += vec3(0.7, 0.55, 0.3) * exp(-pow(r - (R - 80.0), 2.0) / 1.5) * 0.6;
    // the needle: damped swing to north
    float tt = L;
    float ang = 1.9 * exp(-tt * 1.1) * cos(tt * 5.5) ;
    vec2 nq = rot2(ang) * q;
    float hw = 22.0 * (1.0 - abs(nq.y) / (R - 50.0));
    float needle = abs(nq.x) - max(hw, 0.0);
    float inN = ss(1.0, -1.0, needle) * step(abs(nq.y), R - 50.0);
    vec3 nc = nq.y > 0.0 ? vec3(1.4, 0.9, 0.4) : vec3(0.5, 0.5, 0.55);
    col = mix(col, nc * (0.7 + 0.3 * ss(-hw, hw, nq.x)), inN);
    col = mix(col, vec3(0.8, 0.6, 0.3), ss(14.0, 12.0, r));
    col += vec3(1.0, 0.8, 0.5) * pow(max(0.0, dot(normalize(q + 0.01), normalize(vec2(-0.5, 0.8)))), 40.0) * exp(-pow(r - R * 0.6, 2.0) / 9000.0) * 0.25; // glass glint
  }
  return col;
}` };

// 31 (v27) — a reminder to all the worlds: dawn-light running round the globe across every land.
P.s31 = { note: 'light running round the globe across all the lands', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec2 c = vec2(0.0, 250.0); vec2 q = (p - c) / 330.0; float r2 = dot(q, q);
  vec3 col = vec3(0.001, 0.0015, 0.004) + stars(p, 0.5);
  float a = ease_(ss(0.0, 1.0, A));
  if (r2 < 1.0) {
    vec3 n = vec3(q, sqrt(1.0 - r2));
    float tl = 0.4; n = vec3(n.x, cos(tl) * n.y - sin(tl) * n.z, sin(tl) * n.y + cos(tl) * n.z);
    float lon = atan(n.x, n.z) + T * 0.08, lat = asin(n.y);
    vec3 sp = vec3(cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon));
    float land = ss(0.08, 0.14, fbm(sp * 1.3 + 3.0, 5));
    // a ring of light travelling round: its longitude advances with A until all is lit
    float lit = ss(-0.1, 0.1, a * 7.0 - mod(lon + PI, TAU));
    float rim = pow(1.0 - n.z * 0.0 - sqrt(1.0 - r2), 3.0);
    vec3 ocean = vec3(0.004, 0.01, 0.025);
    vec3 ground = vec3(0.025, 0.022, 0.02);
    col = mix(ocean, ground, land);
    col += vec3(1.3, 0.9, 0.45) * land * lit * pow(max(0.0, fbm(sp * 30.0, 3) * 0.5 + 0.5), 6.0) * 2.0; // points of light over every land
    col += vec3(0.5, 0.35, 0.15) * exp(-abs(a * 7.0 - mod(lon + PI, TAU)) * 6.0) * step(a * 7.0, 6.9) * 0.4; // the travelling edge // the lit lands
    col += vec3(0.2, 0.35, 0.7) * pow(1.0 - sqrt(1.0 - r2), 3.0) * 0.6;
  }
  col += vec3(0.25, 0.45, 0.9) * exp(-abs(sqrt(r2) - 1.0) * 60.0) * 0.4; // the atmosphere's edge
  return col;
}` };

// 32 (v28) — for whoever of you wills to go straight: one straight line drawn across a contoured night landscape.
P.s32 = { note: 'one straight line drawn across the curving contours of a night landscape', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  float hor = 400.0;
  vec3 col = mix(vec3(0.01, 0.012, 0.025), vec3(0.003, 0.004, 0.01), ss(hor, 960.0, p.y)) + stars(p, 0.5) * ss(hor, hor + 60.0, p.y);
  if (p.y < hor) {
    float k = hor - p.y; float z = 600.0 / max(k, 1.0); vec2 w = vec2(p.x / 600.0 * z, z);
    float hgt = fbm(w * 0.35, 4) * 3.0;
    float px = fwidth(hgt * 4.0) + 1e-3;
    float cont = 1.0 - ss(0.0, px * 1.3, abs(fract(hgt * 4.0 + 0.5) - 0.5));
    col = vec3(0.006, 0.007, 0.012) + vec3(0.12, 0.15, 0.22) * cont * exp(-z / 14.0) * 1.4 + vec3(0.02, 0.025, 0.04) * (hgt * 0.3 + 0.3) * exp(-z / 8.0);
    // the line: straight from the near centre to the vanishing point, drawn away from us
    float head = ease_(ss(0.05, 0.9, A));
    float ly = hor - 330.0; float d = abs(p.y - ly);
    float reach = mix(-560.0, 560.0, head);
    float on = ss(reach + 4.0, reach - 4.0, p.x);
    col += vec3(1.4, 1.05, 0.6) * (exp(-d * d / 2.0) * 1.4 + exp(-d / 10.0) * 0.18) * on;
    col += vec3(1.6, 1.3, 0.8) * exp(-dot(p - vec2(reach, ly), p - vec2(reach, ly)) / 40.0) * 1.5 * step(head, 0.999);
  }
  col += vec3(0.25, 0.3, 0.45) * exp(-abs(p.y - hor) / 6.0) * 0.25;
  return col;
}` };

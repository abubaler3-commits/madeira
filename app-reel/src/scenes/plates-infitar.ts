// al-Infitar (82): one shader plate per slot (intro, basmala, s1..s19, outro). Same contract as plates.ts:
// `vec3 shade(vec2 p)`, p in logical px from the centre, y up; the art sits in p.y ≈ 150..600, text below.
// None of at-Takwir's pictures are reused. No figures; v.10–12 are shown only through their work.
import type { Plate } from './plates';
import { PI2 } from './plates-infitar2';

const P: Record<string, Plate> = {};

// arc of radius r from angle a0, swept sw radians counter-clockwise; distance in px
const ARC = /* glsl */ `
float arcD(vec2 q, float r, float a0, float sw) {
  float an = mod(atan(q.y, q.x) - a0, TAU);
  if (an <= sw) return abs(length(q) - r);
  vec2 e1 = r * vec2(cos(a0), sin(a0)), e2 = r * vec2(cos(a0 + sw), sin(a0 + sw));
  return min(length(q - e1), length(q - e2));
}`;

// INTRO — a hairline of light drawn round a circle by a moving point, ticks following it.
P.intro = { note: 'a hairline circle drawn in light', glsl: ARC + /* glsl */ `
vec3 shade(vec2 p) {
  vec2 q = p - vec2(0.0, 360.0); float r = length(q);
  vec3 col = mix(vec3(0.002, 0.003, 0.008), vec3(0.010, 0.012, 0.024), ss(-900.0, 700.0, p.y));
  col += stars(p, 0.3 * ss(0.0, 1.2, L));
  float pr = ease_(ss(0.2, 2.5, L));
  float R = 230.0, a0 = PI * 0.5;
  col += vec3(1.0, 0.75, 0.4) * glowLine(arcD(q, R, a0, pr * TAU), 1.2, 0.1) * 0.55;
  vec2 hd = R * vec2(cos(a0 + pr * TAU), sin(a0 + pr * TAU));
  col += vec3(1.3, 1.0, 0.7) * exp(-dot(q - hd, q - hd) / 60.0) * (1.0 - ss(0.92, 1.0, pr)) * 1.6;
  float an = mod(atan(q.y, q.x) - a0, TAU);
  float tk = abs(fract(an / TAU * 72.0 + 0.5) - 0.5) * TAU / 72.0 * R;
  float tick = exp(-tk * tk) * ss(R + 7.0, R + 9.0, r) * ss(R + 24.0, R + 20.0, r) * step(an, pr * TAU);
  col += vec3(1.0, 0.75, 0.4) * tick * 0.3;
  float g2 = ss(2.3, 3.3, L);
  col += vec3(1.0, 0.75, 0.4) * glowLine(r - R * 0.93, 0.8, 0.05) * 0.25 * g2;
  col += vec3(1.2, 0.95, 0.6) * exp(-r / 170.0) * 0.07 * g2;
  return col;
}` };

// BASMALA — an eight-point star lattice inlaid in dark stone, its gold lines waking outward from a lamp's glow.
P.basmala = { note: 'eight-point star lattice waking from a lamp glow', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec2 c0 = vec2(0.0, 330.0); vec2 q = p - c0; float r = length(q);
  float S = 150.0; vec2 c = (fract(q / S + 0.5) - 0.5) * S;
  float h = 40.0;
  float d1 = sdBox(c, vec2(h)), d2 = sdBox(rot2(PI * 0.25) * c, vec2(h));
  float star = abs(min(d1, d2)), oct = abs(max(d1, d2) + 9.0);
  float tip = h * 1.4142;
  float link = min(abs(c.y) + step(abs(c.x), tip) * 1e3, abs(c.x) + step(abs(c.y), tip) * 1e3);
  float ring = abs(length(c) - 12.0);
  float d = min(min(star, link), min(oct + 0.0, ring));
  vec3 stone = vec3(0.012, 0.011, 0.012) * (0.8 + 0.4 * fbm(p * 0.006, 4));
  stone += vec3(0.02, 0.018, 0.016) * pow(abs(snoise(p * vec2(0.004, 0.011) + 3.0)), 6.0);
  float lamp = exp(-r / 380.0);
  vec3 col = stone * (0.4 + 1.6 * lamp);
  float reveal = ss(r - 50.0, r + 50.0, ease_(ss(0.05, 0.9, L / 2.0)) * 980.0 + 40.0);
  float w = (star < oct && star < link) ? 1.4 : 1.0;
  col += vec3(1.0, 0.74, 0.38) * glowLine(d, w, 0.07) * (0.12 + 0.5 * lamp) * reveal;
  col += vec3(1.3, 1.0, 0.65) * (exp(-r * r / 900.0) * 0.9 + exp(-r / 140.0) * 0.12) * ss(0.0, 0.6, L);
  return col;
}` };

// 7 — who created you, proportioned you, balanced you: compass-and-straightedge construction; a beam settling level.
P.s7 = { note: 'a compass construction completes; a balance beam settles level', glsl: ARC + /* glsl */ `
float seg(vec2 p, vec2 a, vec2 b, float pr) { return pr <= 0.0 ? 1e4 : sdSegment(p, a, mix(a, b, pr)); }
vec3 shade(vec2 p) {
  vec2 c = vec2(0.0, 420.0); vec2 q = p - c; float R = 165.0;
  vec3 col = vec3(0.006, 0.009, 0.02) * (0.85 + 0.3 * fbm(p * 0.01, 3));
  col += vec3(0.02, 0.02, 0.03) * exp(-length(q) / 400.0);
  float d = 1e4, dfaint = 1e4;
  float pa = ss(0.0, 0.14, A);
  dfaint = min(dfaint, seg(p, c + vec2(0.0, -R - 40.0), c + vec2(0.0, R + 60.0), pa));
  dfaint = min(dfaint, seg(p, c + vec2(R + 60.0, 0.0), c - vec2(R + 60.0, 0.0), pa));
  d = min(d, arcD(q, R, PI * 0.5, ease_(ss(0.08, 0.32, A)) * TAU));
  for (int k = 0; k < 6; k++) {
    float a = PI * 0.5 + float(k) * PI / 3.0; vec2 o = R * vec2(cos(a), sin(a));
    float pr = ss(0.28 + float(k) * 0.045, 0.42 + float(k) * 0.045, A);
    if (pr > 0.0) dfaint = min(dfaint, arcD(q - o, R, a + PI, pr * TAU));
  }
  for (int k = 0; k < 8; k++) { // eight-point star {8/3}
    float a0 = PI * 0.5 + float(k) * PI / 4.0, a1 = a0 + 3.0 * PI / 4.0;
    float pr = ss(0.6 + float(k) * 0.025, 0.72 + float(k) * 0.025, A);
    d = min(d, seg(q, R * vec2(cos(a0), sin(a0)), R * vec2(cos(a1), sin(a1)), pr));
  }
  d = min(d, abs(length(q) - R * 0.5) + (1.0 - ss(0.78, 0.86, A)) * 1e4);
  col += vec3(1.0, 0.76, 0.42) * glowLine(d, 1.2, 0.08) * 0.5;
  col += vec3(1.0, 0.76, 0.42) * glowLine(dfaint, 0.8, 0.04) * 0.2;
  // the balance below: tilted, swinging, then level
  vec2 pv = vec2(0.0, 175.0);
  float s = max(L - 0.45 * D, 0.0);
  float ang = L < 0.45 * D ? 0.2 : 0.2 * exp(-2.8 * s) * cos(7.0 * s);
  vec2 u = vec2(cos(ang), sin(ang)) * 250.0;
  float b = sdSegment(p, pv - u, pv + u);
  b = min(b, min(sdSegment(p, pv, pv + vec2(-26.0, -55.0)), sdSegment(p, pv, pv + vec2(26.0, -55.0))));
  for (int j = 0; j < 2; j++) {
    vec2 e = j == 0 ? pv - u : pv + u; vec2 pan = e + vec2(0.0, -55.0);
    b = min(b, min(sdSegment(p, e, pan + vec2(-34.0, 0.0)), sdSegment(p, e, pan + vec2(34.0, 0.0))));
    vec2 pq = p - pan; b = min(b, max(abs(length(pq * vec2(1.0, 2.2)) - 34.0), pq.y));
  }
  float vis = ss(0.05, 0.25, A);
  col += vec3(1.0, 0.76, 0.42) * glowLine(b, 1.1, 0.06) * 0.42 * vis;
  col += vec3(1.3, 1.05, 0.7) * exp(-length(p - pv) / 10.0) * ss(0.86, 0.98, A) * 0.8;
  return col;
}` };

// 8 — in whatever form He willed: crystals growing on a cold night, each one a different form.
P.s8 = { note: 'crystals growing, each a different form', glsl: /* glsl */ `
float flake(vec2 q, float R, float sd, float g) {
  float a = atan(q.y, q.x), r = length(q);
  a = abs(mod(a + PI / 6.0, PI / 3.0) - PI / 6.0);
  vec2 f = r * vec2(cos(a), sin(a));
  float Lg = R * g;
  float d = sdSegment(f, vec2(0.0), vec2(Lg, 0.0));
  vec2 bd = vec2(0.5, 0.866);
  float nb = 2.0 + floor(3.0 * h21(vec2(sd, 1.0)));
  for (int i = 0; i < 4; i++) {
    float fi = float(i); if (fi >= nb) break;
    float t = (0.22 + 0.7 * (fi + 0.5) / nb + 0.06 * (h21(vec2(sd, fi)) - 0.5)) * R;
    if (t < Lg) {
      float bl = min((0.15 + 0.4 * h21(vec2(sd + 3.0, fi))) * R * (1.0 - fi * 0.18), t * 0.92);
      d = min(d, sdSegment(f, vec2(t, 0.0), vec2(t, 0.0) + bd * min(bl, (Lg - t) * 0.9)));
    }
  }
  float hp = h21(vec2(sd, 9.0));
  if (hp > 0.45) { float rr = R * (0.12 + 0.2 * hp) * ss(0.0, 0.4, g); d = min(d, abs(dot(f, vec2(0.866, 0.5)) - rr * 0.866)); }
  return d;
}
vec3 shade(vec2 p) {
  vec3 col = mix(vec3(0.004, 0.008, 0.018), vec3(0.001, 0.003, 0.008), ss(-200.0, 900.0, p.y)) + stars(p, 0.25);
  col += vec3(0.02, 0.035, 0.05) * pow(abs(fbm(p * 0.008, 4)), 1.5) * ss(300.0, 900.0, length(p - vec2(0.0, 380.0)));
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    vec2 c = i == 0 ? vec2(0.0, 390.0) : i == 1 ? vec2(-275.0, 590.0) : i == 2 ? vec2(270.0, 640.0) : i == 3 ? vec2(-250.0, 200.0) : vec2(265.0, 235.0);
    float R = i == 0 ? 175.0 : 70.0 + 30.0 * h21(vec2(fi, 4.0));
    float g = ease_(ss(0.03 + 0.09 * fi, 0.55 + 0.08 * fi, A));
    vec2 q = rot2(T * 0.04 * (h21(vec2(fi, 2.0)) - 0.5) + fi) * (p - c);
    float d = flake(q, R, fi * 7.3 + 1.0, g);
    float w = i == 0 ? 1.4 : 1.0;
    col += vec3(0.75, 0.9, 1.15) * glowLine(d, w, 0.07) * (0.5 + 0.2 * sin(T * 2.0 + fi)) * ss(0.0, 0.05, g);
    col += vec3(0.6, 0.8, 1.0) * exp(-length(q) / (R * 0.25)) * 0.08 * g;
  }
  return col;
}` };

// 12 — they know what you do: rain on a dark pond at night; each drop's ring stays, kept in gold.
P.s12 = { note: 'rain on a night pond; every ring kept in gold', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  float hor = 640.0;
  vec3 col;
  if (p.y > hor) {
    col = mix(vec3(0.006, 0.008, 0.014), vec3(0.002, 0.002, 0.005), ss(0.0, 300.0, p.y - hor)) + stars(p, 0.15);
  } else {
    float k = hor - p.y, z = 500.0 / max(k, 1.0);
    vec2 w = vec2(p.x * z / 500.0, z);
    float pxw = z / 500.0;
    col = vec3(0.004, 0.006, 0.01) + vec3(0.012, 0.016, 0.026) * ss(80.0, 0.0, k);
    col += vec3(0.02, 0.025, 0.035) * pow(max(0.0, snoise(vec2(p.x * 0.004, z * 0.6))), 3.0) * ss(300.0, 0.0, k);
    float cs = 0.42; vec2 cid = floor(w / cs);
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
      vec2 id = cid + vec2(float(i), float(j));
      if (h21(id + 7.0) > 0.8) continue;
      vec2 cp = (id + 0.2 + 0.6 * hash22(id)) * cs;
      float t0 = -0.4 + D * 0.95 * h21(id + 1.0);
      float tau = L - t0; if (tau < 0.0) continue;
      float rmax = 0.08 + 0.18 * h21(id + 2.0);
      float rr = min(tau * 0.5, rmax);
      float dd = abs(length((w - cp) * vec2(1.0, 2.2)) - rr) / pxw;
      float fresh = exp(-tau * 2.5);
      float kept = ss(0.0, 0.4, tau / (rmax / 0.5));
      col += vec3(0.8, 0.85, 0.95) * glowLine(dd, 1.0, 0.05) * fresh * 0.9 * ss(10.0, 80.0, k);
      col += vec3(1.0, 0.72, 0.36) * glowLine(dd, 0.9, 0.06) * kept * 0.5 * ss(700.0, 30.0, k) * ss(10.0, 80.0, k);
    }
    col += vec3(0.3, 0.32, 0.4) * pow(max(0.0, snoise(vec2(p.x * 0.3, p.y * 0.01 + T * 18.0))), 30.0) * 0.4 * ss(0.0, 200.0, k);
  }
  return col;
}` };

// 13 — the righteous in bliss: a luminous courtyard garden, a long pool, a glowing iwan, fountains; no sun.
P.s13 = { note: 'a luminous courtyard garden with pool, iwan and fountains', glsl: /* glsl */ `
float archSD(vec2 q, float w, float spring, float top) {
  float R = (w * w + (top - spring) * (top - spring)) / (2.0 * w);
  float upper = max(length(q - vec2(w - R, spring)) - R, length(q - vec2(R - w, spring)) - R);
  float rect = max(abs(q.x) - w, -q.y);
  return q.y > spring ? upper : rect;
}
vec3 wallAt(vec2 p) {
  vec3 sky = mix(vec3(0.42, 0.36, 0.24), vec3(0.22, 0.2, 0.18), ss(760.0, 960.0, p.y));
  if (p.y > 780.0) return sky;
  vec3 wall = vec3(0.22, 0.16, 0.10) * (0.85 + 0.15 * fbm(p * 0.02, 3));
  float a0 = archSD(p - vec2(0.0, 380.0), 120.0, 200.0, 360.0);
  float inner = ss(1.0, -1.0, a0);
  vec3 glow = mix(vec3(0.95, 0.70, 0.36), vec3(0.6, 0.42, 0.2), ss(380.0, 740.0, p.y));
  wall = mix(wall, glow, inner);
  wall += vec3(0.6, 0.45, 0.25) * exp(-abs(a0) / 3.0) * 0.3;
  for (int i = 0; i < 2; i++) {
    float sx = i == 0 ? -1.0 : 1.0;
    for (int j = 0; j < 2; j++) {
      vec2 o = vec2(sx * (230.0 + float(j) * 150.0), 380.0);
      float a1 = archSD(p - o, 45.0, 110.0, 175.0);
      wall = mix(wall, vec3(0.55, 0.40, 0.2) * (0.8 - 0.2 * float(j)), ss(1.0, -1.0, a1));
    }
  }
  return wall;
}
vec3 shade(vec2 p) {
  float hor = 380.0;
  vec3 col;
  if (p.y >= hor) col = wallAt(p);
  else {
    float k = hor - p.y, z = 480.0 / max(k, 1.0); float xw = p.x * z / 480.0;
    vec3 pave = vec3(0.26, 0.2, 0.13) * (0.8 + 0.2 * fbm(vec2(xw, z) * 2.0, 2));
    float gl = min(abs(fract(xw * 1.0) - 0.5), abs(fract(z * 1.0) - 0.5));
    pave *= 0.85 + 0.15 * ss(0.0, 0.03 * z, gl);
    float pool = ss(1.02, 0.98, abs(xw) / 0.9);
    vec2 rp = vec2(p.x + 4.0 * snoise(vec2(p.x * 0.03, z * 3.0 - T * 1.5)), hor + k * 0.9);
    vec3 water = wallAt(rp) * 0.75 + vec3(0.01, 0.02, 0.02);
    col = mix(pave, water, pool);
    float bed = ss(1.4, 1.05, abs(abs(xw) - 1.25) * 2.0);
    col = mix(col, vec3(0.05, 0.09, 0.04) * (0.7 + 0.6 * fbm(vec2(xw, z) * 6.0, 3)) + vec3(0.12, 0.09, 0.04) * 0.4, bed * ss(0.85, 1.0, abs(xw)));
    col *= mix(0.65, 1.0, ss(0.0, 260.0, k)) * mix(1.0, 0.75, ss(300.0, 900.0, k));
  }
  // fountains along the pool: arcs of water drops leaning in
  for (int k = 0; k < 4; k++) for (int sd = 0; sd < 2; sd++) {
    float zk = 1.8 + 1.7 * float(k), sx = sd == 0 ? -1.0 : 1.0;
    vec2 b = vec2(sx * 0.95 * 480.0 / zk, hor - 480.0 / zk);
    float sc = 480.0 / zk;
    vec2 q = p - b; float best = 1e4;
    for (int i = 0; i < 9; i++) {
      float s = float(i) / 8.0;
      vec2 pt = vec2(-sx * s * 0.55 * sc, 0.9 * sc * 4.0 * s * (1.0 - s) * 0.6);
      best = min(best, length(q - pt));
    }
    float spark = 0.6 + 0.4 * sin(T * 9.0 + float(k) * 2.0 + p.y * 0.3);
    col += vec3(0.95, 0.9, 0.8) * exp(-best * best / (2.0 + 0.004 * sc * sc)) * 0.45 * spark;
  }
  // cypresses framing the garden
  for (int i = 0; i < 2; i++) {
    float sx = i == 0 ? -1.0 : 1.0;
    vec2 q = (p - vec2(sx * 445.0, 330.0)) / vec2(60.0, 300.0);
    float dc = length(vec2(q.x / (1.0 - 0.6 * ss(-1.0, 1.0, q.y)), q.y)) - 1.0 + 0.06 * fbm(p * 0.05, 2);
    col = mix(col, vec3(0.025, 0.04, 0.02) * (0.8 + 0.4 * fbm(p * 0.04, 2)), ss(0.02, -0.02, dc));
    col += vec3(0.5, 0.38, 0.2) * exp(-abs(dc) * 40.0) * ss(0.0, 1.0, -sx * q.x) * 0.25;
  }
  col += vec3(0.25, 0.2, 0.12) * fbm(p * 0.004 + vec2(0.0, T * 0.05), 3) * 0.15;
  return col;
}` };

// 14 — the wicked in Hell: a black abyss; far below, rivers of magma.
P.s14 = { note: 'a black abyss with rivers of magma far below', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec2 c = vec2(0.0, 330.0); vec2 q = (p - c) * (1.0 - 0.18 * ease_(A));
  vec2 fq = q / vec2(330.0, 150.0); float fr = length(fq);
  float floorM = ss(1.05, 0.95, fr + 0.08 * fbm(q * 0.01, 2));
  vec2 w = q / vec2(1.0, 0.45) * 0.006;
  float n = fbm(w + vec2(0.0, T * 0.15), 4);
  float riv = exp(-pow(abs(n) / 0.05, 2.0)) + 0.5 * exp(-pow(abs(fbm(w * 2.0 + 7.0 - vec2(T * 0.08, 0.0), 3)) / 0.04, 2.0));
  vec3 magma = heat(clamp(riv * (0.8 + 0.3 * snoise(w * 6.0 + T)), 0.0, 1.0)) * riv * 2.2;
  vec3 fl = vec3(0.01, 0.004, 0.003) + magma;
  // the walls of the chasm: strata streaks converging on the floor, lit from below
  float an = atan(q.y * 2.2, q.x), rr = length(q * vec2(1.0, 2.2));
  float strata = 0.5 + 0.5 * snoise(vec2(an * 9.0, log(rr + 1.0) * 6.0));
  float lit = exp(-(rr - 330.0) / 260.0);
  vec3 wall = vec3(0.012, 0.009, 0.008) * (0.5 + strata) + vec3(0.5, 0.12, 0.03) * lit * 0.22 * (0.4 + 0.6 * strata);
  vec3 col = mix(wall, fl, floorM);
  col += vec3(0.6, 0.15, 0.04) * exp(-abs(fr - 1.0) * 6.0) * 0.12;
  float smoke = fbm(vec2(p.x * 0.004, p.y * 0.003 - T * 0.15), 4);
  col += vec3(0.08, 0.03, 0.02) * max(smoke, 0.0) * ss(900.0, 300.0, p.y) * ss(-200.0, 300.0, p.y);
  col *= mix(0.3, 1.0, ss(-300.0, 150.0, p.y));
  return col;
}` };

// 15 — they burn in it on the Day: close flames filling the frame, heat haze.
P.s15 = { note: 'close flames filling the frame', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec2 u = p * 0.0028;
  vec2 warp = vec2(fbm(vec2(u.x * 1.5, u.y - T * 1.1), 3), fbm(vec2(u.x * 1.5 + 4.0, u.y - T * 1.3), 3));
  float n = fbm(vec2(u.x * 2.2 + warp.x * 0.8, u.y * 0.9 - T * 1.6 + warp.y * 0.4), 5);
  float hb = p.y - 60.0; float base = hb > 0.0 ? ss(900.0, 0.0, hb) : ss(-120.0, 0.0, hb);
  float tongues = 0.5 + 0.5 * sin(p.x * 0.012 + n * 4.0 + T * 0.7);
  float f = clamp(base * (0.55 + 0.9 * n) * (0.65 + 0.5 * tongues) - 0.12, 0.0, 1.0);
  f *= ss(0.0, 0.5, L + 0.5);
  vec3 col = heat(f * 0.95) * f * 2.0;
  col += vec3(0.25, 0.05, 0.01) * base * 0.5;
  float sp = pow(max(0.0, snoise(vec2(p.x * 0.05, p.y * 0.02 - T * 6.0))), 24.0);
  col += vec3(1.4, 0.7, 0.2) * sp * 1.5 * ss(-200.0, 600.0, p.y);
  return col * mix(0.15, 1.0, ss(-200.0, 60.0, p.y));
}` };

// 16 — they will not be absent from it: a closed ring of fire with no gap; sparks that leap out fall back in.
P.s16 = { note: 'a closed ring of fire; sparks fall back in', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec2 c = vec2(0.0, 380.0); vec2 q = p - c; float r = length(q), an = atan(q.y, q.x);
  float R = 250.0;
  vec3 col = vec3(0.003, 0.002, 0.003);
  float ring = ease_(ss(0.0, 0.25, A));
  float n = fbm(vec2(an * 6.0 / PI + 0.0, (r - R) * 0.012 - T * 1.8), 4);
  float out_ = max(r - R, 0.0), in_ = max(R - r, 0.0);
  float h = 70.0 * (0.6 + 0.7 * (0.5 + 0.5 * n));
  float f = exp(-out_ / h) * exp(-in_ / 22.0) * (0.6 + 0.6 * n);
  col += heat(clamp(f, 0.0, 1.0)) * f * 1.6 * ring;
  col += vec3(0.4, 0.08, 0.02) * exp(-abs(r - R) / 160.0) * 0.25 * ring;
  for (int i = 0; i < 26; i++) {
    float fi = float(i);
    float per = 0.9 + 0.8 * h21(vec2(fi, 1.0));
    float ph = mod(L + h21(vec2(fi, 2.0)) * per, per) / per;
    float a = h21(vec2(fi, 3.0)) * TAU + floor((L + h21(vec2(fi, 2.0)) * per) / per) * 1.7;
    float dr = 4.0 * ph * (1.0 - ph) * (40.0 + 90.0 * h21(vec2(fi, 4.0)));
    float at = a + (ph - 0.5) * 0.12;
    vec2 sp = vec2(cos(at), sin(at)) * (R + 10.0 + dr);
    float d = length(q - sp);
    col += vec3(1.5, 0.8, 0.3) * exp(-d * d / 6.0) * 1.4 * ring;
  }
  return col;
}` };

// 17 — what will make you know the Day: the view pulls back through layer after layer, earth to the stars.
P.s17 = { note: 'pulling back: earth, orbits, the starfield', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec2 c = vec2(0.0, 360.0); vec2 q = p - c;
  float z = exp(3.4 * ease_(ss(0.0, 1.0, A)));
  vec2 wq = q * z; float r = length(wq);
  vec3 col = vec3(0.002, 0.002, 0.005) + stars(p * (1.0 + 0.15 * A), 0.2 + 0.6 * A);
  col += stars(p * 1.7 + 30.0, 0.35 * ss(0.4, 1.0, A));
  float Re = 300.0;
  float pr = r / Re;
  if (pr < 1.0) {
    vec3 n = vec3(wq / Re, sqrt(1.0 - pr * pr));
    float dif = max(0.0, dot(n, normalize(vec3(0.7, 0.4, 0.6))));
    vec2 sph = vec2(atan(n.x, n.z) + T * 0.05, asin(n.y));
    float land = ss(0.05, 0.12, fbm(sph * 2.2, 4));
    vec3 sfc = mix(vec3(0.02, 0.05, 0.12), vec3(0.08, 0.075, 0.05), land);
    sfc += vec3(0.25) * ss(0.2, 0.5, fbm(sph * 3.0 + vec2(T * 0.02, 0.0), 4)) * 0.6;
    col = sfc * (0.04 + 1.2 * dif);
  }
  col += vec3(0.25, 0.45, 0.9) * exp(-abs(r - Re) / (8.0 * z)) * 0.35 * (pr > 1.0 ? 1.0 : 0.5);
  for (int i = 0; i < 4; i++) {
    float Rk = Re * (2.6 * pow(3.0, float(i)));
    float d = abs(r - Rk) / z;
    col += vec3(0.8, 0.75, 0.65) * glowLine(d, 0.8, 0.05) * 0.22;
    float an = T * (0.4 / (1.0 + float(i))) + float(i) * 2.1;
    vec2 bp = vec2(cos(an), sin(an)) * Rk / z;
    col += vec3(1.0, 0.9, 0.7) * exp(-dot(q - bp, q - bp) / 8.0) * 0.9;
  }
  return col;
}` };

// 18 — asked again: an immense closed gate in a stone wall at night, a sliver of light beneath it.
P.s18 = { note: 'an immense closed gate, a sliver of light beneath', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  float gy = 60.0;
  vec2 p0 = p; p = vec2(0.0, 300.0) + (p - vec2(0.0, 300.0)) * (1.0 - 0.1 * ease_(A));
  vec3 col;
  float w = 250.0, spring = 600.0, top = 860.0;
  float Rr = (w * w + (top - spring) * (top - spring)) / (2.0 * w);
  vec2 q = p - vec2(0.0, gy);
  float arch = q.y > spring - gy ? max(length(p - vec2(w - Rr, spring)) - Rr, length(p - vec2(Rr - w, spring)) - Rr) : abs(p.x) - w;
  arch = max(arch, gy - p.y);
  if (p.y > gy) {
    vec2 b = vec2(floor(p.x / 90.0 + (mod(floor(p.y / 45.0), 2.0) * 0.5)), floor(p.y / 45.0));
    vec2 bf = vec2(fract(p.x / 90.0 + mod(floor(p.y / 45.0), 2.0) * 0.5), fract(p.y / 45.0));
    float mortar = min(min(bf.x, 1.0 - bf.x) * 90.0, min(bf.y, 1.0 - bf.y) * 45.0);
    col = vec3(0.026, 0.025, 0.03) * (0.7 + 0.5 * h21(b)) * (0.85 + 0.3 * fbm(p * 0.03, 2)) * ss(0.0, 3.0, mortar);
    col *= 0.6 + 0.4 * ss(960.0, 300.0, p.y);
    if (arch < 0.0) {
      float plank = abs(fract(p.x / 62.0) - 0.5);
      vec3 door = vec3(0.016, 0.012, 0.01) * (0.8 + 0.4 * fbm(vec2(p.x * 0.02, p.y * 0.002), 3)) * (0.75 + 0.25 * ss(0.0, 0.06, plank));
      vec2 st = vec2(fract(p.x / 62.0 + 0.5) - 0.5, fract(p.y / 70.0) - 0.5) * vec2(62.0, 70.0);
      door += vec3(0.06, 0.05, 0.04) * exp(-dot(st, st) / 10.0) * 0.6;
      door = mix(door, vec3(0.002), ss(3.0, 1.0, abs(p.x)));
      for (int i = 0; i < 3; i++) { float by = 160.0 + float(i) * 190.0; door += vec3(0.035, 0.03, 0.025) * ss(9.0, 6.0, abs(p.y - by)); }
      col = door;
    }
    col += vec3(0.07, 0.065, 0.06) * exp(-abs(arch) / 2.0) * 0.5;
  } else {
    float k = gy - p.y, z = 400.0 / max(k, 1.0);
    col = vec3(0.012, 0.012, 0.014) * (0.8 + 0.3 * fbm(vec2(p.x * z * 0.01, z * 2.0), 2));
    float spill = exp(-k / 70.0) * exp(-max(abs(p.x) - w - k * 0.5, 0.0) / 30.0) * ss(w + k * 0.6 + 20.0, 0.0, abs(p.x));
    col += vec3(1.0, 0.82, 0.55) * spill * 0.4;
  }
  float sl = ss(w + 1.0, w - 1.0, abs(p.x)) * exp(-pow((p.y - gy) / 2.2, 2.0));
  col += vec3(1.6, 1.35, 0.95) * sl * (0.7 + 0.3 * ss(0.0, 1.0, A));
  col += vec3(1.0, 0.82, 0.55) * exp(-abs(p.y - gy) / 12.0) * ss(w + 40.0, w - 40.0, abs(p.x)) * 0.12;
  float mote = pow(max(0.0, snoise(p0 * 0.05 + vec2(T * 0.3, -T * 0.6))), 18.0);
  col += vec3(1.2, 1.0, 0.7) * mote * exp(-abs(p.y - gy) / 140.0) * ss(w + 60.0, w - 60.0, abs(p.x)) * 3.0;
  return col;
}` };

// 19 — no soul can do anything for another; the command is Allah's: points of light, each in its own cell; then stillness.
P.s19 = { note: 'lights each held in its own cell; then all motion stills', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec2 c = vec2(0.0, 380.0); vec2 q = p - c;
  float cs = 105.0;
  vec3 col = vec3(0.002, 0.002, 0.005);
  float ts = 0.5 * D, te = L < ts ? L : ts + (1.0 - exp(-(L - ts) * 2.5)) / 2.5;
  float amp = 1.0 - ease_(ss(0.45, 0.75, A));
  vec2 id = floor(q / cs + 0.5), f = q - id * cs;
  float inArea = ss(3.4, 3.0, length(id * vec2(1.0, 1.25)));
  float wall = min(cs * 0.5 - abs(f.x), cs * 0.5 - abs(f.y));
  col += vec3(0.5, 0.55, 0.7) * glowLine(wall, 0.7, 0.05) * 0.12 * inArea;
  vec2 o = vec2(snoise(vec2(id.x * 3.1, te * 0.9 + id.y)), snoise(vec2(id.y * 2.7 + 9.0, te * 0.9 + id.x))) * cs * 0.3 * amp;
  vec2 d = f - o;
  float lit = 0.7 + 0.3 * h21(id);
  float g = exp(-dot(d, d) / 18.0) * 1.6 + exp(-length(d) / 16.0) * 0.18;
  float cut = ss(0.0, 4.0, wall);
  col += mix(vec3(1.0, 0.78, 0.45), vec3(1.15, 1.05, 0.9), 1.0 - amp) * g * lit * cut * inArea;
  float calm = ss(0.7, 1.0, A);
  col += vec3(0.9, 0.8, 0.6) * 0.05 * calm * exp(-length(q) / 600.0);
  return col;
}` };

// OUTRO — a thin crescent low over a calm night sea, its light laid across the water.
P.outro = { note: 'a thin crescent over a calm night sea', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  float hor = 230.0;
  vec2 mc = vec2(0.0, 480.0);
  vec3 col;
  if (p.y > hor) {
    col = mix(vec3(0.012, 0.014, 0.026), vec3(0.002, 0.003, 0.008), ss(0.0, 700.0, p.y - hor)) + stars(p, 0.4);
    float d0 = length(p - mc) - 58.0, d1 = length(p - mc - vec2(22.0, 10.0)) - 54.0;
    float cres = ss(1.0, -1.0, max(d0, -d1));
    col = mix(col, vec3(1.3, 1.15, 0.85), cres);
    col += vec3(0.9, 0.8, 0.6) * exp(-max(d0, 0.0) / 60.0) * 0.06;
  } else {
    float k = hor - p.y, z = 400.0 / max(k, 1.0);
    col = vec3(0.003, 0.004, 0.008) + vec3(0.01, 0.012, 0.02) * exp(-k / 120.0);
    float wv = snoise(vec2(p.x * 0.006 * z, z * 3.0 - T * 0.8)) * 0.5 + 0.5;
    float path = exp(-pow(p.x / (30.0 + k * 0.35), 2.0));
    col += vec3(1.0, 0.85, 0.6) * pow(wv, 6.0) * path * 0.7 * ss(0.0, 30.0, k);
  }
  return col;
}` };

Object.assign(P, PI2);
export const PI = P;

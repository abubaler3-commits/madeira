// al-Infitar, second pass: the verses whose first pictures did not carry their meaning, redrawn full-frame
// with a clear change over the verse. Same contract as plates.ts. No figures.
import type { Plate } from './plates';

export const PI2: Record<string, Plate> = {};
const P = PI2;

// cell-edge voronoi: x = distance to the nearest edge (cell units), yz = cell id
const VORO = /* glsl */ `
vec3 voro(vec2 x) {
  vec2 n = floor(x), f = fract(x), mg = vec2(0.0), mr = vec2(0.0); float md = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j)); vec2 r = g + hash22(n + g) - f; float d = dot(r, r);
    if (d < md) { md = d; mr = r; mg = g; }
  }
  md = 8.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 g = mg + vec2(float(i), float(j)); vec2 r = g + hash22(n + g) - f;
    if (dot(mr - r, mr - r) > 0.00001) md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
  }
  return vec3(md, n + mg);
}`;

// 1 — إذا السماء انفطرت (انشقت): one great rift tears across the night sky from one side to the other and opens;
// the two halves of the sky, stars and all, pull apart; hairline cracks branch from it; light stands in the gap.
P.s1 = { note: 'a great rift tears across the night sky and opens', glsl: VORO + /* glsl */ `
float cy(float x) { return 470.0 + 0.30 * x + 80.0 * fbm(vec2(x * 0.003, 1.3), 3) + 16.0 * fbm(vec2(x * 0.02, 4.1), 2); }
vec3 shade(vec2 p) {
  float front = mix(-700.0, 700.0, ease_(ss(0.02, 0.5, A)));
  float m = ss(front + 40.0, front - 40.0, p.x);
  float dy = (p.y - cy(p.x)) * 0.95, ad = abs(dy), side = dy > 0.0 ? 1.0 : -1.0;
  float open = m * (1.5 + 70.0 * ease_(ss(0.35, 1.0, A))) * (0.55 + 0.45 * (0.5 + 0.5 * snoise(vec2(p.x * 0.005, 7.0))));
  vec2 sp = p - vec2(0.0, side * open * 1.1);
  vec3 col = mix(vec3(0.006, 0.008, 0.02), vec3(0.001, 0.002, 0.006), ss(-900.0, 900.0, p.y));
  vec2 mm = rot2(-0.4) * sp;
  float band = exp(-pow((mm.y - 300.0) / 260.0, 2.0)) * (0.45 + 0.55 * fbm(mm * 0.004, 5));
  col += vec3(0.045, 0.045, 0.065) * band + vec3(0.03, 0.02, 0.012) * band * band;
  col += stars(sp, 0.95);
  // branching hairline cracks, only near the rift
  vec3 v = voro(sp / 140.0); float edge = v.x * 140.0;
  float near = exp(-ad / 170.0) * m * ss(0.25, 0.7, A);
  col += vec3(1.0, 0.75, 0.45) * exp(-edge * edge / 2.0) * near * 0.55;
  // the gap itself
  float inside = ss(open + 1.5, open - 1.5, ad);
  float depth = ad / max(open, 1.0);
  vec3 lt = mix(vec3(1.6, 1.45, 1.2), vec3(1.0, 0.62, 0.3), depth * depth);
  lt *= 0.85 + 0.3 * fbm(vec2(p.x * 0.01, dy * 0.02 - T * 0.5), 3);
  col = mix(col, lt, inside);
  float e = max(ad - open, 0.0);
  col += vec3(1.0, 0.66, 0.32) * (exp(-e / 5.0) * 0.7 + exp(-e / 110.0) * 0.12) * m * (1.0 - inside);
  float hd = exp(-length(p - vec2(front, cy(front))) / 28.0) * (1.0 - ss(0.45, 0.55, A));
  col += vec3(1.5, 1.25, 0.9) * hd;
  return col;
}` };

// 2 — وإذا الكواكب انتثرت (تساقطت): constellations hold their shapes, then every star comes loose and falls.
P.s2 = { note: 'constellations come loose; the stars fall with long trails', glsl: /* glsl */ `
vec2 st0(float fi) {
  float g = floor(fi / 5.0);
  vec2 gc = vec2((h21(vec2(g, 1.0)) - 0.5) * 760.0, 230.0 + h21(vec2(g, 2.0)) * 640.0);
  return gc + (hash22(vec2(fi, 3.0)) - 0.5) * vec2(320.0, 260.0);
}
float stT(float fi) { return D * (0.1 + 0.55 * h21(vec2(fi, 4.0))); }
vec2 stAt(float fi, float tau) {
  float gr = 650.0 + 800.0 * h21(vec2(fi, 5.0)), vx = (h21(vec2(fi, 6.0)) - 0.5) * 140.0;
  tau = max(tau, 0.0);
  return st0(fi) + vec2(vx * tau, -0.5 * gr * tau * tau);
}
vec3 shade(vec2 p) {
  vec3 col = mix(vec3(0.004, 0.005, 0.014), vec3(0.001, 0.001, 0.005), ss(-900.0, 900.0, p.y));
  col += stars(p + vec2(0.0, 60.0 * A * A), 0.4);
  for (int i = 0; i < 40; i++) {
    float fi = float(i), t0 = stT(fi), tau = L - t0;
    vec2 pos = stAt(fi, tau);
    float br = 0.35 + 1.3 * pow(h21(vec2(fi, 7.0)), 2.0);
    vec3 tint = mix(vec3(0.75, 0.85, 1.1), vec3(1.15, 0.9, 0.6), h21(vec2(fi, 8.0)));
    float d = length(p - pos);
    col += tint * (exp(-d * d / (3.0 + 7.0 * br)) * br * 1.7 + exp(-d / 14.0) * 0.07 * br);
    if (tau > 0.0) {
      vec2 pb = stAt(fi, tau - 0.4);
      float ds = sdSegment(p, pb, pos);
      float al = clamp(dot(p - pb, pos - pb) / max(dot(pos - pb, pos - pb), 1.0), 0.0, 1.0);
      col += tint * exp(-ds * ds / 2.5) * al * al * br * 0.9;
    }
    if (mod(fi, 5.0) < 3.5) {
      float fj = fi + 1.0, tj = stT(fj);
      float keep = (1.0 - ss(t0, t0 + 0.15, L)) * (1.0 - ss(tj, tj + 0.15, L));
      if (keep > 0.0) col += vec3(0.6, 0.7, 0.95) * glowLine(sdSegment(p, pos, stAt(fj, L - tj)), 0.8, 0.03) * 0.22 * keep;
    }
  }
  return col;
}` };

// 3 — وإذا البحار فجرت (فجر الله بعضها في بعض / اختلط عذبها بمالحها): from high above, a sweet sea and a salt sea
// held apart by a strip of land; the land breaches and the waters pour into one another in plumes.
P.s3 = { note: 'an isthmus between a green and a blue sea breaches; plumes mix', glsl: /* glsl */ `
float shoreY(float x) { return 0.62 * x + 330.0 + 80.0 * fbm(vec2(x * 0.003, 1.0), 3); }
vec3 shade(vec2 p) {
  float d = (p.y - shoreY(p.x)) * 0.85;
  float gN = 0.5 + 0.5 * fbm(vec2(p.x * 0.0045, 5.0), 3);
  float thr = mix(1.1, 0.45, ease_(ss(0.08, 0.6, A)));
  float gap = ss(thr - 0.03, thr + 0.03, gN);
  float near = ss(thr - 0.18, thr + 0.04, gN);
  float landW = 58.0 * (1.0 - gap) + 6.0 * fbm(p * 0.02, 2);
  float land = ss(landW + 1.5, landW - 1.5, abs(d));
  float amp = ease_(ss(0.15, 1.0, A)) * near * exp(-abs(d) / (140.0 + 320.0 * A));
  float dw = d + amp * (320.0 * fbm(vec2(p.x * 0.006, d * 0.006) + vec2(0.0, -T * 0.35), 4) - 60.0 * sign(d));
  vec3 fresh = vec3(0.035, 0.10, 0.085), salt = vec3(0.01, 0.032, 0.08);
  float side = ss(-25.0, 25.0, dw);
  vec3 sea = mix(fresh, salt, side);
  sea *= 0.85 + 0.3 * fbm(p * 0.004 + vec2(T * 0.05, 0.0), 3);
  sea += vec3(0.05, 0.08, 0.07) * exp(-abs(dw) / 18.0) * amp * 0.9;
  sea += vec3(0.08, 0.10, 0.10) * ss(0.25, 0.6, fbm(rot2(0.6) * p * vec2(0.006, 0.02) + vec2(T * 0.3, 0.0), 3)) * 0.35;
  float foam = gap * exp(-abs(d) / 45.0) * ss(-0.15, 0.45, fbm(vec2(p.x * 0.03, d * 0.03 - T * 2.0), 3));
  sea += vec3(0.30, 0.32, 0.32) * foam;
  vec3 ground = vec3(0.21, 0.17, 0.11) * (0.75 + 0.35 * fbm(p * 0.012, 4));
  ground = mix(ground, vec3(0.06, 0.09, 0.04), ss(0.1, 0.4, fbm(p * 0.02 + 4.0, 3)) * 0.7);
  float shore = exp(-abs(abs(d) - landW) / 5.0) * (1.0 - land);
  vec3 col = mix(sea, ground, land) + vec3(0.12, 0.13, 0.12) * shore * 0.5;
  float cl = ss(0.15, 0.6, fbm(p * 0.0022 + vec2(T * 0.04, 0.0), 5));
  float sh = ss(0.15, 0.6, fbm((p + vec2(40.0, 60.0)) * 0.0022 + vec2(T * 0.04, 0.0), 5));
  col *= 1.0 - 0.35 * sh;
  col = mix(col, vec3(0.30, 0.31, 0.33), cl * 0.35);
  col *= mix(0.45, 1.0, ss(-350.0, 200.0, p.y));
  return col;
}` };

// 4 — وإذا القبور بعثرت (بُحثت / تُحرَّك فيخرج من فيها): the earth seen in section under a night sky; its layers
// buckle, rise and are turned over, the surface bursts and clods and dust are thrown up against the stars.
// No graves, no bodies: only the earth giving up what is in it.
P.s4 = { note: 'the earth in section: strata buckle and overturn, clods thrown against the stars', glsl: /* glsl */ `
float disp(vec2 p) {
  float a = ease_(ss(0.0, 0.75, A));
  return a * (150.0 * fbm(vec2(p.x * 0.0035, p.y * 0.003 - T * 0.25), 4) + 55.0 * sin(p.x * 0.011 + T * 1.6) * ss(-500.0, 450.0, p.y));
}
vec3 shade(vec2 p) {
  float hor = 430.0;
  float ys = hor + 0.8 * disp(vec2(p.x, hor));
  vec3 col;
  if (p.y > ys) {
    float k = p.y - hor;
    col = mix(vec3(0.018, 0.02, 0.034), vec3(0.002, 0.003, 0.009), ss(0.0, 450.0, k)) + stars(p, 0.55);
  } else {
    vec2 w = p + vec2(0.0, disp(p));
    float a = ease_(ss(0.3, 1.0, A));
    w += a * 45.0 * vec2(fbm(p * 0.006 + T * 0.2, 3), fbm(p * 0.006 + 7.0 - T * 0.2, 3)) * ss(-300.0, 400.0, p.y);
    float band = w.y / 46.0, id = floor(band), fb = fract(band);
    vec3 c1 = mix(vec3(0.05, 0.034, 0.022), vec3(0.11, 0.085, 0.055), h21(vec2(id, 1.0)));
    c1 = mix(c1, vec3(0.07, 0.065, 0.06), step(0.8, h21(vec2(id, 2.0))) * 0.7);
    col = c1 * (0.75 + 0.4 * fbm(w * vec2(0.02, 0.06), 3));
    col *= 0.8 + 0.25 * ss(0.0, 0.08, fb) * ss(1.0, 0.92, fb);
    col += vec3(0.05, 0.05, 0.06) * exp(-(ys - p.y) / 40.0);
    col *= mix(0.35, 1.0, ss(-500.0, 300.0, p.y));
  }
  col += vec3(0.15, 0.15, 0.17) * exp(-abs(p.y - ys) / 2.0) * 0.5;
  for (int i = 0; i < 6; i++) { // dust bursts from the surface
    float fi = float(i), t0 = D * (0.15 + 0.11 * fi); float tau = L - t0; if (tau < 0.0) continue;
    float bx = (h21(vec2(fi, 1.0)) - 0.5) * 900.0; vec2 b = vec2(bx, hor + 0.8 * disp(vec2(bx, hor)));
    vec2 q = (p - b) / vec2(60.0 + 110.0 * tau, 80.0 + 300.0 * tau) - vec2(0.0, 0.55);
    float dn = ss(1.0, 0.1, length(q)) * (0.45 + 0.6 * fbm(p * 0.01 - vec2(0.0, T * 0.7), 4)) * exp(-tau * 0.6);
    col = mix(col, vec3(0.13, 0.125, 0.12), clamp(dn, 0.0, 1.0) * 0.8 * step(ys - 30.0, p.y));
  }
  for (int j = -1; j <= 1; j++) for (int m = 0; m < 3; m++) { // clods thrown against the sky
    float cj = floor(p.x / 55.0) + float(j); vec2 id = vec2(cj, float(m));
    float t0 = D * (0.18 + 0.7 * h21(id + 1.0)); float tau = L - t0; if (tau < 0.0) continue;
    float x0 = (cj + 0.5) * 55.0 + 25.0 * (h21(id + 4.0) - 0.5);
    float y0 = hor + 0.8 * disp(vec2(x0, hor));
    float v = 260.0 + 420.0 * h21(id + 3.0), gr = 900.0;
    if (tau > 2.0 * v / gr) continue;
    vec2 cp = vec2(x0 + 60.0 * tau * (h21(id + 5.0) - 0.5), y0 + v * tau - 0.5 * gr * tau * tau);
    vec2 dq = rot2(tau * 4.0 * (h21(id + 8.0) - 0.5)) * (p - cp);
    float rad = 4.0 + 10.0 * h21(id + 6.0);
    float dd = length(dq * vec2(1.0, 1.0 + 0.5 * h21(id + 9.0))) + 2.0 * snoise(dq * 0.3 + id);
    col = mix(col, vec3(0.012, 0.01, 0.009), ss(rad + 0.8, rad - 0.8, dd));
    col += vec3(0.16, 0.16, 0.18) * ss(rad + 0.8, rad - 0.8, dd) * ss(rad * 0.4, rad, length(dq + vec2(-0.5, -0.6) * rad * 0.6)) * 0.5;
  }
  return col;
}` };

// 5 — علمت نفس ما قدمت وأخرت: a trail of footprints across night sand, ahead to the horizon and behind to the
// near ground; one by one, ahead and behind at once, every print lights up: nothing is left unknown.
P.s5 = { note: 'footprints across night sand light up, ahead and behind at once', glsl: /* glsl */ `
float xc(float z) { return 0.55 * sin(z * 0.42 + 0.6) - 0.2; }
vec3 shade(vec2 p) {
  float hor = 560.0;
  vec3 col;
  if (p.y > hor) {
    float k = p.y - hor;
    col = mix(vec3(0.018, 0.022, 0.04), vec3(0.002, 0.003, 0.008), ss(0.0, 380.0, k)) + stars(p, 0.5);
    float dune = 26.0 * fbm(vec2(p.x * 0.004, 3.0), 3) + 12.0;
    if (k < dune) col = vec3(0.012, 0.014, 0.022);
  } else {
    float k = max(hor - p.y, 1.0), z = 520.0 / k, wx = p.x * z / 520.0;
    float rip = sin(z * 14.0 + wx * 4.0 + 3.0 * fbm(vec2(wx, z) * 0.8, 2));
    col = vec3(0.065, 0.07, 0.095) * (0.85 + 0.12 * rip) * (0.8 + 0.3 * fbm(vec2(wx, z) * 2.0, 2));
    col = mix(col, vec3(0.025, 0.028, 0.045), 1.0 - exp(-z * 0.08));
    float nn = floor((z - 0.9) / 0.4 + 0.5);
    for (int j = -1; j <= 1; j++) {
      float n = nn + float(j); if (n < 0.0 || n > 30.0) continue;
      float zn = 0.9 + n * 0.4, sd = mod(n, 2.0) < 0.5 ? -1.0 : 1.0;
      float sl = 0.55 * 0.42 * cos(zn * 0.42 + 0.6);
      vec2 c = vec2(xc(zn) + sd * 0.12, zn);
      vec2 q = vec2(wx, z) - c; q = rot2(atan(sl)) * q;
      float dh = length((q - vec2(0.0, -0.08)) / vec2(0.05, 0.055)) - 1.0;
      float dt = length((q - vec2(0.008 * sd, 0.05)) / vec2(0.062, 0.085)) - 1.0;
      float dd = min(dh, dt);
      float ins = ss(0.08, -0.08, dd);
      col = mix(col, col * 0.35, ins);
      col += vec3(0.08, 0.085, 0.1) * exp(-abs(dd) * 12.0) * ss(0.0, 0.05, q.x * sd + 0.02) * 0.6;
      float lt = D * (0.12 + abs(n - 7.0) * 0.045);
      float on = ss(lt, lt + 0.35, L);
      col += vec3(1.0, 0.74, 0.38) * ins * on * (0.55 + 0.2 * sin(T * 3.0 + n)) * exp(-z * 0.03);
      col += vec3(1.0, 0.74, 0.38) * exp(-max(dd, 0.0) * 4.0) * on * 0.12 * exp(-z * 0.05);
    }
  }
  return col;
}` };

// 6 — ما غرك بربك الكريم: a noon mirage. A broad shining lake mirrors the far hills, then thins to bare sand.
P.s6 = { note: 'a broad noon mirage lake that thins away to bare sand', glsl: /* glsl */ `
float hills(float x) { return max(0.0, 60.0 * fbm(vec2(x * 0.0035, 2.0), 3) + 14.0); }
vec3 sky(float y) { return mix(vec3(0.36, 0.36, 0.34), vec3(0.07, 0.13, 0.29), ss(0.0, 700.0, y)); }
vec3 shade(vec2 p) {
  float hor = 420.0;
  float sh = 3.5 * snoise(vec2(p.x * 0.015, p.y * 0.06 - T * 5.0)) * ss(260.0, 0.0, abs(p.y - hor));
  vec2 q = p + vec2(sh, 0.0);
  vec3 col;
  if (q.y > hor) {
    col = sky(q.y - hor);
    if (q.y - hor < hills(q.x)) col = mix(vec3(0.13, 0.14, 0.18), sky(0.0), 0.35);
  } else {
    float k = hor - q.y, z = 500.0 / max(k, 1.0);
    vec3 sand = vec3(0.33, 0.24, 0.14) * (0.86 + 0.12 * sin(q.x * z * 0.02 + z * 4.0 + fbm(vec2(q.x * z * 0.004, z), 2) * 3.0));
    sand *= mix(0.7, 1.0, ss(0.0, 90.0, k));
    float lakeH = 240.0 * (1.0 - ease_(ss(0.45, 1.0, A))) + 2.0;
    float edge = lakeH * (0.75 + 0.45 * fbm(vec2(q.x * 0.005, T * 0.2), 3));
    float lake = ss(edge + 8.0, edge - 8.0, k);
    float my = k + 7.0 * snoise(vec2(q.x * 0.02, k * 0.12 - T * 3.0));
    vec3 refl = sky(my);
    if (my < hills(q.x)) refl = mix(vec3(0.13, 0.14, 0.18), sky(0.0), 0.35);
    refl *= 0.92 + 0.14 * snoise(vec2(q.x * 0.05, k * 0.4 - T * 6.0));
    col = mix(sand, refl, lake);
    col += vec3(0.2, 0.2, 0.2) * exp(-abs(k - edge) / 4.0) * lake * 0.3;
  }
  return col;
}` };

// 9 — كلا بل تكذبون بالدين: a clear sign stands in the night sky, a ring of light; dark clouds roll in from both
// sides and cover it until only a glow is left behind them.
P.s9 = { note: 'a ring of light in the night sky; clouds roll in and cover it', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec2 c = vec2(0.0, 470.0); vec2 q = p - c; float r = length(q), an = atan(q.y, q.x);
  vec3 col = mix(vec3(0.004, 0.005, 0.012), vec3(0.001, 0.001, 0.004), ss(-800.0, 900.0, p.y)) + stars(p, 0.45);
  float R = 190.0;
  float rays = pow(0.5 + 0.5 * sin(an * 24.0), 12.0) * ss(R + 10.0, R + 30.0, r) * exp(-(r - R) / 160.0);
  col += vec3(1.0, 0.78, 0.45) * (glowLine(r - R, 2.2, 0.2) * 0.9 + rays * 0.25 + exp(-r / 260.0) * 0.08);
  col += vec3(1.0, 0.78, 0.45) * glowLine(r - R * 0.82, 0.9, 0.05) * 0.3;
  float adv = ease_(ss(0.05, 0.9, A));
  float cn = fbm(p * vec2(0.0024, 0.0042) + vec2(T * 0.04, 0.0), 5);
  float xl = -760.0 + 800.0 * adv, xr = 760.0 - 800.0 * adv;
  float el = (xl - p.x) + 220.0 * cn, er = (p.x - xr) + 220.0 * fbm(p * vec2(0.0024, 0.0042) + vec2(9.0 - T * 0.04, 3.0), 5);
  float e = max(el, er);
  float cover = ss(-30.0, 60.0, e);
  vec3 cloud = vec3(0.012, 0.012, 0.016) * (0.7 + 0.6 * fbm(p * 0.008, 3));
  float glow = exp(-r / 320.0);
  cloud += vec3(1.0, 0.76, 0.42) * exp(-max(e, 0.0) / 45.0) * glow * 0.35;
  cloud += vec3(1.0, 0.76, 0.42) * glow * 0.03;
  col = mix(col, cloud, cover);
  return col;
}` };

// 10 — وإن عليكم لحافظين: a small town asleep under the night; over it, a dome of fine light is drawn from the
// ground up until it closes overhead. Only the watching is shown, never the watchers.
P.s10 = { note: 'a sleeping town; a dome of light lines is drawn over it', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 col = mix(vec3(0.012, 0.016, 0.034), vec3(0.002, 0.003, 0.009), ss(0.0, 900.0, p.y)) + stars(p, 0.45);
  float y0 = 80.0;
  // town: two rows of flat-roofed houses, some domes, one minaret
  for (int row = 1; row >= 0; row--) {
    float fr = float(row), cw = row == 1 ? 46.0 : 72.0, yb = y0 + fr * 70.0;
    float ci = floor(p.x / cw + fr * 0.37), fx = fract(p.x / cw + fr * 0.37);
    float h = (row == 1 ? 40.0 : 60.0) + (row == 1 ? 80.0 : 120.0) * h21(vec2(ci, fr + 1.0));
    float top = yb + h;
    bool dome = h21(vec2(ci, fr + 5.0)) > 0.78;
    float dd = length(vec2((fx - 0.5) * cw, p.y - top)) - cw * 0.34;
    bool inb = (p.y < top && p.y > yb - 40.0 && fx > 0.03 && fx < 0.97) || (dome && dd < 0.0 && p.y >= top);
    if (abs(p.x - 210.0) < 9.0 && p.y < yb + 300.0 && row == 0) inb = true;
    if (abs(p.x - 210.0) < 16.0 && abs(p.y - (yb + 300.0)) < 8.0 && row == 0) inb = true;
    if (inb) {
      vec3 wall = row == 1 ? vec3(0.010, 0.012, 0.022) : vec3(0.016, 0.018, 0.03);
      wall *= 0.8 + 0.3 * fbm(p * 0.03, 2);
      wall += vec3(0.03, 0.035, 0.05) * ss(4.0, 0.0, top - p.y);
      vec2 wc = vec2(floor(p.x / 16.0), floor((p.y - yb) / 24.0));
      vec2 wf = vec2(fract(p.x / 16.0), fract((p.y - yb) / 24.0));
      float win = step(0.32, wf.x) * step(wf.x, 0.68) * step(0.3, wf.y) * step(wf.y, 0.72) * step(0.62, h21(wc + fr * 7.0)) * step(p.y, top - 10.0);
      wall = mix(wall, vec3(0.95, 0.62, 0.28) * (0.55 + 0.15 * sin(T * 2.0 + h21(wc) * 20.0)) * (row == 1 ? 0.6 : 1.0), win);
      col = wall;
    }
  }
  col += vec3(0.5, 0.33, 0.15) * 0.03 * exp(-abs(p.y - 160.0) / 120.0);
  // the dome of light over the town
  vec2 q = p - vec2(0.0, y0); float R = 560.0;
  float grow = R * 1.05 * ease_(ss(0.02, 0.75, A));
  float d = 1e4;
  if (q.y > 0.0 && q.y < R) {
    float sx = sqrt(max(R * R - q.y * q.y, 1.0));
    for (int k = -5; k <= 5; k++) {
      float s = sin(float(k) * PI / 12.0), xo = s * sx;
      float slope = s * q.y / sx;
      d = min(d, abs(q.x - xo) / sqrt(1.0 + slope * slope));
    }
    float dp = 1e4;
    for (int k = 1; k <= 5; k++) { float yk = R * sin(float(k) * PI / 12.0); if (abs(q.x) < sqrt(R * R - yk * yk)) dp = min(dp, abs(q.y - yk)); }
    d = min(d, dp + (1.0 - ss(0.4, 0.85, A)) * 1e4);
  }
  d = min(d, abs(length(q) - R) + step(q.y, 0.0) * 1e4);
  float vis = ss(grow + 10.0, grow - 10.0, q.y);
  col += vec3(0.95, 0.85, 0.65) * glowLine(d, 1.1, 0.08) * 0.32 * vis;
  col += vec3(0.04, 0.05, 0.08) * ss(R, R - 2.0, length(q)) * step(0.0, q.y) * ss(0.6, 1.0, A);
  return col;
}` };

// 11 — كراماً كاتبين: an open book under lamplight; line after line of script-like ink fills the right page,
// then the left. No hand, no legible words.
P.s11 = { note: 'an open book filling with line after line of script-like ink', glsl: /* glsl */ `
float script(float x, float y, float idx) {
  float base = 2.0 * max(0.0, sin(x * 0.55 + idx * 2.0)) * step(0.6, h21(vec2(floor(x / 6.0), idx)));
  float word = step(-0.3, snoise(vec2(x * 0.05, idx * 3.1)));
  float ink = ss(1.6, 0.6, abs(y - base)) * word;
  float cx = floor(x / 8.0); vec2 cid = vec2(cx, idx);
  float xc = (cx + 0.5) * 8.0;
  if (h21(cid) > 0.8) ink = max(ink, ss(1.4, 0.5, abs(x - xc)) * step(0.0, y) * step(y, 15.0 + 5.0 * h21(cid + 3.0)) * word);
  float hd = h21(cid + 7.0);
  if (hd > 0.72) { float dy = hd > 0.86 ? 10.0 : -7.0; ink = max(ink, ss(2.2, 1.2, length(vec2(x - xc, y - dy))) * word); }
  return ink;
}
vec3 shade(vec2 p) {
  vec2 c = vec2(0.0, 400.0); vec2 q = (p - c) / 1.15;
  float lamp = exp(-length(p - vec2(-260.0, 760.0)) / 900.0);
  vec3 col = vec3(0.04, 0.022, 0.012) * (0.7 + 0.4 * fbm(vec2(p.x * 0.004, p.y * 0.04), 3)) * (0.3 + 1.2 * lamp);
  float W = 420.0, Ht = 250.0;
  float lift = 14.0 * (1.0 - abs(q.x) / W);
  vec2 pq = vec2(q.x, q.y - lift * sign(q.y) * 0.0);
  float top = Ht + 12.0 * sin(PI * clamp(abs(q.x) / W, 0.0, 1.0)), bot = -Ht + 8.0 * sin(PI * clamp(abs(q.x) / W, 0.0, 1.0));
  float inPage = step(abs(q.x), W) * step(bot, q.y) * step(q.y, top);
  // page block under the pages
  float block = step(abs(q.x), W + 4.0) * step(bot - 14.0, q.y) * step(q.y, bot) ;
  col = mix(col, vec3(0.16, 0.12, 0.07) * (0.7 + 0.3 * sin(q.y * 2.5)) * (0.4 + lamp), block);
  if (inPage > 0.0) {
    vec3 paper = vec3(0.40, 0.31, 0.19) * (0.82 + 0.18 * fbm(p * 0.02, 3)) * (0.45 + 0.9 * lamp);
    paper *= 1.0 - 0.55 * exp(-abs(q.x) / 26.0);
    paper *= 1.0 - 0.15 * ss(W - 40.0, W, abs(q.x));
    float rows = 13.0, rh = 34.0;
    float G = A * 1.15 * rows * 2.0;
    float pg = q.x > 0.0 ? 0.0 : 1.0;
    float x0 = 38.0, x1 = W - 34.0;
    float ax = abs(q.x);
    float r = floor((top - 34.0 - q.y) / rh);
    float ink = 0.0, fresh = 0.0;
    if (r >= 0.0 && r < rows && ax > x0 && ax < x1) {
      float idx = pg * rows + r;
      float pr = clamp(G - idx, 0.0, 1.0);
      float u = pg == 0.0 ? (x1 - ax) : (ax - x0); // distance along the line from where it starts (right side)
      float xe = pr * (x1 - x0);
      float yl = top - 34.0 - r * rh - 22.0;
      if (u < xe) {
        ink = script(q.x, q.y - yl, idx);
        fresh = exp(-(xe - u) / 50.0) * step(pr, 0.999);
      }
    }
    paper = mix(paper, vec3(0.03, 0.018, 0.01), ink * 0.92);
    paper += vec3(1.0, 0.7, 0.3) * ink * fresh * 0.8;
    col = paper;
  }
  return col;
}` };

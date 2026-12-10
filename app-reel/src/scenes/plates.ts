// One shader plate per slot of the reel: intro, basmala, s1..s33 (recited segments, repeats included), outro.
// Each plate defines `vec3 shade(vec2 p)`: p in logical px from the screen centre, y up (x ±540, y ±960),
// returning linear HDR. Uniforms: T (song s), A (0..1 through the slot), L (s since slot start), D (slot length).
// The art's focus sits in the upper half (p.y ≈ 150..450); the text lives below p.y ≈ -80 under a scrim.
// Rules: no figures of any kind, no reused picture, one time of day per verse.
import { P2 } from './plates2';
// cut: this plate's in-plate shot cuts as [word index, offset s] (the shader cuts at WS[k] + offset), for the QA dump
export interface Plate { glsl: string; note: string; cut?: [number, number][] }

export const PLATE_HEAD = /* glsl */ `
uniform float T, A, L, D;
uniform float WS[12], WE[12]; // word start/end times of this slot's words, in slot time (same clock as L)
uniform int NW;
// 0 before word i is recited, rises to 1 as it is said (synchronise the picture with the recitation)
float wOn(int i) { return i < NW ? smoothstep(WS[i] - 0.08, WS[i] + 0.35, L) : 0.0; }
// progress 0..1 through word i
float wIn(int i) { return i < NW ? clamp((L - WS[i]) / max(WE[i] - WS[i], 0.05), 0.0, 1.0) : 0.0; }
float ss(float a, float b, float x) { return smoothstep(a, b, x); }
float h21(vec2 p) { return hash12(p); }
// stars: one candidate per cell, twinkling, sized by brightness. k = cell size in px.
float starLayer(vec2 p, float k, float dens, float seed) {
  vec2 c = floor(p / k), f = p / k - c;
  float h = h21(c + seed);
  if (h > dens) return 0.0;
  vec2 o = hash22(c + seed * 1.7) * 0.8 + 0.1;
  float d = length((f - o) * k);
  float b = pow(h21(c + seed + 3.1) , 3.0);
  float tw = 0.75 + 0.25 * sin(T * (1.5 + 3.0 * h21(c + 9.0)) + h * 40.0);
  return (exp(-d * d / (0.9 + 2.5 * b)) * (0.25 + 2.5 * b)) * tw;
}
vec3 stars(vec2 p, float amt) {
  float s = starLayer(p, 22.0, 0.22, 1.0) * 0.6 + starLayer(p, 47.0, 0.35, 7.0) + starLayer(p + 13.0, 110.0, 0.45, 19.0) * 1.6;
  vec3 tint = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.9, 0.75), h21(floor(p / 47.0) + 2.0));
  return tint * s * amt;
}
// thin glowing line from a distance (px)
float glowLine(float d, float w, float halo) { return exp(-d * d / (w * w)) + halo * exp(-abs(d) / (w * 6.0)); }
float ease_(float x) { return x * x * (3.0 - 2.0 * x); }
`;

const P: Record<string, Plate> = {};

P.todo = { note: 'placeholder', glsl: /* glsl */ `
vec3 shade(vec2 p) { return mix(vec3(0.004, 0.006, 0.012), vec3(0.02, 0.03, 0.06), ss(-960.0, 960.0, p.y)) + stars(p, 0.3); }` };

// INTRO — a single point of light unfolds into an eight-fold rosette of overlapping circles (the brand: nur).
P.intro = { note: 'light point unfolding into an eight-fold rosette', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec2 c = vec2(0.0, 360.0); vec2 q = p - c; float r = length(q);
  vec3 col = mix(vec3(0.002, 0.003, 0.008), vec3(0.012, 0.016, 0.03), ss(-900.0, 600.0, p.y));
  col += vec3(0.05, 0.035, 0.02) * fbm(p * 0.0025 + vec2(0.0, T * 0.03), 4) * ss(700.0, 0.0, r);
  col += stars(p, 0.35 * ss(0.0, 1.5, L));
  float g = ease_(ss(0.15, 2.6, L));
  float R = 40.0 + 150.0 * g;
  float ring = 0.0;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * TAU / 8.0 + T * 0.05;
    vec2 o = vec2(cos(a), sin(a)) * R * 0.92;
    ring += glowLine(length(q - o) - R * 0.92, 1.3, 0.08);
  }
  for (int i = 0; i < 8; i++) { // the inner rosette, half size, counter-rotating
    float a = (float(i) + 0.5) * TAU / 8.0 - T * 0.08;
    vec2 o = vec2(cos(a), sin(a)) * R * 0.46;
    ring += 0.6 * glowLine(length(q - o) - R * 0.46, 1.1, 0.06);
  }
  ring += glowLine(r - R * 1.84, 1.5, 0.1) + 0.5 * glowLine(r - R * 1.95, 1.0, 0.05);
  float reveal = ss(r - 40.0, r + 40.0, g * 640.0);
  col += vec3(1.0, 0.72, 0.34) * ring * 0.32 * reveal;
  float core = exp(-r * r / (300.0 + 1200.0 * g));
  col += vec3(1.4, 1.1, 0.75) * (core * (0.3 + 1.0 * ss(0.0, 0.6, L)) + 0.08 * exp(-r / 220.0));
  return col;
}` };

// BASMALA — a mihrab niche drawn in light on a dark stone wall, a lamp's glow inside.
P.basmala = { note: 'mihrab niche of light, stone wall', glsl: /* glsl */ `
float archSD(vec2 q, float w, float spring, float top) {
  // pointed arch: two circles meeting at the apex, over a rectangle
  float R = (w * w + (top - spring) * (top - spring)) / (2.0 * w);
  vec2 c1 = vec2(w - R, spring), c2 = vec2(R - w, spring);
  float upper = max(length(q - c1) - R, length(q - c2) - R);
  float rect = sdBox(q - vec2(0.0, spring - 600.0), vec2(w, 600.0));
  return q.y > spring ? upper : rect;
}
vec3 shade(vec2 p) {
  vec2 q = p - vec2(0.0, 40.0);
  float d0 = archSD(q, 250.0, 230.0, 560.0);
  // stone: soft fbm blocks, lit by the niche
  vec2 bq = vec2(p.x + (mod(floor(p.y / 70.0), 2.0)) * 65.0, p.y);
  vec2 bl = abs(fract(bq / vec2(130.0, 70.0)) - 0.5) * vec2(130.0, 70.0);
  float joint = 1.0 - ss(56.0, 64.0, max(bl.x * 0.538, bl.y)) * 0.35;
  float stone = (0.8 + 0.2 * fbm(p * 0.006, 3)) * joint;
  float lamp = exp(-length(q - vec2(0.0, 300.0)) / 330.0);
  float breathe = 0.85 + 0.15 * sin(T * 1.3);
  vec3 col = vec3(0.09, 0.06, 0.035) * stone * (0.15 + 1.5 * lamp * breathe) * ss(0.0, 1.0, L + 0.3);
  // inside the niche: deep warm glow
  float inside = 1.0 - ss(-2.0, 2.0, d0);
  vec3 nic = vec3(0.42, 0.27, 0.12) * exp(-length(q - vec2(0.0, 300.0)) / 260.0) * breathe + vec3(0.03, 0.02, 0.012);
  col = mix(col, nic * (0.85 + 0.15 * fbm(q * 0.004 + 3.0, 2)), inside);
  // nested outlines of light (the arch drawn in, from the springing points up to the apex)
  float draw = ss(0.0, 1.6, L);
  for (int i = 0; i < 3; i++) {
    float off = float(i) * 26.0;
    float d = archSD(q, 250.0 + off, 230.0, 560.0 + off * 1.3);
    float along = q.y < 230.0 ? (q.y + 500.0) / 730.0 * 0.5 : 0.5 + 0.5 * (q.y - 230.0) / (330.0 + off * 1.3);
    float shown = ss(along - 0.05, along, draw * 1.05 - float(i) * 0.08);
    col += vec3(1.0, 0.75, 0.4) * glowLine(d, 1.4 - float(i) * 0.3, 0.12) * (0.9 - float(i) * 0.25) * shown * ss(-560.0, -450.0, q.y);
  }
  // hanging lamp point
  col += vec3(1.6, 1.2, 0.7) * exp(-length(q - vec2(0.0, 300.0)) / 9.0) * breathe;
  col += vec3(0.7, 0.45, 0.2) * pow(max(0.0, 1.0 - abs(q.x) / 1.5), 2.0) * ss(560.0, 330.0, q.y) * ss(300.0, 330.0, q.y) * 0.5;
  return col;
}` };

// 1 — the sun is wound up like a turban and its light goes (Ibn Abbas: darkened). Space, no ground.
P.s1 = { note: 'sun wound in dark bands like a ball of thread, its light drawn in and gone', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec2 c = vec2(0.0, 270.0); vec2 q = p - c; float r = length(q), an = atan(q.y, q.x);
  float a = ss(0.2, 1.0, A);
  float R = 235.0 * (1.0 - 0.12 * a);
  float light = mix(1.0, 0.05, ss(0.3, 1.0, A));
  vec3 bg = vec3(0.002, 0.002, 0.004) + stars(p, 0.3 * a);
  vec3 col = bg;
  if (r < R) {
    vec2 n2 = q / R; float z = sqrt(max(0.0, 1.0 - dot(n2, n2)));
    vec3 n = vec3(n2, z);
    float limb = pow(z, 0.5);
    float gran = fbm(n * 10.0 + vec3(0.0, 0.0, T * 0.12), 4);
    vec3 s = 0.8 * mix(vec3(3.0, 1.2, 0.3), vec3(4.2, 3.0, 1.6), limb) * limb * (0.8 + 0.35 * gran);
    // the winding: bands on great circles round a tilted axis, wound from one pole across the disc
    vec3 m = n; float ca = cos(0.55), sa = sin(0.55); m.xy = mat2(ca, -sa, sa, ca) * m.xy;
    float spin = T * 0.6;
    float lat = asin(clamp(m.y, -1.0, 1.0));
    float lon = atan(m.z, m.x) + spin;
    float wrapLine = mix(-1.7, 1.7, ease_(a));
    float wound = ss(wrapLine + 0.08, wrapLine - 0.08, lat);
    float bands = 0.5 + 0.5 * sin(lat * 46.0 + lon * 0.9);
    vec3 wcol = vec3(0.10, 0.025, 0.008) * (0.4 + gran) + vec3(1.6, 0.6, 0.15) * pow(bands, 18.0) * 0.6;
    s = mix(s, wcol * (0.25 + 0.75 * limb), wound);
    s += vec3(2.5, 1.2, 0.4) * exp(-abs(lat - wrapLine) * 30.0) * (1.0 - ss(0.85, 1.0, a)) * limb;
    col = s * light * 0.6 + bg * (1.0 - limb);
    col += vec3(0.4, 0.1, 0.02) * wound * (1.0 - light) * pow(1.0 - z, 3.0) * 2.0;
  } else {
    float d = r - R;
    float rays = 0.0;
    for (int i = 0; i < 3; i++) { float fi = float(i); rays += pow(0.5 + 0.5 * snoise(vec2(an * (4.0 + 4.0 * fi) + fi * 3.0 + a * (2.0 + fi), T * 0.08 + fi)), 3.0); }
    float reach = mix(1.0, 0.25, a); // the light is drawn in
    float corona = 0.9 * exp(-d / (50.0 * reach)) + 0.55 * exp(-d / (200.0 * reach)) * (0.35 + rays * 0.6) + 0.12 * exp(-d / (650.0 * reach));
    col += vec3(2.2, 1.05, 0.32) * corona * light * 0.6;
    col += vec3(0.45, 0.12, 0.03) * exp(-d / 30.0) * a * (1.0 - light) * 1.3;
  }
  return col;
}` };

// 6 — the seas set ablaze (a wind is sent over them and they become flaming fire). Night.
P.s6 = { note: 'night sea catching fire from the horizon', glsl: /* glsl */ `
float waves(vec2 w) { // height field, world units
  return 0.35 * sin(w.x * 0.9 + w.y * 0.6 + T * 1.4) + 0.25 * sin(w.x * -0.5 + w.y * 1.3 + T * 1.9) + 0.18 * fbm(w * 0.6 + vec2(T * 0.25, 0.0), 3);
}
float flame(vec2 q) { // q screen px above the horizon (q.y >= 0)
  float n = fbm(vec2(q.x * 0.006, q.y * 0.008 - T * 1.3), 5);
  float h = 120.0 + 260.0 * (0.5 + 0.5 * fbm(vec2(q.x * 0.0025, T * 0.2), 3));
  return ss(1.0, 0.0, q.y / h + 0.6 - n * 1.1);
}
vec3 shade(vec2 p) {
  float hor = 320.0;
  float fire = ss(0.0, 0.7, A);
  vec3 col;
  if (p.y > hor) {
    float k = (p.y - hor);
    col = mix(vec3(0.02, 0.012, 0.012), vec3(0.002, 0.003, 0.008), ss(0.0, 500.0, k));
    col += stars(p, 0.5 * (1.0 - fire));
    col += vec3(0.6, 0.12, 0.02) * exp(-k / 140.0) * fire * 1.4;
    float fl = flame(vec2(p.x, k)) * fire;
    col += heat(fl * 0.9) * 2.2 * fl;
    col += vec3(0.25, 0.06, 0.02) * fbm(p * 0.004 + vec2(0.0, -T * 0.2), 4) * ss(0.0, 600.0, k) * fire; // smoke lit from below
  } else {
    float k = hor - p.y; float z = 600.0 / k; vec2 w = vec2(p.x / 600.0 * z, z);
    float e = 0.03;
    float hgt = waves(w * 2.0);
    vec2 g = vec2(waves(w * 2.0 + vec2(e, 0.0)) - hgt, waves(w * 2.0 + vec2(0.0, e)) - hgt) / e;
    vec3 n = normalize(vec3(-g.x * 0.25, 1.0, -g.y * 0.25));
    float fres = pow(1.0 - max(0.0, n.y * 0.98), 3.0) * 0.8 + 0.08;
    // reflection: the flame wall mirrored, displaced by the waves
    vec2 rq = vec2(p.x + n.x * 260.0, k * 0.6 + n.z * 60.0);
    float rf = flame(rq) * fire;
    col = vec3(0.004, 0.007, 0.012) + vec3(0.03, 0.04, 0.06) * fres * (1.0 - fire);
    col += heat(rf * 0.8) * rf * 1.6 * (0.3 + fres);
    // the water itself burning: a front coming from the horizon toward the eye
    float front = mix(60.0, 1.2, ease_(ss(0.15, 1.0, A)));
    float burn = ss(front + 6.0, front, z);
    float fn = fbm(w * vec2(0.8, 0.5) + vec2(0.0, -T * 0.6), 5);
    float em = burn * ss(-0.1, 0.5, fn + 0.3 * sin(hgt * 3.0)) * fire;
    col += heat(em * 0.9) * em * 2.4;
    col += vec3(0.4, 0.08, 0.02) * exp(-k / 60.0) * fire;
    col *= ss(0.0, 2.0, k) * 0.7 + 0.3;
    col *= mix(0.3, 1.0, ss(-350.0, 150.0, p.y));
  }
  return col;
}` };

// 8 — the girl buried alive will be asked: a night desert; the wind lifts the sand off one small light.
P.s8 = { note: 'night dunes, wind uncovering one small light', glsl: /* glsl */ `
float dune(float x, float i) {
  float s = 0.0;
  s += 70.0 * sin(x * 0.004 + i * 1.7) + 40.0 * sin(x * 0.0093 + i * 4.1);
  s += 25.0 * abs(sin(x * 0.0021 + i * 2.3)) * 2.0;
  return s;
}
vec3 shade(vec2 p) {
  vec3 sky = mix(vec3(0.010, 0.016, 0.034), vec3(0.002, 0.003, 0.009), ss(200.0, 960.0, p.y));
  vec3 col = sky + stars(p, 0.8) * ss(250.0, 450.0, p.y);
  // a thin crescent, high and to the left
  vec2 mq = p - vec2(-300.0, 700.0); float md = length(mq), md2 = length(mq - vec2(14.0, 8.0));
  col += vec3(1.4, 1.35, 1.2) * ss(1.5, -1.5, md - 34.0) * ss(-1.5, 1.5, md2 - 32.0) + vec3(0.04, 0.05, 0.08) * exp(-md / 160.0);
  vec2 moonDir = normalize(vec2(-0.6, 0.8));
  // four ridges of dunes, far to near
  for (int j = 0; j < 4; j++) {
    float fi = float(j);
    float base = 360.0 - fi * 150.0 - fi * fi * 18.0;
    float x = p.x * (1.0 - fi * 0.12) + fi * 300.0;
    float y = base + dune(x, fi) * (0.6 + fi * 0.25);
    if (p.y < y) {
      float e = 2.0;
      float sl = (dune(x + e, fi) - dune(x - e, fi)) / (2.0 * e) * (0.6 + fi * 0.25);
      float lit = clamp(0.5 + 0.5 * dot(normalize(vec2(-sl, 1.0)), moonDir) * 1.4, 0.0, 1.0);
      float depth = (y - p.y);
      float rip = 0.5 + 0.5 * sin((p.x * 0.07 + depth * 0.25 + fbm(vec2(x, p.y) * 0.01, 2) * 6.0) * (1.0 + fi * 0.3));
      vec3 sand = mix(vec3(0.03, 0.035, 0.06), vec3(0.16, 0.15, 0.17), lit) * (0.8 + 0.2 * rip) * exp(-depth / (260.0 + fi * 160.0));
      sand += vec3(0.25, 0.25, 0.3) * exp(-depth / 3.0) * lit * 0.4; // moonlit crest
      sand *= (0.55 + 0.15 * fi) * 0.55;
      sand = mix(sand, sky * 1.4, 0.3 * (3.0 - fi) / 3.0); // aerial haze
      col = sand;
      // wind: sand blown off the crest in long streaks, leftward
      float streak = fbm(vec2(p.x * 0.004 + T * 0.9, (y - p.y) * 0.05), 3);
      col += vec3(0.12, 0.12, 0.14) * ss(0.1, 0.6, streak) * exp(-(y - p.y) / 25.0) * 0.6;
    }
    float above = p.y - y;
    if (above > 0.0) { // spindrift over the crest
      float s = fbm(vec2(p.x * 0.006 + T * 1.3 + fi, above * 0.03 - T * 0.4), 4);
      col += vec3(0.06, 0.06, 0.075) * ss(0.1, 0.7, s) * exp(-above / (30.0 + 20.0 * fi)) * (0.3 + 0.2 * fi);
    }
  }
  // the light under the sand, at the nearest crest, uncovered as A grows
  vec2 lc = vec2(40.0, -128.0 + dune(40.0 * 0.64 + 900.0, 3.0) * 1.35);
  vec2 lq = p - lc; float lr = length(lq * vec2(1.0, 1.4));
  float un = ss(0.1, 0.9, A);
  col += vec3(1.0, 0.82, 0.55) * (exp(-lr / 7.0) * 2.5 + exp(-lr / 60.0) * 0.35 + exp(-lr / 260.0) * 0.12) * un;
  // grains lifting from it
  for (int i = 0; i < 26; i++) {
    float fi = float(i), ph = fract(fi * 0.137 + L * 0.35);
    vec2 gp = lc + vec2(-ph * (160.0 + 120.0 * hash11(fi)), ph * (40.0 + 70.0 * hash11(fi + 3.0)) + sin(ph * 6.0 + fi) * 6.0);
    col += vec3(1.0, 0.85, 0.6) * exp(-dot(p - gp, p - gp) / 3.0) * (1.0 - ph) * un * 1.2;
  }
  return col;
}` };

// 17 (first) — the night as it comes on: the dark settles over desert mesas, stars kindle one by one.
P.s17 = { note: 'night settling over desert mesas; stars kindle', glsl: /* glsl */ `
float butte(float x, float cx, float w, float H, float sd) {
  float d = abs(x - cx);
  float top = H + 10.0 * fbm(vec2(x * 0.03, sd), 3) - 25.0 * ss(w * 0.6, w, d);
  float cliff = ss(w + 70.0 + 35.0 * fbm(vec2(x * 0.02, sd + 4.0), 2), w - 10.0, d);
  float talus = 0.45 * H * pow(ss(w + 300.0, w + 30.0, d), 1.6);
  return max(top * cliff, talus * (0.85 + 0.15 * fbm(vec2(x * 0.01, sd + 9.0), 2)));
}
float mesa(float x) {
  float h = butte(x, -300.0, 130.0, 230.0, 1.0);
  h = max(h, butte(x, 250.0, 90.0, 170.0, 2.0));
  h = max(h, butte(x, 520.0, 160.0, 120.0, 3.0));
  h = max(h, 30.0 + 18.0 * fbm(vec2(x * 0.004, 5.0), 3));
  return h;
}
vec3 shade(vec2 p) {
  float hor = 120.0;
  float a = ss(0.0, 1.0, A);
  // the dark comes on from the top of the sky down
  float edge = 960.0 - a * 1000.0;
  float cover = ss(edge - 260.0, edge + 260.0, p.y);
  vec3 sky = mix(vec3(0.012, 0.022, 0.05), vec3(0.004, 0.006, 0.016), ss(hor, 900.0, p.y));
  sky = mix(sky, vec3(0.0008, 0.0012, 0.0035), cover * 0.85);
  sky += vec3(0.02, 0.03, 0.06) * exp(-(p.y - hor) / 110.0) * (1.0 - 0.6 * a);
  float sv = ss(0.0, 0.5, cover + a * 0.25);
  vec3 col = sky + stars(p, 0.12 + 1.1 * sv);
  vec2 mq = rot2(0.5) * (p - vec2(0.0, 520.0));
  col += vec3(0.05, 0.05, 0.07) * ss(170.0, 0.0, abs(mq.y + 60.0 * fbm(mq * 0.003, 3))) * (0.5 + 0.5 * fbm(mq * 0.01, 4)) * sv;
  float g = hor + mesa(p.x);
  if (p.y < g) {
    float d = g - p.y;
    col = vec3(0.004, 0.004, 0.007) + vec3(0.025, 0.03, 0.05) * exp(-d / 6.0) * (1.0 - a * 0.6);
    col += vec3(0.008, 0.008, 0.012) * (0.5 + 0.5 * fbm(vec2(p.x * 0.02, p.y * 0.05), 3)) * ss(0.0, 120.0, d);
  }
  return col;
}` };

// 20 (repeat of 18) — the dawn as it breathes, seen through a lattice window: light shafts in a dark hall.
P.s20 = { note: 'dawn through a mashrabiya: light shafts in a hall', glsl: /* glsl */ `
float lattice(vec2 q) { // 1 = open, 0 = wood. Eight-fold star grid.
  vec2 g = q / 64.0; vec2 f = fract(g) - 0.5;
  float sq = max(abs(f.x), abs(f.y));
  vec2 r = rot2(PI / 4.0) * f; float dia = max(abs(r.x), abs(r.y));
  float star = min(sq, dia * 1.0) ;
  float open = ss(0.33, 0.30, star);
  float ring = abs(length(f) - 0.18);
  open *= ss(0.025, 0.045, ring);
  return open;
}
float windowMask(vec2 q) { // pointed-arch window, centre (0, 300)
  vec2 w = q - vec2(0.0, 220.0);
  float R = 300.0; vec2 c1 = vec2(-80.0, 200.0), c2 = vec2(80.0, 200.0);
  float top = max(length(w - c1) - R, length(w - c2) - R);
  float d = w.y > 200.0 ? top : max(abs(w.x) - 220.0, -w.y - 160.0);
  return ss(1.5, -1.5, d);
}
vec3 skyAt(vec2 q) { // dawn sky behind the window
  float h = (q.y - 60.0) / 500.0;
  vec3 c = mix(vec3(1.2, 0.55, 0.28), vec3(0.18, 0.2, 0.42), ss(0.0, 0.6, h));
  c = mix(c, vec3(0.04, 0.05, 0.14), ss(0.5, 1.1, h));
  return c;
}
vec3 shade(vec2 p) {
  float br = 0.75 + 0.25 * sin(L / max(D, 0.1) * PI); // one slow breath
  float win = windowMask(p), lat = lattice(p - vec2(0.0, 220.0));
  vec3 col = vec3(0.012, 0.008, 0.006);
  // the wall: plaster with faint texture, lit by the window's bounce
  col += vec3(0.05, 0.03, 0.02) * (0.7 + 0.3 * fbm(p * 0.008, 3)) * exp(-length(p - vec2(0.0, 300.0)) / 500.0);
  // the window: sky through the lattice; the lattice glows at its edges
  col = mix(col, skyAt(p) * (0.25 + 0.75 * lat) * br * 1.4 + vec3(0.05, 0.03, 0.02) * (1.0 - lat), win);
  // light shafts: march from the pixel up toward the window along the light direction
  vec2 ldir = normalize(vec2(0.32, 1.0));
  float acc = 0.0;
  for (int i = 1; i <= 18; i++) {
    vec2 s = p + ldir * float(i) * 38.0;
    acc += windowMask(s) * lattice(s - vec2(0.0, 220.0));
  }
  acc /= 18.0;
  float below = ss(560.0, 0.0, p.y) * ss(-700.0, 100.0, p.y);
  col += vec3(1.0, 0.62, 0.36) * acc * below * 0.85 * br * (1.0 - win);
  // dust in the shafts
  float dust = pow(max(0.0, snoise(p * 0.05 + vec2(T * 0.3, T * 0.1))), 12.0);
  col += vec3(1.0, 0.8, 0.6) * dust * acc * 2.0;
  return col;
}` };

// 33 (v29) — nothing is willed but by the will of Allah, Lord of the worlds: a great spiral galaxy, then the deep field.
P.s33 = { note: 'spiral galaxy, pulling back into a field of galaxies', glsl: /* glsl */ `
vec3 galaxy(vec2 q, float R, float rot, float seed) {
  float r = length(q), an = atan(q.y, q.x) + rot;
  float arm = 0.5 + 0.5 * cos(2.0 * (an - log(max(r, 1.0) / R * 6.0 + 1.0) * 2.4));
  float disc = exp(-r / (R * 0.32));
  float n = fbm(vec2(an * 2.0, r / R * 6.0) + seed, 5);
  float lane = ss(0.55, 0.8, 0.5 + 0.5 * cos(2.0 * (an - 0.35 - log(max(r, 1.0) / R * 6.0 + 1.0) * 2.4)));
  vec3 c = vec3(0.6, 0.7, 1.0) * disc * pow(arm, 2.5) * (0.6 + 0.8 * n) * 1.8;
  c *= 1.0 - 0.65 * lane * ss(0.0, 0.3, r / R);
  c += vec3(1.6, 1.15, 0.7) * exp(-r * r / (R * R * 0.012)) * 1.6; // bulge
  float clusters = pow(max(0.0, snoise(q * 0.06 + seed)), 10.0) * pow(arm, 3.0) * disc;
  c += vec3(0.8, 0.85, 1.4) * clusters * 6.0;
  return c;
}
vec3 shade(vec2 p) {
  float z = mix(1.0, 0.5, A * A * (3.0 - 2.0 * A));
  vec2 c = vec2(0.0, 240.0);
  vec2 q = (p - c) / z;
  vec3 col = vec3(0.001, 0.0015, 0.003) + stars(p, 0.6);
  // background galaxies, revealed as the view widens
  vec2 g = p / z * 0.5;
  for (int l = 0; l < 2; l++) {
    float k = l == 0 ? 180.0 : 90.0; vec2 cl = floor(g / k), fl = g / k - cl;
    float h = h21(cl + float(l) * 17.0);
    if (h < 0.5) {
      vec2 o = (hash22(cl + 3.0) - 0.5) * 0.6; vec2 gq = (fl - 0.5 - o) * k;
      gq = rot2(h * 30.0) * gq; gq.y /= 0.35 + 0.6 * hash11(h * 91.0);
      float rr = length(gq);
      col += mix(vec3(1.0, 0.8, 0.55), vec3(0.6, 0.75, 1.0), hash11(h * 7.0)) * exp(-rr / (2.0 + 5.0 * h)) * 0.5 * (1.0 - float(l) * 0.4) * ss(0.0, 0.6, A + 0.2);
    }
  }
  // the main galaxy, inclined
  vec2 gq = rot2(-0.35) * q; gq.y /= 0.42;
  col += galaxy(gq, 560.0, T * 0.03, 2.0) * 0.9;
  return col;
}` };

// OUTRO — fine rays of light from one centre, dust turning slowly through them.
P.outro = { note: 'rays of light from one centre, slow dust', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec2 q = p - vec2(0.0, 60.0); float r = length(q), an = atan(q.y, q.x);
  vec3 col = vec3(0.003, 0.003, 0.006);
  float rays = 0.0;
  for (int i = 0; i < 3; i++) { float fi = float(i); rays += pow(0.5 + 0.5 * sin(an * (24.0 + fi * 13.0) + fi * 2.0 + T * (0.05 + fi * 0.02)), 18.0 - fi * 4.0); }
  col += vec3(1.0, 0.72, 0.38) * rays * 0.16 * exp(-r / 520.0) * ss(0.0, 1.5, L);
  col += vec3(1.2, 0.9, 0.55) * (exp(-r / 160.0) * 0.4 + exp(-r * r / 400.0) * 1.5) * ss(0.0, 1.0, L);
  float dust = pow(max(0.0, snoise(rot2(T * 0.03) * q * 0.03)), 14.0);
  col += vec3(1.0, 0.8, 0.5) * dust * exp(-r / 400.0) * 3.0;
  return col;
}` };

Object.assign(P, P2);
export const PLATES = P;

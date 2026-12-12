// al-Inshiqaq (84), Saud ash-Shuraym. Concept "طبقاً عن طبق": one crimson thread runs through every shot, the road
// of «إنك كادح إلى ربك كدحاً». A small lantern travels on it (the toiler; never a figure). Every plate is a 3D world
// built for this verse only, raymarched through a real camera. Same plate contract as plates.ts (shade(p), T/A/L/D,
// word times WS/WE). Day and night only change between verses. No figures, no reused picture.
import type { Plate } from './plates';
import { INQ_HEAD, marchFn, sdfFn, threadFn } from './inq3d';

export const INQ: Record<string, Plate> = {};
const P = INQ;
const H = INQ_HEAD;

// tone helpers used by several plates (kept here: plates stay self-contained otherwise)
const LANT = /* glsl */ `
const vec3 LANTERN = vec3(1.0, 0.62, 0.26);
// a small lantern at c: a warm bead with a cage-like soft halo; occ = depth of the first surface
vec3 lantern(vec3 c, float occ, float r, float flick) {
  return LANTERN * lanternGlow(c, occ, r) * (0.85 + 0.15 * sin(T * 9.0 + flick) * sin(T * 5.3 + flick * 2.0));
}`;

// ================================================================ INTRO — the thread is spun out of the dark
P.intro = { note: 'out of black, a single crimson thread is drawn through space and settles into a slow open loop', glsl: H + /* glsl */ `
vec3 thr(float s) {
  float a = s * TAU * 1.25 + 0.6;
  return vec3(cos(a) * (2.2 + 0.4 * s), 3.1 + sin(a * 2.0) * 0.25 + (s - 0.5) * 0.9, sin(a) * (2.2 + 0.4 * s));
}
` + threadFn(40) + /* glsl */ `
vec3 shade(vec2 p) {
  float an = 0.35 + T * 0.12;
  camera(p, vec3(sin(an) * 7.5, 2.0, cos(an) * 7.5), vec3(0.0, 3.0, 0.0), 30.0, 0.0);
  vec3 col = vec3(0.004, 0.003, 0.004) + vec3(0.02, 0.004, 0.003) * exp(-pow(length(p - vec2(0.0, 300.0)) / 700.0, 2.0));
  float drawn = ease_(ss(0.1, 2.6, L));
  col += threadLight(1e5, 0.012, 0.0, max(drawn, 0.002), THREAD, 0.6);
  vec3 tip = thr(drawn);
  col += vec3(1.0, 0.35, 0.2) * lanternGlow(tip, 1e5, 0.03) * (1.0 - ss(2.4, 3.2, L)) * 0.8;
  return col;
}` };

// ================================================================ BASMALA — still water before dawn, the thread across it
P.basmala = { note: 'blue hour before dawn: a black lake under low hills, the thread laid across it, doubled in the still water', glsl: H + /* glsl */ `
vec3 thr(float s) { float x = mix(-26.0, 26.0, s); return vec3(x, 0.25 + 0.08 * sin(s * 7.0), -16.0 - 0.012 * x * x); }
` + threadFn(24) + /* glsl */ `
float hills(float x) { return 2.2 + 1.6 * vfbm(vec2(x * 0.012, 3.0), 4) + 0.8 * vfbm(vec2(x * 0.05, 8.0), 2); }
vec3 sky(vec3 rd) {
  vec3 c = mix(vec3(0.10, 0.08, 0.11), vec3(0.008, 0.014, 0.034), ss(0.0, 0.55, rd.y));
  c += vec3(0.16, 0.07, 0.05) * exp(-max(rd.y, 0.0) * 9.0) * ss(-0.8, 0.5, rd.x + 0.3);
  c = cloudLayer(rd, c, normalize(vec3(0.6, -0.05, -1.0)), vec3(0.20, 0.10, 0.10), vec3(0.03, 0.03, 0.05), 0.42, 0.9, vec2(T * 0.01, 0.0));
  c += starsDir(rd, 0.4) * ss(0.12, 0.45, rd.y);
  // far hill silhouette at distance 120
  float hx = rd.x / max(-rd.z, 0.1) * 120.0, hy = rd.y / max(-rd.z, 0.1) * 120.0;
  if (rd.z < 0.0 && hy < hills(hx)) c = mix(vec3(0.012, 0.012, 0.022), c, exp(-120.0 * 0.006));
  return c;
}
vec3 shade(vec2 p) {
  float lens = 30.0;
  vec3 ro = vec3(-0.8 + L * 0.08, 1.2, 8.0);
  camera(p, ro, ro + vec3(0.0, -horizonTan(260.0, lens), -1.0), lens, 0.0);
  vec3 col; float occ = 1e5;
  if (RD.y < 0.0) {
    float t = -RO.y / RD.y; vec3 x = RO + RD * t; occ = t;
    vec3 n = waterN(x.xz, 0.035, 1.1);
    vec3 r = reflect(RD, n); r.y = abs(r.y);
    float fr = fresnel(RD, n);
    col = sky(r) * (0.25 + 0.75 * fr) * 1.15;
    vec3 ro0 = RO, rd0 = RD; RO = x; RD = r;
    col += threadLight(1e5, 0.03, 0.0, 1.0, THREAD, 0.6) * (0.35 + 0.65 * fr);
    RO = ro0; RD = rd0;
    col = fogMix(col, vec3(0.07, 0.055, 0.07), t, 0.006);
  } else col = sky(RD);
  col += threadLight(occ, 0.03, 0.0, 1.0, THREAD, 0.6);
  float m = exp(-abs(RD.y + 0.02) * 30.0) * (0.5 + 0.5 * vfbm(vec2(RD.x * 6.0 + T * 0.04, 1.0), 3));
  col += vec3(0.08, 0.06, 0.07) * m * 0.6;
  return col * ss(0.0, 0.8, L + 0.3);
}` };

// ================================================================ 3 — وإذا الأرض مدت: بُسطت ووُسِّعت
// Late afternoon light rakes a rolling land from the side. Dolly-zoom: the camera pulls back and up while the lens
// widens; the hills sink level from the thread outwards, their shadows vanish, the plain spreads to every side
// and the thread, which wound between the hills, pulls straight to the horizon.
P.s3 = { note: 'raking light; dolly-zoom; hills sink level and lose their shadows, the plain spreads, the thread pulls straight', glsl: H + /* glsl */ `
float FLAT;
float hgt(vec2 xz) {
  float hills = 9.0 * vfbm(xz * 0.018 + 3.0, 5) - 3.0 + 1.2 * vfbm(xz * 0.11, 3);
  float d = length(xz - vec2(0.0, -40.0));
  float lev = ss(FLAT * 520.0 + 10.0, FLAT * 520.0 - 60.0, d);
  return mix(hills, -2.6 + 0.12 * vfbm(xz * 0.6, 2), lev);
}` + marchFn('hgt', 120, 0.5, 900) + /* glsl */ `
vec3 thr(float s) {
  float z = mix(10.0, -700.0, pow(s, 1.3));
  float straight = ease_(FLAT * 1.3);
  float x = mix(14.0 * sin(z * 0.025) + 6.0 * sin(z * 0.061), 0.0, straight) + z * 0.18;
  return vec3(x, hgt(vec2(x, z)) + 0.12, z);
}` + threadFn(48) + /* glsl */ `
vec3 shade(vec2 p) {
  FLAT = ease_(ss(0.1, 0.92, A));
  float k = ease_(A);
  float lens = mix(46.0, 17.0, k);
  vec3 ro = vec3(-14.0 - 6.0 * k, 9.0 + 14.0 * k, 26.0 + 40.0 * k);
  vec3 fw = normalize(vec3(0.14, 0.0, -1.0));
  camera(p, ro, ro + fw + vec3(0.0, -horizonTan(330.0, lens), 0.0), lens, 0.0);
  vec3 sd = normalize(vec3(-1.0, 0.16, -0.25));
  vec3 zen = vec3(0.10, 0.16, 0.28), hor = vec3(0.62, 0.48, 0.36);
  vec3 col = skyGrad(RD, sd, zen, hor, vec3(1.4, 0.9, 0.5) * 0.25);
  col = cloudLayer(RD, col, sd, vec3(0.95, 0.70, 0.48), vec3(0.22, 0.22, 0.28), 0.38, 0.55, vec2(T * 0.01, 0.0));
  float t = march_hgt(RO, RD);
  if (t < 1e4) {
    vec3 x = RO + RD * t, n = nrm_hgt(x.xz, t);
    float sh = shadow_hgt(x + n * 0.08, sd);
    float gr = vfbm(x.xz * 0.08, 3);
    vec3 alb = mix(vec3(0.36, 0.27, 0.18), vec3(0.50, 0.40, 0.28), gr) * (0.85 + 0.15 * vn(x.xz * 3.0));
    float dif = max(dot(n, sd), 0.0);
    vec3 lit = alb * (vec3(1.6, 1.15, 0.78) * dif * sh + vec3(0.16, 0.20, 0.30) * (0.5 + 0.5 * n.y) + vec3(0.10, 0.07, 0.05) * max(-n.x, 0.0));
    col = fogMix(lit, hor * 0.9, t, 0.0032);
  }
  col += threadLight(t, 0.07, 0.0, 1.0, THREAD, 0.5);
  return col;
}` };

// ================================================================ 6 — يا أيها الإنسان إنك كادح إلى ربك كدحاً فملاقيه
// Before dawn. A great terraced mountain; the thread climbs it in a long spiral, the lantern labouring up it ring after
// ring. The camera cranes up beside it; at «فملاقيه» the lantern stands on the summit as the first light reaches it.
P.s6 = { note: 'pre-dawn: the thread spirals up a terraced mountain, the lantern climbing; at the summit the first light', glsl: H + LANT + /* glsl */ `
float mtn(float r) { return 50.0 * exp(-pow(r / 40.0, 1.4)); }
float hgt(vec2 xz) {
  vec2 w = xz + 9.0 * vec2(vfbm(xz * 0.02, 3), vfbm(xz * 0.02 + 5.0, 3));
  float r = length(w);
  float h = mtn(r) * (0.8 + 0.4 * vfbm(w * 0.03, 3)) + 3.0 * vfbm(xz * 0.05, 4) - 2.0;
  float st = 2.3 + 0.6 * vfbm(xz * 0.04, 2); float q = h / st; float f = fract(q);
  float ter = (floor(q) + ss(0.6 + 0.25 * vn(xz * 0.3), 1.0, f)) * st; // contour terraces, uneven risers
  return mix(h, ter, 0.75 * ss(3.0, 9.0, r) * ss(2.0, 6.0, h)) + 0.25 * vfbm(xz * 0.9, 2);
}` + marchFn('hgt', 100, 0.55, 800) + /* glsl */ `
float ra(float s) { return mix(78.0, 0.8, pow(s, 0.8)); }
vec3 thr(float s) { float a = -s * TAU * 3.5 + 2.4; float r = ra(s); vec2 xz = vec2(cos(a), sin(a)) * r; return vec3(xz.x, hgt(xz) + 0.35, xz.y); }
` + threadFn(56) + /* glsl */ `
vec3 shade(vec2 p) {
  RACE = 0.0; // no room to drive here: the thread runs through walls, stones or up a tower
  float k = ease_(A);
  float an = 1.05 - 0.55 * k, rr = mix(150.0, 105.0, k);
  vec3 ro = vec3(cos(an) * rr, mix(10.0, 46.0, k), sin(an) * rr);
  camera(p, ro, vec3(0.0, mix(30.0, 44.0, k) - 0.10 * rr, 0.0), mix(28.0, 32.0, k), 0.0);
  float meet = ss(wAt(8) - 0.3, wAt(8) + 1.0, L);
  vec3 sd = normalize(vec3(-0.75, mix(-0.03, 0.05, meet), -0.65));
  vec3 zen = vec3(0.02, 0.035, 0.08), hor = mix(vec3(0.36, 0.17, 0.12), vec3(0.85, 0.42, 0.20), meet);
  vec3 col = skyGrad(RD, sd, zen, hor, vec3(0.0)) + vec3(1.0, 0.45, 0.18) * pow(max(dot(RD, sd), 0.0), 12.0) * meet * 0.5;
  col = cloudLayer(RD, col, sd, mix(vec3(0.30, 0.12, 0.10), vec3(1.0, 0.55, 0.30), meet), vec3(0.04, 0.04, 0.07), 0.3, 0.5, vec2(-T * 0.01, 0.0));
  col += starsDir(RD, 0.5 * (1.0 - meet)) * ss(0.15, 0.5, RD.y);
  float t = march_hgt(RO, RD);
  if (t < 1e4) {
    vec3 x = RO + RD * t, n = nrm_hgt(x.xz, t);
    vec3 alb = mix(vec3(0.26, 0.20, 0.17), vec3(0.40, 0.31, 0.24), vfbm(x.xz * 0.12 + x.y * 0.1, 3));
    float riser = 1.0 - ss(0.55, 0.9, n.y);
    alb *= 1.0 - 0.45 * riser;
    // first light: only the top catches it, creeping down from the summit
    float catchL = ss(52.0 - 40.0 * meet, 56.0 - 40.0 * meet, x.y) * meet;
    float sh = catchL > 0.001 ? shadow_hgt(x + n * 0.1, normalize(sd + vec3(0.0, 0.12, 0.0))) : 0.0; // only where the light has reached
    vec3 lit = alb * (vec3(1.8, 0.95, 0.5) * catchL * max(dot(n, normalize(sd + vec3(0.0, 0.15, 0.0))), 0.0) * sh + vec3(0.07, 0.08, 0.13) * (0.4 + 0.6 * n.y));
    col = fogMix(lit, hor * 0.45, t, 0.0045);
  }
  float prog = mix(0.0, 1.0, ease_(ss(0.0, wAt(8) + 0.6, L)));
  // the whole thread in one pass (one terrain lookup per joint): lit behind the lantern, dim ahead of it
  vec3 acc = vec3(0.0); vec3 a = thr(0.0);
  for (int i = 1; i <= 84; i++) {
    float s1 = float(i) / 84.0; vec3 b = thr(s1);
    bool done = s1 - 0.5 / 84.0 < prog;
    acc = max(acc, lineLight(raySeg(a, b), done ? 0.16 : 0.12, t, done ? THREAD : THREAD * 0.55, done ? 0.6 : 0.4));
    a = b;
  }
  col += acc;
  vec3 lp = thr(prog) + vec3(0.0, 0.7, 0.0);
  col += lantern(lp, t + 1.0, 0.35, 1.0) * 1.4;
  return col;
}` };

// ================================================================ 10 — وأما من أوتي كتابه وراء ظهره: بشماله من وراء ظهره
// Cold grey dusk. From behind and low: a dim lantern on the thread, its back to us. Behind it, on its LEFT, a dark
// scroll-case drops to the ground and rolls to rest at our feet; from the lantern back, the thread has gone ash-grey.
P.s10 = { note: 'cold dusk, from behind: a dark scroll-case drops behind the dim lantern on its left; the thread behind it greys', glsl: H + LANT + /* glsl */ `
float DROP;
vec3 casePos() {
  float f = ss(0.0, 0.45, DROP), r = ss(0.45, 1.0, DROP);
  float y = mix(0.9, 0.11, f * f) + 0.12 * sin(ss(0.45, 0.7, DROP) * 3.1416) * (1.0 - r);
  return vec3(-0.7 - 0.25 * r, y, 1.6 + 1.6 * ease_(r));
}
float map(vec3 p) {
  float g = p.y + 0.05 * vfbm(p.xz * 1.3, 3);
  vec3 c = p - casePos(); float rr = ss(0.45, 1.0, DROP) * 6.0 + (1.0 - ss(0.0, 0.45, DROP)) * 0.0;
  c.yz = rot2(rr) * c.yz; c.xz = rot2(0.5) * c.xz;
  float body = max(length(c.yz) - 0.1, abs(c.x) - 0.36) - 0.015;
  return min(g, body);
}` + sdfFn('map', 100, 120) + /* glsl */ `
vec3 thr(float s) { float z = mix(6.0, -90.0, s); return vec3(0.3 * sin(z * 0.06), 0.03, z); }
` + threadFn(28) + /* glsl */ `
vec3 shade(vec2 p) {
  DROP = ss(wAt(4) - 0.6, wAt(5) + 0.6, L);
  vec3 ro = vec3(0.9, 1.7, 4.6 - 0.4 * A);
  camera(p, ro, vec3(-0.25, -0.9, -0.6), 30.0, 0.0);
  vec3 sd = normalize(vec3(-0.3, 0.05, -1.0));
  vec3 col = skyGrad(RD, sd, vec3(0.05, 0.06, 0.09), vec3(0.20, 0.20, 0.24), vec3(0.0));
  col = cloudLayer(RD, col, sd, vec3(0.22, 0.22, 0.26), vec3(0.06, 0.06, 0.08), 0.6, 0.5, vec2(T * 0.01, 0.0));
  float t = march_map(RO, RD);
  if (t < 1e4) {
    vec3 x = RO + RD * t, n = nrm_map(x, t);
    float ao = ao_map(x, n);
    vec3 alb = x.y > 0.04 ? vec3(0.10, 0.08, 0.07) : mix(vec3(0.16, 0.15, 0.15), vec3(0.22, 0.21, 0.20), vfbm(x.xz * 1.0, 3));
    float rim10 = pow(1.0 - max(dot(n, -RD), 0.0), 3.0);
    col = alb * (vec3(0.62, 0.64, 0.72) * ao * (0.5 + 0.5 * n.y)) + vec3(0.16, 0.17, 0.2) * rim10 * step(0.04, x.y);
    col += alb * vec3(0.6, 0.35, 0.15) * 0.25 * exp(-length(x - vec3(0.0, 0.3, 0.0)) * 1.2);
    col = fogMix(col, vec3(0.18, 0.18, 0.21), t, 0.02);
  }
  // the thread: red ahead of the lantern, ash-grey behind it (towards us) once the case has fallen
  float grey = ss(0.2, 0.9, DROP);
  col += threadLight(t, 0.012, 0.064, 1.0, THREAD * 0.8, 0.4);
  col += threadLight(t, 0.012, 0.0, 0.064, mix(THREAD * 0.8, vec3(0.10, 0.10, 0.11), grey), 0.4);
  col += lantern(vec3(0.0, 0.32, 0.0), t + 0.2, 0.05, 4.0) * 0.45;
  return col;
}` };

// ================================================================ 11 — فسوف يدعو ثبوراً: خساراً وهلاكاً
// Dusk turning violet, a hard wind. Close on the dim lantern: the thread at its feet frays into many fibres that whip and
// tangle in the gusts; ash streams past; the lantern gutters.
P.s11 = { note: 'violet dusk, hard wind: the thread frays into whipping fibres, ash streams past, the lantern gutters', glsl: H + LANT + /* glsl */ `
float FRAY;
vec3 fib(float s, float k) {
  float z = mix(1.0, -14.0, s);
  float spread = FRAY * pow(s, 1.2) * 1.4;
  vec2 o = vec2(sin(k * 2.4), cos(k * 1.7)) * spread;
  o += spread * 0.6 * vec2(snoise(vec2(s * 3.0 - T * 2.5, k)), snoise(vec2(s * 3.0 - T * 2.2, k + 9.0)));
  return vec3(o.x * 1.6, 0.05 + abs(o.y) * 0.8, z);
}
vec3 shade(vec2 p) {
  FRAY = ss(0.0, 0.7, A) + 0.15;
  vec3 ro = vec3(1.6 + 0.04 * sin(T * 7.0), 0.75 + 0.03 * sin(T * 9.0), 3.4);
  camera(p, ro, vec3(-0.2, 0.55, -4.0), 34.0, 0.03 * sin(T * 3.0));
  vec3 sd = normalize(vec3(-0.6, 0.04, -1.0));
  vec3 col = skyGrad(RD, sd, vec3(0.05, 0.04, 0.10), vec3(0.24, 0.14, 0.22), vec3(0.0));
  col = cloudLayer(RD, col, sd, vec3(0.30, 0.16, 0.22), vec3(0.05, 0.04, 0.07), 0.55, 0.6, vec2(T * 0.12, 0.0));
  float occ = 1e5;
  if (RD.y < 0.0) {
    float t = -RO.y / RD.y; vec3 x = RO + RD * t; occ = t;
    vec3 alb = mix(vec3(0.10, 0.09, 0.10), vec3(0.16, 0.14, 0.15), vfbm(x.xz * 1.5 + vec2(T * 0.6, 0.0), 3));
    col = alb * vec3(0.5, 0.45, 0.6);
    col = fogMix(col, vec3(0.16, 0.11, 0.16), t, 0.04);
  }
  // fibres: 7 strands, 20 segments each
  for (int k = 0; k < 7; k++) {
    float fk = float(k);
    vec3 a = fib(0.0, fk);
    for (int i = 1; i <= 20; i++) {
      vec3 b = fib(float(i) / 20.0, fk);
      col = max(col, col + lineLight(raySeg(a, b), 0.006, occ, THREAD * (0.55 - 0.03 * fk), 0.35));
      a = b;
    }
  }
  // ash flakes driven by the wind (screen-space layers)
  for (int l = 0; l < 3; l++) {
    float fl = float(l);
    vec2 q = p * (0.012 + fl * 0.006) + vec2(T * (3.0 + fl * 2.0), sin(T * 0.7 + fl) * 0.6);
    vec2 c = floor(q), f = fract(q) - 0.5;
    vec2 o = (hash22(c + fl * 13.0) - 0.5) * 0.7;
    float d = length((f - o) * vec2(0.6, 1.4));
    col += vec3(0.30, 0.27, 0.28) * exp(-d * d * 900.0 / (1.0 + fl)) * step(0.55, hash12(c + 7.0 + fl));
  }
  float gut = 0.3 + 0.3 * abs(sin(T * 13.0) * sin(T * 7.7)) + 0.2 * step(0.7, fract(T * 3.1));
  col += lantern(vec3(0.0, 0.32, 0.0), occ + 0.2, 0.05, 5.0) * gut * (1.0 - 0.4 * A);
  return col;
}` };

// ================================================================ 12 — ويصلى سعيراً
// Night. High above a vast dark pit with a deep glow at its bottom; the thread runs over its edge. Fire catches the
// thread at our end and races along it, over the edge and down into the blaze.
P.s12 = { note: 'night, high over a vast glowing pit: fire runs along the thread like a fuse, over the edge and down', glsl: H + /* glsl */ `
float hgt(vec2 xz) {
  float r = length(xz * vec2(1.0, 1.2));
  float pit = -60.0 * ss(60.0, 25.0, r);
  return pit + 5.0 * vfbm(xz * 0.03, 4) * ss(20.0, 60.0, r) + 1.5 * vfbm(xz * 0.2, 2);
}` + marchFn('hgt', 110, 0.5, 600) + /* glsl */ `
vec3 thr(float s) {
  float r = mix(140.0, 0.0, s);
  vec2 xz = vec2(-r * 0.55, r * 0.85) + vec2(6.0 * sin(r * 0.05), 0.0);
  return vec3(xz.x, hgt(xz) + 0.3, xz.y / 1.0);
}
` + threadFn(48) + /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(-95.0, 85.0, 150.0);
  camera(p, ro, vec3(-10.0, -25.0, 0.0), 30.0, 0.0);
  vec3 col = vec3(0.004, 0.004, 0.008) + starsDir(RD, 0.4) * ss(0.0, 0.3, RD.y);
  float t = march_hgt(RO, RD);
  if (t < 1e4) {
    vec3 x = RO + RD * t, n = nrm_hgt(x.xz, t);
    float deep = ss(-10.0, -55.0, x.y);
    float r = length(x.xz);
    vec3 glow = vec3(1.4, 0.35, 0.06) * exp(-length(x - vec3(0.0, -60.0, 0.0)) * 0.035);
    vec3 alb = mix(vec3(0.07, 0.06, 0.06), vec3(0.12, 0.10, 0.09), vfbm(x.xz * 0.1, 3));
    col = alb * (glow * 3.0 * max(dot(n, normalize(vec3(0.0, -60.0, 0.0) - x)), 0.0) + vec3(0.02, 0.02, 0.03));
    float lava = deep * ss(0.35, 0.75, vfbm(x.xz * 0.08 + vec2(T * 0.05, 0.0), 4));
    col += vec3(1.8, 0.45, 0.08) * lava * 1.4 + vec3(0.6, 0.12, 0.02) * deep * 0.5;
    col = fogMix(col, vec3(0.20, 0.05, 0.02) * (0.3 + 0.7 * exp(-length(x.xz) * 0.01)), t, 0.002);
  }
  float burn = ss(0.0, D * 0.95, L);
  col += threadLight(t, 0.2, burn, 1.0, THREAD * 0.6, 0.4);
  col += threadLight(t, 0.3, 0.0, max(burn, 0.001), vec3(1.6, 0.6, 0.12), 0.8);
  vec3 head = thr(burn);
  col += vec3(2.0, 1.1, 0.4) * lanternGlow(head, t + 2.0, 0.7) * 1.2;
  // heat haze rising out of the pit
  col += vec3(0.25, 0.06, 0.02) * vfbm(p * 0.004 + vec2(0.0, -T * 0.4), 4) * ss(400.0, -200.0, p.y) * 0.5;
  return col;
}` };

// ================================================================ 13 — إنه كان في أهله مسروراً: فرحاً لا يفكر في العواقب ولا يخاف مما أمامه
// Night. Close on a warm feast: a lit canopy, a low table, many lanterns crowded round it, bobbing merrily. The camera
// pulls back and swings aside: the feast is set on the very lip of a cliff, the dark drop right behind it.
P.s13 = { note: 'night feast under a lit canopy, lanterns crowded merrily; the pull-back reveals it on the lip of a cliff', glsl: H + LANT + /* glsl */ `
float map(vec3 p) {
  float ground = max(p.y, p.z + 1.6 - 0.3 * sin(p.x * 0.9) - 0.25 * vfbm(vec2(p.x, p.y) * 0.8, 3)); // the cliff: ground ends at z = -1.6
  float cliff = ground;
  vec3 q = p - vec3(0.0, 0.0, 1.0);
  float table = sdBox3(q - vec3(0.0, 0.36, 0.0), vec3(1.3, 0.04, 0.45)) - 0.02;
  // canopy: a sagging cloth on four poles
  float sag = 0.25 * (1.0 - pow(abs(q.x) / 2.0, 2.0)) * (1.0 - pow(abs(q.z) / 1.4, 2.0));
  float cloth = max(abs(q.y - 2.2 + sag) - 0.02, max(abs(q.x) - 2.0, abs(q.z) - 1.4));
  vec2 pc = vec2(abs(q.x) - 1.95, abs(q.z) - 1.35);
  float poles = length(pc) - 0.04; poles = max(poles, q.y - 2.2);
  return min(min(cliff, table), min(cloth, poles));
}` + sdfFn('map', 100, 200) + /* glsl */ `
vec3 thr(float s) { float z = mix(14.0, -1.6, s); float x = 2.4 + 0.5 * sin(z * 0.4); vec3 a = vec3(x, 0.03, z); if (z < -1.55) a.y -= 0.0; return a; }
` + threadFn(20) + /* glsl */ `
vec3 shade(vec2 p) {
  RACE = 0.0; // no room to drive here: the thread runs through walls, stones or up a tower
  float k = ease_(ss(0.15, 1.0, A));
  float an = mix(0.15, 1.15, k), rr = mix(3.2, 11.0, k);
  vec3 ta = vec3(0.0, mix(1.1, -1.0, k), mix(1.0, -0.5, k));
  vec3 ro = ta + vec3(sin(an) * rr, mix(0.4, 1.8, k), cos(an) * rr);
  camera(p, ro, ta, mix(32.0, 24.0, k), 0.0);
  vec3 col = vec3(0.006, 0.008, 0.02) + vec3(0.02, 0.03, 0.06) * ss(-0.3, 0.4, RD.y);
  col += starsDir(RD, 0.5) * ss(0.0, 0.3, RD.y);
  float t = march_map(RO, RD);
  vec3 C = vec3(0.0, 1.0, 1.0);
  if (t < 1e4) {
    vec3 x = RO + RD * t, n = nrm_map(x, t);
    float ao = ao_map(x, n);
    vec3 alb = vec3(0.30, 0.24, 0.18);
    if (x.y > 2.0) alb = vec3(0.75, 0.55, 0.40);
    vec3 l = C - x; float dl = length(l);
    col = alb * (vec3(1.4, 0.85, 0.42) * max(dot(n, l / dl), 0.0) * 2.0 / (1.0 + dl * dl * 0.6) + vec3(0.02, 0.025, 0.05) * ao);
    if (x.y > 2.0) col += vec3(0.5, 0.3, 0.15) * 0.25; // the canopy glows through
    col = fogMix(col, vec3(0.01, 0.012, 0.025), t, 0.03);
  }
  col += threadLight(t, 0.012, 0.0, 1.0, THREAD, 0.5);
  for (int i = 0; i < 11; i++) {
    float fi = float(i);
    vec3 c = vec3(-1.4 + 2.8 * hash12(vec2(fi, 1.0)), 0.55 + 0.25 * hash12(vec2(fi, 2.0)) + 0.1 * abs(sin(T * 4.0 + fi * 1.7)), 1.0 + (hash12(vec2(fi, 3.0)) - 0.5) * 1.6);
    col += lantern(c, t + 0.1, 0.05, fi) * 0.9;
  }
  return col;
}` };

// ================================================================ 14 — إنه ظن أن لن يحور: كان يعتقد أنه لا يرجع إلى الله … والحور: الرجوع
// Mauve dusk over a salt flat. Low behind the thread: it runs dead straight away from us to the horizon, and there its
// loose end lifts off the ground and drifts on, away, as if it would never come back.
P.s14 = { note: 'salt flat at dusk, low behind the thread: it runs straight away and its loose end lifts and drifts off', glsl: H + /* glsl */ `
vec3 thr(float s) {
  float z = mix(4.0, -1800.0, pow(s, 1.5));
  float lift = ss(-800.0, -1800.0, z) * (1.0 + 0.6 * A);
  return vec3(0.0 + 40.0 * lift * sin(T * 0.4 + s * 3.0) * 0.3, 0.03 + 120.0 * lift * lift, z);
}
` + threadFn(48) + /* glsl */ `
vec3 shade(vec2 p) {
  float lens = 50.0;
  vec3 ro = vec3(0.4, 0.6, 6.0 - 0.6 * L);
  camera(p, ro, ro + vec3(0.0, -horizonTan(220.0, lens), -1.0), lens, 0.0);
  vec3 sd = normalize(vec3(0.6, -0.04, -1.0));
  vec3 col = mix(vec3(0.30, 0.20, 0.28), vec3(0.05, 0.06, 0.12), ss(0.0, 0.35, RD.y));
  col += vec3(0.35, 0.16, 0.14) * exp(-max(RD.y, 0.0) * 20.0) * ss(-0.4, 0.6, RD.x);
  col = cloudLayer(RD, col, sd, vec3(0.45, 0.25, 0.30), vec3(0.08, 0.07, 0.12), 0.3, 0.4, vec2(T * 0.004, 0.0));
  float occ = 1e5;
  if (RD.y < 0.0) {
    float t = -RO.y / RD.y; vec3 x = RO + RD * t; occ = t;
    // salt crust: polygon cells with raised rims
    vec2 q = x.xz * 0.8; vec2 c = floor(q), f = fract(q); float md = 9.0, md2 = 9.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)); vec2 o = hash22(c + g); float d = length(g + o - f); if (d < md) { md2 = md; md = d; } else if (d < md2) md2 = d; }
    float rim = 1.0 - ss(0.0, 0.08, md2 - md);
    vec3 alb = vec3(0.62, 0.58, 0.60) * (0.85 + 0.15 * vfbm(x.xz * 0.3, 2)) + rim * 0.12;
    col = alb * (vec3(0.42, 0.30, 0.38) * 0.8);
    col = mix(col, vec3(0.30, 0.22, 0.28), 1.0 - exp(-t * 0.0025));
  }
  col += threadLight(occ, 0.025, 0.0, 1.0, THREAD, 0.5);
  return col;
}` };

// ================================================================ 15 — بلى إن ربه كان به بصيراً: سيعيده الله كما بدأه … عليماً خبيراً
// Night, clear. Straight down from far above the salt flat: the thread's loose end swings round in one great arc and
// comes back to where it began, closing a perfect circle; everything inside it lies evenly lit, nothing in shadow.
P.s15 = { note: 'night, straight down from high above: the thread swings back in a great arc and closes into a perfect circle', glsl: H + /* glsl */ `
float CL;
vec3 thr(float s) {
  float a = -1.5708 + s * TAU * CL;
  vec2 c = vec2(0.0, 0.0); float R = 60.0;
  vec2 xz = c + vec2(cos(a), sin(a)) * R;
  return vec3(xz.x, 0.2, xz.y);
}
` + threadFn(64) + /* glsl */ `
vec3 shade(vec2 p) {
  CL = 0.08 + 0.92 * ease_(ss(0.05, 0.75, A));
  vec3 ro = vec3(0.0, 230.0 + 40.0 * A, 0.0);
  camera(p, ro, vec3(0.0, 0.0, -0.001), 30.0, 0.0);
  float t = -RO.y / RD.y; vec3 x = RO + RD * t;
  vec2 q = x.xz * 0.6; vec2 c = floor(q), f = fract(q); float md = 9.0, md2 = 9.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)); vec2 o = hash22(c + g); float d = length(g + o - f); if (d < md) { md2 = md; md = d; } else if (d < md2) md2 = d; }
  float rim = 1.0 - ss(0.0, 0.07, md2 - md);
  vec3 alb = vec3(0.55, 0.55, 0.60) * (0.85 + 0.15 * vfbm(x.xz * 0.05, 3)) + rim * 0.1;
  vec3 col = alb * vec3(0.05, 0.06, 0.10);
  // inside the closed circle: an even, shadowless light
  float inside = ss(61.0, 57.0, length(x.xz)) * ss(0.85, 1.0, CL);
  col = mix(col, alb * vec3(0.55, 0.50, 0.46), inside * ss(0.75, 1.0, A) * 0.8 + inside * 0.2);
  col += threadLight(t, 0.25, 0.0, 1.0, THREAD, 0.5);
  vec3 tip = thr(1.0);
  col += vec3(1.0, 0.3, 0.15) * lanternGlow(tip, t + 1.0, 0.8) * (1.0 - ss(0.85, 1.0, CL)) * 0.6;
  return col;
}` };

// ================================================================ 16 — فلا أقسم بالشفق: الحمرة
// After sunset at sea. The red of the twilight lies along the horizon and on the water; the thread runs out over
// the sea in a long curve and becomes one with the red band. Low over the water, a slow lateral move.
P.s16 = { note: 'after sunset at sea: the thread curves out over the water and merges with the red band of the shafaq', glsl: H + /* glsl */ `
vec3 thr(float s) { float z = mix(6.0, -1400.0, pow(s, 1.8)); return vec3(-9.0 * sin(z * 0.012) - 0.06 * z * (1.0 - s), 0.1, z); }
` + threadFn(40) + /* glsl */ `
vec3 sky(vec3 rd) {
  vec3 sd = normalize(vec3(0.12, -0.07, -1.0));
  float y = rd.y, mu = max(dot(rd, sd), 0.0);
  vec3 c = mix(vec3(0.07, 0.05, 0.10), vec3(0.008, 0.016, 0.05), ss(0.02, 0.5, y));
  float band = exp(-max(y, 0.0) * 16.0) * (0.45 + 1.1 * pow(mu, 4.0));
  c += vec3(0.95, 0.13, 0.05) * band * 0.8 + vec3(1.0, 0.42, 0.12) * exp(-max(y, 0.0) * 60.0) * pow(mu, 10.0) * 0.9;
  c = cloudLayer(rd, c, sd, vec3(0.75, 0.12, 0.06) * (0.4 + pow(mu, 2.0)), vec3(0.03, 0.02, 0.04), 0.4, 0.35, vec2(T * 0.006, 0.0));
  c += starsDir(rd, 0.6) * ss(0.25, 0.6, y);
  return c;
}
vec3 shade(vec2 p) {
  float lens = 26.0;
  vec3 ro = vec3(-3.0 + L * 0.4, 1.6, 6.0);
  camera(p, ro, ro + vec3(0.03, -horizonTan(250.0, lens), -1.0), lens, 0.0);
  vec3 col; float occ = 1e5;
  if (RD.y < 0.0) {
    float t = -RO.y / RD.y; vec3 x = RO + RD * t; occ = t;
    vec3 n = waterN(x.xz * vec2(0.4, 1.0), 0.35, 0.8);
    vec3 r = reflect(RD, n); r.y = abs(r.y);
    float fr = fresnel(RD, n);
    col = sky(r) * (0.15 + 0.85 * fr) + vec3(0.002, 0.003, 0.008);
    col = mix(col, sky(normalize(vec3(RD.x, 0.002, RD.z))) * 0.7, 1.0 - exp(-t * 0.0015));
  } else col = sky(RD);
  col += threadLight(occ, 0.06, 0.0, 1.0, THREAD, 0.6);
  return col;
}` };



// ================================================================ 1 — إذا السماء انشقت (يوم القيامة)
// Steel daylight under a heavy, unbroken cloud ceiling. Worm's-eye, wide lens, looking up along the thread that runs
// over the plain to the horizon: straight above it the ceiling parts along one seam, which runs to the horizon and
// opens wider, the torn edges lit, a pale bright depth behind.
P.s1 = { note: "worm's-eye under a heavy cloud ceiling: it splits along one seam above the thread and opens", glsl: H + /* glsl */ `
vec3 thr(float s) { float z = mix(3.0, -900.0, pow(s, 1.5)); return vec3(0.6 * sin(z * 0.02), 0.05, z); }
` + threadFn(36) + /* glsl */ `
vec3 shade(vec2 p) {
  float lens = 15.0;
  vec3 ro = vec3(0.0, 1.0, 4.0);
  camera(p, ro, ro + vec3(0.0, 0.55 + 0.05 * A, -1.0), lens, 0.0);
  float open = ease_(ss(wAt(2) - 0.4, D, L)) + 0.08 * ss(wAt(0), wAt(2), L);
  vec3 sd = normalize(vec3(0.2, 0.7, -0.6));
  vec3 col;
  float occ = 1e5;
  if (RD.y > 0.0) {
    float hc = 60.0; float tc = (hc - RO.y) / RD.y; vec3 c = RO + RD * tc;
    vec2 q = c.xz * 0.012;
    float d = vfbm(q + vec2(0.0, T * 0.02), 5);
    float sx = abs(c.x - 6.0 * sin(c.z * 0.006) - 3.0 * vfbm(c.xz * 0.02, 2));
    float w = open * (10.0 + 0.04 * max(-c.z, 0.0)) * (0.7 + 0.6 * vfbm(c.xz * 0.01 + 4.0, 2));
    float gap = ss(w, w * 0.35, sx) * ss(0.0, 0.03, open);
    float edge = ss(w * 2.6, w, sx) * (1.0 - gap);
    vec3 cl = mix(vec3(0.18, 0.19, 0.21), vec3(0.42, 0.43, 0.45), ss(0.25, 0.75, d)) * (0.75 + 0.25 * vfbm(q * 4.0, 3));
    cl += vec3(0.9, 0.82, 0.7) * edge * edge * 0.9;
    vec3 deep = mix(vec3(1.6, 1.5, 1.3), vec3(0.9, 0.95, 1.1), ss(0.0, 1.0, sx / max(w, 0.01))) * (0.9 + 0.2 * vfbm(c.xz * 0.05 - vec2(0.0, T * 0.3), 3));
    col = mix(cl, deep, gap);
    col = mix(col, vec3(0.30, 0.31, 0.33), 1.0 - exp(-tc * 0.0012));
  } else {
    float t = -RO.y / RD.y; vec3 x = RO + RD * t; occ = t;
    vec3 alb = mix(vec3(0.20, 0.18, 0.16), vec3(0.30, 0.27, 0.23), vfbm(x.xz * 0.3, 3));
    float seamLight = exp(-abs(x.x) * 0.05) * open * 0.6;
    col = alb * (vec3(0.42, 0.43, 0.46) + vec3(1.2, 1.1, 0.95) * seamLight);
    col = mix(col, vec3(0.30, 0.31, 0.33), 1.0 - exp(-t * 0.004));
  }
  col += threadLight(occ, 0.03, 0.0, 1.0, THREAD, 0.5);
  return col * 0.85;
}` };

// ================================================================ 2 — وأذنت لربها وحقت: استمعت لربها وأطاعت أمره
// The same day, from above: we fly over the cloud sea, the low sun ahead of us. The sea lies split in two; its banks
// draw back steadily and evenly, then come to rest exactly. Far below in the gap, the thread on the land.
P.s2 = { note: 'over the cloud sea into a low sun: its two banks draw back evenly and stop exactly, the thread far below', glsl: H + /* glsl */ `
float OPEN;
float sx(vec2 xz) { return xz.x - 10.0 * sin(xz.y * 0.006) - 6.0 * vfbm(xz * 0.01, 2); }
float cld(vec2 xz) {
  float a = abs(sx(xz));
  float n = vfbm(xz * 0.012 + vec2(T * 0.008, 0.0), 5);
  float bank = ss(OPEN - 10.0 + 30.0 * n, OPEN + 40.0 + 30.0 * n, a);
  float billow = 16.0 * n + 6.0 * vfbm(xz * 0.045, 3) + 2.0 * vfbm(xz * 0.16, 2);
  return mix(-40.0, 70.0 + billow, bank);
}` + marchFn('cld', 150, 0.5, 3000) + /* glsl */ `
vec3 thr(float s) { float z = mix(200.0, -2200.0, s); vec2 xz = vec2(10.0 * sin(z * 0.006) + 3.0 * sin(z * 0.03), z); return vec3(xz.x, 0.5, xz.y); }
` + threadFn(44) + /* glsl */ `
vec3 shade(vec2 p) {
  float settle = 1.0 - pow(1.0 - ss(0.0, 0.8, A), 3.0);
  OPEN = 12.0 + 75.0 * settle;
  float lens = 26.0;
  vec3 ro = vec3(-30.0, 170.0, 260.0 - 70.0 * L);
  camera(p, ro, ro + vec3(0.09, -horizonTan(-30.0, lens) - 0.38, -1.0), lens, 0.0);
  vec3 sd = normalize(vec3(0.05, 0.10, -1.0));
  vec3 sunc = vec3(1.6, 1.0, 0.6);
  vec3 col = skyGrad(RD, sd, vec3(0.16, 0.26, 0.42), vec3(0.85, 0.70, 0.55), sunc * 0.5);
  float t = march_cld(RO, RD);
  float occ = 1e5;
  if (t < 1e4) {
    vec3 x = RO + RD * t, n = nrm_cld(x.xz, t);
    if (x.y < 5.0) {
      vec3 alb = mix(vec3(0.16, 0.13, 0.10), vec3(0.24, 0.20, 0.15), vfbm(x.xz * 0.03, 3));
      col = alb * vec3(0.30, 0.32, 0.38);
      occ = t;
    } else {
      float back = pow(max(dot(RD, sd), 0.0), 3.0);
      float rim = pow(1.0 - max(dot(n, -RD), 0.0), 3.0);
      float dif = max(dot(n, sd), 0.0);
      col = vec3(0.55, 0.58, 0.66) * (0.35 + 0.65 * (0.5 + 0.5 * n.y)) + sunc * (dif * 0.35 + rim * back * 1.4);
      col *= mix(0.55, 1.0, ss(-10.0, 60.0, x.y)); // the gap walls fall into shade
    }
    col = fogSun(col, t, 0.00045, RD, sd, vec3(0.62, 0.58, 0.56), sunc * 0.6);
  }
  col += threadLight(occ, 0.8, 0.0, 1.0, THREAD, 0.5);
  return col * 0.72;
}` };

// ================================================================ 4 — وألقت ما فيها وتخلت: ألقت ما في بطنها من الأموات وتخلت منهم
// Dusk, high oblique view over the plain the thread crosses: the ground swells in countless mounds; each breaks open
// and a pale light streams up out of it, rising into the dim sky; left behind, an empty hollow. Then all is empty.
P.s4 = { note: 'dusk, high oblique: mounds swell and break, pale lights stream up out of them; empty hollows remain', glsl: H + /* glsl */ `
const float CS = 6.0;
float phase(vec2 c) { return clamp(A * 1.6 - 0.2 - hash12(c + 3.0) * 0.8, 0.0, 1.0); }
float hgt(vec2 xz) {
  vec2 c = floor(xz / CS), f = xz / CS - c - 0.5;
  vec2 o = (hash22(c) - 0.5) * 0.45; float r = length(f - o);
  float ph = phase(c);
  float swell = ss(0.0, 0.3, ph) * (1.0 - ss(0.3, 0.45, ph));
  float pit = ss(0.3, 0.55, ph);
  float b = exp(-r * r * 12.0);
  float rim = exp(-pow((r - 0.28) / 0.09, 2.0));
  return 1.4 * swell * b - 1.0 * pit * b + 0.3 * pit * rim + 0.35 * vfbm(xz * 0.25, 3);
}` + marchFn('hgt', 90, 0.55, 600) + /* glsl */ `
vec3 thr(float s) { float x = mix(-160.0, 160.0, s); float z = -60.0 + 0.0015 * x * x - 0.25 * x; return vec3(x, hgt(vec2(x, z)) + 0.1, z); }
` + threadFn(40) + /* glsl */ `
vec3 shade(vec2 p) {
  float lens = 24.0;
  vec3 ro = vec3(10.0, 40.0 + 6.0 * A, 30.0 - 6.0 * A);
  camera(p, ro, vec3(0.0, 0.0, -70.0), lens, 0.0);
  vec3 sd = normalize(vec3(0.3, 0.06, -1.0));
  vec3 sunc = vec3(0.9, 0.45, 0.25);
  vec3 col = skyGrad(RD, sd, vec3(0.03, 0.04, 0.08), vec3(0.32, 0.18, 0.16), sunc * 0.2);
  col = cloudLayer(RD, col, sd, vec3(0.45, 0.20, 0.15), vec3(0.04, 0.04, 0.07), 0.35, 0.5, vec2(T * 0.006, 0.0));
  float t = march_hgt(RO, RD);
  if (t < 1e4) {
    vec3 x = RO + RD * t, n = nrm_hgt(x.xz, t);
    vec2 c = floor(x.xz / CS); float ph = phase(c);
    vec3 alb = mix(vec3(0.20, 0.17, 0.15), vec3(0.28, 0.24, 0.20), vfbm(x.xz * 0.1, 3));
    float hol = ss(0.35, 0.7, ph) * exp(-pow(length(x.xz / CS - c - 0.5 - (hash22(c) - 0.5) * 0.45) / 0.22, 2.0));
    alb *= 1.0 - 0.7 * hol;
    col = alb * (sunc * 1.2 * max(dot(n, sd), 0.0) + vec3(0.06, 0.07, 0.11) * (0.5 + 0.5 * n.y));
    // the light that leaves each mound still glows in it as it goes
    col += vec3(0.9, 0.85, 0.75) * hol * (1.0 - ss(0.45, 0.8, ph)) * 0.6;
    col = fogSun(col, t, 0.006, RD, sd, vec3(0.10, 0.08, 0.10), sunc * 0.4);
  }
  col += threadLight(t, 0.12, 0.0, 1.0, THREAD, 0.5);
  // rising lights: march slices of the air column, each cell's light streaming up as a short vertical streak
  for (int k = 0; k < 18; k++) {
    float y = 1.0 + float(k) * 2.4; if (RD.y >= 0.0 && RO.y < y) break;
    float ty = (y - RO.y) / RD.y; if (ty < 0.0 || ty > t) continue;
    vec3 q = RO + RD * ty;
    vec2 cc = floor(q.xz / CS); float pc = phase(cc);
    if (pc < 0.3 || hash12(cc + 7.0) > 0.45) continue; // only some mounds give up a light: fewer, clearer streaks
    float my = (pc - 0.3) / 0.7; my = my * my * 46.0;
    vec2 o = (hash22(cc) - 0.5) * 0.45;
    vec3 m0 = vec3((cc.x + 0.5 + o.x) * CS, max(my - 4.0, 0.0), (cc.y + 0.5 + o.y) * CS), m1 = vec3(m0.x, my, m0.z);
    vec2 dt = raySeg(m0, m1);
    float fade = 1.0 - ss(0.8, 1.0, pc);
    float w2 = max(0.02, pow(ty * 0.0035, 2.0)), dim = 0.02 / w2; // never thinner than a pixel; far ones fainter
    col += vec3(0.95, 0.9, 0.8) * (exp(-dt.x * dt.x / w2) * 1.3 * sqrt(dim) + exp(-dt.x / 0.5) * 0.1) * fade * ss(420.0, 120.0, ty) * ss(-2.0, 2.0, y - m0.y) * ss(2.0, -2.0, y - m1.y);
  }
  return col;
}` };

// ================================================================ 5 — وأذنت لربها وحقت (الأرض): كما تقدم
// The emptied land listens too. Low sun straight ahead, a long lens skimming the ground: wide slow rings still run through
// the dust, glinting along their crests; ring by ring the tremor dies, the glints go out and the ground lies still.
P.s5 = { note: 'backlit, long lens skimming the ground: glinting tremor rings die away to stillness, the thread across', glsl: H + /* glsl */ `
float AMP;
float hgt(vec2 xz) {
  float r = length(xz - vec2(6.0, -140.0));
  float h = sin(r * 0.21 - T * 2.0) * exp(-r * 0.004) * AMP * 0.9;
  return h + 0.06 * vfbm(xz * 0.7, 2) * ss(220.0, 60.0, length(xz - vec2(2.0, 30.0))) + 0.4 * vfbm(xz * 0.02, 2);
}` + marchFn('hgt', 110, 0.55, 1200) + /* glsl */ `
vec3 thr(float s) { float x = mix(-120.0, 120.0, s); float z = -55.0 - 0.3 * x - 0.002 * x * x; return vec3(x, hgt(vec2(x, z)) + 0.06, z); }
` + threadFn(40) + /* glsl */ `
vec3 shade(vec2 p) {
  AMP = 1.0 - ss(0.0, 0.85, A);
  float lens = 70.0;
  vec3 ro = vec3(2.0, 1.5, 30.0 - 3.0 * L);
  camera(p, ro, ro + vec3(0.0, -horizonTan(330.0, lens), -1.0), lens, 0.0);
  vec3 sd = normalize(vec3(0.05, 0.17, -1.0));
  vec3 sunc = vec3(1.2, 0.85, 0.55);
  vec3 col = skyGrad(RD, sd, vec3(0.18, 0.22, 0.32), vec3(0.75, 0.58, 0.42), sunc * 0.3);
  float t = march_hgt(RO, RD);
  if (t < 1e4) {
    vec3 x = RO + RD * t, n = nrm_hgt(x.xz, t);
    vec3 alb = vec3(0.30, 0.25, 0.20) * (0.9 + 0.1 * vfbm(x.xz * 0.5, 3));
    vec3 h = normalize(sd - RD);
    float glint = pow(max(dot(n, h), 0.0), 90.0) * 1.6 * ss(260.0, 40.0, t); // far glints alias into speckle: fade them
    col = alb * (sunc * 0.5 * max(dot(n, sd), 0.0) + vec3(0.14, 0.15, 0.20)) + sunc * glint * (0.15 + 0.85 * AMP);
    col = fogSun(col, t, 0.0025, RD, sd, vec3(0.40, 0.33, 0.30), sunc * 0.5);
  }
  float dust = vfbm(p * 0.003 + vec2(T * 0.04, -L * 0.15), 4) * AMP;
  col += vec3(0.16, 0.12, 0.08) * dust * ss(-300.0, 400.0, p.y);
  col += threadLight(t, 0.04, 0.0, 1.0, THREAD, 0.5);
  return col * 0.85;
}` };

// ================================================================ 7 — فأما من أوتي كتابه بيمينه
// Sunrise behind. A smooth round boulder on the RIGHT of the thread; on it, a closed scroll-case, black against the
// glow. The lantern comes along the thread and stops beside it; at «بيمينه» the cap lifts and warm light pours out.
P.s7 = { note: 'contre-jour sunrise: a scroll-case on a round boulder right of the thread; the cap lifts, light pours out', glsl: H + LANT + /* glsl */ `
float OPN;
vec3 CASE = vec3(1.4, 0.97, 0.0);
float map(vec3 p) {
  float g = p.y + 0.06 * vfbm(p.xz * 1.5, 3);
  vec3 q = p - vec3(1.4, 0.0, 0.0);
  float rock = length(q * vec3(1.0, 1.35, 1.1) - vec3(0.0, 0.42, 0.0)) - 0.7 + 0.05 * vfbm(q.xz * 4.0 + q.y * 3.0, 2);
  vec3 c = p - CASE; c.xy = vec2(c.y, -c.x);
  float body = max(length(c.xz) - 0.15, abs(c.y) - 0.40) - 0.02;
  vec3 cc = c - vec3(0.0, 0.44 + 0.5 * OPN, 0.12 * OPN); cc.yz = rot2(-OPN * 0.9) * cc.yz;
  float cap = max(length(cc.xz) - 0.165, abs(cc.y) - 0.06) - 0.02;
  return min(min(g, smin(rock, g, 0.15)), min(body, cap));
}` + sdfFn('map', 110, 140) + /* glsl */ `
vec3 thr(float s) { float z = mix(-80.0, 8.0, s); return vec3(-0.6 * sin(z * 0.07) - 0.2, 0.04, z); }
` + threadFn(30) + /* glsl */ `
vec3 shade(vec2 p) {
  OPN = ease_(ss(wAt(4) - 0.2, wAt(4) + 1.1, L));
  float an = mix(-0.25, 0.30, ease_(A));
  vec3 ta = vec3(0.7, 0.9, -0.5);
  vec3 ro = ta + vec3(sin(an) * 5.0, 0.55, cos(an) * 5.0);
  camera(p, ro, ta + vec3(0.0, -0.55, 0.0), 40.0, 0.0);
  vec3 sd = normalize(vec3(0.15, 0.10, -1.0));
  vec3 sunc = vec3(1.7, 1.0, 0.5);
  vec3 col = skyGrad(RD, sd, vec3(0.14, 0.20, 0.36), vec3(0.95, 0.62, 0.38), sunc * 0.45);
  col = cloudLayer(RD, col, sd, vec3(1.2, 0.65, 0.35), vec3(0.20, 0.15, 0.20), 0.3, 0.6, vec2(T * 0.01, 0.0));
  float t = march_map(RO, RD);
  if (t < 1e4) {
    vec3 x = RO + RD * t, n = nrm_map(x, t);
    float ao = ao_map(x, n);
    float rim = pow(1.0 - max(dot(n, -RD), 0.0), 4.0) * pow(max(dot(RD, sd), 0.0), 2.0);
    float isCase = step(length((x - CASE).yz), 0.3) * step(abs(x.x - CASE.x), 1.4);
    vec3 alb = mix(vec3(0.30, 0.24, 0.18), vec3(0.38, 0.30, 0.22), vfbm(x.xz * 1.4, 3));
    float cu = abs(x.x - CASE.x); alb = mix(alb, mix(vec3(0.16, 0.07, 0.03), vec3(0.65, 0.45, 0.15), max(step(abs(cu - 0.33), 0.025), step(abs(cu - 0.05), 0.02))), isCase);
    col = alb * (vec3(0.30, 0.32, 0.42) * ao * (0.5 + 0.5 * n.y) + sunc * 0.35 * max(dot(n, sd), 0.0)) + sunc * rim * 1.2;
    col += alb * vec3(1.6, 1.0, 0.45) * OPN * exp(-length(x - CASE - vec3(-0.45, 0.0, 0.0)) * 1.8);
    col = fogSun(col, t, 0.02, RD, sd, vec3(0.45, 0.33, 0.28), sunc * 0.6);
  }
  col += threadLight(t, 0.012, 0.0, 1.0, THREAD, 0.5);
  float arr = ease_(ss(0.0, wAt(4), L));
  vec3 lp = vec3(-0.15, 0.32, mix(-16.0, 0.2, arr));
  col += lantern(lp, t + 0.2, 0.05, 2.0);
  col += vec3(1.0, 0.72, 0.35) * lanternGlow(CASE + vec3(-0.42, 0.0, 0.0), t + 0.3, 0.08) * OPN;
  return col * 0.85;
}` };

// ================================================================ 8 — فسوف يحاسب حساباً يسيراً: سهلاً بلا تعسير … ذلك العرض
// A long colonnade of pointed arches over the thread, the morning sun at its far end. Each arch is shut by a pair of
// dark doors; the lantern runs down it without stopping and each pair swings wide just before it, letting in light.
P.s8 = { note: 'colonnade into the sun: dark doors swing open before the lantern, which never stops; light floods in', glsl: H + LANT + /* glsl */ `
float LZ;
float leafOpen(float id) { return ss(id * 7.0 + 14.0, id * 7.0 + 5.0, LZ) * 1.5; }
float map(vec3 p) {
  float id = floor((p.z + 3.5) / 7.0); vec3 q = p; q.z = p.z - id * 7.0;
  float w = 1.5, spring = 3.0, R = 2.3; vec2 c = vec2(w - R, spring);
  vec2 ax = vec2(abs(q.x), q.y);
  float hole = ax.y > spring ? length(ax - c) - R : ax.x - w;
  float wall = sdBox3(q - vec3(0.0, 3.5, 0.0), vec3(3.2, 3.5, 0.45));
  float frame = max(wall, -hole);
  float op = leafOpen(id);
  vec3 d = q; d.x = abs(d.x) - w; d.xz = rot2(op) * d.xz; d.x += w * 0.5;
  float leaf = max(sdBox3(d - vec3(0.0, 2.6, 0.0), vec3(w * 0.5 - 0.03, 2.6, 0.05)), hole + 0.04);
  return min(p.y, min(frame, leaf));
}
` + sdfFn('map', 110, 200) + /* glsl */ `
vec3 thr(float s) { return vec3(0.0, 0.03, mix(10.0, -160.0, s)); }
` + threadFn(10) + /* glsl */ `
vec3 shade(vec2 p) {
  RACE = 0.0; // no room to drive here: the thread runs through walls, stones or up a tower
  LZ = mix(6.0, -80.0, ss(0.0, D, L));
  vec3 ro = vec3(0.55, 1.4, LZ + 6.5);
  camera(p, ro, vec3(0.0, 2.2, LZ - 40.0), 28.0, 0.0);
  vec3 sd = normalize(vec3(0.02, 0.12, -1.0));
  vec3 sunc = vec3(1.8, 1.4, 0.95);
  vec3 col = skyGrad(RD, sd, vec3(0.35, 0.45, 0.60), vec3(1.0, 0.86, 0.68), sunc * 0.6);
  float t = march_map(RO, RD);
  if (t < 1e4) {
    vec3 x = RO + RD * t, n = nrm_map(x, t);
    float sh = shadow_map(x + n * 0.02, sd, 20.0), ao = ao_map(x, n);
    float zl = abs(fract((x.z + 3.5) / 7.0) - 0.5) * 7.0;
    float isLeaf = step(0.02, x.y) * step(abs(x.x), 3.0) * (1.0 - step(0.5, zl)) * step(abs(x.x), 1.55 + 1.5);
    vec3 alb = x.y < 0.02 ? mix(vec3(0.42, 0.36, 0.28), vec3(0.52, 0.45, 0.35), vfbm(x.xz * 0.8, 3)) : vec3(0.62, 0.55, 0.45) * (0.88 + 0.12 * vfbm(x.zy * 2.0, 3));
    if (x.y > 0.02 && abs(x.x) < 1.6 && zl < 0.5) alb = vec3(0.16, 0.09, 0.05) * (0.85 + 0.15 * sin(x.y * 30.0));
    float rim8 = pow(1.0 - max(dot(n, -RD), 0.0), 3.0) * pow(max(dot(RD, sd), 0.0), 3.0);
    col = alb * (sunc * 0.9 * max(dot(n, sd), 0.0) * sh + vec3(0.42, 0.33, 0.24) * ao * (0.6 + 0.4 * n.y)) + sunc * rim8 * 0.6;
    col = fogSun(col, t, 0.006, RD, sd, vec3(0.22, 0.19, 0.17), sunc * 0.7);
  }
  col += threadLight(t, 0.012, 0.0, 1.0, THREAD, 0.5);
  col += lantern(vec3(0.0, 0.35, LZ), t + 0.2, 0.06, 3.0);
  return col * 0.85;
}` };

// ================================================================ 9 — وينقلب إلى أهله مسروراً: ويرجع إلى أهله في الجنة … فرحاً مغتبطاً
// Golden hour on a green upland, the sun low behind a cluster of rounded domes. Before them a ring of lanterns waits.
// The lantern comes up the thread and joins it; the ring closes and every light swells and rises, gently bobbing.
P.s9 = { note: 'golden hour, domes against the low sun; a ring of lanterns; the lantern joins, all swell and rise together', glsl: H + LANT + /* glsl */ `
float map(vec3 p) {
  float g = p.y - 0.6 * vfbm(p.xz * 0.07, 3) + 0.4;
  float d = g;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    vec2 c = vec2(-9.0 + fi * 3.4 + 1.2 * sin(fi * 2.3), -12.0 - 3.0 * sin(fi * 1.7));
    float r = 1.1 + 0.5 * hash12(vec2(fi, 2.0));
    vec3 q = p - vec3(c.x, 0.0, c.y);
    float drum = max(length(q.xz) - r, abs(q.y - r * 0.5) - r * 0.6) - 0.06;
    float dome = length((q - vec3(0.0, r * 1.05, 0.0)) * vec3(1.0, 0.85, 1.0)) - r * 0.98;
    d = min(d, smin(drum, dome, 0.08));
  }
  return d;
}` + sdfFn('map', 100, 220) + /* glsl */ `
float gh(vec2 xz) { return 0.6 * vfbm(xz * 0.07, 3) - 0.4; }
vec3 thr(float s) { float z = mix(26.0, -4.0, s); float x = 2.5 * sin(z * 0.14); return vec3(x, gh(vec2(x, z)) + 0.04, z); }
` + threadFn(24) + /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(7.0 - 3.0 * A, 2.4 + 0.8 * A, 15.0 - 4.0 * A);
  camera(p, ro, vec3(-0.5, -0.9 + 0.3 * A, -4.0), 32.0, 0.0);
  vec3 sd = normalize(vec3(-0.15, 0.12, -1.0));
  vec3 sunc = vec3(1.7, 1.15, 0.6);
  vec3 col = skyGrad(RD, sd, vec3(0.20, 0.34, 0.58), vec3(1.0, 0.78, 0.50), sunc * 0.5);
  col = cloudLayer(RD, col, sd, vec3(1.3, 0.85, 0.5), vec3(0.4, 0.35, 0.4), 0.25, 0.6, vec2(T * 0.01, 0.0));
  float t = march_map(RO, RD);
  if (t < 1e4) {
    vec3 x = RO + RD * t, n = nrm_map(x, t);
    float ao = ao_map(x, n);
    float grass = ss(0.75, 0.95, n.y) * step(x.y, 0.8);
    vec3 alb = mix(vec3(0.95, 0.88, 0.76), mix(vec3(0.12, 0.24, 0.05), vec3(0.28, 0.38, 0.10), vfbm(x.xz * 0.5, 3)), grass);
    float rim = pow(1.0 - max(dot(n, -RD), 0.0), 3.0) * pow(max(dot(RD, sd), 0.0), 2.0);
    col = alb * (sunc * 0.5 * max(dot(n, sd), 0.0) + vec3(0.55, 0.58, 0.66) * ao * (0.6 + 0.4 * n.y)) + sunc * rim * 0.9;
    col = fogSun(col, t, 0.012, RD, sd, vec3(0.45, 0.42, 0.40), sunc * 0.5);
  }
  col += threadLight(t, 0.02, 0.0, 1.0, THREAD, 0.5);
  float arr = ease_(ss(0.0, wAt(2) + 0.3, L));
  float joy = ss(wAt(3) - 0.3, wAt(3) + 1.2, L);
  vec3 lp = mix(thr(0.0), thr(0.88), arr) + vec3(0.0, 0.5 + 0.6 * joy, 0.0);
  col += lantern(lp, t + 0.2, 0.08, 1.0) * (1.0 + 0.8 * joy);
  for (int i = 0; i < 9; i++) {
    float a = float(i) / 9.0 * TAU + 0.5, rr = mix(2.6, 1.8, joy);
    vec3 c = vec3(cos(a) * rr - 0.5, gh(vec2(-0.5, -4.0)) + 0.55 + 0.6 * joy + 0.12 * sin(T * 2.0 + float(i) * 1.3) * joy, -4.0 + sin(a) * rr);
    col += lantern(c, t + 0.2, 0.07, float(i)) * (0.8 + 0.9 * joy);
  }
  return col * 0.85;
}` };


// ================================================================ 17 — والليل وما وسق: وما جمع … إذا كان الليل ذهب كل شيء إلى مأواه
// Night comes down over a hill with one great tree. From every side, long skeins of birds stream in to it and vanish into
// its crown; stars come out one by one; the thread runs up the slope to its roots.
P.s17 = { note: 'nightfall: skeins of birds stream in from every side into one great tree on a hill; the stars come out', glsl: H + /* glsl */ `
float hillY(float x) { return -0.9 + 0.55 * exp(-x * x * 1.6) - 0.15 * x * x; }
float treeMask(vec2 u) {
  // u: screen-ish coords of the tree (crown centre at 0,0.55)
  float trunk = ss(0.035, 0.02, abs(u.x + 0.03 * sin(u.y * 6.0))) * ss(0.55, 0.5, u.y) * ss(-0.38, -0.3, u.y);
  vec2 c = (u - vec2(0.0, 0.62)) * vec2(1.0, 1.55);
  float crown = 0.62 - length(c) + 0.14 * vfbm(u * 9.0, 4) + 0.05 * vfbm(u * 30.0, 2);
  // branches into the crown
  float br = 0.0;
  for (int i = 0; i < 5; i++) { float a = -1.0 + float(i) * 0.5; vec2 d = vec2(sin(a), cos(a)); float t = clamp(dot(u - vec2(0.0, 0.25), d), 0.0, 0.42); br = max(br, ss(0.02, 0.008, length(u - vec2(0.0, 0.25) - d * t))); }
  return max(max(trunk, br), ss(0.0, 0.02, crown));
}
vec3 shade(vec2 p) {
  vec2 u = p / 700.0 - vec2(0.0, 0.05);
  float dark = ss(0.0, 0.9, A);
  vec3 col = mix(vec3(0.16, 0.12, 0.22), vec3(0.015, 0.02, 0.06), ss(-0.6, 1.6, u.y) * (0.6 + 0.4 * dark));
  col = mix(col, col * 0.35, dark * 0.6);
  col += vec3(0.25, 0.10, 0.08) * exp(-max(u.y + 0.7, 0.0) * 3.0) * (1.0 - dark) * 0.6;
  // stars appearing one by one
  vec2 sc = floor(p / 26.0); float h = hash12(sc);
  vec2 so = (hash22(sc + 4.0) - 0.5) * 18.0; float sdd = length(p - (sc + 0.5) * 26.0 - so);
  col += vec3(0.85, 0.9, 1.0) * exp(-sdd * sdd / 2.0) * step(h, 0.12) * ss(h * 8.0, h * 8.0 + 0.6, A * 1.3) * (0.6 + 0.4 * sin(T * 3.0 + h * 50.0));
  // hill and tree silhouettes
  float hill = ss(0.004, -0.004, u.y - hillY(u.x));
  float tm = treeMask(u - vec2(0.05, hillY(0.05) + 0.37));
  vec3 sil = vec3(0.004, 0.005, 0.01);
  col = mix(col, sil, max(hill, tm));
  // the thread up the slope to the roots
  vec2 a = vec2(-0.9, -1.25), b = vec2(0.05, hillY(0.05) + 0.02);
  float tt = 1e9; vec2 prev = a;
  for (int i = 1; i <= 16; i++) { float s = float(i) / 16.0; vec2 q = mix(a, b, s) + vec2(0.0, 0.1 * sin(s * 3.1416)); vec2 pa = u - prev, ba = q - prev; float hh = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); tt = min(tt, length(pa - ba * hh)); prev = q; }
  col += THREAD * (exp(-tt * tt / 0.000008) * 2.0 + exp(-tt / 0.01) * 0.25);
  // birds: skeins on curved paths converging on the crown
  vec2 crown = vec2(0.05, hillY(0.05) + 0.37 + 0.62);
  for (int k = 0; k < 6; k++) {
    float fk = float(k);
    float ang = fk * 1.05 + 0.3;
    vec2 from = crown + vec2(cos(ang) * 1.6, 0.5 + sin(ang) * 0.9);
    for (int j = 0; j < 9; j++) {
      float fj = float(j);
      float ph = fract(A * 0.9 + fj * 0.11 + fk * 0.07);
      float e = ph * ph;
      vec2 ctrl = mix(from, crown, 0.5) + vec2(0.25 * sin(fk * 3.0), 0.3);
      vec2 bp = mix(mix(from, ctrl, e), mix(ctrl, crown, e), e) + vec2(0.0, 0.01 * sin(T * 12.0 + fj));
      vec2 d = (u - bp) * vec2(1.0, 2.2);
      float wing = abs(d.x) * 0.6 - d.y * sign(sin(T * 14.0 + fj * 2.0 + fk)) * 0.4;
      float bird = ss(0.006, 0.002, length(d) + 0.0 * wing) * (1.0 - ss(0.85, 1.0, ph));
      col = mix(col, sil, bird);
    }
  }
  return col;
}` };

// ================================================================ 18 — والقمر إذا اتسق: إذا اجتمع واستوى … إذا تكامل نوره وأبدر
// Night over dunes; a still pool at their foot. The full moon rises behind the crest; at first the pool, stirred, breaks its
// reflection into pieces; as the moon stands clear the water stills and the reflection draws together, whole and full.
P.s18 = { note: 'full moon rising over dunes; its broken reflection in a pool draws together, whole and full', glsl: H + /* glsl */ `
float dune(float x) { return 0.18 + 0.06 * sin(x * 4.0 + 1.0) + 0.04 * vfbm(vec2(x * 3.0, 1.0), 3); }
vec3 shade(vec2 p) {
  float lens = 120.0;
  vec3 ro = vec3(0.0, 1.0, 10.0);
  camera(p, ro, ro + vec3(0.0, 0.03, -1.0), lens, 0.0);
  float rise = ease_(ss(0.0, 0.8, A));
  vec3 md = normalize(vec3(0.0, mix(-0.012, 0.11, rise), -1.0));
  float mu = dot(RD, md);
  float mr = 0.0118; // angular radius
  vec3 sky = mix(vec3(0.02, 0.03, 0.07), vec3(0.005, 0.008, 0.025), ss(0.0, 0.25, RD.y));
  sky += vec3(0.20, 0.22, 0.28) * pow(max(mu, 0.0), 300.0) * 0.6 + vec3(0.06, 0.07, 0.1) * pow(max(mu, 0.0), 20.0) * 0.4;
  sky += starsDir(RD, 0.35) * ss(0.0, 0.2, RD.y);
  float ang = acos(clamp(mu, -1.0, 1.0));
  vec3 moon = vec3(1.6, 1.55, 1.4) * (0.82 + 0.18 * vfbm(vec2(RD.x, RD.y) * 300.0, 3));
  vec3 col = mix(sky, moon, ss(mr, mr * 0.96, ang));
  // dune crest silhouette (at distance), occludes the moon
  float hx = RD.x / -RD.z, hy = RD.y / -RD.z;
  float crest = (dune(hx * 6.0) - 1.0) / 40.0 + 0.0;
  if (hy < crest) col = vec3(0.012, 0.012, 0.02) + vec3(0.05, 0.05, 0.07) * ss(crest - 0.004, crest, hy);
  // the pool: water plane at y = 0 in the foreground band
  if (RD.y < 0.0) {
    float t = -RO.y / RD.y; vec3 x = RO + RD * t;
    float pool = ss(0.5, 0.0, abs(x.z + 18.0) / 8.0 - 0.3 + 0.2 * vfbm(x.xz * 0.2, 2));
    float still = ss(0.25, 0.9, A);
    vec3 n = waterN(x.xz, 0.6 * (1.0 - still) + 0.015, 0.9);
    vec3 r = reflect(RD, n);
    float rang = acos(clamp(dot(r, md), -1.0, 1.0));
    vec3 rc = mix(sky * 0.6, moon * 0.85, ss(mr * (1.6 - 0.6 * still), mr * 0.9, rang));
    if (r.y / -r.z < crest) rc = vec3(0.01, 0.01, 0.018);
    vec3 sand = vec3(0.05, 0.045, 0.05) + vec3(0.06, 0.06, 0.08) * vfbm(x.xz * 0.5, 3);
    col = mix(sand, rc * fresnel(RD, n) * 3.0 + vec3(0.003, 0.004, 0.01), pool);
    // the thread along the pool's edge
    float occ = t;
    vec3 a = vec3(-30.0, 0.04, -24.0), b = vec3(30.0, 0.04, -26.0);
    col += lineLight(raySeg(a, b), 0.02, occ + 1.0, THREAD, 0.4);
  }
  return col;
}` };

// ================================================================ 19 — لتركبن طبقاً عن طبق: حالاً بعد حال … فطيماً بعد ما كان رضيعاً، وشيخاً بعد ما كان شاباً
// One day's even light. A tower of great stone tiers, each a different state: bare earth, first shoots, green, gold grain,
// russet leaves, white frost. The lantern rides the thread round it, tier after tier, the camera rising beside it.
P.s19 = { note: 'a tower of stone tiers, each a different state (earth, shoots, green, gold, russet, frost); the lantern spirals up', glsl: H + LANT + /* glsl */ `
float tierR(float i) { return 7.0 - i * 0.85; }
float map(vec3 p) {
  float d = p.y + 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    vec3 q = p - vec3(0.4 * sin(fi * 2.1), fi * 2.0 + 1.0, 0.4 * cos(fi * 1.7));
    float r = tierR(fi) + 0.25 * vfbm(vec2(atan(q.z, q.x) * 3.0, fi), 2);
    float disc = max(length(q.xz) - r, abs(q.y) - 0.95) - 0.12;
    d = smin(d, disc, 0.25);
  }
  return d;
}` + sdfFn('map', 100, 160) + /* glsl */ `
vec3 thr(float s) { float fi = s * 6.0; float lvl = floor(min(fi, 5.999)); float a = s * TAU * 6.0 + 0.8; float r = tierR(lvl) - 0.6;
  vec3 c = vec3(0.4 * sin(lvl * 2.1), 0.0, 0.4 * cos(lvl * 1.7));
  return vec3(c.x + cos(a) * r, 2.0 * fi + 1.0 + 0.95 + 0.05, c.z + sin(a) * r); }
` + threadFn(72) + /* glsl */ `
vec3 stageCol(float i, vec3 x) {
  float n = vfbm(x.xz * 1.5, 3);
  if (i < 0.5) return mix(vec3(0.22, 0.15, 0.10), vec3(0.30, 0.21, 0.14), n);
  if (i < 1.5) return mix(vec3(0.25, 0.18, 0.11), vec3(0.30, 0.45, 0.12), ss(0.45, 0.7, vfbm(x.xz * 6.0, 2)));
  if (i < 2.5) return mix(vec3(0.12, 0.30, 0.06), vec3(0.22, 0.42, 0.10), n);
  if (i < 3.5) return mix(vec3(0.62, 0.46, 0.14), vec3(0.80, 0.62, 0.22), n);
  if (i < 4.5) return mix(vec3(0.45, 0.16, 0.06), vec3(0.62, 0.30, 0.08), n);
  return mix(vec3(0.80, 0.82, 0.86), vec3(0.92, 0.94, 0.98), n);
}
vec3 shade(vec2 p) {
  RACE = 0.0; // no room to drive here: the thread runs through walls, stones or up a tower
  float prog = ease_(ss(0.0, D, L));
  vec3 lp = thr(prog) + vec3(0.0, 0.35, 0.0);
  float an = prog * TAU * 1.4 + 0.6;
  vec3 ro = vec3(cos(an) * 34.0, 8.0 + 8.0 * prog, sin(an) * 34.0);
  camera(p, ro, vec3(0.0, 1.0 + 3.0 * prog, 0.0), 30.0, 0.0);
  vec3 sd = normalize(vec3(0.5, 0.6, 0.4));
  vec3 col = skyGrad(RD, sd, vec3(0.20, 0.30, 0.48), vec3(0.70, 0.68, 0.64), vec3(0.0));
  col = cloudLayer(RD, col, sd, vec3(1.0, 0.98, 0.94), vec3(0.45, 0.48, 0.55), 0.35, 0.5, vec2(T * 0.01, 0.0));
  float t = march_map(RO, RD);
  if (t < 1e4) {
    vec3 x = RO + RD * t, n = nrm_map(x, t);
    float sh = shadow_map(x + n * 0.03, sd, 10.0), ao = ao_map(x, n);
    float lvl = clamp(floor((x.y - 0.0) / 2.0), 0.0, 5.0);
    vec3 alb = n.y > 0.6 ? stageCol(lvl, x) : mix(vec3(0.30, 0.27, 0.24), vec3(0.40, 0.36, 0.31), vfbm(vec2(atan(x.z, x.x) * 8.0, x.y * 2.0), 3));
    col = alb * (vec3(1.4, 1.3, 1.15) * max(dot(n, sd), 0.0) * sh + vec3(0.25, 0.30, 0.42) * ao);
    col = fogMix(col, vec3(0.70, 0.68, 0.64), t, 0.006);
  }
  col += threadLight(t, 0.04, 0.0, 1.0, THREAD, 0.5);
  col += lantern(lp, t + 0.3, 0.12, 1.0) * 1.2;
  return col * 0.85;
}` };

// ================================================================ 20 — فما لهم لا يؤمنون: فماذا يمنعهم من الإيمان بالله ورسوله واليوم الآخر
// Night rain. A great smooth black stone, wet, close: the rain beads on it and runs straight off; nothing goes in. At its
// foot the soaked ground has drunk the same rain and a green shoot opens. The thread passes between them.
P.s20 = { note: 'night rain on a smooth black stone: it runs straight off; at its foot the soaked earth opens a green shoot', glsl: H + /* glsl */ `
float GROW;
float map(vec3 p) {
  float g = p.y + 0.04 * vfbm(p.xz * 2.0, 3);
  float stone = length((p - vec3(-0.9, 0.55, -1.2)) * vec3(0.8, 1.05, 0.9)) - 1.25;
  vec3 s = p - vec3(0.85, 0.0, 0.3);
  float h = 0.55 * GROW;
  float stem = sdCapsule(s, vec3(0.0), vec3(0.03 * sin(s.y * 6.0), h, 0.0), 0.018);
  vec3 l1 = s - vec3(0.0, h, 0.0); l1.xy = rot2(-0.9) * l1.xy;
  float leaf1 = length(l1 * vec3(1.0, 3.5, 2.2) - vec3(0.11 * GROW, 0.0, 0.0)) * 0.3 - 0.035 * GROW;
  vec3 l2 = s - vec3(0.0, h * 0.8, 0.0); l2.xy = rot2(0.9) * l2.xy;
  float leaf2 = length(l2 * vec3(1.0, 3.5, 2.2) + vec3(0.1 * GROW, 0.0, 0.0)) * 0.3 - 0.03 * GROW;
  return min(min(g, stone), GROW > 0.01 ? min(stem, min(leaf1, leaf2)) : 9.0);
}` + sdfFn('map', 100, 60) + /* glsl */ `
vec3 thr(float s) { float x = mix(-8.0, 9.0, s); return vec3(x, 0.03, 0.6 - 0.04 * x * x); }
` + threadFn(20) + /* glsl */ `
vec3 shade(vec2 p) {
  RACE = 0.0; // no room to drive here: the thread runs through walls, stones or up a tower
  GROW = ss(wAt(3) - 0.4, wAt(3) + 0.9, L);
  vec3 ro = vec3(1.4, 0.9, 4.4 - 0.4 * A);
  camera(p, ro, vec3(-0.1, 0.45, -1.0), 36.0, 0.0);
  vec3 ld = normalize(vec3(0.4, 0.9, 0.6));
  vec3 col = vec3(0.006, 0.008, 0.014) + vec3(0.02, 0.025, 0.04) * ss(-0.2, 0.5, RD.y);
  float t = march_map(RO, RD);
  if (t < 1e4) {
    vec3 x = RO + RD * t, n = nrm_map(x, t);
    float ao = ao_map(x, n);
    bool isStone = length((x - vec3(-0.9, 0.55, -1.2)) * vec3(0.8, 1.05, 0.9)) < 1.32;
    bool isShoot = x.y > 0.06 && !isStone;
    vec3 alb = isStone ? vec3(0.02) : isShoot ? vec3(0.10, 0.35, 0.06) : mix(vec3(0.05, 0.035, 0.025), vec3(0.08, 0.055, 0.035), vfbm(x.xz * 3.0, 3));
    vec3 h = normalize(ld - RD);
    float spec = pow(max(dot(n, h), 0.0), isStone ? 60.0 : 20.0) * (isStone ? 0.35 : 0.2);
    // rivulets running down the stone
    float riv = isStone ? ss(0.6, 0.9, vfbm(vec2(x.x * 9.0 + x.z * 5.0, x.y * 1.5 + T * 1.8), 3)) : 0.0;
    col = alb * (vec3(0.25, 0.28, 0.36) * max(dot(n, ld), 0.0) + vec3(0.03, 0.035, 0.05) * ao) + vec3(0.5, 0.55, 0.7) * (spec + riv * 0.25 * spec + riv * 0.04);
    col += alb * vec3(0.5, 0.25, 0.12) * 0.25 * exp(-length(x - vec3(0.5, 0.1, 0.6)) * 1.0);
  }
  col += threadLight(t, 0.008, 0.0, 1.0, THREAD, 0.5);
  // rain streaks
  for (int l = 0; l < 3; l++) {
    float fl = float(l);
    vec2 q = vec2(p.x * (0.03 + fl * 0.02) + p.y * 0.004, p.y * (0.004 + fl * 0.002) + T * (6.0 + fl * 3.0));
    vec2 c = floor(q); vec2 f = fract(q);
    float on = step(0.6, hash12(c + fl * 7.0));
    float x0 = hash12(c + 3.0 + fl);
    col += vec3(0.20, 0.22, 0.28) * on * ss(0.03, 0.0, abs(f.x - x0)) * ss(0.0, 0.3, f.y) * ss(1.0, 0.6, f.y) * 0.4;
  }
  return col;
}` };

// ================================================================ 21 — وإذا قرئ عليهم القرآن لا يسجدون: لا يسجدون إعظاماً وإكراماً واحتراماً
// Moonlit night over a wide field of tall reeds. A slow wave passes across the field and every reed bows low and stays
// bowed; three black stone pillars standing in it do not move. (The reed field bows: the verse of prostration.)
P.s21 = { note: 'moonlit reed field: a wave passes and every reed bows low and stays bowed; three black pillars stand rigid', glsl: H + /* glsl */ `
float BOW;
float wave(vec2 xz) { return ss(BOW * 260.0 - 40.0, BOW * 260.0 - 5.0, -xz.y + 40.0 - 0.0); }
float hgt(vec2 xz) {
  float b = wave(xz);
  float reeds = (1.6 * (1.0 - 0.75 * b)) * (0.75 + 0.25 * vn(xz * 3.0)) + 0.25 * vfbm(xz * 0.8 + vec2(T * 0.3, 0.0), 2) * (1.0 - b);
  return reeds;
}
float pil(vec3 p) {
  float d = 1e9;
  for (int i = 0; i < 3; i++) { vec2 c = vec2(-14.0 + float(i) * 13.0, -40.0 - float(i) * 22.0); vec3 q = p - vec3(c.x, 0.0, c.y); float hh = 8.0 + 2.0 * float(i); float r = 0.75 - 0.08 * q.y / hh + 0.06 * sin(q.y * 1.3 + float(i)); d = min(d, max(length(q.xz) - r, q.y - hh) * 0.9); }
  return d;
}` + marchFn('hgt', 90, 0.55, 500) + /* glsl */ `
float march_pil(vec3 ro, vec3 rd) { float t = 0.1; for (int i = 0; i < 60; i++) { float d = pil(ro + rd * t); if (d < 0.01) return t; t += d; if (t > 500.0) break; } return 1e5; }
vec3 thr(float s) { float z = mix(10.0, -400.0, s); float x = 3.0 * sin(z * 0.03); return vec3(x, hgt(vec2(x, z)) + 0.15, z); }
` + threadFn(36) + /* glsl */ `
vec3 shade(vec2 p) {
  BOW = ease_(ss(wAt(0), wAt(5) + 0.5, L));
  float lens = 30.0;
  vec3 ro = vec3(4.0, 5.0, 22.0 - 2.0 * A);
  camera(p, ro, ro + vec3(-0.05, -horizonTan(300.0, lens), -1.0), lens, 0.0);
  vec3 md = normalize(vec3(-0.35, 0.25, -1.0));
  vec3 col = mix(vec3(0.03, 0.04, 0.08), vec3(0.006, 0.01, 0.03), ss(0.0, 0.4, RD.y));
  col += vec3(1.5, 1.45, 1.3) * ss(0.9998, 0.99985, dot(RD, md)) + vec3(0.08, 0.09, 0.12) * pow(max(dot(RD, md), 0.0), 40.0);
  col += starsDir(RD, 0.3) * ss(0.05, 0.3, RD.y);
  float t = march_hgt(RO, RD), tp = march_pil(RO, RD);
  if (tp < t) {
    vec3 x = RO + RD * tp;
    vec2 e = vec2(0.01, 0.0);
    vec3 n = normalize(vec3(pil(x + e.xyy) - pil(x - e.xyy), pil(x + e.yxy) - pil(x - e.yxy), pil(x + e.yyx) - pil(x - e.yyx)));
    col = vec3(0.012) * (0.4 + 0.6 * max(dot(n, md), 0.0)) + vec3(0.25, 0.27, 0.33) * pow(1.0 - max(dot(n, -RD), 0.0), 4.0) * 0.3;
    t = tp;
  } else if (t < 1e4) {
    vec3 x = RO + RD * t, n = nrm_hgt(x.xz, t);
    float b = wave(x.xz);
    vec3 alb = mix(vec3(0.20, 0.20, 0.16), vec3(0.32, 0.30, 0.22), vn(x.xz * 3.0));
    // bowed reeds turn their silvered undersides to the moon
    float sheen = pow(max(dot(reflect(RD, n), md), 0.0), 8.0) * (0.3 + 0.9 * b);
    col = alb * vec3(0.22, 0.24, 0.32) * (0.3 + 0.7 * max(dot(n, md), 0.0)) + vec3(0.25, 0.27, 0.34) * sheen * 0.5;
    col = fogMix(col, vec3(0.03, 0.04, 0.07), t, 0.005);
  }
  col += threadLight(t, 0.04, 0.0, 1.0, THREAD, 0.5);
  return col;
}` };

// ================================================================ 22 — بل الذين كفروا يكذبون: من سجيتهم التكذيب والعناد والمخالفة للحق
// Night. A ring of tall rough standing stones on a bare rise; the thread comes in to its centre and glows there. Every
// stone has its face turned outwards, its back to the light. The camera circles low outside the ring.
P.s22 = { note: 'night: a ring of standing stones, all faces turned outward, backs to the thread glowing at the centre', glsl: H + /* glsl */ `
float map(vec3 p) {
  float g = p.y + 0.04 * dot(p.xz, p.xz) * 0.02 - 0.15 * vfbm(p.xz * 0.3, 3);
  float a = atan(p.z, p.x); float N = 9.0; float id = floor(a / TAU * N + 0.5); float ac = id / N * TAU;
  vec3 q = p; q.xz = rot2(ac) * q.xz; q -= vec3(5.0, 0.0, 0.0);
  float hh = 2.2 + 0.8 * hash12(vec2(id, 4.0));
  float st = sdBox3(q - vec3(0.0, hh * 0.5, 0.0), vec3(0.18, hh * 0.5 - 0.2, 0.55)) - 0.22 + 0.12 * vfbm(q.yz * 1.6 + id, 3) + 0.25 * ss(hh * 0.6, hh, q.y) * abs(q.z);
  // the face: a shallow cut on the OUTWARD side only
  float face = sdBox3(q - vec3(0.42, hh * 0.65, 0.0), vec3(0.12, hh * 0.22, 0.45));
  st = max(st, -face);
  return min(g, st);
}` + sdfFn('map', 100, 120) + /* glsl */ `
vec3 thr(float s) { float x = mix(-40.0, 0.0, s); return vec3(x, 0.05, 0.3 * x + 2.0 * sin(x * 0.2) * (1.0 - s)); }
` + threadFn(24) + /* glsl */ `
vec3 shade(vec2 p) {
  RACE = 0.0; // no room to drive here: the thread runs through walls, stones or up a tower
  float an = 0.9 + 0.5 * A;
  vec3 ro = vec3(cos(an) * 12.0, 1.4, sin(an) * 12.0);
  camera(p, ro, vec3(0.0, 1.8, 0.0) - vec3(cos(an), 0.0, sin(an)) * 1.0, 28.0, 0.0);
  vec3 md = normalize(vec3(-0.6, 0.35, -0.5));
  vec3 col = mix(vec3(0.03, 0.04, 0.08), vec3(0.006, 0.01, 0.025), ss(0.0, 0.4, RD.y)) + starsDir(RD, 0.45) * ss(0.02, 0.3, RD.y);
  float t = march_map(RO, RD);
  if (t < 1e4) {
    vec3 x = RO + RD * t, n = nrm_map(x, t);
    float ao = ao_map(x, n);
    vec3 alb = x.y > 0.2 ? mix(vec3(0.16, 0.15, 0.14), vec3(0.24, 0.22, 0.20), vfbm(x.xy * 2.0 + x.z, 3)) : vec3(0.10, 0.09, 0.08);
    vec3 cen = vec3(0.0, 0.3, 0.0); vec3 l = cen - x; float dl = length(l);
    col = alb * (vec3(0.32, 0.36, 0.50) * (0.25 + 0.75 * max(dot(n, md), 0.0)) * ao + vec3(1.0, 0.2, 0.1) * 1.5 * max(dot(n, l / dl), 0.0) / (1.0 + dl * dl * 0.25));
    col = fogMix(col, vec3(0.02, 0.025, 0.05), t, 0.02);
  }
  col += threadLight(t, 0.02, 0.0, 1.0, THREAD, 0.5);
  col += vec3(1.0, 0.18, 0.08) * lanternGlow(vec3(0.0, 0.3, 0.0), t + 0.5, 0.18) * 0.8;
  return col;
}` };

// ================================================================ 23 — والله أعلم بما يوعون: يكتمون في صدورهم
// Moonlight on a field of sealed clay jars, half buried. The camera pushes in on one: its wall turns faintly translucent,
// and inside it a dark smoke turns and coils, kept shut in.
P.s23 = { note: 'moonlit sealed jars half buried; pushing in, one turns translucent: dark smoke coiling inside', glsl: H + /* glsl */ `
float jar(vec3 q) {
  float r = 0.2 + 0.42 * exp(-pow((q.y - 0.25) / 0.55, 2.0)) + 0.07 * ss(1.0, 1.12, q.y);
  float body = (length(q.xz) - r) * 0.7;
  body = max(body, max(q.y - 1.3, -q.y - 0.6));
  float lid = length((q - vec3(0.0, 1.24, 0.0)) * vec3(1.0, 2.2, 1.0)) - 0.24;
  return min(body, lid);
}
float map(vec3 p) {
  float g = p.y + 0.1 * vfbm(p.xz * 0.6, 3);
  vec2 c = floor(p.xz / 3.0); vec3 q = p; q.xz = p.xz - (c + 0.5) * 3.0 - (hash22(c) - 0.5) * 0.9; q.y += 0.25 + 0.3 * hash12(c);
  return min(g, jar(q));
}` + sdfFn('map', 100, 120) + /* glsl */ `
vec3 shade(vec2 p) {
  float k = ease_(A);
  vec3 J = vec3(1.5, -0.25 - 0.3 * hash12(vec2(0.0, -1.0)), -1.5) + vec3((hash22(vec2(0.0, -1.0)) - 0.5).x * 0.9, 0.0, (hash22(vec2(0.0, -1.0)) - 0.5).y * 0.9);
  vec3 ro = mix(vec3(8.0, 4.5, 9.0), J + vec3(1.1, 1.3, 2.4), k);
  camera(p, ro, J + vec3(0.0, 0.7, 0.0), mix(30.0, 42.0, k), 0.0);
  vec3 md = normalize(vec3(-0.5, 0.45, -0.6));
  vec3 col = mix(vec3(0.03, 0.04, 0.08), vec3(0.006, 0.01, 0.025), ss(0.0, 0.4, RD.y)) + starsDir(RD, 0.4) * ss(0.02, 0.3, RD.y);
  float t = march_map(RO, RD);
  if (t < 1e4) {
    vec3 x = RO + RD * t, n = nrm_map(x, t);
    float sh = shadow_map(x + n * 0.02, md, 10.0), ao = ao_map(x, n);
    vec3 alb = x.y > 0.08 ? vec3(0.30, 0.17, 0.10) * (0.85 + 0.15 * vfbm(x.xy * 6.0, 2)) : vec3(0.12, 0.11, 0.10);
    col = alb * (vec3(0.45, 0.50, 0.65) * max(dot(n, md), 0.0) * sh + vec3(0.03, 0.035, 0.06) * ao) + vec3(0.12, 0.14, 0.2) * pow(1.0 - max(dot(n, -RD), 0.0), 4.0) * step(0.08, x.y);
    // the chosen jar turns translucent: march its inside for coiling dark smoke against a faint inner glow
    float near = ss(2.2, 0.0, length(x.xz - J.xz)) * ss(0.4, 1.0, A);
    if (near > 0.0 && x.y > 0.0) {
      float acc = 0.0; vec3 q = x;
      for (int i = 0; i < 16; i++) {
        q += RD * 0.07;
        vec3 l = q - J; if (length(l.xz) > 0.75 || l.y > 1.3 || l.y < -0.5) break;
        float sm = vfbm3(vec3(rot2(T * 0.6 + l.y * 2.0) * l.xz * 3.0, l.y * 2.5 - T * 0.4), 4);
        acc += ss(0.45, 0.7, sm) * 0.08;
      }
      vec3 inner = mix(vec3(0.35, 0.20, 0.10) * 0.5, vec3(0.01, 0.008, 0.008), clamp(acc * 2.5, 0.0, 1.0));
      col = mix(col, inner, near * 0.85);
    }
    col = fogMix(col, vec3(0.02, 0.025, 0.05), t, 0.03);
  }
  return col;
}` };

// ================================================================ 24 — فبشرهم بعذاب أليم: فأخبرهم … قد أعد لهم عذاباً أليماً
// Night storm over a black sea at the foot of sea-cliffs. Bruised clouds lit from within by lightning; the thread runs out
// to the cliff edge and stops there, pointing at it. Heavy, slow push.
P.s24 = { note: 'night storm: bruised clouds lit by lightning over a black sea and cliffs; the thread stops at the edge', glsl: H + /* glsl */ `
float hgt(vec2 xz) { float c = ss(-30.0, -40.0, xz.y + 6.0 * sin(xz.x * 0.05)); return mix(14.0 + 3.0 * vfbm(xz * 0.05, 4), -2.0, c) + 1.5 * vfbm(xz * 0.3, 2) * (1.0 - c); }
` + marchFn('hgt', 100, 0.5, 600) + /* glsl */ `
vec3 thr(float s) { float z = mix(10.0, -33.0, s); float x = 4.0 * sin(z * 0.08) + 2.0; return vec3(x, hgt(vec2(x, z)) + 0.1, z); }
` + threadFn(24) + /* glsl */ `
vec3 shade(vec2 p) {
  RACE = 0.0; // no room to drive here: the thread runs through walls, stones or up a tower
  float lens = 24.0;
  vec3 ro = vec3(-4.0, 19.0, 24.0 - 3.0 * A);
  camera(p, ro, ro + vec3(0.12, -horizonTan(180.0, lens) - 0.06, -1.0), lens, 0.0);
  // lightning: a few flashes timed through the verse
  float fl = 0.0;
  for (int i = 0; i < 4; i++) { float t0 = 0.4 + float(i) * 0.83 * D / 3.4; float dt = L - t0; fl += (dt > 0.0 ? exp(-dt * 9.0) * (0.6 + 0.4 * step(0.03, fract(dt * 11.0))) : 0.0) * (0.6 + 0.4 * hash11(float(i))); }
  vec3 col = mix(vec3(0.03, 0.03, 0.05), vec3(0.01, 0.012, 0.02), ss(0.0, 0.5, RD.y));
  if (RD.y > 0.0) {
    vec2 q = RD.xz / RD.y * 0.6 + vec2(T * 0.03, 0.0);
    float d = vfbm(q, 5);
    vec3 cl = mix(vec3(0.02, 0.02, 0.035), vec3(0.09, 0.07, 0.10), ss(0.35, 0.8, d));
    cl += vec3(0.55, 0.50, 0.75) * fl * ss(0.3, 0.9, d) * exp(-length(q - vec2(0.3, 1.2)) * 0.6) * 1.5;
    col = mix(col, cl, ss(0.0, 0.08, RD.y));
  }
  float t = march_hgt(RO, RD);
  if (t < 1e4) {
    vec3 x = RO + RD * t, n = nrm_hgt(x.xz, t);
    if (x.y < -1.5) {
      vec3 wn = waterN(x.xz, 0.8, 0.25); vec3 r = reflect(RD, wn);
      col = vec3(0.01, 0.012, 0.02) + vec3(0.3, 0.3, 0.45) * fl * fresnel(RD, wn) * 0.8 + vec3(0.35, 0.35, 0.4) * ss(0.7, 0.9, vfbm(x.xz * 0.4 + vec2(0.0, T * 0.5), 3)) * 0.05;
    } else {
      vec3 alb = mix(vec3(0.08, 0.07, 0.07), vec3(0.13, 0.12, 0.11), vfbm(x.xz * 0.2, 3));
      col = alb * (vec3(0.05, 0.05, 0.08) * (0.4 + 0.6 * n.y) + vec3(0.8, 0.8, 1.1) * fl * max(dot(n, normalize(vec3(0.2, 0.8, -0.6))), 0.0));
    }
    col = fogMix(col, vec3(0.02, 0.02, 0.035) + vec3(0.06, 0.06, 0.09) * fl, t, 0.006);
  }
  col += threadLight(t, 0.06, 0.0, 1.0, THREAD, 0.5);
  return col;
}` };

// ================================================================ 25 — إلا الذين آمنوا وعملوا الصالحات لهم أجر غير ممنون: غير مقطوع
// Morning over a green valley with a river. The thread runs beside the river into the distance; the camera rises and
// rises until the land curves away below, and the thread still runs on round the curve of the earth, unbroken.
P.s25 = { note: 'morning: the thread runs by a river; the camera rises until the earth curves and the thread runs on, unbroken', glsl: H + LANT + /* glsl */ `
const float RE = 6000.0;
float curveDrop(vec2 xz) { return dot(xz, xz) / (2.0 * RE); }
float riverX(float z) { return 30.0 * sin(z * 0.004) + 12.0 * sin(z * 0.013); }
float hgt(vec2 xz) {
  float rv = abs(xz.x - riverX(xz.y));
  float valley = 18.0 * ss(20.0, 220.0, rv) + 22.0 * vfbm(xz * 0.004, 5) * ss(40.0, 300.0, rv);
  return valley - 1.5 * ss(10.0, 0.0, rv) - curveDrop(xz);
}` + marchFn('hgt', 120, 0.6, 7000) + /* glsl */ `
vec3 thr(float s) { float z = mix(40.0, -9000.0, pow(s, 1.4)); vec2 xz = vec2(riverX(z) + 16.0, z); return vec3(xz.x, hgt(xz) + 0.3 + 0.0003 * abs(z), xz.y); }
` + threadFn(64) + /* glsl */ `
vec3 shade(vec2 p) {
  float k = ease_(ss(0.05, 1.0, A));
  float alt = mix(14.0, 900.0, k * k);
  vec3 ro = vec3(40.0, alt, 120.0 + 300.0 * k);
  float lens = 26.0;
  camera(p, ro, ro + vec3(-0.02, -mix(0.12, 0.5, k), -1.0), lens, 0.0);
  vec3 sd = normalize(vec3(0.4, 0.25, -1.0));
  vec3 sunc = vec3(1.6, 1.3, 0.95);
  vec3 col = skyGrad(RD, sd, vec3(0.10, 0.24, 0.55), vec3(0.50, 0.62, 0.78), sunc * 0.3);
  col = cloudLayer(RD, col, sd, vec3(1.1, 1.05, 0.98), vec3(0.45, 0.5, 0.62), 0.3, 0.4, vec2(T * 0.01, 0.0));
  float t = march_hgt(RO, RD);
  if (t < 1e4) {
    vec3 x = RO + RD * t, n = nrm_hgt(x.xz, t);
    float rv = abs(x.x - riverX(x.z));
    vec3 alb = mix(vec3(0.10, 0.22, 0.05), vec3(0.22, 0.34, 0.08), vfbm(x.xz * 0.02, 3));
    alb = mix(alb, vec3(0.30, 0.28, 0.22), ss(0.6, 0.3, n.y));
    col = alb * (sunc * 0.9 * max(dot(n, sd), 0.0) + vec3(0.25, 0.32, 0.45) * (0.5 + 0.5 * n.y));
    if (rv < 9.0) { vec3 r = reflect(RD, vec3(0.0, 1.0, 0.0)); col = mix(col, skyGrad(r, sd, vec3(0.20, 0.38, 0.70), vec3(0.75, 0.80, 0.85), sunc * 0.5) * 0.8, ss(9.0, 6.0, rv)); }
    col = fogSun(col, t, 0.00012, RD, sd, vec3(0.38, 0.50, 0.68), sunc * 0.2);
  }
  col += threadLight(t, mix(0.25, 2.5, k), 0.0, 1.0, THREAD, 0.5);
  return col * 0.85;
}` };

// ================================================================ OUTRO — the thread settles into one closed, calm circle
P.outro = { note: 'black; the thread draws one calm closed circle around the brand and holds', glsl: H + /* glsl */ `
float CLs;
vec3 thr(float s) { float a = 1.5708 + s * TAU * CLs; return vec3(cos(a) * 2.6, 3.2 + sin(a) * 2.6, 0.0); }
` + threadFn(64) + /* glsl */ `
vec3 shade(vec2 p) {
  CLs = ease_(ss(0.2, 2.4, L));
  camera(p, vec3(0.0, 3.2 - 1.6, 13.0), vec3(0.0, 3.2 - 1.6, 0.0), 40.0, 0.0);
  vec3 col = vec3(0.004, 0.003, 0.004) + vec3(0.025, 0.006, 0.004) * exp(-pow(length(p - vec2(0.0, 240.0)) / 650.0, 2.0));
  col += threadLight(1e5, 0.02, 0.0, max(CLs, 0.002), THREAD, 0.6);
  return col * (1.0 - ss(D - 1.2, D, L));
}` };

export { marchFn, sdfFn };

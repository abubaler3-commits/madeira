// al-Infitar, third pass: cinematic realism. Each verse is a small 3D shot: a camera, a physically-minded sky,
// layered terrain silhouettes with aerial perspective, an analytic ground or sea plane, light that changes over
// the verse. Kept analytic where possible (no heavy raymarching) so it renders in software GL.
import type { Plate } from './plates';

export const CINE: Record<string, Plate> = {};
const P = CINE;

export const CINE_HEAD = /* glsl */ `
// time warp: A re-timed so the plate's events land on the recited words. Anchors (a, word): A reaches a when
// word w begins. A negative a skips an anchor. Piecewise linear in L between (0,0), the anchors and (D,1).
float warpA(float a1, int w1, float a2, int w2) {
  float l1 = a1 >= 0.0 ? WS[w1] : -1.0, l2 = a2 >= 0.0 ? WS[w2] : -1.0;
  if (l1 >= 0.0 && L < l1) return a1 * L / max(l1, 1e-3);
  if (l2 >= 0.0 && L < l2) { float la = l1 >= 0.0 ? l1 : 0.0, aa = l1 >= 0.0 ? a1 : 0.0; return aa + (a2 - aa) * (L - la) / max(l2 - la, 1e-3); }
  float lb = l2 >= 0.0 ? l2 : (l1 >= 0.0 ? l1 : 0.0), ab = l2 >= 0.0 ? a2 : (l1 >= 0.0 ? a1 : 0.0);
  return clamp(ab + (1.0 - ab) * (L - lb) / max(D - lb, 1e-3), 0.0, 1.0);
}
// ── people: a modest, faceless robed figure as a 2D distance field. q is in units of the figure's height,
// feet at y=0, crown at y=1, x centred. walk: stride phase; bow: 0 upright .. 1 head bowed; arm: 0 down .. 1 raised forward
float robeSD(vec2 q, float walk, float bow, float arm) {
  float sw = 0.016 * sin(walk);
  float y = q.y;
  vec2 hc = vec2(0.035 * bow + 0.3 * sw, 0.925 - 0.05 * bow);
  float head = length((q - hc) / vec2(0.052, 0.068)) * 0.052 - 0.052;
  float cx = sw * (1.0 - y) + 0.03 * bow * ss(0.6, 0.85, y);
  // profile: hem wide, a slight cinch at the waist, square shoulders, then a quick fall to the neck
  float hw = mix(0.15, 0.112, ss(0.0, 0.48, y)) + 0.018 * ss(0.5, 0.72, y);
  hw = mix(hw, 0.032, ss(0.785, 0.86, y));
  // the hem swings with the stride: one side forward
  hw += 0.012 * sin(walk) * ss(0.3, 0.0, y) * sign(q.x - cx);
  float body = max(abs(q.x - cx) - hw, max(-y, y - 0.88)) * 0.8;
  // sleeves: the arms hang a little apart from the body, a hand's gap at the waist
  vec2 aq = vec2(abs(q.x - cx), y);
  float sleeve = length(max(abs(aq - vec2(0.135 - 0.01 * ss(0.75, 0.5, y), 0.62)) - vec2(0.0, 0.15), 0.0)) - 0.026 - 0.006 * ss(0.5, 0.75, y);
  float d = min(min(body, sleeve), head);
  if (arm > 0.0) {
    vec2 sh = vec2(cx + 0.11, 0.77), hd = sh + vec2(0.31, -0.20 + 0.14 * arm) * arm;
    vec2 pa = q - sh, ba = hd - sh; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    d = min(d, length(pa - ba * h) - 0.032);
  }
  return d;
}
float AW_;
// camera ray for screen point p (logical px, centre origin, y up)
vec3 camRay(vec2 p, vec3 fw, float roll, float fovY) {
  vec2 uv = p / 960.0 * tan(fovY * 0.5);
  vec3 f = normalize(fw), r = normalize(cross(vec3(0.0, 1.0, 0.0), f));
  vec3 u = cross(f, r);
  vec3 rr = r * cos(roll) + u * sin(roll), uu = u * cos(roll) - r * sin(roll);
  return normalize(f + uv.x * rr + uv.y * uu);
}
// value noise, cheaper than simplex for terrain
float vn(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
float vfbm(vec2 x, int o) { float s = 0.0, a = 0.5; for (int i = 0; i < 7; i++) { if (i >= o) break; s += a * vn(x); x = rot2(0.7) * x * 2.02 + 3.1; a *= 0.5; } return s; }
float ridged(vec2 x, int o) { float s = 0.0, a = 0.5, w = 1.0; for (int i = 0; i < 7; i++) { if (i >= o) break; float n = 1.0 - abs(2.0 * vn(x) - 1.0); n *= n; s += a * n * w; w = clamp(n * 1.5, 0.0, 1.0); x = rot2(0.6) * x * 2.05 + 1.7; a *= 0.5; } return s; }
// project a world point to screen px for a camera (ro, fw, vertical fov); dep = depth along the view axis
vec2 projP(vec3 wp, vec3 ro, vec3 fw, float fovY, out float dep) {
  vec3 f = normalize(fw), r = normalize(cross(vec3(0.0, 1.0, 0.0), f)), u = cross(f, r);
  vec3 v = wp - ro; dep = dot(v, f);
  return vec2(dot(v, r), dot(v, u)) / max(dep, 0.01) / tan(fovY * 0.5) * 960.0;
}
// stars on the sky sphere: crisp points, magnitude-weighted, slight colour
vec3 skyStars(vec3 rd, float pxA) {
  vec3 acc = vec3(0.0);
  for (int k = 0; k < 3; k++) {
    float N = k == 0 ? 190.0 : (k == 1 ? 90.0 : 38.0);
    vec3 q = rd * N; vec3 c = floor(q); vec3 f = q - c;
    float h = hash13(c + float(k) * 17.0);
    float th = k == 0 ? 0.55 : (k == 1 ? 0.35 : 0.22);
    if (h < th) {
      vec3 o = hash33(c + 5.0) * 0.6 + 0.2;
      float d = length(f - o) / N;
      float mg = hash13(c + 9.0);
      float m = k == 0 ? 0.08 + 0.25 * mg * mg : (k == 1 ? 0.2 + 0.8 * pow(mg, 3.0) : 0.6 + 4.0 * pow(mg, 4.0));
      float sg = pxA * (0.55 + 0.25 * min(m, 3.0));
      float tw = 0.8 + 0.2 * sin(T * (2.0 + 3.0 * h) + h * 50.0);
      vec3 tint = mix(vec3(0.72, 0.82, 1.0), vec3(1.0, 0.84, 0.64), hash13(c + 2.0));
      acc += tint * m * exp(-d * d / (sg * sg)) * tw;
    }
  }
  return acc;
}
// a photographic milky way along a great circle with normal n: faint glow, dense grain of tiny stars, dark lanes
vec3 milky(vec3 rd, vec3 n, float pxA) {
  float d = dot(rd, n);
  vec3 t1 = normalize(cross(n, vec3(0.0, 1.0, 0.0))), t2 = cross(n, t1);
  vec2 uv = vec2(atan(dot(rd, t2), dot(rd, t1)), d) * vec2(3.0, 8.0);
  float core = exp(-d * d / 0.02);
  float body = (0.35 + 0.65 * vfbm(uv * 1.6, 5)) * core;
  float dust = ss(0.5, 0.72, vfbm(uv * 2.6 + 7.0, 5)) * exp(-d * d / 0.005);
  vec3 c = vec3(0.020, 0.021, 0.028) * body * (1.0 - 0.8 * dust);
  c += vec3(0.022, 0.014, 0.008) * body * body * (1.0 - dust);
  vec3 q = rd * 420.0; vec3 cc = floor(q);
  float h = hash13(cc);
  if (h < 0.5 * body * (1.0 - dust)) { float dd = length(q - cc - hash33(cc) * 0.6 - 0.2) / 420.0; c += vec3(0.8, 0.82, 0.9) * 0.18 * exp(-dd * dd / (pxA * pxA * 0.3)); }
  return c;
}
`;

// 1 — إذا السماء انفطرت (انشقت). A still night over a salt flat under the Milky Way, mountains on the horizon,
// a skin of water on the flat mirroring the sky. A hairline tear runs down the sky from the zenith toward the
// mountains and opens; its edges burn; light pours out of it, lights the mountains and doubles in the water.
P.s1 = { note: 'cinematic: the night sky over high snowfields and peaks tears open; the snow takes the light', glsl: CINE_HEAD + /* glsl */ `
#define A AW_

float riftX(float y) { return 0.06 * y + 0.2 + 0.12 * (vfbm(vec2(y * 2.0, 1.3), 4) - 0.5) + 0.02 * (vfbm(vec2(y * 12.0, 4.1), 3) - 0.5); }
float LA;
vec3 above(vec3 rd, vec3 ro, float pxA) {
  vec2 g = rd.xy / max(rd.z, 0.05);
  float front = mix(2.6, 0.03, ease_(ss(0.04, 0.42, A)));
  float m = ss(front - 0.06, front + 0.06, g.y) * ss(0.02, 0.12, g.y);
  float lens = ss(0.03, 0.45, g.y) * ss(2.8, 1.1, g.y);
  float ragged = 0.55 + 0.45 * vfbm(vec2(g.y * 6.0, 9.0), 4) + 0.25 * (vfbm(vec2(g.y * 40.0, 3.0), 3) - 0.5);
  float open = m * (0.001 + 0.095 * ease_(ss(0.36, 1.0, A)) * lens) * ragged;
  float dx = g.x - riftX(g.y), adx = abs(dx), side = sign(dx);
  float ad = adx + 0.01 * (vfbm(vec2(g.y * 60.0, side * 5.0), 3) - 0.5) * ss(0.0, 0.02, open);
  vec3 sd = normalize(vec3(g.x - side * open, g.y, 1.0));
  float el = rd.y;
  vec3 sky = mix(vec3(0.010, 0.013, 0.022), vec3(0.0012, 0.0016, 0.004), ss(0.0, 0.7, el));
  sky += vec3(0.022, 0.018, 0.010) * exp(-max(el, 0.0) * 12.0);
  sky += milky(sd, normalize(vec3(0.9, 0.2, -0.4)), pxA) + skyStars(sd, pxA);
  float inside = ss(open + 0.0015, open - 0.0015, ad);
  float depth = ad / max(open, 1e-4);
  // beyond the tear: depth of light with streaks running along it
  float streak = vfbm(vec2(dx * 80.0, g.y * 2.0 - T * 0.3), 4);
  vec3 lt = mix(vec3(1.25, 1.18, 1.05), vec3(0.9, 0.55, 0.26), pow(depth, 1.3)) * (0.7 + 0.5 * streak);
  float e = max(ad - open, 0.0);
  float wide = ss(0.0, 0.006, open);
  vec3 rim = vec3(1.1, 0.42, 0.12) * exp(-e / 0.0025) * wide + vec3(1.0, 0.45, 0.12) * exp(-e / 0.0012) * (1.0 - wide);
  rim += vec3(0.8, 0.5, 0.28) * exp(-e / 0.05) * 0.10 * wide;
  sky = mix(sky * (1.0 - 0.6 * exp(-e / 0.006) * wide), lt, inside) + rim * m * (1.0 - inside);
  sky += vec3(0.22, 0.2, 0.18) * LA * exp(-e / 0.3) * m * 0.22;
  vec3 col = sky;
  return col;
}
// a valley of snow running toward high peaks: gentle floor near, ridged ranges rising with distance
float terr(vec2 xz) {
  float dist = length(xz - vec2(0.0, -200.0));
  float valley = ss(250.0, 2500.0, dist + 300.0 * (vfbm(xz * 0.0008, 3) - 0.5));
  float big = ridged(xz * 0.00045 + vec2(3.0, 7.0), 7);
  float h = 1800.0 * big * big * valley + 40.0 * vfbm(xz * 0.004, 4) + 6.0 * vfbm(xz * 0.03, 3);
  return h;
}
vec3 shade(vec2 p) {
  AW_ = warpA(0.04, 1, 0.36, 2);
  LA = ease_(ss(0.3, 1.0, A));
  float drift = ease_(A);
  vec3 ro = vec3(0.0, 0.0, -drift * 30.0);
  ro.y = terr(ro.xz) + 3.0;
  vec3 rd = camRay(p, vec3(0.0, 0.02 + 0.02 * drift, 1.0), 0.0, 1.25);
  float pxA = 2.0 * tan(0.625) / (1920.0 * 0.6);
  vec3 sky = above(rd, ro, pxA);
  // march the snow-covered range
  float t = 2.0, hit = 0.0;
  for (int i = 0; i < 140; i++) {
    vec3 w = ro + rd * t;
    float d = w.y - terr(w.xz);
    if (d < 0.0015 * t) { hit = 1.0; break; }
    t += max(d * 0.45, 0.01 * t);
    if (t > 14000.0) break;
  }
  if (hit < 0.5) return sky;
  vec3 w = ro + rd * t;
  float e = 0.5 + 0.0015 * t;
  vec3 n = normalize(vec3(terr(w.xz - vec2(e, 0.0)) - terr(w.xz + vec2(e, 0.0)), 2.0 * e, terr(w.xz - vec2(0.0, e)) - terr(w.xz + vec2(0.0, e))));
  // snow on everything not too steep; dark rock on cliffs and ribs
  float snowM = ss(0.55, 0.75, n.y + 0.15 * (vfbm(w.xz * 0.02, 3) - 0.5));
  vec3 alb = mix(vec3(0.05, 0.048, 0.05), vec3(0.82, 0.86, 0.95), snowM);
  vec3 Ld = normalize(vec3(riftX(0.6) * 0.8, 0.55, 1.0));
  float dif = max(dot(n, Ld), 0.0);
  float rim = pow(1.0 - max(dot(n, -rd), 0.0), 3.0) * max(dot(n, Ld), 0.0);
  vec3 col = alb * (vec3(0.022, 0.026, 0.042) * (0.4 + 0.6 * n.y) + LA * vec3(0.45, 0.36, 0.26) * dif) + LA * vec3(0.5, 0.35, 0.2) * rim * 0.4 * snowM;
  float gl = pow(hash12(floor(p * 0.7) + floor(T * 6.0)), 60.0) * dif * LA * snowM;
  col += vec3(1.0, 0.9, 0.75) * gl * 0.5 * ss(300.0, 20.0, t);
  // night air between the ranges, warming as the light grows
  col = mix(col, vec3(0.012, 0.014, 0.024) + LA * vec3(0.08, 0.06, 0.045), 1.0 - exp(-t / 9000.0));
  return col;
}
#undef A
` };

// 3 — وإذا البحار فجرت (فجر الله بعضها في بعض / اختلط عذبها بمالحها). A storm-grey day seen from a high headland:
// a long low isthmus holds a green sweet sea (left) apart from a deep blue salt sea (right). Surf beats on it; it
// gives way in several places; the seas pour through in white cataracts and their colours braid into each other.
P.s3 = { note: 'cinematic: from a headland, an isthmus between a green and a blue sea gives way', glsl: CINE_HEAD + /* glsl */ `
#define A AW_

float isth(vec2 xz) { return 150.0 * (vfbm(vec2(xz.y * 0.0018, 1.0), 4) - 0.5) + 0.05 * xz.y; } // centreline x
// three breaches opening in turn, nearest first; returns x = inside the gap, y = within the reach of its flood
vec2 gapAt(vec2 xz) {
  vec2 g = vec2(0.0);
  for (int i = 0; i < 3; i++) {
    float fi = float(i), zc = 60.0 + fi * 300.0, t0 = 0.1 + 0.13 * fi;
    float wd = (34.0 + 14.0 * fi) * ease_(ss(t0, t0 + 0.35, A));
    float dz = abs(xz.y - zc + 25.0 * (vfbm(vec2(xz.x * 0.05, fi), 3) - 0.5));
    g.x = max(g.x, ss(wd + 6.0, wd - 6.0, dz) * ss(0.0, 4.0, wd));
    g.y = max(g.y, ss(wd + 200.0 + 120.0 * fi, wd, dz) * ss(0.0, 4.0, wd));
  }
  return g;
}
float landH(vec2 xz, float br) {
  float c = isth(xz), d = abs(xz.x - c);
  float w = 18.0 + 22.0 * vfbm(vec2(xz.y * 0.006, 3.0), 3) + 8.0 * (vfbm(xz * 0.04, 3) - 0.5);
  float gap = gapAt(xz).x;
  float h = (1.0 - d / w) * 5.0 * (0.7 + 0.6 * vfbm(xz * 0.05, 4));
  return h - gap * 8.0;
}
vec3 skyC(vec3 rd) {
  float el = max(rd.y, 0.0);
  vec3 c = mix(vec3(0.20, 0.21, 0.22), vec3(0.08, 0.09, 0.105), ss(0.0, 0.5, el));
  float cl = vfbm(rd.xz / (max(rd.y, 0.0) + 0.25) * 1.2 + vec2(T * 0.03, 0.0), 6);
  c = mix(c, vec3(0.05, 0.055, 0.065), ss(0.45, 0.8, cl) * 0.8);
  c += vec3(0.10, 0.10, 0.09) * ss(0.3, 0.6, cl) * (1.0 - ss(0.6, 0.9, cl)) * 0.4;
  return c;
}
vec3 RO; vec3 FW = vec3(0.12, -0.52, 1.0);
vec3 scene(vec2 p) {
  vec3 ro = RO;
  vec3 rd = camRay(p, FW, 0.0, 1.25);
  if (rd.y >= -0.005) {
    vec3 c = skyC(rd);
    // far coast
    return c;
  }
  float t = ro.y / -rd.y; vec3 w = ro + rd * t; vec2 xz = w.xz;
  float br = mix(1.05, 0.5, ease_(ss(0.12, 0.65, A)));
  float h = landH(xz, br);
  float c0 = isth(xz), sd = xz.x - c0;
  // waves
  float ws = 0.12;
  vec2 wv = vec2(vfbm(xz * ws + vec2(T * 0.35, T * 0.1), 5), vfbm(xz * ws + vec2(5.0, 1.0) - vec2(T * 0.12, T * 0.3), 5)) - 0.5;
  wv += 0.8 * (vec2(vfbm(xz * 0.02 + vec2(T * 0.08, 0.0), 3), vfbm(xz * 0.02 + 9.0 - vec2(0.0, T * 0.08), 3)) - 0.5);
  float storm = 1.0 + 1.2 * ss(0.3, 1.0, A) * exp(-abs(sd) / 120.0);
  vec3 n = normalize(vec3(wv.x * 0.55 * storm, 1.0, wv.y * 0.55 * storm));
  vec3 rr = reflect(rd, n); rr.y = abs(rr.y);
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(-rd, n), 0.0), 5.0);
  // where the waters meet: the sweet water pushed into the salt and back, braided by the current
  vec2 ga = gapAt(xz);
  float breach = ga.y;
  float flow = (vfbm(vec2(sd * 0.012, xz.y * 0.008) + vec2(-T * 0.2, 0.0), 5) - 0.5) * 520.0 * breach * ease_(ss(0.2, 1.0, A));
  float side = ss(-12.0, 12.0, sd + flow);
  vec3 sweet = vec3(0.05, 0.095, 0.06), salt = vec3(0.006, 0.026, 0.065);
  vec3 body = mix(sweet, salt, side);
  vec3 sea = body * (0.6 + 0.6 * max(0.0, n.y - 0.6) * 2.0) + skyC(rr) * fres * 0.9;
  // foam: surf on both shores, cataracts in the breaches, streaks where the waters braid
  sea = mix(sea, vec3(0.10, 0.13, 0.10), ss(-3.5, 0.0, h) * 0.6); // shallows over the sunken land
  float shore = exp(-abs(h + 0.4) / 0.6);
  float foamN = vfbm(vec2(sd * 0.6 - T * 1.5, xz.y * 0.05), 4);
  float foam = clamp(shore * ss(0.4, 0.62, foamN) * 1.3, 0.0, 1.0);
  foam = max(foam, ga.x * exp(-abs(sd) / 55.0) * ss(0.25, 0.55, vfbm(vec2(sd * 0.12 - T * 3.0, xz.y * 0.1), 4)) + breach * exp(-abs(sd) / 40.0) * ss(0.35, 0.6, vfbm(vec2(sd * 0.08 - T * 1.5, xz.y * 0.05), 4)) * 0.8);
  foam = max(foam, exp(-abs(sd + flow) / 4.0) * breach * 0.55 * ss(0.4, 0.7, foamN));
  sea = mix(sea, vec3(0.36, 0.37, 0.37), foam * 0.8);
  // land: wet sand and rock, darkening into the water
  vec3 col = sea;
  if (h > 0.0) {
    float e = 0.8;
    vec2 g = vec2(landH(xz + vec2(e, 0.0), br) - h, landH(xz + vec2(0.0, e), br) - h) / e;
    vec3 ln = normalize(vec3(-g.x, 1.0, -g.y));
    float dif = max(0.0, dot(ln, normalize(vec3(-0.3, 0.9, -0.2))));
    vec3 alb = mix(vec3(0.16, 0.14, 0.11), vec3(0.08, 0.075, 0.07), ss(0.5, 0.7, vfbm(xz * 0.08, 4)));
    alb = mix(alb, vec3(0.06, 0.08, 0.045), ss(0.55, 0.75, vfbm(xz * 0.03 + 9.0, 4)) * ss(2.0, 4.0, h));
    vec3 land = alb * (0.35 + 0.9 * dif) * (0.8 + 0.4 * vfbm(xz * 0.6, 3));
    land *= mix(0.55, 1.0, ss(0.0, 1.5, h));
    col = mix(sea, land, ss(0.0, 0.4, h));
  }
  // rain and distance haze
  col = mix(col, vec3(0.16, 0.17, 0.18), 1.0 - exp(-t / 1400.0));
  col = (col - 0.03) * 1.15 + 0.03;
  col += vec3(0.04) * pow(max(0.0, snoise(vec2(p.x * 0.25 + p.y * 0.06, p.y * 0.01 + T * 14.0))), 12.0);
  return col;
}
// the seas burst: columns of spray and churned water thrown up where the land is torn open
vec2 proj(vec3 wp, out float dep) {
  vec3 f = normalize(FW), r = normalize(cross(vec3(0.0, 1.0, 0.0), f)), u = cross(f, r);
  vec3 v = wp - RO; dep = dot(v, f);
  return vec2(dot(v, r), dot(v, u)) / dep / tan(0.625) * 960.0;
}
vec3 shade(vec2 p) {
  AW_ = warpA(0.1, 2, -1.0, 0);
  float drift = ease_(A);
  RO = vec3(-60.0 + 25.0 * drift, 170.0, -260.0 + 40.0 * drift);
  vec3 col = scene(p);
  for (int i = 0; i < 3; i++) {
    float fi = float(i), zc = 60.0 + fi * 300.0, t0 = 0.1 + 0.13 * fi;
    float g = ss(t0, t0 + 0.12, A), tau = max(L - t0 * D, 0.0);
    if (g <= 0.0) continue;
    vec2 xz = vec2(0.0, zc); float cx = isth(xz);
    float dep; vec2 c = proj(vec3(cx, 0.0, zc), dep);
    float k = 960.0 / tan(0.625) / dep; // px per metre at that depth
    float hgt = (25.0 + 70.0 * (1.0 - exp(-tau * 1.6))) * k;
    float wid = (30.0 + 25.0 * fi + 30.0 * tau) * k;
    vec2 q = (p - c) / vec2(wid, hgt);
    float body = ss(1.0, 0.0, length(vec2(q.x * (1.0 - 0.35 * q.y), max(q.y - 0.5, 0.0) * 1.4 + max(-q.y, 0.0) * 6.0)));
    float n = vfbm(vec2((p.x - c.x) / k * 0.12, (p.y - c.y) / k * 0.08 - tau * 1.8) + fi * 5.0, 5);
    float dens = clamp(body * (0.35 + 1.1 * n) * (1.0 - 0.6 * ss(0.4, 1.0, q.y)), 0.0, 1.0) * g * (0.9 - 0.3 * ss(1.5, 4.0, tau));
    vec3 mist = vec3(0.46, 0.47, 0.48) * (0.75 + 0.35 * n) - vec3(0.12) * ss(0.2, 0.9, q.y) * 0.5;
    col = mix(col, mist, dens * 0.9);
    // droplets thrown out of it
    float dr = pow(max(0.0, snoise((p - c) * 0.12 / max(k, 0.3) + vec2(fi * 7.0, -tau * 3.0))), 14.0);
    col += vec3(0.4) * dr * ss(1.6, 0.6, length(q)) * g;
  }
  return col;
}
#undef A
` };

// 2 — وإذا الكواكب انتثرت (تساقطت). Open sea at night, no land, a low camera; the sky full of clear constellations.
// One by one the stars come loose and fall in long burning arcs into the sea, each strike a brief flash doubled in
// the water; the sky behind them empties.
P.s2 = { note: 'cinematic: over the open night sea the stars fall in arcs and the sky empties', glsl: CINE_HEAD + /* glsl */ `
#define A AW_

const float HOR = 150.0;
vec3 fallers(vec2 p, float refl) {
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 34; i++) {
    float fi = float(i);
    vec2 s0 = vec2((h21(vec2(fi, 1.0)) - 0.5) * 1000.0, HOR + 180.0 + 600.0 * h21(vec2(fi, 2.0)));
    float t0 = WS[2] - 0.2 + max(D - WS[2] - 0.9, 0.3) * h21(vec2(fi, 3.0));
    float dur = 0.5 + 0.5 * h21(vec2(fi, 4.0));
    float u = clamp((L - t0) / dur, 0.0, 1.0);
    float br = 0.5 + 1.4 * pow(h21(vec2(fi, 5.0)), 2.0);
    vec3 tint = mix(vec3(0.8, 0.88, 1.1), vec3(1.2, 0.9, 0.6), h21(vec2(fi, 6.0)));
    float vx = (h21(vec2(fi, 7.0)) - 0.5) * 300.0;
    vec2 e = vec2(s0.x + vx, HOR);
    vec2 pos = mix(s0, e, u * u) + vec2(0.0, 0.0);
    if (L < t0) { // still in its place, twinkling
      float d = length(p - s0);
      acc += tint * br * (exp(-d * d / 3.0) * 1.4 + exp(-d / 9.0) * 0.05) * (0.85 + 0.15 * sin(T * 3.0 + fi));
    } else if (u < 1.0) {
      vec2 back = mix(s0, e, max(u - 0.45, 0.0) * max(u - 0.45, 0.0));
      float ds = sdSegment(p, back, pos);
      float al = clamp(dot(p - back, pos - back) / max(dot(pos - back, pos - back), 1.0), 0.0, 1.0);
      acc += tint * br * (exp(-ds * ds / 3.0) * al * al * 1.8 + exp(-ds / 12.0) * al * 0.12);
      float dh = length(p - pos); acc += vec3(1.4, 1.2, 0.9) * br * exp(-dh * dh / 6.0) * 1.5;
    }
    float since = L - t0 - dur;
    if (since > 0.0 && since < 0.8) { // the strike on the water
      float fl = exp(-since * 5.0);
      vec2 q = (p - e) * vec2(2.2, 0.6);
      acc += vec3(1.2, 0.95, 0.7) * br * fl * (exp(-dot(q, q) / 400.0) * 1.5 + exp(-length(q) / 90.0) * 0.2);
    }
  }
  return acc;
}
vec3 skyAt(vec2 p, vec3 rd) {
  float pxA = 2.0 * tan(0.65) / (1920.0 * 0.6);
  float el = rd.y;
  vec3 c = mix(vec3(0.012, 0.016, 0.03), vec3(0.0015, 0.002, 0.006), ss(0.0, 0.6, el));
  c += vec3(0.02, 0.022, 0.03) * exp(-max(el, 0.0) * 10.0);
  c += (milky(rd, normalize(vec3(-0.7, 0.35, -0.6)), pxA) + skyStars(rd, pxA)) * (1.0 - 0.85 * ease_(ss(0.15, 1.0, A)));
  return c;
}
vec3 shade(vec2 p) {
  AW_ = warpA(0.15, 2, -1.0, 0);
  vec3 fw = vec3(0.0, 0.04 * 1.0 + 0.03, 1.0);
  vec3 rd = camRay(p, vec3(0.0, -0.11, 1.0), 0.0, 1.3);
  float hor = 0.11 / tan(0.65) * 960.0; // screen y of the horizon
  if (p.y >= hor) return skyAt(p, rd) + fallers(p - vec2(0.0, hor - HOR), 0.0);
  float k = hor - p.y;
  float z = 1.0 / max(-rd.y, 1e-3);
  vec2 xz = rd.xz * z * 3.0;
  vec2 w = vec2(vfbm(xz * 0.5 + vec2(T * 0.25, 0.0), 4), vfbm(xz * 0.5 + 7.0 - vec2(0.0, T * 0.2), 4)) - 0.5;
  w += 0.6 * (vec2(vfbm(xz * 0.08 + T * 0.05, 3), vfbm(xz * 0.08 + 3.0, 3)) - 0.5);
  vec3 n = normalize(vec3(w.x * 0.18, 1.0, w.y * 0.18));
  vec3 rr = reflect(rd, n); rr.y = abs(rr.y) + 0.002;
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(-rd, n), 0.0), 5.0);
  vec2 mp = vec2(p.x + n.x * 160.0 * ss(0.0, 400.0, k), hor + k + n.z * 40.0);
  vec3 refl = skyAt(mp, rr) + fallers(mp - vec2(0.0, hor - HOR), 1.0);
  vec3 col = vec3(0.002, 0.003, 0.006) + refl * (0.15 + 0.85 * fres);
  return col;
}
#undef A
` };

// 4 — وإذا القبور بعثرت (بُحثت / تُحرَّك فيخرج من فيها). A wide field at night, the moon low behind a far ridge.
// The ground heaves in long rolls, splits and is turned over as by a plough no one drives; clods and dust are
// thrown up into the moonlight and hang there, backlit. No graves, no bodies: only the earth giving up its contents.
P.s4 = { note: 'cinematic: a moonlit field heaves and is turned over; clods and dust backlit', glsl: CINE_HEAD + /* glsl */ `
#define A AW_

vec3 RO; vec3 FW = vec3(0.0, -0.26, 1.0);
float turned(vec2 xz) { // how far the turning has reached (a front moving away from the camera)
  float thr = mix(0.0, 1.1, ease_(ss(0.03, 0.75, A)));
  float n = vfbm(xz * vec2(0.25, 0.12) + 4.0, 4) * 0.75 + 0.25 * vfbm(xz * 0.8, 3);
  return ss(1.0 - thr - 0.04, 1.0 - thr + 0.04, n);
}
float hf(vec2 xz) {
  float tu = turned(xz);
  float furrow = pow(abs(sin(xz.x * 1.3 + 3.0 * vfbm(xz * 0.08, 3))), 0.6);
  float roll = sin(xz.y * 0.18 - T * 2.5) * 0.5 + 0.5;
  return 0.15 * vfbm(xz * 0.4, 4) + tu * (0.0 * furrow * (0.6 + 0.6 * vfbm(xz * 0.3, 3)) + 0.5 * vfbm(xz * 1.5, 4) + 0.4 * roll * ss(0.2, 0.9, A));
}
vec3 skyC(vec3 rd) {
  float el = rd.y; vec3 md = normalize(vec3(0.55, 0.3, 0.75));
  float mg = max(dot(rd, md), 0.0);
  vec3 c = mix(vec3(0.03, 0.035, 0.05), vec3(0.003, 0.004, 0.01), ss(0.0, 0.5, el));
  c += vec3(0.25, 0.24, 0.22) * pow(mg, 120.0) * 0.4 + vec3(0.08, 0.08, 0.08) * pow(mg, 12.0) * 0.4;
  c += skyStars(rd, 2.0 * tan(0.65) / 1152.0) * ss(0.95, 0.85, mg) * 0.6;
  return c;
}
vec3 shade(vec2 p) {
  AW_ = warpA(0.03, 2, -1.0, 0);
  RO = vec3(0.0, 1.5, -ease_(A) * 3.0);
  vec3 rd = camRay(p, FW, 0.0, 1.3);
  vec3 md = normalize(vec3(0.55, 0.3, 0.75));
  vec3 col;
  // the far ridge with the moon's glow behind it
  float az = atan(rd.x, rd.z);
  float ridge = atan(40.0 * ridged(vec2(az * 3.0, 4.0), 5) + 8.0 - RO.y, 1500.0);
  if (rd.y > ridge) col = skyC(rd);
  else if (rd.y > -0.0005) col = vec3(0.006, 0.007, 0.01) + vec3(0.06, 0.06, 0.06) * exp(-(ridge - rd.y) / 0.002) * pow(max(dot(rd, md), 0.0), 8.0);
  else {
    float t = RO.y / -rd.y; vec3 w = RO + rd * t; vec2 xz = w.xz;
    float h = hf(xz), e = 0.05;
    vec3 n = normalize(vec3(-(hf(xz + vec2(e, 0.0)) - h) / e, 1.0, -(hf(xz + vec2(0.0, e)) - h) / e));
    float tu = turned(xz);
    float clump = vfbm(xz * 6.0, 4);
    vec3 alb = mix(vec3(0.12, 0.11, 0.10) * (0.6 + 0.8 * vfbm(xz * 2.5, 5)), vec3(0.085, 0.066, 0.05) * (0.35 + 1.3 * clump * clump), tu);
    float dif = max(0.0, dot(n, md)), back = pow(max(0.0, 1.0 - n.y), 1.5);
    col = alb * (vec3(0.03, 0.034, 0.05) + vec3(1.6, 1.55, 1.45) * pow(dif, 1.4)) + vec3(0.03) * back * tu;
    col = mix(col, vec3(0.02, 0.022, 0.03), 1.0 - exp(-t / 300.0));
  }
  // dust: sheets lifted where the ground turns, backlit by the moon
  float mg = pow(max(dot(rd, md), 0.0), 3.0);
  float dz = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i), zz = 8.0 + fi * 18.0;
    float t = (zz - RO.z) / max(rd.z, 0.05); vec3 w = RO + rd * t;
    float lift = turned(vec2(w.x, zz)) * ss(0.15, 0.6, A);
    float dn = vfbm(vec2(w.x * 0.15, w.y * 0.3 - T * 0.8) + fi * 3.0, 5) * ss(4.0 + 2.0 * fi, 0.0, w.y) * ss(-0.5, 0.6, w.y);
    float col_ = ss(0.55, 0.72, vfbm(vec2(w.x * 0.12, fi * 4.0 + floor(T * 0.0)), 3));
    dz += dn * lift * col_ * 0.6;
  }
  col = mix(col, vec3(0.07, 0.068, 0.07) + vec3(0.3, 0.28, 0.26) * mg, clamp(dz, 0.0, 0.6));
  // clods thrown up into the moonlight
  for (int i = 0; i < 56; i++) {
    float fi = float(i);
    vec2 g0 = vec2((h21(vec2(fi, 1.0)) - 0.5) * 16.0, 3.5 + 40.0 * pow(h21(vec2(fi, 2.0)), 1.5));
    float t0 = WS[2] + max(D - WS[2] - 0.5, 0.3) * h21(vec2(fi, 3.0));
    if (turned(g0) < 0.5 || L < t0) continue;
    float tau = L - t0, v = 3.0 + 4.5 * h21(vec2(fi, 4.0));
    if (tau > 2.0 * v / 9.8) continue;
    vec3 wp = vec3(g0.x + (h21(vec2(fi, 5.0)) - 0.5) * 2.0 * tau, v * tau - 4.9 * tau * tau, g0.y);
    float dep; vec2 sp = projP(wp, RO, FW, 1.3, dep);
    float rad = (0.04 + 0.11 * h21(vec2(fi, 6.0))) / dep / tan(0.65) * 960.0;
    vec2 dq = p - sp; float an = atan(dq.y, dq.x) + tau * 3.0 * (h21(vec2(fi, 8.0)) - 0.5);
    float d = length(dq) / (0.75 + 0.35 * vn(vec2(an * 1.6 + fi, fi)) + 0.15 * vn(vec2(an * 4.0, fi + 3.0)));
    float m = ss(rad + 0.7, rad - 0.7, d);
    vec2 lp = (p - sp) / max(rad, 0.5);
    col = mix(col, vec3(0.012, 0.011, 0.01) + vec3(0.2, 0.19, 0.18) * ss(0.2, 1.0, dot(lp, normalize(vec2(0.55, 0.4)))), m);
  }
  return col;
}
#undef A
` };

// 5 — علمت نفس ما قدمت وأخرت. Night on a steep mountain face, low cloud filling the valley below. A switchback
// path zigzags up the face from beneath us to the ridge. No one walks it. At «قدمت» small lamps along the path
// ahead, from the middle up to the ridge, catch light one after another: what was sent ahead. At «وأخرت» the
// lamps behind, from the middle back down to our feet, light in turn: what was left behind. Both stay lit;
// the whole road is seen at once.
P.s5 = { note: 'cinematic: a switchback mountain path at night; lamps light ahead at قدمت, behind at وأخرت', glsl: CINE_HEAD + /* glsl */ `
const float SLOPE = 0.84, Z0 = 300.0, Y0 = -150.0, ZR = 885.0;
// the switchbacks on the slope, in (x across, z up the slope) metres
vec2 PP(int k) {
  float z = 330.0 + float(k) * 75.0;
  float sx = (k - (k / 2) * 2) == 0 ? -1.0 : 1.0;
  return vec2(sx * (55.0 + 0.1 * (z - 300.0)) + 14.0 * (hash11(float(k) * 3.7) - 0.5), z + 10.0 * (hash11(float(k) + 9.0) - 0.5));
}
const int NK = 8;
float slopeY(vec2 xz) {
  // gullies running down the fall line, buttresses between them, ledges, scree grain
  float g = ridged(vec2(xz.x * 0.012, xz.y * 0.003) + 3.0, 5);
  return SLOPE * (xz.y - Z0) + Y0 - 48.0 * g + 22.0 * (vfbm(xz * 0.01, 4) - 0.5) + 5.0 * ridged(xz * vec2(0.06, 0.02) + 9.0, 3) + 1.5 * vfbm(xz * 0.12, 3);
}
// lamp lighting time for arc fraction s (0 at our feet, 1 at the ridge); 0..1
float lampOn(float s) {
  float ahead = ss(0.0, 0.18, L - (WS[3] - 0.05 + 0.75 * (s - 0.5) / 0.5)) * step(0.5, s);
  float behind = ss(0.0, 0.18, L - (WS[4] - 0.05 + 0.85 * (0.5 - s) / 0.5)) * step(s, 0.5);
  return max(ahead, behind);
}
vec3 shade(vec2 p) {
  // total path length
  float tot = 0.0;
  for (int k = 0; k < NK - 1; k++) tot += length(PP(k + 1) - PP(k));
  float drift = ease_(ss(0.0, D, L));
  vec3 ro = vec3(6.0 - 12.0 * drift, 0.0, 10.0 * drift);
  vec3 fw = vec3(0.0, 0.03, 1.0);
  float fov = 0.95;
  vec3 rd = camRay(p, fw, 0.0, fov);
  float pxA = tan(fov * 0.5) / 960.0;
  // sky over the ridge: deep blue night, cloud lit faintly from below by the valley
  vec3 col = mix(vec3(0.030, 0.040, 0.070), vec3(0.008, 0.011, 0.024), ss(0.35, 0.9, rd.y));
  col += vec3(0.05, 0.06, 0.09) * exp(-max(rd.y - 0.3, 0.0) * 9.0) * ss(0.6, -0.6, rd.x);
  float cl = vfbm(rd.xz / max(rd.y, 0.1) * 1.4 + vec2(T * 0.01, 0.0), 5);
  col = mix(col, vec3(0.05, 0.055, 0.075), ss(0.45, 0.8, cl) * 0.8);
  col += skyStars(rd, pxA * 1.2) * 0.35 * (1.0 - ss(0.4, 0.75, cl));
  // the slope: march a few steps for the displaced plane (it is gentle, so a short refine is enough)
  float den = SLOPE * rd.z - rd.y;
  float t = den > 0.0 ? (ro.y - Y0 - SLOPE * (ro.z - Z0)) / den : -1.0;
  if (t > 0.0) {
    for (int i = 0; i < 8; i++) { vec3 w = ro + rd * t; float g = w.y - slopeY(w.xz); t += g / max(den, 0.05); }
  }
  vec3 w = ro + rd * t;
  // the ridge: beyond ZR the face rounds over; a jagged skyline
  float ridgeZ = ZR + 20.0 * (vfbm(vec2(w.x * 0.01, 1.0), 4) - 0.5) + 14.0 * ridged(vec2(w.x * 0.03, 4.0), 4);
  if (t > 0.0 && w.z < ridgeZ) {
    vec2 xz = w.xz;
    float e = 1.2;
    vec3 n = normalize(vec3(slopeY(xz - vec2(e, 0.0)) - slopeY(xz + vec2(e, 0.0)), 2.0 * e, slopeY(xz - vec2(0.0, e)) - slopeY(xz + vec2(0.0, e))));
    // scree and outcrops: grain, darker ledges, scattered boulders
    float rk = vfbm(xz * 0.25, 5), bould = ss(0.72, 0.8, vn(xz * 0.35 + 7.0));
    vec3 alb = mix(vec3(0.20, 0.20, 0.22), vec3(0.10, 0.10, 0.12), rk) * (1.0 - 0.6 * bould);
    // sky light, faint
    vec3 sk = vec3(0.05, 0.065, 0.11);
    // a cold light from the left, low, from a sky still faintly bright behind the far range: it rakes the gullies
    vec3 sl = normalize(vec3(-0.8, 0.45, -0.25));
    col = alb * (sk * (0.35 + 0.65 * n.y) + vec3(0.11, 0.13, 0.19) * pow(max(dot(n, sl), 0.0), 1.5)) * (0.9 + 0.2 * vfbm(xz * 2.0, 2));
    // snowless frost catching that light on the ledges
    col += vec3(0.05, 0.06, 0.08) * ss(0.82, 0.95, n.y) * ss(0.4, 0.7, vfbm(xz * 0.3, 3)) * max(dot(n, sl), 0.0);
    // the path: a pale trodden ribbon with a low wall on its outer edge
    float best = 1e5, arc = 0.0, acc = 0.0, segH = 0.0; int bk = 0;
    for (int k = 0; k < NK - 1; k++) {
      vec2 a = PP(k), b = PP(k + 1), ba = b - a; float l = length(ba);
      float h = clamp(dot(xz - a, ba) / (l * l), 0.0, 1.0);
      float dd = length(xz - a - ba * h);
      if (dd < best) { best = dd; arc = (acc + h * l) / tot; bk = k; }
      acc += l;
    }
    float pw = 1.5;
    float onPath = ss(pw + 0.25 + t * pxA * 1.5, pw - 0.2, best);
    col = mix(col, vec3(0.30, 0.29, 0.28) * sk * 1.4 * (0.8 + 0.3 * vfbm(xz * 1.5, 3)), onPath);
    col *= 1.0 - 0.45 * ss(pw + 0.3, pw + 0.6, best) * ss(pw + 1.6, pw + 0.7, best);
    // the lamps: one every 9 m along the path, each a small flame in a stone niche; pools of warm light on the path
    float sp = 9.0 / tot;
    vec3 warm = vec3(1.0, 0.56, 0.22);
    acc = 0.0;
    for (int k = 0; k < NK - 1; k++) {
      vec2 a = PP(k), b = PP(k + 1), ba = b - a; float l = length(ba);
      float h = clamp(dot(xz - a, ba) / (l * l), 0.0, 1.0);
      float s = (acc + h * l) / tot;
      float sl = (floor(s / sp) + 0.5) * sp;
      for (int j = 0; j < 2; j++) {
        float sj = sl + (float(j) - 0.5) * sp * sign(s - sl) * -1.0 + (j == 0 ? 0.0 : 0.0);
        sj = j == 0 ? sl : sl + sp * (s > sl ? 1.0 : -1.0);
        float hl = (sj * tot - acc) / l;
        if (hl < 0.0 || hl > 1.0) continue;
        vec2 lp = a + ba * hl + normalize(vec2(-ba.y, ba.x)) * (pw + 0.4) * ((k - (k / 2) * 2) == 0 ? 1.0 : -1.0);
        float on = lampOn(sj);
        float fl = 0.85 + 0.15 * sin(T * 11.0 + sj * 400.0) * sin(T * 7.3 + sj * 91.0);
        float dl = length(xz - lp);
        col += warm * alb * 2.6 * on * fl * exp(-dl * dl / 22.0) * (0.6 + 0.4 * n.y);
      }
      acc += l;
    }
    // valley cloud rolling up the lower face toward us
    float mist = ss(-95.0, -150.0, w.y + 30.0 * vfbm(xz * 0.01 + vec2(T * 0.02, 0.0), 4));
    col = mix(col, vec3(0.05, 0.06, 0.085), mist * 0.6);
    // aerial depth
    col = mix(col, vec3(0.03, 0.038, 0.06), 1.0 - exp(-t / 2200.0));
  }
  // lamp flames as points in screen space (sized at least a pixel or two), glowing through the mist a little
  float acc2 = 0.0;
  for (int k = 0; k < NK - 1; k++) {
    vec2 a = PP(k), b = PP(k + 1), ba = b - a; float l = length(ba);
    vec2 sd = normalize(vec2(-ba.y, ba.x)) * (1.5 + 0.4) * ((k - (k / 2) * 2) == 0 ? 1.0 : -1.0);
    for (int j = 0; j < 12; j++) {
      float sj = (floor(acc2 / tot / (9.0 / tot)) + 0.5 + float(j)) * 9.0 / tot;
      float hl = (sj * tot - acc2) / l;
      if (hl < 0.0 || hl > 1.0) continue;
      vec2 lp = a + ba * hl + sd;
      vec3 wp = vec3(lp.x, slopeY(lp) + 0.5, lp.y);
      float dep; vec2 sp2 = projP(wp, ro, fw, fov, dep);
      if (dep <= 0.0) continue;
      float on = lampOn(sj);
      if (on <= 0.0) continue;
      float r = max(0.5 / dep / pxA, 1.2);
      float dd = length(p - sp2);
      float fl = 0.85 + 0.15 * sin(T * 11.0 + sj * 400.0) * sin(T * 7.3 + sj * 91.0);
      float atten = exp(-dep / 2600.0);
      col += vec3(1.0, 0.62, 0.28) * on * fl * atten * (1.6 * exp(-dd * dd / (r * r)) + 0.06 * exp(-dd / (6.0 * r)));
    }
    acc2 += l;
  }
  col *= mix(1.0, 0.55, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 6 — يا أيها الإنسان ما غرك بربك الكريم. Noon on a desert plain. Ahead, a wide shining lake mirrors blue
// mountains. The camera walks toward it, but the water draws back toward the horizon, thins, and is gone:
// only bare, shimmering sand. A deception (غرور), shown as the oldest one there is, the mirage.
P.s6 = { note: 'cinematic: a noon mirage lake recedes and vanishes as the camera approaches', glsl: CINE_HEAD + /* glsl */ `
#define A AW_

vec3 RO; vec3 FW = vec3(0.0, -0.105, 1.0);
const vec3 SD = vec3(0.25, 0.92, -0.3);
vec3 skyC(vec3 rd) {
  float el = max(rd.y, 0.0);
  vec3 c = mix(vec3(0.95, 0.93, 0.86), vec3(0.22, 0.42, 0.74), pow(ss(0.0, 0.22, el), 0.6));
  float sg = max(dot(rd, normalize(SD)), 0.0);
  c += vec3(1.0, 0.95, 0.85) * pow(sg, 6.0) * 0.4;
  return c * 1.05;
}
// distant mountains, blue with distance, and the plain's far edge
float mtn(float az) { return atan(520.0 * ridged(vec2(az * 2.2 + 4.0, 1.0), 5) - 60.0, 9000.0); }
vec3 farView(vec3 rd) {
  float az = atan(rd.x, rd.z);
  float m = mtn(az);
  vec3 sky = skyC(rd);
  if (rd.y < m) {
    float sh = 0.75 + 0.25 * vfbm(vec2(az * 30.0, rd.y * 400.0), 3);
    vec3 mc = vec3(0.36, 0.42, 0.55) * sh;
    return mix(mc, sky, 0.3);
  }
  return sky;
}
vec3 shade(vec2 p) {
  AW_ = warpA(0.18, 4, 0.55, 6);
  float walk = ease_(A);
  RO = vec3(0.0, 1.3, walk * 40.0);
  vec3 rd = camRay(p, FW, 0.0, 0.5 - 0.06 * walk);
  // heat shimmer: rays near the horizon wobble
  float hz = exp(-abs(rd.y) / 0.02);
  rd.y += hz * 0.0012 * (vn(vec2(p.x * 0.05, T * 9.0 + p.y * 0.02)) - 0.5);
  rd.x += hz * 0.0008 * (vn(vec2(p.y * 0.08, T * 7.0)) - 0.5);
  vec3 col;
  // the mirage band: below the horizon, down to an angle that shrinks to nothing over the verse
  float mAng = mix(0.085, 0.0, ease_(ss(0.18, 0.92, A))) ;
  if (rd.y >= 0.0) col = farView(rd);
  else {
    float t = RO.y / -rd.y; vec3 w = RO + rd * t; vec2 xz = w.xz;
    // sand: pale, sun-baked, with crusted patches, pebbles, small stones
    float e = 0.03 + 0.002 * t;
    float hf0 = 0.03 * vfbm(xz * 0.7, 4) + 0.006 * vfbm(xz * 6.0, 3);
    float hfx = 0.03 * vfbm((xz + vec2(e, 0.0)) * 0.7, 4) + 0.006 * vfbm((xz + vec2(e, 0.0)) * 6.0, 3);
    float hfz = 0.03 * vfbm((xz + vec2(0.0, e)) * 0.7, 4) + 0.006 * vfbm((xz + vec2(0.0, e)) * 6.0, 3);
    vec3 n = normalize(vec3(-(hfx - hf0) / e, 1.0, -(hfz - hf0) / e));
    float crust = ss(0.45, 0.6, vfbm(xz * 0.08 + 2.0, 4));
    vec3 alb = mix(vec3(0.74, 0.62, 0.46), vec3(0.82, 0.76, 0.66), crust) * (0.85 + 0.25 * vfbm(xz * 2.2, 3));
    float stones = ss(0.86, 0.9, vn(xz * 9.0)) * ss(25.0, 4.0, t);
    alb = mix(alb, vec3(0.42, 0.34, 0.26), stones * 0.3);
    float dif = max(dot(n, normalize(SD)), 0.0);
    col = alb * (vec3(0.25, 0.3, 0.38) + vec3(1.15, 1.08, 0.95) * dif);
    // aerial haze toward the horizon
    col = mix(col, vec3(0.86, 0.84, 0.78), 1.0 - exp(-t / 1200.0));
    // the mirage: the sky and mountains mirrored as if on water, shimmering
    float edge = mAng * (1.0 + 0.3 * (vfbm(vec2(atan(rd.x, rd.z) * 40.0, T * 0.8), 4) - 0.5) + 0.12 * (vn(vec2(p.x * 0.06, T * 5.0)) - 0.5));
    float mir = ss(-edge, -edge * 0.55, rd.y) * ss(0.0003, 0.0018, mAng);
    vec3 rr = vec3(rd.x, -rd.y, rd.z);
    rr.y += 0.0015 * (vn(vec2(p.x * 0.04, T * 6.0 + p.y * 0.3)) - 0.5);
    vec3 refl = farView(rr) * vec3(0.8, 0.88, 0.98);
    float shore = exp(-pow((rd.y + edge * 0.78) / (edge * 0.12 + 0.0005), 2.0));
    col = mix(col, refl, mir * 0.95);
    col += vec3(1.0, 0.97, 0.9) * shore * 0.25 * ss(0.0005, 0.003, mAng) * (0.6 + 0.4 * vn(vec2(p.x * 0.08, T * 4.0)));
  }
  col *= 0.7;
  // keep the verse readable: a soft darkening of the lower frame
  col *= mix(1.0, 0.45, ss(160.0, -300.0, p.y)) * mix(1.0, 0.75, ss(500.0, 960.0, abs(p.y)));
  return col;
}
#undef A
` };

// 7 — الذي خلقك فسواك فعدلك (أي جعلك سوياً مستقيماً معتدل القامة منتصبها، في أحسن الهيئات والأشكال).
// An anatomical CGI shot in the manner of a medical advert, dark studio, the camera moving in and out. The torso is
// built in place, upright, with no skin and no head: at «خلقك» the vertebrae arrive one by one and stack into a
// straight column with the pelvis under it; at «فسواك» the ribs grow round from the spine and the organs settle
// into place among them; at «فعدلك» the vessels run out from the heart, arteries and veins, and the camera pulls
// back to the whole, upright and balanced.
P.s7 = { note: 'cinematic CGI: the spine stacks, ribs and organs settle round it, the vessels run out from the heart', glsl: CINE_HEAD + /* glsl */ `
const float VY0 = 0.06, VSP = 0.031;
const vec3 HEART = vec3(0.02, 0.43, -0.085);
float VGROW;
float smn7(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float sdSeg3(vec3 p, vec3 a, vec3 b, float r) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - r; }
float sdEll(vec3 p, vec3 r) { float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / max(k1, 1e-5); }
// the gentle S of an upright spine: lumbar forward, thoracic back
float spineZ(float y) { return 0.055 - 0.012 * sin(clamp((y - 0.05) / 0.25, 0.0, 1.0) * 3.1416) + 0.014 * sin(clamp((y - 0.3) / 0.36, 0.0, 1.0) * 3.1416); }
float vertE(int i) { float ti = WS[1] - 0.05 + 0.62 * float(i) / 21.0; return ease_(ss(ti, ti + 0.2, L)); }
float vertebra(vec3 p, int i) {
  float e = vertE(i);
  if (e < 0.01) return 1e5;
  float fi = float(i);
  float y = VY0 + fi * VSP + 0.05 * (1.0 - e);
  vec3 q = (p - vec3(0.0, y, spineZ(y))) / e;
  float sz = mix(1.0, 0.62, fi / 21.0);
  float rb = 0.024 * sz;
  vec2 dd = abs(vec2(length(q.xz * vec2(1.0, 1.25)), q.y)) - vec2(rb, 0.0098);
  float body = min(max(dd.x, dd.y), 0.0) + length(max(dd, 0.0)) - 0.002;
  float arch = sdSeg3(q, vec3(-0.014, 0.0, 0.022) * sz, vec3(0.014, 0.0, 0.022) * sz, 0.006 * sz);
  float spin = sdSeg3(q, vec3(0.0, 0.0, 0.024) * sz, vec3(0.0, -0.012, 0.05) * sz, 0.005 * sz);
  float trans = sdSeg3(vec3(abs(q.x), q.yz), vec3(0.012, 0.0, 0.02) * sz, vec3(0.038, 0.004, 0.026) * sz, 0.0045 * sz);
  return min(body, smn7(arch, min(spin, trans), 0.006)) * e;
}
float ribA(float j) { return mix(0.075, 0.145, ss(0.0, 6.0, j)) - 0.012 * ss(8.0, 11.0, j); }
float ribB(float j) { return mix(0.06, 0.10, ss(0.0, 6.0, j)); }
float ribF(float j) { return j < 6.5 ? -1.3 : (j < 9.5 ? -0.95 : 0.15); }
float ribDrop(float th, float j) { return 0.075 * (1.5708 - th) / 2.87; }
float rib(vec3 p, float j) {
  if (j < 0.0 || j > 11.0) return 1e5;
  float g = ease_(ss(WS[2] - 0.15 + 0.035 * j, WS[2] + 0.4 + 0.035 * j, L));
  if (g < 0.01) return 1e5;
  float yv = VY0 + (16.0 - j) * VSP;
  float a = ribA(j), b = ribB(j), zc = spineZ(yv) - b + 0.012;
  vec2 xz = vec2(abs(p.x), p.z - zc);
  float th = atan(xz.y / b, xz.x / a);
  float thMax = 1.30, thMin = mix(thMax, ribF(j), g);
  float tc = clamp(th, thMin, thMax);
  vec2 cp = vec2(a * cos(tc), b * sin(tc));
  float dy = p.y - (yv - ribDrop(tc, j));
  return length(vec2(length(xz - cp), dy * 0.8)) - 0.0055;
}
float ribs(vec3 p) {
  float yv16 = VY0 + 16.0 * VSP;
  float a = 0.12, b = 0.09;
  vec2 xz = vec2(abs(p.x), p.z - (0.06 - b));
  float th = atan(xz.y / b, xz.x / a);
  float jf = (yv16 - ribDrop(clamp(th, -1.3, 1.3), 6.0) - p.y) / VSP;
  float j0 = floor(jf + 0.5);
  return min(rib(p, j0), min(rib(p, j0 - 1.0), rib(p, j0 + 1.0)));
}
float organE(float k) { return ease_(ss(WS[2] - 0.05 + 0.09 * k, WS[2] + 0.5 + 0.09 * k, L)); }
float organ(vec3 p, vec3 c, vec3 r, vec3 from, float k) {
  float e = organE(k);
  if (e < 0.01) return 1e5;
  vec3 q = (p - c - from * (1.0 - e)) / e;
  return sdEll(q, r) * e;
}
// a vessel segment that is drawn out from the heart: s0 is its path distance from the heart
float vessel(vec3 p, vec3 a, vec3 b, float r, float s0) {
  float l = length(b - a), vis = clamp(VGROW - s0, 0.0, l);
  if (vis <= 0.0) return 1e5;
  return sdSeg3(p, a, a + (b - a) * (vis / l), r);
}
float arteries(vec3 p) {
  vec3 m = vec3(abs(p.x), p.yz);
  float d = vessel(p, HEART, vec3(0.005, 0.53, -0.05), 0.011, 0.0);
  d = min(d, vessel(p, vec3(0.005, 0.53, -0.05), vec3(-0.005, 0.5, 0.02), 0.010, 0.10));
  d = min(d, vessel(p, vec3(-0.005, 0.5, 0.02), vec3(0.0, 0.08, 0.02), 0.009, 0.17));
  d = min(d, vessel(m, vec3(0.0, 0.08, 0.02), vec3(0.08, -0.07, -0.01), 0.007, 0.59));
  d = min(d, vessel(m, vec3(0.01, 0.53, -0.045), vec3(0.022, 0.65, -0.035), 0.005, 0.11));
  d = min(d, vessel(m, vec3(0.0, 0.25, 0.02), vec3(0.055, 0.245, 0.02), 0.0045, 0.42));
  return d;
}
float veins(vec3 p) {
  vec3 m = vec3(abs(p.x), p.yz);
  float d = vessel(p, HEART + vec3(-0.03, 0.0, 0.01), vec3(-0.03, 0.08, 0.0), 0.010, 0.02);
  d = min(d, vessel(p, HEART + vec3(-0.03, 0.02, 0.01), vec3(-0.035, 0.62, -0.035), 0.009, 0.02));
  d = min(d, vessel(m, vec3(0.03, 0.08, 0.0), vec3(0.075, -0.07, -0.015), 0.0065, 0.37));
  d = min(d, vessel(m, vec3(0.035, 0.6, -0.04), vec3(0.04, 0.65, -0.03), 0.006, 0.2));
  d = min(d, vessel(m, vec3(0.03, 0.24, 0.005), vec3(0.055, 0.235, 0.015), 0.0045, 0.2));
  return d;
}
float MAT;
float map7(vec3 p) {
  float d = 1e5; MAT = 0.0;
  // spine: only the three nearest levels
  int i0 = int(clamp(floor((p.y - VY0) / VSP + 0.5), 0.0, 21.0));
  for (int k = -1; k <= 1; k++) { int i = i0 + k; if (i >= 0 && i <= 21) d = min(d, vertebra(p, i)); }
  // pelvis: two iliac wings and the sacrum, with the spine's base
  float pe = ease_(ss(WS[1] + 0.35, WS[1] + 0.75, L));
  if (pe > 0.01) {
    vec3 m = vec3(abs(p.x), p.yz);
    vec3 q = (m - vec3(0.095, 0.02, 0.0) - vec3(0.06, -0.04, 0.0) * (1.0 - pe)) / pe;
    float wing = abs(sdEll(q, vec3(0.07, 0.06, 0.05))) - 0.0045;
    wing = max(wing, max(-(q.x + 0.012), abs(q.y + 0.005) - 0.045));
    wing = max(wing, q.z - 0.035);
    float sac = sdEll(p - vec3(0.0, 0.0, spineZ(0.0) + 0.005) - vec3(0.0, -0.04, 0.0) * (1.0 - pe), vec3(0.04, 0.05, 0.02) * pe);
    float pub = sdSeg3(q, vec3(0.0, -0.035, -0.02), vec3(-0.085, -0.055, -0.07), 0.009);
    d = min(d, min(min(wing * pe, pub * pe), sac));
  }
  d = min(d, ribs(p));
  // sternum and clavicles, with the last ribs
  float se = ease_(ss(WS[2] + 0.35, WS[2] + 0.75, L));
  if (se > 0.01) {
    float st = sdSeg3(p * vec3(1.0, 1.0, 1.0), vec3(0.0, 0.57, -0.125), vec3(0.0, 0.57 - 0.18 * se, -0.135), 0.011);
    d = min(d, st);
  }
  float hit;
  // organs, settling in order: heart, lungs, liver, stomach, kidneys, gut
  float o;
  o = organ(p, HEART, vec3(0.042, 0.052, 0.038), vec3(0.1, 0.05, -0.25), 0.0); if (o < d) { d = o; MAT = 2.0; }
  vec3 m = vec3(abs(p.x), p.yz);
  o = organ(m, vec3(0.068, 0.48, -0.035), vec3(0.052, 0.105, 0.068), vec3(0.25, 0.05, -0.1), 1.0);
  o = max(o, -(p.x * sign(p.x) - 0.03 + 0.0)); // the lungs leave room in the middle
  o += 0.003 * (vfbm(p.xy * 60.0, 2) - 0.5);
  if (o < d) { d = o; MAT = 1.0; }
  o = organ(p, vec3(-0.05, 0.32, -0.06), vec3(0.085, 0.048, 0.065), vec3(-0.25, 0.0, -0.1), 2.0); if (o < d) { d = o; MAT = 3.0; }
  o = organ(p, vec3(0.06, 0.30, -0.075), vec3(0.045, 0.042, 0.034), vec3(0.25, 0.0, -0.15), 3.0); if (o < d) { d = o; MAT = 4.0; }
  o = organ(m, vec3(0.06, 0.24, 0.02), vec3(0.022, 0.04, 0.02), vec3(0.2, 0.0, 0.1), 3.5); if (o < d) { d = o; MAT = 5.0; }
  o = organ(p, vec3(0.0, 0.14, -0.06), vec3(0.092, 0.072, 0.058), vec3(0.0, -0.2, -0.2), 4.2);
  o += 0.0045 * sin(p.x * 95.0 + 2.0 * sin(p.y * 70.0)) * sin(p.y * 85.0 + 2.0 * sin(p.z * 60.0));
  if (o < d) { d = o; MAT = 6.0; }
  // vessels
  o = arteries(p); if (o < d) { d = o; MAT = 7.0; }
  o = veins(p); if (o < d) { d = o; MAT = 8.0; }
  return d;
}
vec3 nrm7(vec3 p) { const vec2 e = vec2(0.0006, -0.0006); float m = MAT;
  vec3 n = normalize(e.xyy * map7(p + e.xyy) + e.yyx * map7(p + e.yyx) + e.yxy * map7(p + e.yxy) + e.xxx * map7(p + e.xxx)); MAT = m; return n; }
// ── seeded recursive vessel trees: 8 roots, binary forks to depth 3, child = 0.72 × parent, golden-angle twist
vec3 rotAx(vec3 v, vec3 k, float a) { return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - cos(a)); }
void treeRoot(int r, out vec3 o, out vec3 dr, out float s0, out float red) {
  if (r == 0) { o = vec3(0.03, 0.47, -0.07); dr = vec3(1.0, 0.5, 0.1); s0 = 0.08; red = 1.0; }
  else if (r == 1) { o = vec3(-0.02, 0.47, -0.07); dr = vec3(-1.0, 0.5, 0.1); s0 = 0.08; red = 0.0; }
  else if (r == 2) { o = vec3(-0.02, 0.34, -0.05); dr = vec3(-1.0, -0.2, -0.4); s0 = 0.25; red = 1.0; }
  else if (r == 3) { o = vec3(0.02, 0.31, -0.05); dr = vec3(1.0, -0.1, -0.5); s0 = 0.30; red = 0.0; }
  else if (r == 4) { o = vec3(0.0, 0.18, -0.01); dr = vec3(0.7, -0.3, -0.6); s0 = 0.45; red = 1.0; }
  else if (r == 5) { o = vec3(0.0, 0.16, -0.01); dr = vec3(-0.7, -0.3, -0.6); s0 = 0.47; red = 0.0; }
  else if (r == 6) { o = vec3(0.025, 0.58, -0.05); dr = vec3(0.4, 1.0, 0.15); s0 = 0.15; red = 1.0; }
  else { o = vec3(-0.03, 0.58, -0.05); dr = vec3(-0.4, 1.0, 0.15); s0 = 0.17; red = 0.0; }
  dr = normalize(dr);
}
vec3 vesselTrees(vec2 p, vec3 col, vec3 ro, vec3 fw, float fov, float pxA, float hitDep) {
  for (int r = 0; r < 8; r++) {
    vec3 o, dr; float s0, red; treeRoot(r, o, dr, s0, red);
    if (VGROW < s0) continue;
    vec3 vc = red > 0.5 ? vec3(0.95, 0.14, 0.10) : vec3(0.18, 0.32, 1.0);
    for (int d = 0; d < 5; d++) {
      int nseg = d == 0 ? 1 : (d == 1 ? 2 : (d == 2 ? 4 : (d == 3 ? 8 : 16)));
      for (int i = 0; i < 16; i++) {
        if (i >= nseg) break;
        // walk from the root to this segment
        vec3 a = o, dir = dr; float L = 0.075, s = s0;
        int div = nseg;
        for (int l = 0; l < 4; l++) {
          if (l >= d) break;
          a += dir * L; s += L;
          div /= 2;
          int bit = (i / div) - 2 * (i / (div * 2));
          vec3 perp = normalize(cross(dir, abs(dir.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)));
          perp = rotAx(perp, dir, float(l + r) * 2.39996);
          float h = hash11(float(r * 37 + l * 11 + i));
          dir = normalize(rotAx(dir, perp, (bit == 0 ? 1.0 : -1.0) * (0.45 + 0.25 * h)));
          L *= 0.72;
        }
        float vis = clamp((VGROW - s) / L, 0.0, 1.0);
        if (vis <= 0.0) continue;
        vec3 b = a + dir * L * vis;
        float da, db; vec2 sa = projP(a, ro, fw, fov, da) + vec2(0.0, 400.0), sb = projP(b, ro, fw, fov, db) + vec2(0.0, 400.0);
        if (da <= 0.0 || db <= 0.0) continue;
        vec2 ba = sb - sa; float hh = clamp(dot(p - sa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
        float dist = length(p - sa - ba * hh), dep = mix(da, db, hh);
        float occ = dep > hitDep + 0.004 ? 0.3 : 1.0;
        float w = max(0.0024 * pow(0.74, float(d)) / dep / pxA, 0.55);
        float aa = ss(w + 0.9, max(w - 0.4, 0.0), dist);
        col = mix(col, vc * (0.55 + 0.25 * float(d < 2)), aa * 0.9 * occ);
        // the growing tip
        if (vis < 1.0) col += occ * vc * 1.4 * exp(-dot(p - sb, p - sb) / (w * w * 4.0 + 6.0));
      }
    }
  }
  return col;
}
// camera keys: (distance, orbit angle from the front, target height, elevation)
vec4 camAt(float x) {
  float kt[6]; vec4 kv[6];
  kt[0] = 0.0;           kv[0] = vec4(0.55, 1.05, 0.08, 0.10);
  kt[1] = WS[1] + 0.15;  kv[1] = vec4(0.60, 1.00, 0.12, 0.10);
  kt[2] = WS[2] - 0.05;  kv[2] = vec4(0.75, 0.80, 0.62, 0.12);
  kt[3] = WS[3] - 0.15;  kv[3] = vec4(3.3, 0.55, 0.34, 0.14);
  kt[4] = WS[3] + 0.5;   kv[4] = vec4(2.7, 0.30, 0.56, 0.10);
  kt[5] = D;             kv[5] = vec4(3.9, 0.10, 0.33, 0.08);
  vec4 r = kv[0];
  for (int i = 0; i < 5; i++) if (x >= kt[i]) r = mix(kv[i], kv[i + 1], ease_(clamp((x - kt[i]) / max(kt[i + 1] - kt[i], 1e-3), 0.0, 1.0)));
  return r;
}
vec3 shade(vec2 p) {
  VGROW = 1.0 * ease_(ss(WS[3] - 0.05, WS[3] + 1.1, L));
  vec4 ck = camAt(L);
  vec3 ta = vec3(0.0, ck.z, 0.0);
  vec3 ro = ta + ck.x * vec3(sin(ck.y) * cos(ck.w), sin(ck.w), -cos(ck.y) * cos(ck.w));
  float fov = 0.6;
  vec2 pp = p - vec2(0.0, 400.0);
  vec3 rd = camRay(pp, ta - ro, 0.0, fov);
  // studio: deep blue-black, a soft cone of light from above, a faint floor glow
  vec3 col = mix(vec3(0.010, 0.014, 0.026), vec3(0.003, 0.004, 0.008), ss(-200.0, 1000.0, p.y));
  col += vec3(0.03, 0.045, 0.07) * exp(-pow(abs(p.x) / 380.0, 2.0)) * ss(-400.0, 900.0, p.y) * 0.6;
  col *= 0.9 + 0.15 * vfbm(p * 0.002 + T * 0.02, 3);
  // ray against the torso's bounding box
  vec3 bmin = vec3(-0.25, -0.12, -0.2), bmax = vec3(0.25, 0.85, 0.12);
  vec3 i1 = (bmin - ro) / rd, i2 = (bmax - ro) / rd;
  vec3 tn = min(i1, i2), tf = max(i1, i2);
  float t0 = max(max(tn.x, tn.y), max(tn.z, 0.0)), t1 = min(min(tf.x, tf.y), tf.z);
  float hit = 0.0, t = t0;
  if (t1 > t0) {
    for (int i = 0; i < 120; i++) {
      float h = map7(ro + rd * t);
      if (h < 0.00025 * t) { hit = 1.0; break; }
      t += h * 0.8; if (t > t1) break;
    }
  }
  if (hit > 0.5) {
    vec3 w = ro + rd * t; float mat = MAT;
    vec3 n = nrm7(w);
    vec3 kd = normalize(vec3(-0.5, 0.7, -0.6)), rimD = normalize(vec3(0.6, 0.2, 0.9));
    float dif = max(dot(n, kd), 0.0), fr = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
    float ao = clamp(0.4 + 0.6 * map7(w + n * 0.01) / 0.01, 0.0, 1.0); MAT = mat;
    vec3 h = normalize(kd - rd);
    vec3 alb; float sp, gl;
    if (mat < 0.5) { alb = vec3(0.80, 0.74, 0.62) * (0.88 + 0.2 * vfbm(vec2(w.x * 300.0 + w.z * 200.0, w.y * 300.0), 3)); sp = 0.3; gl = 35.0; }
    else if (mat < 1.5) { alb = vec3(0.62, 0.40, 0.42); sp = 0.35; gl = 60.0; }
    else if (mat < 2.5) { alb = vec3(0.50, 0.11, 0.12); sp = 0.6; gl = 80.0; }
    else if (mat < 3.5) { alb = vec3(0.38, 0.13, 0.10); sp = 0.5; gl = 80.0; }
    else if (mat < 4.5) { alb = vec3(0.66, 0.44, 0.40); sp = 0.45; gl = 70.0; }
    else if (mat < 5.5) { alb = vec3(0.45, 0.16, 0.13); sp = 0.5; gl = 70.0; }
    else if (mat < 6.5) { alb = vec3(0.66, 0.46, 0.43); sp = 0.4; gl = 60.0; }
    else if (mat < 7.5) { alb = vec3(0.85, 0.12, 0.10); sp = 0.7; gl = 90.0; }
    else { alb = vec3(0.12, 0.22, 0.75); sp = 0.7; gl = 90.0; }
    float wrap = max((dot(n, kd) + 0.4) / 1.4, 0.0);
    col = alb * (0.85 * mix(wrap, dif, 0.6) + 0.06 * (0.5 + 0.5 * n.y)) * ao;
    col += vec3(1.0, 0.97, 0.92) * sp * pow(max(dot(n, h), 0.0), gl);
    col += vec3(0.35, 0.5, 0.8) * 0.35 * fr * max(dot(n, rimD) + 0.4, 0.0);
    // the vessels carry a little light of their own at the growing tips and on the organs' surfaces
    if (mat > 6.5) col += alb * 0.25 + alb * 0.8 * ss(0.06, 0.0, abs(VGROW - length(w - HEART) * 1.6)) * ss(0.98, 0.9, VGROW);
    if (mat > 0.5 && mat < 6.5) {
      float cap = ss(0.86, 0.95, ridged(vec2(w.x * 38.0 + w.z * 21.0, w.y * 38.0 - w.z * 17.0), 3));
      float reach = ss(0.02, 0.0, length(w - HEART) - VGROW * 0.42);
      col = mix(col, mix(vec3(0.75, 0.10, 0.09), vec3(0.15, 0.22, 0.7), step(0.5, hash12(floor(w.xy * 50.0)))) * 0.7, cap * reach * 0.8);
    }
    // the advert's light sweep: a band of light passes over each stage as it completes
    float sw = 0.0;
    for (int k = 1; k <= 3; k++) { float ts = WS[k] + 0.55; sw += exp(-pow((w.y + 0.25 * w.x - mix(-0.1, 0.9, (L - ts) / 0.5)) / 0.03, 2.0)) * step(ts, L) * step(L, ts + 0.5); }
    col += vec3(0.9, 0.9, 1.0) * 0.35 * sw * (0.3 + fr);
  }
  if (VGROW > 0.0) {
    vec3 fw = normalize(ta - ro);
    float hitDep = hit > 0.5 ? t * dot(rd, fw) : 1e9;
    col = vesselTrees(p, col, ro, fw, fov, tan(fov * 0.5) / 960.0, hitDep);
  }
  // before the first word: motes gather toward the base of the spine
  float gather = 1.0 - ss(WS[1] - 0.1, WS[1] + 0.4, L);
  if (gather > 0.0) {
    for (int i = 0; i < 40; i++) {
      float fi = float(i);
      vec3 dir = normalize(hash33(vec3(fi, 1.0, 2.0)) - 0.5);
      float k = ss(0.0, WS[1] + 0.2, L);
      vec3 wp = vec3(0.0, 0.09, 0.05) + dir * (0.35 * (1.0 - k) + 0.01);
      float dep; vec2 sp2 = projP(wp, ro, ta - ro, fov, dep) + vec2(0.0, 400.0);
      if (dep > 0.0) col += vec3(1.0, 0.8, 0.5) * 0.7 * gather * exp(-dot(p - sp2, p - sp2) / 9.0);
    }
  }
  col *= mix(1.0, 0.3, ss(120.0, -250.0, p.y) * ss(-800.0, -400.0, p.y));
  return col;
}` };

// 8 — في أي صورة ما شاء ركبك. Macro: snow crystals forming on a dark, cold window at night, town lights blurred
// beyond the glass. Each crystal grows on its own from a speck, and no two have the same form: star, plate,
// fern, needle-tipped. One hero crystal above the verse, others around it, some soft out of focus.
P.s8 = { note: 'cinematic macro: snow crystals form on a night window, every one a different shape', glsl: CINE_HEAD + /* glsl */ `
float segD(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
float hexD(vec2 p, float r) { p = abs(p); return max(dot(p, vec2(0.866, 0.5)), p.y) - r; }
// distance to a crystal of radius R grown to g (0..1); kind parameters from the seed hash h
vec2 crystal(vec2 p, float R, float g, vec4 h) {
  float r = length(p), a = atan(p.y, p.x);
  float w6 = 1.0471976;
  float af = mod(a + w6 * 0.5, w6) - w6 * 0.5; af = abs(af);
  vec2 q = r * vec2(cos(af), sin(af));
  float Rg = R * g;
  float kind = h.x; // <0.3 stellar dendrite, <0.55 fern, <0.8 plate with ridges, else sectored plate with needle tips
  float d = 1e5, ridge = 1e5;
  float arm = segD(q, vec2(0.0), vec2(Rg, 0.0));
  float wArm = R * (0.018 + 0.02 * h.y);
  if (kind < 0.55) {
    d = arm - wArm;
    float sp = R * (kind < 0.3 ? 0.16 + 0.08 * h.z : 0.07 + 0.03 * h.z);
    float bl = kind < 0.3 ? 0.45 : 0.3;
    for (int k = 0; k < 2; k++) {
      float kk = floor(q.x / sp) + float(k);
      float bx = kk * sp;
      if (bx <= R * 0.12 || bx > Rg) continue;
      float lb = R * bl * pow(1.0 - bx / R, 0.8 + h.w) * ss(0.0, sp * 3.0, Rg - bx);
      float bd = segD(q, vec2(bx, 0.0), vec2(bx, 0.0) + vec2(0.5, 0.866) * lb);
      d = min(d, bd - wArm * 0.7);
      // sub-branches on the stellar kind
      if (kind < 0.3 && lb > R * 0.12) {
        vec2 bp = q - vec2(bx, 0.0);
        vec2 bdir = vec2(0.5, 0.866), bn = vec2(-0.866, 0.5);
        float u = dot(bp, bdir), v = dot(bp, bn);
        float ssp = sp * 0.45;
        float uu = floor(u / ssp) * ssp;
        if (uu > 0.0 && uu < lb) {
          vec2 o = vec2(bx, 0.0) + bdir * uu;
          float sl = (lb - uu) * 0.35;
          d = min(d, segD(q, o, o + vec2(1.0, 0.0) * sl) - wArm * 0.45);
          d = min(d, segD(q, o, o + normalize(bdir + vec2(-0.866, 0.5) * 1.15) * sl) - wArm * 0.45);
        }
      }
    }
    d = min(d, hexD(p, R * 0.09 * g));
    ridge = abs(q.y);
  } else {
    float pr = Rg * (kind < 0.8 ? 0.78 : 0.5);
    d = hexD(vec2(r * cos(af), r * sin(af)), pr * 0.0) ;
    d = hexD(p * mat2(cos(h.z), -sin(h.z), sin(h.z), cos(h.z)) * 0.0 + p, pr);
    ridge = min(abs(q.y), abs(hexD(p, pr * 0.55)));
    if (kind >= 0.8) {
      d = min(d, arm - wArm);
      vec2 tip = vec2(Rg * 0.92, 0.0);
      d = min(d, hexD((q - tip), R * 0.07 * g));
      ridge = min(ridge, abs(q.y));
    }
  }
  return vec2(d, ridge);
}
vec3 shade(vec2 p) {
  // through the glass: the night, a few blurred lights
  vec3 col = mix(vec3(0.004, 0.007, 0.016), vec3(0.012, 0.016, 0.03), ss(-960.0, 960.0, p.y));
  for (int i = 0; i < 9; i++) {
    float fi = float(i);
    vec2 c = vec2((hash11(fi * 3.1) - 0.5) * 1100.0, -200.0 + (hash11(fi * 7.7) - 0.5) * 900.0);
    float rr = 70.0 + 120.0 * hash11(fi * 1.3);
    float bd = length(p - c);
    vec3 lc = mix(vec3(1.0, 0.6, 0.25), vec3(0.5, 0.65, 1.0), step(0.6, hash11(fi * 5.3)));
    col += lc * 0.014 * ss(rr, rr - 30.0, bd) * (0.7 + 0.3 * ss(rr * 0.3, rr, bd));
  }
  // faint fog on the glass
  col += vec3(0.01, 0.013, 0.02) * vfbm(p * 0.004 + 2.0, 4);
  // crystals on a jittered grid, the hero first
  vec3 acc = vec3(0.0); float cov = 0.0;
  vec2 cellS = vec2(330.0, 330.0);
  vec2 cid0 = floor(p / cellS);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 cid = cid0 + vec2(float(i), float(j));
    vec4 h = vec4(hash12(cid + 1.7), hash12(cid + 3.3), hash12(cid + 5.9), hash12(cid + 8.1));
    vec2 c = (cid + 0.3 + 0.4 * vec2(hash12(cid + 11.0), hash12(cid + 13.0))) * cellS;
    float R = 55.0 + 70.0 * hash12(cid + 17.0);
    float t0 = WS[4] - 0.3 + max(D - WS[4] - 1.2, 0.4) * hash12(cid + 19.0);
    bool hero = cid == vec2(0.0, 1.0);
    if (hero) { c = vec2(0.0, 420.0); R = 250.0; t0 = WS[2] - 0.15; h.x = 0.12; h.y = 0.3; h.z = 0.4; h.w = 0.3; }
    if (!hero && hash12(cid + 23.0) < 0.25) continue;
    if (!hero && length(c - vec2(0.0, 420.0)) < 330.0) continue;
    if (!hero && c.y < 120.0 && c.y > -640.0 && abs(c.x) < 470.0) continue;
    if (!hero && c.y > 640.0 && abs(c.x) < 330.0) continue;
    float g = ease_(ss(t0, t0 + (hero ? 3.2 : 1.8), L));
    if (g <= 0.0) continue;
    float blur = hero ? 1.2 : 1.0 + 14.0 * pow(hash12(cid + 29.0), 2.0);
    vec2 lp = (p - c) * mat2(cos(h.w * 6.0), -sin(h.w * 6.0), sin(h.w * 6.0), cos(h.w * 6.0));
    vec2 cr = crystal(lp, R, g, h);
    float m = ss(blur, -blur, cr.x);
    float edge = exp(-abs(cr.x) / (1.5 + blur * 0.5)) * ss(blur * 3.0, 0.0, abs(cr.x));
    float rid = exp(-cr.y / (1.2 + blur * 0.3)) * m;
    float sparkle = pow(vn(lp * 0.15 + h.z * 40.0), 8.0) * m * (0.6 + 0.4 * sin(T * 2.0 + h.y * 30.0));
    float plate = h.x >= 0.55 ? 0.35 : 1.0;
    vec3 ice = vec3(0.32, 0.38, 0.48) * m * 0.55 * plate + vec3(0.7, 0.8, 1.0) * edge * 0.55 + vec3(0.85, 0.92, 1.0) * rid * 0.5 + vec3(1.0, 0.95, 0.85) * sparkle * 1.2;
    ice *= hero ? 1.0 : 0.75 / (1.0 + blur * 0.08);
    acc += ice; cov = max(cov, m);
  }
  col = col * (1.0 - 0.6 * cov) + acc;
  col *= mix(1.0, 0.55, ss(80.0, -350.0, p.y) * ss(-700.0, -300.0, p.y));
  return col;
}` };

// 9 — كلا بل تكذبون بالدين. Bright day in a stony desert. Far off stands a single tall rock pillar, a sign no one
// could miss. Behind it a wall of dust (a haboob) rises from the horizon and rolls forward; at «تكذبون» it
// reaches the pillar and swallows it, and by «بالدين» only a dim shape remains in the brown air.
// Denial shown as covering over: the sign is still there; it is no longer seen.
P.s9 = { note: 'cinematic: a towering dust storm rolls across the desert and swallows a lone rock pillar', glsl: CINE_HEAD + /* glsl */ `
const vec3 PC = vec3(60.0, 0.0, 1600.0);
const vec3 SUN = vec3(0.5, 0.62, 0.6);
float ZF;
float pillar(vec3 p) {
  vec3 q = p - PC;
  float y = q.y;
  float r = 36.0 - 10.0 * y / 240.0 + 9.0 * vfbm(vec2(y * 0.012, atan(q.z, q.x) * 2.0), 4) + 14.0 * ss(30.0, 0.0, y);
  float d = max(length(q.xz) - r, max(y - 240.0 - 10.0 * vn(q.xz * 0.05), -y));
  // a scree apron at its foot
  d = min(d, max((q.y - 22.0 * ss(110.0, 30.0, length(q.xz)) * (0.8 + 0.4 * vn(q.xz * 0.06))) * 0.5, length(q.xz) - 115.0));
  return d;
}
vec3 skyD(vec3 rd) {
  vec3 c = mix(vec3(0.78, 0.74, 0.66), vec3(0.32, 0.48, 0.72), pow(ss(0.0, 0.5, rd.y), 0.7));
  c += vec3(1.0, 0.95, 0.85) * pow(max(dot(rd, normalize(SUN)), 0.0), 400.0) * 3.0;
  return c;
}
vec3 shade(vec2 p) {
  float reach = ss(WS[1], WS[3], L);
  ZF = mix(9000.0, 1500.0, ease_(reach));
  ZF = mix(ZF, 700.0, ss(WS[3], D, L));
  vec3 ro = vec3(0.0, 6.0, 0.0);
  vec3 rd = camRay(p, vec3(0.0, -0.12, 1.0), 0.0, 0.75);
  vec3 sd = normalize(SUN);
  vec3 col = skyD(rd);
  // far mesas
  float az = atan(rd.x, rd.z);
  float mes = atan(70.0 * ss(0.45, 0.55, vfbm(vec2(az * 4.0, 1.0), 3)) + 8.0, 5000.0);
  float tGround = rd.y < 0.0 ? ro.y / -rd.y : 1e9;
  if (rd.y < mes && rd.y > 0.0) { col = mix(vec3(0.3, 0.21, 0.16), skyD(rd), 0.3); tGround = 5000.0; }
  // march the pillar
  float t = 1.0, hitP = 0.0;
  for (int i = 0; i < 70; i++) {
    float d = pillar(ro + rd * t);
    if (d < 0.002 * t) { hitP = 1.0; break; }
    t += d; if (t > 4000.0) break;
  }
  if (t > tGround) hitP = 0.0;
  float tS = hitP > 0.5 ? t : tGround;
  if (hitP > 0.5) {
    vec3 w = ro + rd * t;
    vec2 e = vec2(0.6, 0.0);
    vec3 n = normalize(vec3(pillar(w + e.xyy) - pillar(w - e.xyy), pillar(w + e.yxy) - pillar(w - e.yxy), pillar(w + e.yyx) - pillar(w - e.yyx)));
    float strata = 0.8 + 0.2 * sin(w.y * 0.35 + 2.0 * vn(w.xz * 0.05));
    vec3 alb = vec3(0.62, 0.36, 0.22) * strata * (0.8 + 0.3 * vfbm(w.xy * 0.08, 4));
    col = alb * (vec3(0.25, 0.27, 0.32) * (0.5 + 0.5 * n.y) + vec3(1.3, 1.2, 1.05) * max(dot(n, sd), 0.0));
  } else if (tGround < 4999.0) {
    vec3 w = ro + rd * tGround;
    vec3 alb = vec3(0.6, 0.46, 0.33) * (0.75 + 0.35 * vfbm(w.xz * 0.05, 4)) * (0.9 + 0.15 * vn(w.xz * 2.0));
    float stones = ss(0.8, 0.86, vn(w.xz * 5.0)) * ss(60.0, 8.0, tGround);
    alb = mix(alb, vec3(0.32, 0.24, 0.18), stones * 0.35);
    col = alb * (vec3(0.25, 0.27, 0.32) + vec3(1.2, 1.1, 0.95) * sd.y);
  }
  col = mix(col, skyD(vec3(rd.x, 0.02, rd.z)), (1.0 - exp(-tS / 9000.0)));
  // the dust wall: a billowing front at depth ZF, towering, sunlit on top, dark at its foot
  float tf = (ZF - ro.z) / max(rd.z, 0.01);
  vec3 wf = ro + rd * tf;
  float bill = vfbm(vec2(wf.x * 0.0015, wf.y * 0.002 - L * 0.08), 6);
  float Hd = 900.0 + 700.0 * vfbm(vec2(wf.x * 0.0007 + 3.0, L * 0.02), 4);
  float m = ss(Hd + 80.0, Hd - 120.0, wf.y + 400.0 * (bill - 0.5));
  if (tf > 0.0 && tf < tS + 1.0) {
    float b2 = vfbm(vec2(wf.x * 0.0015, wf.y * 0.002 - L * 0.08) + normalize(sd.xy) * 0.06, 6);
    float lit = clamp((b2 - bill) * 6.0 + 0.5, 0.0, 1.0);
    vec3 dc = mix(vec3(0.3, 0.17, 0.09), vec3(0.85, 0.62, 0.4), lit * ss(-100.0, Hd, wf.y));
    dc *= 0.6 + 0.5 * ss(0.0, Hd, wf.y);
    col = mix(col, dc, m * (1.0 - exp(-max(tS - tf, 0.0) / 250.0)));
  }
  // dust already in the air ahead of the wall, thickening as it nears
  float near = ss(1700.0, 600.0, ZF);
  col = mix(col, vec3(0.5, 0.33, 0.2) * (0.8 + 0.3 * vfbm(p * 0.002 + vec2(L * 0.1, 0.0), 4)), near * 0.6);
  col *= 0.85;
  col *= mix(1.0, 0.55, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 10 — وإن عليكم لحافظين. A small town asleep at night, seen from a hill: flat roofs, a few lit windows, street
// lamps. Over it, a dome of fine light lines is traced slowly from the ground upward (meridians climbing,
// rings closing) until the town is fully enclosed. Only the guarding is shown, never the guardians.
P.s10 = { note: 'cinematic: a sleeping town at night; a fine dome of light lines is traced over it', glsl: CINE_HEAD + /* glsl */ `
#define A AW_

const float CS = 14.0;
vec3 RO; vec3 TA = vec3(0.0, -50.0, 40.0);
vec3 bInfo(vec2 cid) { // (exists, height, inset)
  vec2 m = mod(cid, vec2(5.0, 4.0));
  float street = (m.x == 0.0 || m.y == 0.0) ? 1.0 : 0.0;
  float r = length(cid * CS - vec2(0.0, 20.0));
  float inTown = ss(128.0, 85.0, r + 60.0 * (hash12(cid * 0.3) - 0.5));
  float ex = step(0.5, (1.0 - street) * inTown * step(0.12, hash12(cid)));
  float h = 5.0 + 7.0 * hash12(cid + 3.0) + 5.0 * step(0.92, hash12(cid + 9.0));
  return vec3(ex, h, 1.0 + 2.0 * hash12(cid + 5.0));
}
// ray vs box; returns t and face normal
float boxHit(vec3 ro, vec3 rd, vec3 bmin, vec3 bmax, out vec3 n) {
  vec3 inv = 1.0 / rd;
  vec3 t0 = (bmin - ro) * inv, t1 = (bmax - ro) * inv;
  vec3 tmin = min(t0, t1), tmax = max(t0, t1);
  float tn = max(max(tmin.x, tmin.y), tmin.z), tf = min(min(tmax.x, tmax.y), tmax.z);
  if (tn > tf || tf < 0.0) return -1.0;
  n = tn == tmin.x ? vec3(-sign(rd.x), 0.0, 0.0) : (tn == tmin.y ? vec3(0.0, -sign(rd.y), 0.0) : vec3(0.0, 0.0, -sign(rd.z)));
  return tn;
}
vec3 skyC(vec3 rd) {
  rd = normalize(rd);
  vec3 c = mix(vec3(0.02, 0.024, 0.04), vec3(0.003, 0.004, 0.01), ss(0.0, 0.5, rd.y));
  float pxA = 2.0 * tan(0.55) / 1152.0;
  c += skyStars(rd, pxA) * 0.8;
  c += milky(rd, normalize(vec3(0.3, 0.6, -0.7)), pxA) * 0.7;
  return c;
}
vec3 shade(vec2 p) {
  AW_ = warpA(0.06, 1, 0.45, 2);
  RO = vec3(-90.0 + 30.0 * ease_(A), 100.0, -800.0 + 50.0 * ease_(A));
  vec3 rd = camRay(p, TA - RO, 0.0, 0.65);
  vec3 col = skyC(rd);
  // far hills
  float az = atan(rd.x, rd.z);
  float hill = atan(140.0 * vfbm(vec2(az * 3.0, 2.0), 4) + 20.0 - RO.y, 2400.0);
  float tg = rd.y < 0.0 ? RO.y / -rd.y : 1e9;
  if (rd.y < hill && tg > 600.0) col = vec3(0.006, 0.007, 0.011) + vec3(0.01, 0.012, 0.02) * exp(-(hill - rd.y) / 0.01);
  float tHit = 1e9; vec3 hitN = vec3(0.0, 1.0, 0.0); vec2 hitCell = vec2(0.0); float hitH = 0.0; vec3 bmin0;
  if (rd.y < 0.0) {
    // DDA through the building grid, from where the ray drops below 22 m
    float tStart = max((RO.y - 22.0) / -rd.y, 0.0);
    vec3 pos = RO + rd * tStart;
    vec2 cell = floor(pos.xz / CS);
    vec2 stepv = sign(rd.xz);
    vec2 tDelta = abs(CS / rd.xz);
    vec2 nextB = (cell + max(stepv, 0.0)) * CS;
    vec2 tMax = tStart + (nextB - pos.xz) / rd.xz;
    for (int i = 0; i < 90; i++) {
      vec3 bi = bInfo(cell);
      if (bi.x > 0.5) {
        vec3 bmn = vec3(cell.x * CS + bi.z, 0.0, cell.y * CS + bi.z), bmx = vec3((cell.x + 1.0) * CS - bi.z * 0.6, bi.y, (cell.y + 1.0) * CS - bi.z * 0.6);
        vec3 n; float t = boxHit(RO, rd, bmn, bmx, n);
        if (t > 0.0) { tHit = t; hitN = n; hitCell = cell; hitH = bi.y; bmin0 = bmn; break; }
      }
      if (tMax.x < tMax.y) { tMax.x += tDelta.x; cell.x += stepv.x; } else { tMax.y += tDelta.y; cell.y += stepv.y; }
      if (min(tMax.x, tMax.y) > tg) break;
    }
    if (tHit < tg) {
      vec3 w = RO + rd * tHit;
      // plaster walls, faint moonless skylight, warm windows
      vec3 alb = vec3(0.16, 0.14, 0.12) * (0.8 + 0.4 * hash12(hitCell + 2.0));
      col = alb * (0.05 + 0.05 * hitN.y + 0.02 * max(hitN.x, 0.0));
      if (hitN.y < 0.5) {
        vec2 f = vec2(hitN.x != 0.0 ? w.z : w.x, w.y);
        vec2 wc = floor(f / vec2(3.2, 3.0)); vec2 wf = fract(f / vec2(3.2, 3.0));
        float win = ss(0.3, 0.33, wf.x) * ss(0.72, 0.69, wf.x) * ss(0.35, 0.38, wf.y) * ss(0.8, 0.77, wf.y) * step(1.0, w.y) * step(w.y, hitH - 1.2);
        float on = step(0.8, hash12(wc + hitCell * 7.1 + hitN.xz * 3.0));
        col += vec3(1.0, 0.62, 0.28) * win * on * (1.2 + 0.6 * hash12(wc + 1.0));
        col += vec3(0.02, 0.025, 0.04) * win * (1.0 - on);
      }
      col = mix(col, vec3(0.012, 0.014, 0.022), 1.0 - exp(-tHit / 1400.0));
    } else if (tg < 1e8) {
      vec3 w = RO + rd * tg;
      // ground: streets with lamps, gardens, the dark land beyond
      col = vec3(0.01, 0.011, 0.012) * (0.7 + 0.5 * vfbm(w.xz * 0.05, 3));
      vec2 m = mod(floor(w.xz / CS), vec2(5.0, 4.0));
      float r = length(w.xz - vec2(0.0, 20.0));
      float street = ((m.x == 0.0 || m.y == 0.0) ? 1.0 : 0.0) * ss(135.0, 95.0, r);
      col += vec3(0.012, 0.009, 0.006) * street;
      // lamp pools along the streets
      vec2 lc = (floor(w.xz / (CS * vec2(5.0, 4.0))) ) * CS * vec2(5.0, 4.0) + CS * 0.5;
      vec2 lp = w.xz - lc;
      float pool = exp(-dot(lp, lp) / 8.0) * ss(135.0, 95.0, r);
      col += vec3(1.0, 0.7, 0.35) * pool * 0.7;
      col = mix(col, vec3(0.012, 0.014, 0.022), 1.0 - exp(-tg / 1400.0));
    }
  }
  // lamp heads as small points (seen through everything at this distance)
  // the dome: radius 380 m over the town centre, meridians climbing and rings closing
  vec3 dc = vec3(0.0, -30.0, 20.0); float DR = 128.0;
  vec3 oc = RO - dc; float bq = dot(oc, rd), cq = dot(oc, oc) - DR * DR; float disc = bq * bq - cq;
  if (disc > 0.0) {
    float sq = sqrt(disc);
    for (int k = 0; k < 2; k++) {
      float t = k == 0 ? -bq - sq : -bq + sq;
      if (t < 0.0) continue;
      vec3 s = RO + rd * t - dc;
      if (s.y < 30.0) continue;
      float occl = t > tHit || t > tg ? 0.25 : 1.0;
      float lat0 = asin(30.0 / DR), lon = atan(s.z, s.x);
      float lat = (asin(clamp(s.y / DR, 0.0, 1.0)) - lat0) / (1.5708 - lat0) * 1.5708;
      float prog = ease_(ss(0.06, 0.88, A));
      float reach = prog * 1.5708 * 1.02;
      float fw = 0.0007 * t / DR;
      float mer = 1.0 - ss(0.0, fw * 1.4, abs(fract(lon / 0.3491 + 0.5) - 0.5) * 0.3491 * cos(lat));
      mer *= step(lat, reach);
      float ring = 1.0 - ss(0.0, fw * 1.4, abs(fract(lat / 0.2618 + 0.5) - 0.5) * 0.2618);
      ring *= ss(reach, reach - 0.05, lat + 0.06);
      float head = exp(-abs(lat - reach) / 0.02) * mer * 1.5;
      float tw = 0.85 + 0.15 * sin(T * 1.5 + lon * 3.0);
      float back = k == 1 ? 0.45 : 1.0;
      float sheen = pow(1.0 - abs(dot(normalize(s), rd)), 3.0) * step(lat, reach) * 0.05;
      col += vec3(1.0, 0.8, 0.48) * (max(mer, ring) * 0.16 + head * 0.5 + sheen) * occl * back * tw;
    }
  }
  col *= mix(1.0, 0.65, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}
#undef A
` };

// 11 — كراماً كاتبين. An old book lies open on a desk in lamplight. Line after line, right to left, ink appears
// on the pages, script-like but unreadable, with no hand and no pen. When both pages are full, a leaf lifts and
// turns over, and the writing begins again on the fresh page.
P.s11 = { note: 'cinematic: an open book in lamplight fills line by line with ink, then a leaf turns', glsl: CINE_HEAD + /* glsl */ `
#define A AW_

const float PW = 0.2, PH = 0.28;
vec3 RO; vec3 TA = vec3(0.0, 0.0, 0.0);
const vec3 LAMP = vec3(-0.45, 0.42, 0.25);
float pageH(float x) { float ax = abs(x); return 0.03 * exp(-ax / 0.035) + 0.012 * ss(0.0, PW, ax) * (1.0 - ss(0.75 * PW, PW, ax)) + 0.006; }
// pseudo-script on a page: returns ink coverage. u: 0 at spine .. 1 outer edge, v: 0 top .. 1 bottom; fill 0..1
float script(vec2 uv, float fill, float seed) {
  float rows = 14.0;
  if (uv.y < 0.08 || uv.y > 0.92 || uv.x < 0.12 || uv.x > 0.9) return 0.0;
  float r = floor((uv.y - 0.08) / 0.84 * rows), fy = fract((uv.y - 0.08) / 0.84 * rows);
  float rowFill = clamp((fill * 1.02 - r / rows) * rows, 0.0, 1.0);
  float xr = (0.9 - uv.x) / 0.78;
  if (xr > rowFill) return 0.0;
  float x = uv.x * 160.0; // letter-scale coordinate
  // words: runs of connected letters with gaps
  float wn = vn(vec2(x * 0.09, r * 4.7 + seed));
  float inWord = ss(0.3, 0.36, wn);
  float base = 0.6 + 0.04 * (vn(vec2(x * 0.05, r + seed)) - 0.5);
  // the connecting baseline stroke, thicker and thinner like a reed pen
  float th = 0.035 + 0.035 * pow(vn(vec2(x * 0.7, r * 3.0 + seed)), 2.0);
  float ink = ss(th, th * 0.4, abs(fy - base)) * inWord;
  // letter bodies: small loops and teeth sitting on the line
  float cell = floor(x * 0.55), fx = fract(x * 0.55);
  float kind = h21(vec2(cell, r * 13.0 + seed));
  vec2 lp = vec2((fx - 0.5) * 1.6, (fy - base) * 3.2);
  if (kind < 0.25) ink = max(ink, ss(0.16, 0.08, abs(length(lp - vec2(0.0, 0.32)) - 0.3)) * inWord);       // loop (و ه ف)
  else if (kind < 0.42) ink = max(ink, ss(0.12, 0.05, abs(lp.x)) * step(0.0, lp.y) * step(lp.y, 0.55) * inWord); // tooth
  else if (kind < 0.52) ink = max(ink, ss(0.1, 0.04, abs(lp.x - 0.1 * lp.y)) * step(0.0, lp.y) * step(lp.y, 1.9) * inWord); // alif / lam
  else if (kind < 0.62) ink = max(ink, ss(0.14, 0.06, abs(length(lp * vec2(0.7, 1.0) - vec2(0.0, -0.05)) - 0.55)) * step(lp.y, -0.05) * inWord); // descending bowl
  // dots above or below
  float dk = h21(vec2(cell, r * 7.0 + seed + 2.0));
  if (dk > 0.8) ink = max(ink, ss(0.13, 0.06, length(lp - vec2(0.0, dk > 0.9 ? 1.1 : -0.9))) * inWord);
  return clamp(ink, 0.0, 1.0);
}
vec3 shade(vec2 p) {
  AW_ = warpA(0.03, 0, 0.42, 1);
  RO = vec3(0.04 - 0.02 * ease_(A), 0.78, -0.5 + 0.04 * ease_(A));
  vec3 rd = camRay(p, vec3(0.0, 0.0, -0.11) - RO, 0.0, 0.88);
  // desk plane y=0
  vec3 col = vec3(0.0);
  float tD = RO.y / -rd.y; vec3 wd = RO + rd * tD;
  float grain = vfbm(vec2(wd.x * 6.0, wd.z * 80.0 + 3.0 * vfbm(wd.xz * 4.0, 3)), 4);
  vec3 desk = mix(vec3(0.04, 0.022, 0.012), vec3(0.09, 0.05, 0.026), grain);
  vec3 L = LAMP - wd; float ld = length(L);
  col = desk * (0.04 + 1.4 * max(normalize(L).y, 0.0) / (1.0 + ld * ld * 9.0));
  col += vec3(0.4, 0.28, 0.14) * pow(max(dot(reflect(rd, vec3(0.0, 1.0, 0.0)), normalize(L)), 0.0), 30.0) * 0.08 / (1.0 + ld * ld * 9.0);
  // the book's soft shadow on the desk
  vec2 sp = wd.xz - vec2(0.03, -0.02);
  col *= 1.0 - 0.7 * ss(0.04, 0.0, max(abs(sp.x) - PW - 0.01, abs(sp.y) - PH * 0.5 - 0.01));
  // the leaf that turns (left page lifts over the spine to the right) in the last part
  float turn = ease_(ss(0.78, 1.0, A));
  float fill1 = ss(0.03, 0.42, A), fill2 = ss(0.42, 0.78, A), fill3 = ss(0.92, 1.4, A);
  // pages: march the curved surface (a few fixed-point steps on y = pageH(x))
  float t = (RO.y - 0.02) / -rd.y;
  for (int i = 0; i < 6; i++) { vec3 w = RO + rd * t; t = (RO.y - pageH(w.x)) / -rd.y; }
  vec3 w = RO + rd * t;
  float onPage = step(abs(w.x), PW) * step(abs(w.z), PH * 0.5);
  // covers and page block edges
  float cover = step(abs(w.x), PW + 0.012) * step(abs(w.z), PH * 0.5 + 0.012) * (1.0 - onPage);
  if (cover > 0.5) {
    float tc = (RO.y - 0.004) / -rd.y; vec3 wc = RO + rd * tc;
    col = vec3(0.09, 0.03, 0.02) * (0.5 + 0.5 * vfbm(wc.xz * 200.0, 3)) * (0.3 + 1.2 / (1.0 + length(LAMP - wc) * length(LAMP - wc) * 9.0));
  }
  if (onPage > 0.5) {
    float e = 0.002;
    vec3 n = normalize(vec3(-(pageH(w.x + e) - pageH(w.x - e)) / (2.0 * e), 1.0, 0.0));
    vec3 Lw = LAMP - w; float lw = length(Lw);
    float dif = max(dot(n, normalize(Lw)), 0.0) / (1.0 + lw * lw * 9.0);
    vec3 paper = vec3(0.86, 0.76, 0.58) * (0.9 + 0.1 * vfbm(w.xz * 300.0, 3)) * (0.92 + 0.08 * vfbm(w.xz * 30.0, 3));
    // gutter shade near the spine and page-edge stack lines
    float gut = ss(0.0, 0.03, abs(w.x));
    vec2 uv = vec2(abs(w.x) / PW, (w.z + PH * 0.5) / PH);
    uv.y = 1.0 - uv.y;
    bool right = w.x > 0.0;
    float ink = right ? script(uv, fill1, 1.0) : (turn > 0.002 ? 0.0 : script(uv, fill2, 7.0));
    // once the leaf has turned, the right page is fresh
    if (right && turn > 0.998) ink = script(uv, fill3, 13.0);
    vec3 c = paper * (0.03 + 1.9 * dif) * (0.35 + 0.65 * gut);
    c = mix(c, vec3(0.03, 0.02, 0.015) * (0.3 + dif), ink * 0.92);
    col = c;
  }
  // the turning leaf: a flat page rotating about the spine (z axis), left to right
  float ang = mix(3.1416, 0.0, turn) ; // angle from +x
  if (turn > 0.001 && turn < 0.999) {
    vec3 ax = vec3(cos(ang), sin(ang), 0.0), nn = vec3(-sin(ang), cos(ang), 0.0);
    vec3 o = vec3(0.0, 0.02, 0.0);
    float tl = dot(o - RO, nn) / dot(rd, nn);
    if (tl > 0.0 && tl < t + 0.001) {
      vec3 q = RO + rd * tl - o;
      float u = dot(q, ax);
      // the leaf bends a little as it turns
      if (u > 0.0 && u < PW && abs(q.z) < PH * 0.5) {
        vec3 Lw = LAMP - (RO + rd * tl); float lw = length(Lw);
        float fside = sign(dot(-rd, nn));
        float dif = abs(dot(nn * fside, normalize(Lw))) / (1.0 + lw * lw * 9.0);
        vec3 paper = vec3(0.86, 0.76, 0.58) * (0.9 + 0.1 * vfbm(q.xz * 300.0, 3));
        vec2 uv = vec2(u / PW, 1.0 - (q.z + PH * 0.5) / PH);
        // front of the leaf (the old right page) carries the writing; its back is blank
        float ink = fside > 0.0 ? 0.0 : script(uv, 1.0, 7.0);
        vec3 c = paper * (0.05 + 1.6 * dif);
        c = mix(c, vec3(0.03, 0.02, 0.015), ink * 0.9);
        col = c;
      }
    }
  }
  // lamp glow from off-frame left, warm haze
  col += vec3(0.08, 0.05, 0.02) * exp(-length(p - vec2(-700.0, 700.0)) / 600.0);
  col *= mix(1.0, 0.4, ss(120.0, -250.0, p.y) * ss(-800.0, -350.0, p.y));
  return col;
}
#undef A
` };

// 12 — يعلمون ما تفعلون. Night rain on a dark pond under trees. Every drop sends out a ring; when the ripple has
// passed, its ring does not vanish but stays on the water as a fine line of gold. By the end the pond holds
// every ring that was made: nothing that happened is lost.
P.s12 = { note: 'cinematic: night rain on a pond; every ripple ring stays behind as a fine gold line', glsl: CINE_HEAD + /* glsl */ `
const float GC = 0.7;
vec3 skyR(vec3 rd) {
  vec3 c = mix(vec3(0.07, 0.075, 0.095), vec3(0.01, 0.012, 0.02), ss(0.0, 0.35, rd.y));
  float az = atan(rd.x, rd.z);
  float trees = atan(9.0 + 5.0 * vfbm(vec2(az * 9.0, 1.0), 5) + 3.0 * vfbm(vec2(az * 40.0, 3.0), 3), 30.0);
  if (rd.y < trees) c = vec3(0.004, 0.005, 0.007);
  return c;
}
vec3 shade(vec2 p) {
  vec3 ro = vec3(0.0, 1.1, -0.4 * ease_(A));
  vec3 rd = camRay(p, vec3(0.0, -0.42, 1.0), 0.0, 0.95);
  vec3 col;
  if (rd.y > -0.002) { col = skyR(rd); }
  else {
    float t = ro.y / -rd.y; vec3 w = ro + rd * t; vec2 xz = w.xz;
    float pxw = t * 0.0011; // world size of a pixel
    vec2 grad = vec2(0.0); float gold = 0.0;
    vec2 c0 = floor(xz / GC);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 cid = c0 + vec2(float(i), float(j));
      for (int k = 0; k < 2; k++) {
        float fk = float(k);
        vec2 hh = vec2(hash12(cid + fk * 13.1), hash12(cid + fk * 7.7 + 3.0));
        vec2 c = (cid + 0.15 + 0.7 * hh) * GC;
        float t0 = 0.25 + (D - 0.6) * hash12(cid + fk * 3.3 + 11.0);
        float tau = L - t0;
        if (tau < 0.0) continue;
        float r = length(xz - c);
        // the travelling ripple
        float front = 0.32 * tau;
        float env = exp(-pow((r - front) / 0.05, 2.0)) * exp(-tau * 1.6) / (1.0 + r * 6.0);
        float ph = (r - front) * 120.0;
        vec2 dir = (xz - c) / max(r, 1e-4);
        grad += dir * cos(ph) * env * 0.9;
        // the ring that stays: settles at the radius it had reached, fades in as the ripple dies
        float Rf = 0.05 + 0.18 * hh.x;
        float rr = min(front, Rf);
        float line = exp(-pow((r - rr) / max(pxw * 0.9, 0.0015), 2.0));
        gold += line * ss(0.0, 0.25, tau) * (0.55 + 0.45 * exp(-tau * 0.8));
      }
    }
    // rain splashes also roughen the surface everywhere a little
    grad += 0.02 * vec2(vn(xz * 60.0 + T * 7.0) - 0.5, vn(xz * 60.0 - T * 7.0 + 3.0) - 0.5);
    vec3 n = normalize(vec3(-grad.x, 1.0, -grad.y));
    vec3 rf = reflect(rd, n);
    float fr = 0.02 + 0.98 * pow(1.0 - max(dot(-rd, n), 0.0), 5.0);
    col = skyR(rf) * fr * 1.4 + vec3(0.004, 0.006, 0.006);
    // a far warm light across the water (a window beyond the trees) gives the ripples something to catch
    vec3 ld = normalize(vec3(0.15, 0.05, 1.0));
    col += vec3(1.0, 0.72, 0.45) * pow(max(dot(rf, ld), 0.0), 90.0) * 0.35 + vec3(0.6, 0.65, 0.8) * pow(max(dot(rf, ld), 0.0), 8.0) * 0.03;
    col += vec3(1.0, 0.72, 0.36) * gold * 0.4 * ss(9.0, 2.5, t);
    col = mix(col, vec3(0.008, 0.01, 0.016), 1.0 - exp(-t / 12.0));
  }
  // falling streaks of rain, faint
  float rs = 0.0;
  for (int k = 0; k < 2; k++) {
    vec2 pp = p + vec2(p.y * 0.08, 0.0);
    vec2 q = pp * vec2(0.02, 0.005) + vec2(float(k) * 3.7, T * (7.0 + 2.0 * float(k)));
    vec2 id = floor(q); vec2 f = fract(q);
    float h = hash12(id + float(k) * 9.0);
    rs += step(0.93, h) * ss(0.05, 0.0, abs(f.x - 0.5)) * ss(0.0, 0.5, f.y) * ss(1.0, 0.8, f.y);
  }
  col += vec3(0.08, 0.09, 0.11) * rs * 0.35;
  col *= mix(1.0, 0.7, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 13 — إن الأبرار لفي نعيم (يخبر تعالى عما يصير الأبرار إليه من النعيم، وهم الذين أطاعوا الله). A soft golden morning.
// At «إن» the light opens; at «الأبرار» a company in white, seen from behind, faceless, walks along a stream toward a
// garden; at «لفي» they come in among its first trees; at «نعيم» the garden opens fully round them: trees in fruit and
// blossom, the stream bright, the meadow in flower, the air full of light.
P.s13 = { note: 'cinematic: a company in white walks from behind into a garden that blooms fully at نعيم', glsl: CINE_HEAD + /* glsl */ `
const float F = 1983.0, HC = 1.6, HY = 520.0;
float BLOOM, CAMZ;
// a palm and a round fruit tree as 2D fields in metres (base at 0)
float palmSD(vec2 q, float h, float s) {
  float lean = 0.12 * sin(s * 6.0);
  float tr = abs(q.x - lean * q.y * q.y / h) - mix(0.22, 0.12, q.y / h);
  tr = max(tr, max(-q.y, q.y - h));
  float fr = 1e5;
  vec2 c = vec2(lean * h, h);
  for (int k = 0; k < 7; k++) {
    float a = 0.35 + float(k) * 0.4 + 0.2 * sin(s * 9.0 + float(k)) + 0.05 * sin(T * 1.3 + float(k));
    vec2 dir = vec2(cos(a + 3.1416 * 0.0), sin(a)); dir.x = k < 4 ? cos(a) : -cos(a - 1.4); dir.y = abs(sin(a)) * 0.6 - 0.25 * float(k > 3);
    dir = normalize(dir);
    vec2 pa = q - c; float hh = clamp(dot(pa, dir) / 3.2, 0.0, 1.0);
    vec2 pt = c + dir * 3.2 * hh - vec2(0.0, 0.9 * hh * hh);
    fr = min(fr, length(q - pt) - 0.22 * (1.0 - hh));
  }
  return min(tr, fr);
}
float roundTreeSD(vec2 q, float h, float s) {
  float tr = max(abs(q.x) - 0.18, max(-q.y, q.y - h * 0.6));
  vec2 c = vec2(0.0, h * 0.68);
  float cr = length((q - c) / vec2(1.25, 1.0)) * 0.95 - h * 0.34 + (0.6 * (vfbm(q * 1.6 + s * 10.0, 4) - 0.5) + 0.25 * (vn(q * 7.0 + s) - 0.5)) * h * 0.3;
  return min(tr, cr);
}
vec3 shade(vec2 p) {
  float open = ss(WS[0] - 0.1, WS[0] + 0.6, L);
  float walk = ss(WS[1] - 0.2, WS[1] + 0.2, L);
  BLOOM = ease_(ss(WS[3] - 0.15, WS[3] + 1.0, L));
  CAMZ = 1.4 * L;
  // sky: a soft golden morning, the sun hidden in haze straight ahead over the garden
  float hy = (p.y - HY) / 440.0;
  vec3 col = mix(vec3(1.0, 0.80, 0.52), vec3(0.22, 0.36, 0.58), ss(0.0, 0.9, hy));
  float sg = length((p - vec2(0.0, HY + 60.0)) * vec2(1.0, 1.5));
  col += vec3(1.0, 0.85, 0.6) * (0.5 * exp(-sg / 160.0) + 0.3 * exp(-sg / 600.0)) * (0.6 + 0.4 * BLOOM);
  col *= 0.55 + 0.45 * open;
  // light shafts from the sun through the trees, as the garden opens
  float ang = atan(p.x, p.y - HY - 60.0);
  col += vec3(1.0, 0.85, 0.6) * 0.08 * BLOOM * ss(0.5, 0.9, vfbm(vec2(ang * 9.0, T * 0.05), 3)) * ss(HY - 300.0, HY + 200.0, p.y) * ss(1200.0, 0.0, abs(p.x));
  // far garden band on the horizon: a soft mass of trees
  float band = HY + 40.0 + 70.0 * vfbm(vec2(p.x * 0.006, 1.0), 4) + 30.0 * ss(0.5, 0.0, abs(p.x) / 900.0);
  if (p.y < band) col = mix(col, mix(vec3(0.45, 0.5, 0.36), vec3(0.75, 0.66, 0.45), ss(band - 60.0, band, p.y)) * (0.6 + 0.4 * open), ss(band, band - 2.0, p.y));
  // ground: path and meadow in perspective; the stream down the middle
  if (p.y < HY) {
    float z = F * HC / (HY - p.y), X = p.x * z / F, Z = z + CAMZ;
    vec3 g = mix(vec3(0.34, 0.42, 0.18), vec3(0.62, 0.6, 0.38), ss(40.0, 140.0, z));
    g *= 0.8 + 0.3 * vfbm(vec2(X, Z) * 0.6, 3);
    // flowers opening in the meadow at «نعيم»
    vec2 fc = floor(vec2(X, Z) * 2.2); vec2 ff = fract(vec2(X, Z) * 2.2) - 0.5;
    float fh = hash12(fc);
    float fl = ss(0.18, 0.05, length(ff - (hash22(fc) - 0.5) * 0.6)) * step(0.55, fh) * BLOOM * ss(1.8, 3.0, abs(X)) * ss(60.0, 10.0, z);
    vec3 fcol = fh > 0.85 ? vec3(1.0, 0.95, 0.85) : (fh > 0.7 ? vec3(1.0, 0.55, 0.6) : vec3(1.0, 0.82, 0.3));
    g = mix(g, fcol * 0.9, fl);
    float stream = ss(1.6, 1.4, abs(X + 0.2 * sin(Z * 0.08)));
    // water: the sky mirrored, small ripples, sparkle under the sun
    vec3 wcol = mix(vec3(1.0, 0.84, 0.6), vec3(0.5, 0.65, 0.8), ss(0.0, 0.5, (HY - p.y) / 600.0)) * 0.85;
    float spk = pow(max(vn(vec2(X * 6.0, Z * 2.0 - T * 3.0)), 0.0), 18.0) * (0.5 + 1.5 * BLOOM);
    wcol += vec3(1.0, 0.9, 0.7) * spk * ss(400.0, 0.0, abs(p.x));
    g = mix(g, wcol, stream);
    // stone path beside the stream for the walkers
    float path = ss(0.3, 0.1, abs(abs(X) - 2.6) - 1.0) * (1.0 - stream);
    g = mix(g, vec3(0.78, 0.7, 0.55) * (0.85 + 0.2 * vfbm(vec2(X, Z) * 3.0, 2)), path * 0.8);
    g = mix(g, vec3(0.85, 0.75, 0.6), 1.0 - exp(-z / 180.0));
    col = g * (0.55 + 0.45 * open) * (0.85 + 0.25 * BLOOM);
  }
  // trees in rows along both banks, far to near: palms and fruit trees. Fruit and blossom appear at «نعيم»
  for (int k = 22; k >= 0; k--) {
    float Zt = 6.0 + float(k) * 7.0 + 7.0 * floor(CAMZ / 7.0);
    float z = Zt - CAMZ;
    if (z < 2.5) continue;
    float yb = HY - F * HC / z, sc = F / z;
    for (int side = 0; side < 2; side++) {
      float sgn = side == 0 ? -1.0 : 1.0;
      float s = hash11(Zt * 1.3 + float(side) * 7.1);
      float Xt = sgn * (6.5 + 2.5 * s);
      vec2 q = vec2((p.x - Xt * sc) / sc, (p.y - yb) / sc);
      if (abs(q.x) > 6.0 || q.y < -0.2 || q.y > 14.0) continue;
      bool palm = s > 0.45;
      float h = palm ? 8.0 + 3.0 * s : 5.0 + 2.0 * s;
      // the garden begins at «لفي»: the near trees are already standing, the far ones grow in as we arrive
      float d = palm ? palmSD(q, h, s) : roundTreeSD(q, h, s);
      float aa = ss(1.2 / sc + 0.02, -0.02, d);
      if (aa <= 0.0) continue;
      float haze = 1.0 - exp(-z / 120.0);
      vec3 tc = palm ? vec3(0.17, 0.24, 0.10) : vec3(0.20, 0.32, 0.12);
      // backlit: a warm rim on the side toward the sun, translucent leaves
      tc += vec3(0.9, 0.7, 0.35) * 0.35 * ss(-0.25 / 1.0, 0.0, d) * (0.5 + 0.5 * BLOOM);
      tc *= (0.7 + 0.5 * vfbm(q * 3.0 + s * 5.0, 3)) * mix(1.15, 0.75, ss(-2.0, 2.0, q.x - (q.y - h * 0.68) * 0.4));
      if (!palm) {
        // fruit and blossom across the crown
        vec2 fc = floor(q * 3.0), ff = fract(q * 3.0) - 0.5;
        vec2 fo = ff - (hash22(fc + s) - 0.5) * 0.5;
        float fr = ss(0.13, 0.08, length(fo)) * step(0.62, hash12(fc + s * 3.0)) * step(d, -0.15);
        vec3 fcl = hash12(fc + 9.0) > 0.5 ? vec3(1.0, 0.55, 0.2) : vec3(1.0, 0.88, 0.85);
        tc = mix(tc, fcl * (0.55 + 0.6 * ss(-0.1, 0.1, fo.y - fo.x)), fr * BLOOM);
      } else {
        // dates hanging under the crown
        float dt = ss(0.5, 0.2, length((q - vec2(0.12 * h * 0.12, h - 0.7)) * vec2(1.0, 1.4))) * step(0.0, q.y - h + 1.2);
        tc = mix(tc, vec3(0.85, 0.45, 0.15), dt * BLOOM * 0.9);
      }
      tc = mix(tc, vec3(0.9, 0.82, 0.62), haze);
      col = mix(col, tc * (0.55 + 0.45 * open), aa);
    }
  }
  // the company, in white, seen from behind, walking on the paths toward the garden
  if (walk > 0.0) {
    for (int i = 0; i < 7; i++) {
      float fi = float(7 - 1 - i);
      float h = hash11(fi * 3.3);
      float X0 = (mod(fi, 2.0) < 0.5 ? -1.0 : 1.0) * (2.2 + 0.9 * h);
      float z0 = 9.0 + fi * 1.9 + 1.4 * h;
      float zf = z0 - CAMZ + 1.15 * max(L - WS[1] + 0.2, 0.0) * walk;   // they walk a little faster than the camera
      if (zf < 1.5) continue;
      float sc = F / zf, yb = HY - F * HC / zf;
      float ht = (1.7 + 0.12 * h) * sc;
      vec2 q = vec2(p.x - X0 * sc, p.y - yb) / ht;
      if (abs(q.x) > 0.5 || q.y < -0.05 || q.y > 1.05) continue;
      float wp = (L - WS[1]) * 6.5 + h * 6.0;
      // a soft contact shadow on the path
      col *= 1.0 - 0.45 * walk * exp(-(q.x * q.x / 0.03 + q.y * q.y / 0.0006));
      float d = robeSD(q, wp * walk, 0.0, 0.0);
      float aa = ss(1.0 / ht, -1.0 / ht, d) * walk;
      // white cloth against the light: soft, cool on the shadow side, a warm halo of rim light at the edges
      vec3 rc = mix(vec3(0.80, 0.78, 0.74), vec3(0.78, 0.72, 0.62), step(0.6, h)) * (0.8 + 0.2 * ss(0.0, 1.0, q.y));
      rc += vec3(1.0, 0.86, 0.6) * 0.55 * ss(-0.02, 0.0, d) * (0.6 + 0.4 * BLOOM);
      rc *= 0.92 + 0.08 * sin(q.x * 40.0 + q.y * 6.0 + 2.0 * sin(q.y * 9.0)); // folds, soft
      rc *= mix(1.1, 0.75, ss(-0.15, 0.15, q.x)); // light from the left, shade on the right
      col = mix(col, rc * (0.6 + 0.4 * open), aa);
    }
  }
  // light motes, petals in the air once the garden opens
  for (int i = 0; i < 26; i++) {
    float fi = float(i);
    vec2 mp = vec2(-540.0 + 1080.0 * hash11(fi), -100.0 + 1000.0 * fract(hash11(fi + 2.0) + T * 0.015 * (0.4 + hash11(fi + 4.0))));
    mp.x += 30.0 * sin(T * 0.7 + fi);
    col += vec3(1.0, 0.85, 0.6) * 0.5 * BLOOM * exp(-dot(p - mp, p - mp) / (4.0 + 10.0 * hash11(fi + 6.0)));
  }
  // «نعيم»: the whole garden comes alive, from muted and still to full colour and warmth
  float lum = dot(col, vec3(0.3, 0.55, 0.15));
  col = mix(vec3(lum) * vec3(1.0, 0.97, 0.92), col, 0.45 + 0.55 * BLOOM) * (0.82 + 0.3 * BLOOM);
  col = mix(col, col * col * 2.2, 0.25 * BLOOM);
  // expose for the bloom: keep the sky below the glow threshold except the sun; deepen the top for the header
  col *= 0.52;
  col *= mix(1.0, 0.6, ss(650.0, 960.0, p.y));
  col *= mix(1.0, 0.45, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 14 — وإن الفجار لفي جحيم (ثم ذكر ما يصير إليه الفجار من الجحيم والعذاب المقيم). Night on a barren plain under a low, smoky
// sky. At «الفجار» a crowd of dark figures stands with bowed heads, seen from behind, faceless, before a broad edge;
// at «لفي» the ground ahead of them cracks with red light and falls away; at «جحيم» a vast pit of fire opens below and
// its flames rise into the sky; the crowd stands black against it.
P.s14 = { note: 'cinematic: a bowed crowd from behind; the ground ahead falls away into a vast pit of fire', glsl: CINE_HEAD + /* glsl */ `
const float F = 1983.0, HC = 4.2, HY = 560.0, ZE = 22.0;
vec3 shade(vec2 p) {
  float crowd = ss(WS[1] - 0.25, WS[1] + 0.35, L);
  float crack = ss(WS[2] - 0.15, WS[2] + 0.35, L);
  float fall = ease_(ss(WS[2] + 0.05, WS[3] + 0.35, L));
  float fire = ease_(ss(WS[3] - 0.1, WS[3] + 0.9, L));
  float zFront = mix(ZE, 150.0, fall);
  float glow = 0.15 * crack + 0.85 * fire;
  // sky: low smoke, lit from below by the fire as it rises
  float hy = (p.y - HY) / 440.0;
  vec3 col = mix(vec3(0.030, 0.022, 0.024), vec3(0.008, 0.008, 0.012), ss(0.0, 1.0, hy));
  float sm = vfbm(vec2(p.x * 0.0022 + T * 0.01, p.y * 0.003 - T * 0.05), 5);
  col += vec3(0.55, 0.16, 0.05) * glow * sm * sm * exp(-max(p.y - HY, 0.0) / 380.0) * 0.6;
  // the plain, and beyond the edge the pit as it opens
  float yFar = HY - F * HC / 150.0;
  if (p.y < HY) {
    float z = F * HC / (HY - p.y), X = p.x * z / F;
    vec3 g = vec3(0.028, 0.024, 0.022) * (0.7 + 0.6 * vfbm(vec2(X, z) * 0.35, 4));
    // dry cracked crust everywhere; beyond the edge the cracks begin to burn at «لفي»
    float cr = ridged(vec2(X, z) * 0.22 + 3.0, 4);
    float crk = ss(0.62, 0.8, cr);
    g *= 1.0 - 0.4 * crk;
    float beyond = ss(ZE - 1.0, ZE + 1.0, z);
    g += vec3(1.0, 0.35, 0.08) * crk * crack * beyond * 0.6 * ss(zFront + 25.0, zFront, z);
    // the ground glows faintly red toward the pit, then strongly
    g += vec3(0.3, 0.06, 0.02) * glow * exp(-max(ZE - z, 0.0) / 8.0) * 0.6;
    col = g;
    // the pit: everything between the edge and the collapse front has fallen away
    if (z > ZE && z < zFront) {
      // the far wall, lit from the fire below; at the bottom the fire itself
      float depth = (z - ZE) / max(zFront - ZE, 1.0);
      float tur = vfbm(vec2(p.x * 0.004, p.y * 0.012 - T * 1.6), 5);
      vec3 inner = mix(vec3(0.35, 0.05, 0.01), vec3(1.5, 0.65, 0.18), ss(0.35, 0.8, tur) * fire);
      inner = mix(vec3(0.12, 0.02, 0.01) * crack, inner, fire);
      col = inner * (0.6 + 0.6 * tur);
    }
  }
  // flames rising out of the pit at «جحيم», over its far rim and into the smoke
  if (fire > 0.0 && p.y > HY - F * HC / ZE) {
    float base = HY - F * HC / zFront;
    float f1 = vfbm(vec2(p.x * 0.005, p.y * 0.006 - T * 1.4), 5);
    float f2 = vfbm(vec2(p.x * 0.013 + 3.0, p.y * 0.01 - T * 2.2), 4);
    float hgt = (120.0 + 300.0 * f1) * fire;
    float m = ss(hgt, hgt * 0.3, p.y - base) * ss(0.25, 0.6, f2 + 0.3 * (1.0 - (p.y - base) / max(hgt, 1.0)));
    vec3 fc = mix(vec3(0.6, 0.08, 0.02), vec3(1.6, 0.8, 0.25), ss(0.4, 0.9, f2) * ss(hgt, 0.0, p.y - base));
    col = mix(col, fc, m * step(base - 20.0, p.y));
  }
  // embers rising
  for (int i = 0; i < 40; i++) {
    float fi = float(i);
    float ph = fract(hash11(fi) + T * (0.08 + 0.1 * hash11(fi + 1.0)));
    vec2 ep = vec2(-560.0 + 1120.0 * hash11(fi + 2.0) + 40.0 * sin(T * 1.3 + fi), HY - 160.0 + ph * 900.0);
    col += vec3(1.4, 0.55, 0.15) * fire * (1.0 - ph) * exp(-dot(p - ep, p - ep) / 5.0);
  }
  // the crowd, seen from behind, heads bowed, far rows first
  if (crowd > 0.0) {
    for (int k = 8; k >= 0; k--) {
      float fk = float(k);
      float z = 7.5 + fk * 1.3 + 0.4 * hash11(fk * 3.1);
      float sc = F / z, yb = HY - F * HC / z;
      float ht = 1.7 * sc;
      float qy = (p.y - yb) / ht;
      if (qy < -0.05 || qy > 1.05) continue;
      float X = p.x / sc, sp = 0.95;
      float off = hash11(fk * 7.7) * sp;
      float j0 = floor((X - off) / sp + 0.5);
      for (int jj = -1; jj <= 1; jj++) {
        float j = j0 + float(jj);
        float hj = hash12(vec2(j, fk));
        if (abs(j * sp) > 9.0 || hj < 0.12) continue;
        float Xj = j * sp + off + 0.25 * (hj - 0.5);
        float hs = 0.9 + 0.15 * hash11(hj * 31.0);
        vec2 q = vec2((p.x - Xj * sc) / (ht * hs), (p.y - yb) / (ht * hs));
        if (abs(q.x) > 0.4) continue;
        float sway = 0.8 * sin(T * 0.8 + hj * 20.0);
        float d = robeSD(q, sway, 0.75 + 0.25 * hj, 0.0);
        float aa = ss(1.0 / (ht * hs), -1.0 / (ht * hs), d) * crowd;
        vec3 fcol = vec3(0.012, 0.010, 0.010) * (0.8 + 0.4 * hj);
        // rim of firelight round the heads and shoulders
        fcol += vec3(1.0, 0.35, 0.08) * (0.02 + 0.08 * crack + 0.5 * fire) * ss(-0.015, 0.0, d) * ss(0.4, 0.9, q.y);
        col = mix(col, fcol, aa);
      }
    }
  }
  col *= mix(1.0, 0.55, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };


// 15 — يصلونها يوم الدين (أي يوم الحساب والجزاء والقيامة). Close on a wall of fire. At «يصلونها» dark figures, seen from
// behind, faceless, are walking up into it and it closes over them; at «يوم الدين» the camera pulls far back: the fire
// is a wall from one end of the horizon to the other, under a black, smoking sky.
P.s15 = { note: 'cinematic: figures walk into a wall of fire; at يوم الدين the camera pulls back to its full breadth', glsl: CINE_HEAD + /* glsl */ `
float fireF(vec2 w) {
  // a wall of flame: base at y=-300, tongues rising, turbulent, hottest low
  float h = w.y + 300.0;
  if (h < -40.0) return 0.0;
  vec2 wq = w + 60.0 * vec2(vfbm(w * 0.003 + vec2(0.0, -T * 0.8), 3) - 0.5, 0.0);
  float f1 = vfbm(vec2(wq.x * 0.004, wq.y * 0.0018 - T * 1.1), 5);
  float f2 = vfbm(vec2(wq.x * 0.014 + 5.0, wq.y * 0.0032 - T * 2.4), 5);
  float top = 700.0 + 700.0 * f1;
  float m = ss(top, top * 0.35, h) * ss(0.22, 0.55, f2 + 0.35 * (1.0 - h / top));
  return m * ss(-40.0, 10.0, h);
}
vec3 shade(vec2 p) {
  float enter = ss(WS[0] - 0.2, WS[1] + 0.2, L);
  float back = ease_(ss(WS[1] - 0.05, WS[2] + 0.75, L));
  float s = mix(1.0, 0.22, back);
  vec2 w = (p - vec2(0.0, 140.0 * back)) / s + vec2(0.0, -380.0 * (1.0 - back));
  // sky: smoke, lit red from below
  vec3 col = vec3(0.012, 0.009, 0.010);
  float sm = vfbm(vec2(w.x * 0.0012 + T * 0.01, w.y * 0.0016 - T * 0.03), 5);
  col += vec3(0.5, 0.12, 0.04) * sm * sm * exp(-max(w.y - 300.0, 0.0) / 1600.0) * 0.6;
  // the ground in front, dark, catching the glow
  if (w.y < -300.0) col = vec3(0.02, 0.012, 0.01) + vec3(0.45, 0.1, 0.03) * exp((w.y + 300.0) / 260.0) * (0.6 + 0.4 * vfbm(w * 0.01, 3));
  // the wall of fire, as broad as the horizon
  float fm = fireF(w);
  float tur = vfbm(vec2(w.x * 0.03, w.y * 0.006 - T * 3.4), 4);
  vec3 fc = mix(vec3(0.7, 0.1, 0.02), vec3(1.7, 0.85, 0.3), ss(0.3, 0.85, tur) * ss(900.0, -300.0, w.y));
  col = mix(col, fc, fm);
  // the figures walk up into it: they shrink with distance and the fire closes over them
  for (int i = 0; i < 6; i++) {
    float fi = float(i), h = hash11(fi * 4.1);
    float st = WS[0] - 0.3 + 0.12 * fi;
    float pr = clamp((L - st) / 1.4, 0.0, 1.0);
    float X = (-330.0 + 132.0 * fi + 40.0 * (h - 0.5));
    float yb = mix(-430.0, -305.0, pr);
    float ht = mix(400.0, 190.0, pr) * (0.92 + 0.12 * h);
    vec2 q = vec2(w.x - X * mix(1.0, 0.55, pr), w.y - yb) / ht;
    if (abs(q.x) > 0.45 || q.y < -0.05 || q.y > 1.05) continue;
    float d = robeSD(q, (L - st) * 6.0 + h * 5.0, 0.3, 0.0);
    float a = ss(1.2 / ht, -1.2 / ht, d);
    float gone = ss(0.72, 1.0, pr);
    vec3 fcol = vec3(0.01) + vec3(1.0, 0.35, 0.08) * 0.6 * ss(-0.02, 0.0, d);
    col = mix(col, fcol, a * (1.0 - gone) * enter * (1.0 - ss(0.0, 0.3, back)));
  }
  // heat shimmer and sparks
  for (int i = 0; i < 30; i++) {
    float fi = float(i);
    float ph = fract(hash11(fi) + T * (0.15 + 0.1 * hash11(fi + 1.0)));
    vec2 ep = vec2(-600.0 + 1200.0 * hash11(fi + 2.0) + 30.0 * sin(T * 2.0 + fi), -300.0 + ph * 1300.0) * s + vec2(0.0, 140.0 * back);
    col += vec3(1.4, 0.6, 0.18) * (1.0 - ph) * exp(-dot(p - ep, p - ep) / 6.0);
  }
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 16 — وما هم عنها بغائبين (أي لا يغيبون عن العذاب ساعة واحدة، ولا يخفف عنهم من عذابها). An hourglass stands before fire seen
// out of focus. Its sand runs; at «عنها» the camera has come close; at «بغائبين», when one hour would be done, the glass
// turns over by itself and runs again: no hour passes in which they are away from it.
P.s16 = { note: 'cinematic: an hourglass before blurred fire turns over at بغائبين and runs on', glsl: CINE_HEAD + /* glsl */ `
float bulbR(float y) { float u = (abs(y) - 0.5) / 0.47; return 0.4 * sqrt(max(1.0 - u * u, 0.0)) * ss(0.0, 0.06, abs(y)) + 0.035 * ss(0.1, 0.0, abs(y)); }
// one hourglass drawn upright, local coords: y in -1..1 is the glass; aTop sand in the upper bulb, aBot in the lower; run 0/1
vec3 glass(vec2 q, vec3 col, float aTop, float aBot, float run, float px) {
  float r = bulbR(q.y);
  float inG = step(abs(q.y), 0.97);
  float dIn = abs(q.x) - r;
  // sand: the lower bulb fills from its floor as a heap; the upper holds what is left, sitting on the neck with a dip
  float lowLevel = -0.97 + 0.9 * aBot;
  float heap = lowLevel + 0.12 * aBot * (1.0 - abs(q.x) / 0.4);
  float upLevel = 0.03 + 0.9 * aTop;
  float dip = 0.1 * aTop * (1.0 - abs(q.x) / 0.4);
  float sand = 0.0;
  if (q.y < 0.0) sand = step(q.y, heap);
  else sand = step(q.y, upLevel - dip) * step(0.0, aTop - 0.02);
  vec3 sc = vec3(0.78, 0.55, 0.32) * (0.75 + 0.35 * vn(q * 300.0)) * (0.7 + 0.3 * ss(-1.0, 1.0, q.x));
  // the thread of falling sand
  float strm = run * ss(px * 1.5, 0.0, abs(q.x) - 0.006) * step(heap, q.y) * step(q.y, 0.02) * step(0.02, aTop);
  vec3 inside = col * 0.9 + vec3(0.02, 0.012, 0.01);
  inside = mix(inside, sc, max(sand * ss(px, -px, dIn), strm));
  col = mix(col, inside, ss(px, -px, dIn) * inG);
  // the glass wall: a bright thin edge, a highlight down one side
  float edge = ss(px * 2.5, 0.0, abs(dIn)) * inG;
  col += vec3(1.0, 0.7, 0.45) * 0.35 * edge;
  col += vec3(1.0, 0.85, 0.7) * 0.18 * ss(0.03, 0.0, abs(q.x + r * 0.6)) * ss(0.0, 0.1, abs(q.y)) * inG * step(abs(q.x), r);
  // the frame: two turned wooden plates and three posts
  float plate = max(abs(q.x) - 0.5, abs(abs(q.y) - 1.03) - 0.06);
  plate = length(max(vec2(abs(q.x) - 0.48, abs(abs(q.y) - 1.03) - 0.04), 0.0)) - 0.02;
  float post = max(abs(abs(q.x) - 0.44) - 0.022 - 0.008 * sin(q.y * 30.0), abs(q.y) - 1.0);
  float post2 = max(abs(q.x) - 0.018, abs(q.y) - 1.0) + 1e5 * step(0.0, 1.0); // hidden centre post (behind the glass)
  float fr = min(plate, post);
  vec3 wood = vec3(0.16, 0.08, 0.04) * (0.7 + 0.5 * vfbm(vec2(q.x * 30.0, q.y * 4.0), 3));
  wood += vec3(1.0, 0.45, 0.15) * 0.25 * ss(-0.01, 0.0, fr) * ss(-0.5, 0.5, q.x);
  col = mix(col, wood, ss(px, -px, fr));
  return col;
}
vec3 shade(vec2 p) {
  // fire, out of focus: soft discs of orange and red, flickering, filling the background
  vec3 col = vec3(0.03, 0.01, 0.008);
  for (int i = 0; i < 26; i++) {
    float fi = float(i);
    vec2 c = vec2(-600.0 + 1200.0 * hash11(fi), -200.0 + 1200.0 * hash11(fi + 3.0));
    c.y += 60.0 * sin(T * (0.6 + hash11(fi + 7.0)) + fi);
    float r = 120.0 + 180.0 * hash11(fi + 5.0);
    float fl = 0.6 + 0.4 * sin(T * (3.0 + 4.0 * hash11(fi + 9.0)) + fi * 2.0);
    float disc = ss(r, r * 0.85, length(p - c));
    col += mix(vec3(0.6, 0.12, 0.03), vec3(1.0, 0.5, 0.15), hash11(fi + 11.0)) * 0.22 * disc * fl;
  }
  col += vec3(0.5, 0.12, 0.03) * 0.5 * vfbm(vec2(p.x * 0.002, p.y * 0.002 - T * 0.3), 4) * ss(-400.0, 600.0, p.y);
  // the camera comes in on the glass over «وما هم عنها»
  float zoom = mix(1.0, 1.25, ease_(ss(0.0, WS[2] + 0.3, L)));
  vec2 c0 = vec2(0.0, 390.0);
  float S = 295.0 * zoom;
  // the turn at «بغائبين»
  float t0 = WS[3] - 0.05, t1 = WS[3] + 0.6;
  float turn = ease_(ss(t0, t1, L));
  float drainRate = 0.11;
  float aTopPre = 0.75 - drainRate * clamp(L, 0.0, t0);
  float aTop, aBot, run;
  float ang = 3.14159 * turn;
  if (L < t1) {
    aTop = aTopPre; aBot = 0.93 - aTopPre - 0.05 + 0.0; aBot = 1.0 - aTop - 0.12; run = 1.0 - ss(t0, t0 + 0.15, L);
  } else {
    // turned: what lay below is now above and runs down again
    ang = 0.0;
    float a0 = 1.0 - aTopPre - 0.12;
    aTop = a0 - drainRate * (L - t1); aBot = 1.0 - aTop - 0.12; run = ss(t1, t1 + 0.1, L);
  }
  vec2 q = rot2(-ang) * ((p - c0) / S);
  float px = 1.0 / S;
  if (abs(q.x) < 0.6 && abs(q.y) < 1.15) col = glass(q, col, aTop, max(aBot, 0.0), run, px);
  // contact shadow / table edge
  float table = ss(c0.y - 1.15 * S + 4.0, c0.y - 1.15 * S - 4.0, p.y);
  col = mix(col, vec3(0.035, 0.02, 0.015) + vec3(0.35, 0.1, 0.03) * 0.25 * vfbm(p * vec2(0.004, 0.05), 3), table);
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 17 — وما أدراك ما يوم الدين (تعظيم لشأن يوم القيامة). A pale, sunless light over a plain. We stand among people, seen from
// behind, faceless; at «أدراك» the camera begins to rise; at «يوم الدين» it is high above, and the multitude reaches every
// way to the horizon: the greatness of the Day shown by how many stand in it.
P.s17 = { note: 'cinematic: rising from among a crowd until the multitude fills the plain to the horizon', glsl: CINE_HEAD + /* glsl */ `
const float F = 1983.0;
float H, PH;
vec2 projW(vec3 w, out float dep) {
  vec3 v = w - vec3(0.0, H, 0.0);
  vec3 f = vec3(0.0, -sin(PH), cos(PH)), u = vec3(0.0, cos(PH), sin(PH));
  dep = dot(v, f);
  return vec2(v.x, dot(v, u)) * F / max(dep, 0.01);
}
vec3 shade(vec2 p) {
  float rise = ease_(ss(WS[1] - 0.1, WS[4] + 0.7, L));
  H = mix(1.75, 16.0, rise * rise);
  PH = mix(0.03, 0.17, rise);
  vec2 pp = p - vec2(0.0, 330.0);
  vec3 rd = normalize(vec3(pp.x / F, 0.0, 0.0) + vec3(0.0, -sin(PH), cos(PH)) + vec3(0.0, cos(PH), sin(PH)) * (pp.y / F));
  // sky: a pale, even, sunless light, brighter toward the horizon
  vec3 col = mix(vec3(0.62, 0.60, 0.56), vec3(0.24, 0.26, 0.30), ss(0.0, 0.6, rd.y));
  if (rd.y < 0.0) {
    float t = -H / rd.y;
    vec3 w = rd * t;
    col = mix(vec3(0.26, 0.25, 0.24) * (0.9 + 0.15 * vfbm(w.xz * 0.2, 3)), vec3(0.62, 0.60, 0.56), 1.0 - exp(-t / 900.0));
    // beyond the drawn rows the multitude goes on as a fine grain to the horizon
    float far = ss(150.0, 260.0, t);
    float gr = vn(vec2(w.x * 1.2, w.z * 0.6));
    col = mix(col, mix(vec3(0.40, 0.39, 0.37), vec3(0.62, 0.60, 0.56), 1.0 - exp(-t / 1400.0)) * (0.92 + 0.12 * gr), far);
  }
  // near the camera, while it is low: whole figures, seen from behind, in rows
  float low = 1.0;
  {
    for (int k = 95; k >= 0; k--) {
      float fk = float(k);
      float Z = 3.2 * pow(1.042, fk) * (1.0 + 0.03 * (hash11(fk) - 0.5));
      float dep; vec2 b = projW(vec3(0.0, 0.0, Z), dep);
      vec2 tp = projW(vec3(0.0, 1.7, Z), dep);
      float ht = tp.y - b.y;
      float qy = (pp.y - b.y) / ht;
      if (qy < -0.05 || qy > 1.05 || ht < 1.5) continue;
      float sc = F / dep, sp = 0.72, off = hash11(fk * 5.3) * sp;
      float X = pp.x / sc;
      float j0 = floor((X - off) / sp + 0.5);
      for (int jj = -1; jj <= 1; jj++) {
        float j = j0 + float(jj), hj = hash12(vec2(j, fk + 40.0));
        if (hj < 0.18) continue;
        float Xj = j * sp + off + 0.45 * (hash12(vec2(j, fk + 77.0)) - 0.5);
        float hs = 0.86 + 0.2 * hash12(vec2(j * 1.7, fk));
        vec2 q = vec2((pp.x - Xj * sc) / (ht * hs), (pp.y - b.y) / (ht * hs));
        if (abs(q.x) > 0.4) continue;
        float d = robeSD(q, 0.6 * sin(T * 0.7 + hj * 30.0), 0.15, 0.0);
        float a = ss(1.0 / (ht * hs), -1.0 / (ht * hs), d) * min(ht / 4.0, 1.0);
        vec3 rc = mix(vec3(0.58, 0.56, 0.52), vec3(0.42, 0.40, 0.37), hj) * mix(1.05, 0.8, ss(-0.15, 0.15, q.x));
        rc = mix(rc, vec3(0.62, 0.60, 0.56), 1.0 - exp(-dep / 900.0));
        col = mix(col, rc, a);
      }
    }
  }
  col *= 0.72;
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 18 — ثم ما أدراك ما يوم الدين (ثم أكده). The question again, stronger. One person alone on a vast, empty, pale plain,
// seen from behind, faceless. At «ثم» we are close behind; over «ما أدراك» the camera draws back and back until the figure
// is a speck in an immensity of ground and sky; at «يوم الدين» the whole horizon, end to end, turns to a line of light.
P.s18 = { note: 'cinematic: a lone figure on an empty plain; the camera draws far back; the whole horizon turns to light', glsl: CINE_HEAD + /* glsl */ `
const float F = 1983.0;
vec3 shade(vec2 p) {
  float back = ease_(ss(WS[1] - 0.1, WS[4] + 0.2, L));
  float dist = mix(4.0, 150.0, back * back);
  float H = mix(1.6, 14.0, back);
  float line = ease_(ss(WS[4] - 0.1, WS[5] + 0.6, L));
  float hy = 360.0 + 60.0 * back;
  vec3 col;
  if (p.y > hy) {
    float u = (p.y - hy) / 600.0;
    col = mix(vec3(0.42, 0.42, 0.44), vec3(0.10, 0.11, 0.14), ss(0.0, 1.0, u));
    col *= 1.0 - 0.35 * line * ss(0.0, 0.8, u);
  } else {
    float z = F * H / max(hy - p.y, 1e-3);
    col = mix(vec3(0.30, 0.29, 0.28), vec3(0.40, 0.40, 0.41), 1.0 - exp(-z / 3000.0));
    col *= 0.85 + 0.2 * vfbm(vec2(p.x * z / F, z) * 0.08, 3);
  }
  // the horizon becomes a line of light from one end to the other
  float dy = p.y - hy;
  col += vec3(1.0, 0.92, 0.75) * line * (1.6 * exp(-dy * dy / 18.0) + 0.35 * exp(-abs(dy) / 70.0));
  // the figure
  float sc = F / dist;
  float yb = hy - F * H / dist;
  float ht = 1.7 * sc;
  vec2 q = vec2(p.x - 0.0, p.y - yb) / max(ht, 0.5);
  if (ht > 1.5) {
    float d = robeSD(q, 0.0, 0.1, 0.0);
    float a = ss(1.2 / ht, -1.2 / ht, d);
    vec3 fc = vec3(0.05, 0.05, 0.06) + vec3(1.0, 0.9, 0.7) * 0.5 * line * ss(-0.02, 0.0, d);
    col = mix(col, fc, a);
    col *= 1.0 - 0.3 * exp(-(q.x * q.x / 0.05 + q.y * q.y / 0.0008));
  } else {
    col = mix(col, vec3(0.04), 0.95 * exp(-dot(p - vec2(0.0, yb + 1.0), p - vec2(0.0, yb + 1.0)) / 1.2));
  }
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 19 — يوم لا تملك نفس لنفس شيئا والأمر يومئذ لله (أي لا يقدر أحد على نفع أحد ولا خلاصه مما هو فيه …). A misty grey plain.
// Two people, faceless, face each other a few paces apart. At «تملك» one reaches out to the other, who reaches back; at
// «لنفس» the hands come close but do not meet; the gap does not close; at «شيئا» their arms fall. At «والأمر» others
// stand all across the plain, and at «يومئذ» every head bows and every motion stops; at «لله» a deep, even light comes
// down over everything from above, and all is still.
P.s19 = { note: 'cinematic: two people reach for each other and cannot; then all heads bow, all is still, light from above', glsl: CINE_HEAD + /* glsl */ `
vec3 shade(vec2 p) {
  float reach = ss(WS[2] - 0.1, WS[3] + 0.3, L);
  float near_ = ss(WS[3], WS[4] + 0.3, L);
  float fallA = ss(WS[5] - 0.1, WS[5] + 0.5, L);
  float others = ss(WS[6] - 0.2, WS[6] + 0.6, L);
  float bowAll = ease_(ss(WS[7] - 0.1, WS[7] + 0.8, L));
  float light = ease_(ss(WS[8] - 0.2, WS[8] + 1.2, L));
  float still = bowAll;
  float hy = 380.0;
  vec3 col = mix(vec3(0.34, 0.35, 0.37), vec3(0.10, 0.11, 0.13), ss(hy, 960.0, p.y));
  if (p.y < hy) col = mix(vec3(0.16, 0.16, 0.17), vec3(0.32, 0.33, 0.35), ss(hy - 500.0, hy, p.y));
  // mist drifting low over the plain; it stops when everything is stilled
  float mt = T * (1.0 - still) * 0.04 + WS[7] * still * 0.04;
  col = mix(col, vec3(0.38, 0.39, 0.41), 0.35 * vfbm(vec2(p.x * 0.002 + mt, p.y * 0.006), 4) * ss(hy + 200.0, hy - 200.0, p.y));
  // light from above at «لله»: deep and even, no source shown
  col += vec3(0.55, 0.52, 0.45) * light * (0.06 + 0.3 * ss(hy, 960.0, p.y));
  // the multitude across the plain, far rows, appearing at «والأمر», bowing at «يومئذ»
  if (others > 0.0) {
    for (int k = 6; k >= 0; k--) {
      float fk = float(k);
      float yb = hy - 18.0 - fk * 26.0;
      float ht = 70.0 + fk * 22.0;
      float sp = 0.75 * ht;
      float off = hash11(fk) * sp;
      float j0 = floor((p.x - off) / sp + 0.5);
      for (int jj = -1; jj <= 1; jj++) {
        float j = j0 + float(jj), hj = hash12(vec2(j, fk));
        if (hj < 0.3) continue;
        float X = j * sp + off + 0.3 * sp * (hj - 0.5);
        if (abs(X) < 300.0 && k > 3) continue;
        vec2 q = vec2(p.x - X, p.y - yb) / ht;
        if (abs(q.x) > 0.4 || q.y < -0.05 || q.y > 1.05) continue;
        float d = robeSD(q, 0.0, bowAll * (0.8 + 0.2 * hj), 0.0);
        float a = ss(1.2 / ht, -1.2 / ht, d) * others * ss(0.0, 0.3, others - hj * 0.5);
        vec3 fc = mix(vec3(0.10, 0.10, 0.11), vec3(0.24, 0.24, 0.26), fk / 6.0) + vec3(0.5, 0.48, 0.42) * 0.25 * light * ss(-0.02, 0.0, d) * ss(0.6, 1.0, q.y);
        col = mix(col, fc, a);
      }
    }
  }
  // the two, nearest, face to face
  for (int s = 0; s < 2; s++) {
    float sg = s == 0 ? 1.0 : -1.0;
    float apart = 262.0 - 14.0 * near_ + 50.0 * fallA;
    vec2 base = vec2(-sg * apart, hy - 300.0);
    float ht = 520.0;
    vec2 q = (p - base) / ht; q.x *= sg;
    float arm = mix(0.0, mix(0.85, 1.0, near_), reach) * (1.0 - fallA);
    float d = robeSD(q, 0.0, max(0.15 * fallA, bowAll), arm);
    float a = ss(1.0 / ht, -1.0 / ht, d);
    vec3 fc = vec3(0.07, 0.07, 0.08) + vec3(0.6, 0.57, 0.5) * 0.3 * (0.3 + light) * ss(-0.012, 0.0, d) * ss(0.4, 1.0, q.y);
    col = mix(col, fc, a);
    col *= 1.0 - 0.3 * exp(-(q.x * q.x / 0.04 + q.y * q.y / 0.0006));
  }
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

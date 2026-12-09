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

// 13 — إن الأبرار لفي نعيم (يخبر تعالى عما يصير الأبرار إليه من النعيم). No people: the reward itself. Early morning, low over
// a still river that runs between orchards, mist on the water. At «الأبرار» the sun clears the trees and its shafts come down
// the river; at «نعيم» the orchards are in blossom and fruit, colour floods in, petals fall and ring the water.
P.s13 = { note: 'cinematic (new style): low over a river between orchards; the sun breaks through, blossom and fruit at نعيم', glsl: CINE_HEAD + /* glsl */ `
const vec3 SUN = vec3(0.13, 0.085, 0.988);
vec3 RO; float SUNUP, BLOOM;
float WR(float z) { return 6.0 + 1.6 * sin(z * 0.031 + 1.0) + 2.0 * (vfbm(vec2(z * 0.017, 3.0), 3) - 0.5); }
float BX(float z, float s) { return WR(z) + 2.6 + 2.5 * vfbm(vec2(z * 0.045, s * 7.0), 3); }
float CH(float z, float s) { return 7.0 + 6.0 * vfbm(vec2(z * 0.06 + s * 10.0, 1.0), 4) + 1.5 * (vn(vec2(z * 0.45, s)) - 0.5); }
vec3 skyC(vec3 rd) {
  float sg = max(dot(rd, SUN), 0.0);
  vec3 c = mix(vec3(0.92, 0.66, 0.38), vec3(0.30, 0.36, 0.48), ss(0.0, 0.4, rd.y));
  c += vec3(1.0, 0.75, 0.42) * (0.5 * pow(sg, 12.0) + 0.6 * pow(sg, 90.0)) * (0.5 + 0.7 * SUNUP);
  c += vec3(3.0, 2.6, 2.0) * ss(0.99985, 0.99992, sg) * SUNUP;
  return c;
}
// the orchards: real 3D trees along both banks, a near row and a taller row behind. Each crown is a lumpy sphere,
// each trunk a leaning cylinder. Works for any ray, so the water mirrors them exactly.
vec4 TREE(float s, float row, float k) { // centre xyz of the crown, radius
  float sp = row > 0.5 ? 7.0 : 5.0;
  float z = (k + 0.5 + 0.45 * (hash11(k * 7.7 + s * 3.0 + row) - 0.5)) * sp;
  float hk = hash11(k * 3.1 + s * 17.0 + row * 51.0);
  float R = (row > 0.5 ? 3.6 : 2.3) + 1.0 * hk;
  float x = s * (BX(z, s) + 0.6 + row * 5.5 + 1.2 * hash11(k * 2.3 + s + row * 4.0));
  float y = (row > 0.5 ? 4.5 : 1.9) + 1.0 * hash11(k * 1.9 + s * 5.0 + row) + R * 0.85;
  return vec4(x, y, z, R);
}
vec4 scene(vec3 ro, vec3 rd, float pxA) {
  float bt = 1e9, fd = 1e9; vec3 acc = vec3(0.0); float al = 0.0;
  vec3 haze = mix(vec3(0.55, 0.47, 0.36), vec3(0.85, 0.70, 0.48), SUNUP);
  float tg = rd.y < 0.0 ? ro.y / -rd.y : 1e9;
  for (int si = 0; si < 2; si++) {
    float s = si == 0 ? -1.0 : 1.0;
    for (int row = 0; row < 2; row++) {
      float fr = float(row), sp = row > 0 ? 7.0 : 5.0;
      float k0 = floor(ro.z / sp) - 1.0;
      for (int j = 0; j < 34; j++) {
        float k = k0 + float(j);
        vec4 tr = TREE(s, fr, k);
        vec3 oc = tr.xyz - ro;
        float t = dot(oc, rd);
        if (t < 0.5 || t > bt + tr.w) continue;
        vec3 perp = oc - rd * t;
        float d = length(perp);
        float R = tr.w;
        // trunk: the vertical line under the crown
        vec2 tq = vec2(tr.x, tr.z) - ro.xz; vec2 rxz = rd.xz; float l2 = dot(rxz, rxz);
        float tt = dot(tq, rxz) / max(l2, 1e-6);
        float dt = length(tq - rxz * tt);
        float yt = ro.y + rd.y * tt;
        float tw = 0.12 + 0.05 * hash11(k + s);
        if (tt > 0.5 && tt < bt && dt < tw + pxA * tt && yt > -0.1 && yt < tr.y - R * 0.3 && tt < tg) {
          float side = (dt / tw);
          vec3 c = vec3(0.035, 0.026, 0.018) * (0.6 + 0.4 * side) + vec3(0.25, 0.18, 0.08) * 0.15 * SUNUP * ss(0.4, 1.0, side);
          c = mix(c, haze, 1.0 - exp(-tt / mix(110.0, 220.0, SUNUP)));
          if (tt < fd) acc = c + 0.0 * acc; else acc += (1.0 - al) * c;
          if (tt < fd) al = 1.0; else al = 1.0;
          fd = min(fd, tt); bt = min(bt, tt);
        }
        if (d > R * 1.25 + pxA * t) continue;
        // lumpy silhouette: radius varies with the direction around the centre
        vec3 ax1 = normalize(cross(rd, vec3(0.0, 1.0, 0.0))), ax2 = cross(ax1, rd);
        float ang = atan(dot(perp, ax2), dot(perp, ax1));
        float lump = R * (1.0 + 0.16 * (vfbm(vec2(ang * 1.6 + k * 3.0, fr + s), 3) - 0.5) * 2.0 + 0.07 * (vn(vec2(ang * 7.0 + k, 2.0)) - 0.5) * 2.0 + 0.05 * (vn(vec2(ang * 26.0 + k, 5.0)) - 0.5) * 2.0);
        float aa = pxA * t * 1.5;
        float m = ss(lump + aa, lump - aa, d);
        if (m <= 0.0) continue;
        float th = t - sqrt(max(lump * lump - d * d, 0.0));
        if (th > bt || th > tg) continue;
        vec3 hp = ro + rd * th;
        vec3 n = normalize(hp - tr.xyz);
        // foliage: clumped leaf masses, sky light from above, the low sun from ahead through the rims
        vec3 lq = hp * 1.3 + vec3(k * 3.0, fr, s);
        float leaf = vfbm(lq.xy + lq.z * 0.7, 5) * 0.6 + vfbm(lq.zy * 2.3, 3) * 0.4;
        float sky = 0.5 + 0.5 * n.y;
        float back = pow(max(dot(-rd, SUN) * -1.0 + 0.0, 0.0), 1.0);
        float rim = pow(clamp(1.0 - abs(dot(n, -rd)), 0.0, 1.0), 1.5) * pow(max(dot(n, SUN) + 0.3, 0.0), 2.0) * ss(0.45, 0.75, leaf);
        float sunD = max(dot(n, SUN), 0.0);
        vec3 c = vec3(0.012, 0.026, 0.008);
        c += vec3(0.05, 0.10, 0.025) * sky * (0.4 + leaf);
        c += vec3(0.55, 0.52, 0.16) * (0.35 * sunD + 0.25 * rim) * SUNUP * ss(0.3, 0.6, leaf);
        float clus = vfbm(hp.xy * 3.2 + hp.z * 2.1 + k, 4);
        c *= (0.55 + 0.8 * ss(0.25, 0.75, leaf)) * (0.35 + 0.9 * ss(0.3, 0.62, clus));
        // blossom and fruit at نعيم
        vec3 g = hp / 0.55; vec3 gi = floor(g); vec3 gf = fract(g) - 0.5;
        float hb = hash13(gi + s * 31.0 + fr * 7.0);
        float on = ss(0.0, 0.2, BLOOM * 1.25 - hash13(gi + 7.0));
        float dd = length(gf - (hash33(gi) - 0.5) * 0.5);
        float bl = ss(0.36, 0.24, dd) * step(0.4, hb) * on * ss(0.3, 0.5, leaf) * ss(70.0, 15.0, th);
        vec3 fc = hb > 0.85 ? vec3(1.0, 0.40, 0.05) : (hb > 0.62 ? vec3(1.0, 0.58, 0.70) : vec3(1.0, 0.94, 0.90));
        c = mix(c, fc * (0.35 + 0.4 * sky + 0.5 * sunD) * (0.6 + 0.5 * SUNUP), bl);
        c = mix(c, haze, 1.0 - exp(-th / mix(110.0, 220.0, SUNUP)));
        if (th < fd) acc = c * m + (1.0 - m) * acc; else acc += (1.0 - al) * c * m;
        al = 1.0 - (1.0 - al) * (1.0 - m);
        fd = min(fd, th);
        if (m > 0.98) bt = min(bt, th);
      }
    }
  }
  vec3 bg = skyC(rd);
  // the depth of the orchard behind the rows: a deep, shaded mass of leaves, so no sky shows between the crowns
  if (abs(rd.x) > 1e-4) {
    float s = sign(rd.x);
    float tb = 1e9, zb = ro.z + 60.0;
    for (int i = 0; i < 3; i++) { tb = (s * (BX(zb, s) + 7.5) - ro.x) / rd.x; zb = ro.z + rd.z * tb; }
    vec3 wb = ro + rd * tb;
    float hb = 6.5 + 4.0 * vfbm(vec2(wb.z * 0.08, s), 3) + 1.2 * (vn(vec2(wb.z * 0.9, wb.y)) - 0.5);
    if (tb > 0.0 && tb < bt && wb.y > 0.0 && wb.y < hb && tb < tg) {
      float lf = vfbm(vec2(wb.z, wb.y) * 1.2, 4);
      vec3 dc = vec3(0.015, 0.03, 0.01) + vec3(0.05, 0.08, 0.02) * lf * (0.5 + SUNUP);
      bg = mix(dc, haze, 1.0 - exp(-tb / mix(110.0, 220.0, SUNUP)));
      if (fd > 1e8) fd = tb;
    }
  }
  if (tg < bt) {
    vec3 w = ro + rd * tg;
    float gg = vfbm(w.xz * vec2(1.4, 0.5), 4);
    bg = mix(vec3(0.03, 0.045, 0.012), vec3(0.20, 0.24, 0.06), gg * (0.4 + 0.6 * SUNUP));
    bg = mix(bg, haze, 1.0 - exp(-tg / 180.0));
    if (tg < fd) return vec4(bg, tg);
  }
  return vec4(acc + (1.0 - al) * bg, fd);
}
vec3 shade(vec2 p) {
  SUNUP = ease_(ss(WS[1] - 0.3, WS[2] + 0.2, L));
  BLOOM = ease_(ss(WS[3] - 0.25, WS[3] + 0.6, L));
  RO = vec3(0.4, 1.1 + 0.7 * ease_(ss(WS[3], D, L)), 1.1 * L);
  vec2 pp = p - vec2(0.0, 260.0);
  vec3 rd = camRay(pp, vec3(-0.02, 0.0 + 0.03 * ease_(ss(WS[3], D, L)), 1.0), 0.0, 0.78);
  vec3 col;
  if (rd.y > 0.0) {
    col = scene(RO, rd, 0.0007).rgb;
  } else {
    float t = RO.y / -rd.y; vec3 w = RO + rd * t;
    float wr = WR(w.z);
    if (abs(w.x) > wr) {
      // the bank: grass, then the orchard
      col = scene(RO, rd, 0.0007).rgb;
    } else {
      // water: slow ripples, the morning mirrored, a glitter path under the sun, rings where petals land
      vec2 xz = w.xz;
      vec2 gr = vec2(vfbm(xz * vec2(2.0, 0.7) + vec2(0.0, T * 0.25), 4) - vfbm(xz * vec2(2.0, 0.7) + vec2(0.13, T * 0.25), 4),
                     vfbm(xz * vec2(2.0, 0.7) + vec2(0.0, T * 0.25 + 0.13), 4) - vfbm(xz * vec2(2.0, 0.7) + vec2(0.0, T * 0.25), 4)) / 0.13;
      gr *= 0.035;
      float ring = 0.0;
      for (int i = 0; i < 14; i++) {
        float fi = float(i);
        float t0 = WS[3] + 0.25 + 0.17 * fi;
        if (L < t0) continue;
        vec2 c0 = vec2((hash11(fi * 3.7) - 0.5) * 7.0, RO.z + 5.0 + 22.0 * hash11(fi * 1.3 + 4.0));
        float a = L - t0, rr = 0.25 + 1.1 * a;
        float d = length(xz - c0);
        ring += exp(-pow((d - rr) / 0.06, 2.0)) * exp(-a * 1.3) * cos((d - rr) * 40.0);
        gr += normalize(xz - c0 + 1e-4) * exp(-pow((d - rr) / 0.12, 2.0)) * exp(-a * 1.3) * 0.25;
      }
      vec3 n = normalize(vec3(gr.x, 1.0, gr.y));
      vec3 r = reflect(rd, n);
      r.y = max(r.y, 0.003);
      vec3 refl = scene(w + vec3(0.0, 0.01, 0.0), r, 0.0012).rgb;
      float fr = 0.04 + 0.96 * pow(1.0 - max(dot(-rd, n), 0.0), 5.0);
      vec3 deep = vec3(0.012, 0.02, 0.016);
      col = mix(deep, refl, clamp(fr * 1.6 + 0.2, 0.0, 1.0));
      col += vec3(1.6, 1.25, 0.8) * pow(max(dot(r, SUN), 0.0), 900.0) * 6.0 * SUNUP;
      col += vec3(1.0, 0.85, 0.6) * 0.12 * ring * SUNUP;
      // mist lying on the water, thinning as the sun comes
      float mist = (0.35 + 0.65 * vfbm(xz * vec2(0.12, 0.05) + vec2(T * 0.05, 0.0), 4)) * mix(0.45, 0.12, SUNUP);
      col = mix(col, vec3(0.9, 0.78, 0.6) * (0.5 + 0.5 * SUNUP), mist * (1.0 - exp(-t / 25.0)));
    }
  }
  // sun shafts down the river
  vec3 sp = rd - SUN * dot(rd, SUN);
  float ang = atan(dot(sp, vec3(0.0, 1.0, 0.0)), dot(sp, vec3(1.0, 0.0, -0.13)));
  float shaft = (0.4 + 0.6 * vfbm(vec2(ang * 9.0, T * 0.05), 3)) * pow(max(dot(rd, SUN), 0.0), 6.0);
  col += vec3(1.0, 0.8, 0.5) * 0.22 * shaft * SUNUP;
  // falling petals close to the lens, after نعيم
  for (int i = 0; i < 26; i++) {
    float fi = float(i);
    float t0 = WS[3] - 0.1 + 0.03 * fi;
    if (L < t0) continue;
    float a = L - t0;
    vec2 pc = vec2((hash11(fi * 5.1) - 0.5) * 1150.0 + 90.0 * sin(a * 1.4 + fi), 900.0 - 1500.0 * hash11(fi * 9.3) - a * (140.0 + 120.0 * hash11(fi)));
    float sz = 7.0 + 14.0 * hash11(fi * 2.2);
    vec2 q = rot2(a * 2.0 + fi) * (p - pc);
    q.x /= 0.45 + 0.55 * abs(sin(a * 3.0 + fi));
    float m = ss(sz, sz * 0.4, length(q * vec2(1.0, 1.6))) * ss(0.0, 0.4, a);
    col = mix(col, vec3(1.0, 0.82, 0.86) * (0.5 + 0.7 * SUNUP), m * 0.85);
  }
  // colour: muted and cool before, full after نعيم
  float lum = dot(col, vec3(0.3, 0.55, 0.15));
  col = mix(vec3(lum), col, 0.55 + 0.45 * BLOOM);
  col = (col - 0.03) * 1.15; col = max(col, 0.0) * 0.6;
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  col *= mix(1.0, 0.7, ss(650.0, 960.0, p.y));
  return col;
}` };

// 14 — وإن الفجار لفي جحيم (ثم ذكر ما يصير إليه الفجار من الجحيم والعذاب المقيم). No people. Night over a plain of black
// cracked rock under low smoke. At «الفجار» the cracks begin to glow far off and the glow runs in toward us along them; at
// «جحيم» the whole plain takes fire: flames stand up out of every crack to the horizon, the smoke above burns red, embers.
P.s14 = { note: 'cinematic (new style): a cracked black plain; glow runs along the cracks; at جحيم the whole plain takes fire', glsl: CINE_HEAD + /* glsl */ `
vec3 RO; float RUN, FIRE, ZF;
// cracks: distance to the nearest Voronoi edge in the rock (m)
float crackD(vec2 x) {
  vec2 g = x / 1.3; vec2 i = floor(g), f = fract(g);
  vec2 mr = vec2(0.0); float md = 8.0; vec2 mg = vec2(0.0);
  for (int y = -1; y <= 1; y++) for (int xx = -1; xx <= 1; xx++) {
    vec2 b = vec2(float(xx), float(y)); vec2 r = b + hash22(i + b) - f; float d = dot(r, r);
    if (d < md) { md = d; mr = r; mg = b; }
  }
  md = 8.0;
  for (int y = -2; y <= 2; y++) for (int xx = -2; xx <= 2; xx++) {
    vec2 b = mg + vec2(float(xx), float(y)); vec2 r = b + hash22(i + b) - f;
    if (dot(mr - r, mr - r) > 1e-5) md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
  }
  return md * 1.3;
}
float glowAt(vec2 xz) { return ss(ZF - 4.0, ZF + 4.0, xz.y) * RUN; }
vec3 fireRamp(float k) { // black-body-ish: deep red → orange → yellow-white
  return mix(mix(vec3(0.5, 0.04, 0.0), vec3(1.6, 0.45, 0.06), ss(0.0, 0.5, k)), vec3(2.6, 1.9, 0.9), ss(0.55, 1.0, k));
}
vec3 sky(vec3 rd) {
  // a low ceiling of smoke, lit from beneath by what burns
  float el = max(rd.y, 0.0);
  vec2 uv = rd.xz / max(rd.y + 0.06, 0.02) * 0.35;
  float sm = vfbm(uv + vec2(T * 0.04, T * 0.02), 5);
  float sm2 = vfbm(uv * 2.3 - vec2(T * 0.06, 0.0), 4);
  vec3 c = vec3(0.006, 0.006, 0.008) * (0.6 + sm);
  float under = (0.25 * RUN + 1.0 * FIRE) * exp(-el / 0.25);
  c += vec3(0.55, 0.12, 0.02) * under * (0.25 + 0.75 * sm * sm2) * 0.6;
  c += vec3(0.25, 0.05, 0.01) * 0.12 * RUN * exp(-el / 0.04);
  return c;
}
vec3 shade(vec2 p) {
  RUN = ss(WS[1] - 0.15, WS[1] + 0.3, L);
  ZF = mix(160.0, RO.z, 0.0);
  float runA = ease_(ss(WS[1] - 0.1, WS[3] - 0.05, L));
  FIRE = ease_(ss(WS[3] - 0.15, WS[3] + 0.7, L));
  float crane = 0.0;
  RO = vec3(0.0, 1.7, 0.7 * L);
  ZF = mix(170.0, RO.z + 1.0, pow(runA, 0.6));
  vec2 pp = p - vec2(0.0, 380.0);
  vec3 rd = camRay(pp, vec3(0.0, -0.06, 1.0), 0.0, 0.8);
  vec3 col;
  float tg = rd.y < 0.0 ? RO.y / -rd.y : 1e9;
  if (tg < 1e8) {
    vec3 w = RO + rd * tg; vec2 xz = w.xz + FIRE * 0.06 * vec2(snoise(vec3(w.xz * 0.8, T * 2.0)), snoise(vec3(w.xz * 0.8 + 4.0, T * 2.0)));
    float e = 0.02 + 0.0015 * tg;
    float h0 = vfbm(xz * 1.3, 4), hx = vfbm((xz + vec2(e, 0.0)) * 1.3, 4), hz = vfbm((xz + vec2(0.0, e)) * 1.3, 4);
    vec3 n = normalize(vec3(-(hx - h0) / e * 0.15, 1.0, -(hz - h0) / e * 0.15));
    float cd = crackD(xz + 0.9 * vec2(vfbm(xz * 0.5, 3), vfbm(xz * 0.5 + 4.0, 3)) + 0.15 * vec2(vfbm(xz * 3.0, 2), vfbm(xz * 3.0 + 2.0, 2)));
    float g = glowAt(xz);
    float pxw = 0.0012 * tg;
    float cw = (0.012 + 0.035 * ss(0.35, 0.75, vfbm(xz * 0.4, 3))) * (0.6 + 0.8 * vfbm(xz * 2.0, 3)) * (1.0 + 2.2 * FIRE * ss(0.3, 0.7, vfbm(xz * 0.3 + 6.0, 3)));
    float core = ss(cw + pxw, cw * 0.3, cd);
    float flick = 0.8 + 0.2 * sin(T * 6.0 + xz.x * 3.0 + xz.y * 2.0);
    vec3 rock = vec3(0.018, 0.016, 0.016) * (0.7 + 0.6 * h0);
    // light on the rock: the crack's own glow close by, the burning plain, and the sky's red underside
    float near = exp(-cd / 0.2) * g;
    rock += vec3(0.9, 0.25, 0.04) * near * 0.35 * (0.5 + 0.5 * n.y);
    rock += vec3(0.8, 0.22, 0.04) * FIRE * 0.14 * (0.4 + 0.6 * h0) * max(n.y, 0.0);
    col = rock + fireRamp(0.25 + 0.35 * g * flick + 0.12 * FIRE) * core * g * (0.55 + 0.45 * FIRE);
    col = mix(col, vec3(0.06, 0.012, 0.004) * (0.3 * RUN + FIRE), 1.0 - exp(-tg / 90.0));
  } else col = sky(rd);
  // the fire along the horizon: tongues standing up across the whole width of the plain, smoke rolling above them
  {
    float az = atan(rd.x, rd.z);
    vec3 em = vec3(0.0);
    for (int k = 0; k < 3; k++) {
      float fk = float(k);
      float hz = (0.03 + 0.045 * fk) * FIRE * (0.7 + 0.6 * vfbm(vec2(az * 3.0 + fk * 7.0, 1.0), 3));
      float base = -0.006 - 0.02 * fk;
      float v = (rd.y - base) / max(hz, 1e-4);
      if (v > -0.2 && v < 1.6) {
        vec2 fq = vec2(az * (90.0 - 25.0 * fk), v * 2.2 - T * (2.2 - 0.4 * fk));
        fq.x += 0.9 * snoise(fq * 0.5 + fk * 3.0);
        float n = 0.5 + 0.5 * (0.65 * snoise(fq) + 0.35 * snoise(fq * 2.3 + 5.0));
        float tongue = n * 1.15 - v * v * 0.9;
        float m = ss(0.22, 0.34, tongue) * ss(-0.2, 0.05, v);
        float temp = clamp(tongue * 1.3 - 0.1 + 0.3 * (1.0 - v), 0.0, 1.0);
        vec3 fc = fireRamp(temp * 0.85) * (0.45 + 0.5 * temp);
        col = mix(col, fc, m * (1.0 - 0.25 * fk));
      }
    }
    // smoke rising from it, red from beneath
    float sv = rd.y / (0.22 * FIRE + 1e-3);
    float sm = ss(0.3, 0.7, vfbm(vec2(az * 6.0, rd.y * 14.0 - T * 0.35), 5)) * ss(1.2, 0.1, sv) * ss(-0.01, 0.03, rd.y) * FIRE;
    col = mix(col, vec3(0.02, 0.006, 0.003) + vec3(0.45, 0.10, 0.015) * 0.5 * exp(-max(sv, 0.0) * 2.5), sm * 0.85);
  }
  // heat glow on the air near the ground, and embers rising
  col += vec3(0.6, 0.15, 0.02) * 0.05 * FIRE * exp(-abs(rd.y) / 0.08);
  for (int i = 0; i < 40; i++) {
    float fi = float(i);
    float t0 = WS[3] - 0.2 + 0.035 * fi;
    if (L < t0) continue;
    float a = L - t0;
    vec2 ec = vec2((hash11(fi * 4.3) - 0.5) * 1200.0 + 60.0 * sin(a * 2.0 + fi), -700.0 + 1400.0 * hash11(fi * 7.1) + a * (220.0 + 180.0 * hash11(fi)));
    float sz = 1.5 + 3.5 * hash11(fi * 2.9);
    vec2 v = vec2(0.3 * cos(a * 2.0 + fi), 1.0);
    vec2 d = p - ec; float along = dot(d, normalize(v)); float perp = length(d - normalize(v) * along);
    float m = exp(-perp * perp / (sz * sz)) * exp(-along * along / (sz * sz * 9.0));
    col += vec3(2.0, 0.8, 0.15) * m * ss(0.0, 0.2, a) * (0.6 + 0.4 * sin(T * 9.0 + fi));
  }
  col = col / (1.0 + 0.5 * col); col *= 0.85;
  col *= mix(1.0, 0.4, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 15 — يصلونها يوم الدين (أي يوم الحساب والجزاء والقيامة). No people: the reckoning itself. Darkness; a great brass balance,
// close. At «يصلونها» heat and a red light rise from below and grow; at «يوم» the camera draws back to the whole balance;
// at «الدين» the beam tips, one pan falls: the account is settled.
P.s15 = { note: 'cinematic (new style): a brass balance in darkness, lit by fire from below; at الدين the beam tips', glsl: CINE_HEAD + /* glsl */ `
float ANG; vec3 E1, E2;
float HEAT;
float sdCyl(vec3 p, float r, float h) { vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)); }
float sdSegR(vec3 p, vec3 a, vec3 b, float r) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - r; }
float pan(vec3 p, vec3 c) {
  vec3 q = p - c;
  float bowl = abs(length(q - vec3(0.0, 0.42, 0.0)) - 0.5) - 0.012;
  bowl = max(bowl, q.y - 0.06);
  return bowl;
}
// returns distance; mat in M: 0 brass, 1 chain
float M;
float map(vec3 p) {
  // the column: a stepped foot, a fluted shaft, a capital
  float d = sdCyl(p - vec3(0.0, -1.55, 0.0), 0.42, 0.06);
  d = min(d, sdCyl(p - vec3(0.0, -1.44, 0.0), 0.3, 0.06));
  float ang = atan(p.z, p.x);
  float sh = sdCyl(p - vec3(0.0, -0.3, 0.0), 0.075 + 0.006 * cos(ang * 12.0), 1.1);
  d = min(d, sh);
  d = min(d, length(p - vec3(0.0, 0.86, 0.0)) - 0.1);
  d = min(d, sdCyl(p - vec3(0.0, 0.98, 0.0), 0.02, 0.12));
  // the beam, turned by ANG about the pivot
  vec3 b = p - vec3(0.0, 0.86, 0.0);
  b.xy = rot2(ANG) * b.xy;
  float taper = 0.035 - 0.012 * abs(b.x) / 1.25;
  float beam = sdBox3(b, vec3(1.25, taper, 0.03)) - 0.008;
  beam = min(beam, length(vec3(abs(b.x) - 1.25, b.y, b.z)) - 0.05);
  d = min(d, beam);
  // the pans and their chains
  float dp = min(pan(p, E1 - vec3(0.0, 1.15, 0.0)), pan(p, E2 - vec3(0.0, 1.15, 0.0)));
  d = min(d, dp);
  float ch = 1e5;
  for (int s = 0; s < 2; s++) {
    vec3 e = s == 0 ? E1 : E2;
    vec3 pc = e - vec3(0.0, 1.15, 0.0);
    for (int k = 0; k < 3; k++) {
      float a = float(k) * 2.094 + 0.5;
      vec3 rim = pc + vec3(cos(a) * 0.36, 0.06, sin(a) * 0.36);
      ch = min(ch, sdSegR(p, e - vec3(0.0, 0.03, 0.0), rim, 0.006));
    }
  }
  M = ch < d ? 1.0 : 0.0;
  return min(d, ch);
}
vec3 env(vec3 r) {
  // what the brass mirrors: darkness, the fire's glow low down, a faint cool light high behind
  vec3 c = vec3(0.004, 0.003, 0.003);
  c += vec3(1.2, 0.35, 0.06) * HEAT * pow(max(-r.y, 0.0), 1.5) * (0.6 + 0.4 * vfbm(r.xz * 4.0 + T * 0.3, 3));
  c += vec3(0.30, 0.30, 0.32) * 0.6 * pow(max(dot(r, normalize(vec3(-0.4, 0.8, 0.6))), 0.0), 8.0);
  c += vec3(1.0, 0.5, 0.15) * 0.5 * HEAT * ss(0.2, 0.0, abs(r.y + 0.05)) * (0.5 + 0.5 * vfbm(vec2(atan(r.x, r.z) * 3.0, T * 0.4), 3));
  c += vec3(0.9, 0.8, 0.7) * 0.25 * pow(max(dot(r, normalize(vec3(0.7, 0.3, 0.4))), 0.0), 30.0);
  return c;
}
vec3 shade(vec2 p) {
  HEAT = ease_(ss(WS[0] - 0.2, WS[1], L)) * 0.6 + 0.4 * ss(WS[2], D, L) + 0.15;
  float tip = ss(WS[2] - 0.05, WS[2] + 0.9, L);
  ANG = 0.3 * (1.0 - exp(-tip * 5.0) * cos(tip * 9.0)) * step(0.0, L - WS[2] + 0.05);
  vec3 piv = vec3(0.0, 0.86, 0.0);
  E1 = piv + vec3(cos(ANG), sin(ANG), 0.0) * -1.25;
  E2 = piv + vec3(cos(ANG), sin(ANG), 0.0) * 1.25;
  float back = ease_(ss(WS[1] - 0.4, WS[2] + 0.4, L));
  vec3 ro = mix(vec3(1.2, 1.4, -5.4), vec3(2.4, 0.9, -11.8), back);
  vec3 ta = mix(vec3(0.0, 0.55, 0.0), vec3(0.0, 0.0, 0.0), back);
  vec2 pp = p - vec2(0.0, mix(360.0, 330.0, back));
  vec3 rd = camRay(pp, ta - ro, 0.0, 0.62);
  vec3 col = vec3(0.0);
  // the darkness behind, with heat rising through it
  float hz = vfbm(vec2(pp.x * 0.004, pp.y * 0.002 - T * 0.25), 4);
  col = vec3(0.012, 0.006, 0.004) + vec3(0.5, 0.12, 0.02) * HEAT * 0.25 * ss(500.0, -900.0, pp.y) * (0.4 + 0.6 * hz);
  float t = 0.0, hit = 0.0;
  for (int i = 0; i < 90; i++) {
    float d = map(ro + rd * t);
    if (d < 0.0008 * t) { hit = 1.0; break; }
    t += d * 0.9;
    if (t > 20.0) break;
  }
  if (hit > 0.5) {
    vec3 x = ro + rd * t;
    float mat = M;
    vec2 e = vec2(0.0007, 0.0);
    vec3 n = normalize(vec3(map(x + e.xyy) - map(x - e.xyy), map(x + e.yxy) - map(x - e.yxy), map(x + e.yyx) - map(x - e.yyx)));
    float ao = clamp(map(x + n * 0.06) / 0.06, 0.2, 1.0);
    vec3 r = reflect(rd, n);
    float fr = 0.6 + 0.4 * pow(1.0 - max(dot(-rd, n), 0.0), 5.0);
    vec3 brass = vec3(0.95, 0.66, 0.30);
    vec3 L1 = normalize(vec3(0.2, -1.0, -0.3));   // the fire, from below
    float dif = max(dot(n, -L1), 0.0);
    vec3 c = brass * env(r) * fr * 2.4;
    c += brass * vec3(1.0, 0.35, 0.07) * dif * HEAT * 0.4;
    c += brass * vec3(0.3, 0.32, 0.36) * 0.06 * max(n.y, 0.0);
    c += vec3(1.0, 0.85, 0.6) * pow(max(dot(r, normalize(vec3(-0.4, 0.8, 0.6))), 0.0), 60.0) * 0.6;
    c *= ao;
    if (mat > 0.5) c *= 0.8;
    col = c;
  }
  // embers drifting up through the dark
  for (int i = 0; i < 24; i++) {
    float fi = float(i);
    vec2 ec = vec2((hash11(fi * 4.3) - 0.5) * 1100.0 + 40.0 * sin(T * 1.3 + fi), mod(-900.0 + 1900.0 * hash11(fi * 7.1) + T * (90.0 + 90.0 * hash11(fi)), 1900.0) - 960.0);
    float sz = 1.2 + 2.5 * hash11(fi * 2.9);
    col += vec3(1.8, 0.6, 0.1) * exp(-dot(p - ec, p - ec) / (sz * sz)) * HEAT * (0.5 + 0.5 * sin(T * 7.0 + fi));
  }
  col *= 1.0 - 0.55 * ss(300.0, 1100.0, length(p * vec2(1.3, 0.75)));
  col = col / (1.0 + 0.4 * col);
  col *= mix(1.0, 0.45, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 16 — وما هم عنها بغائبين (أي لا يغيبون عن العذاب ساعة واحدة، ولا يخفف عنهم من عذابها …). No people: the hours. A great dial
// of dark stone, twelve hour-slots cut round its rim, in a fire-lit darkness. A single bronze hand sweeps round; every hour it
// passes kindles red and stays alight: not one goes dark. At «بغائبين» the ring is complete and burns whole.
P.s16 = { note: 'cinematic (new style): a stone hour dial; the hand sweeps and every hour it passes kindles and stays lit', glsl: CINE_HEAD + /* glsl */ `
float HA, RING;
float hourLit(int k) { float a = float(k) / 12.0; return ss(a - 0.005, a + 0.03, HA); }
// height of the carved dial face at uv (dial radius 1)
float dialH(vec2 uv) {
  float r = length(uv), a = atan(uv.x, uv.y);
  float h = 0.0;
  h += 0.03 * ss(1.02, 1.0, r) - 0.03;                         // the edge
  h -= 0.012 * ss(0.006, 0.0, abs(r - 0.93) - 0.012);          // ring grooves
  h -= 0.012 * ss(0.006, 0.0, abs(r - 0.70) - 0.008);
  h -= 0.008 * ss(0.006, 0.0, abs(r - 0.25) - 0.006);
  float sec = a / 6.28318 * 12.0; float sf = fract(sec + 0.5) - 0.5;
  float slot = max(abs(sf) * 6.28318 / 12.0 * r - 0.028, abs(r - 0.815) - 0.085);
  h -= 0.04 * ss(0.004, -0.004, slot);
  float fine = fract(a / 6.28318 * 60.0 + 0.5) - 0.5;
  h -= 0.006 * ss(0.03, 0.0, abs(fine)) * ss(0.006, 0.0, abs(r - 0.96) - 0.015);
  h += 0.004 * (vfbm(uv * 14.0, 4) - 0.5) + 0.002 * (vfbm(uv * 60.0, 3) - 0.5);
  return h;
}
vec3 shade(vec2 p) {
  HA = L / max(WS[3] + 0.25, 0.5);
  RING = ss(WS[3] - 0.1, WS[3] + 0.6, L);
  vec3 ro = vec3(0.6, -1.9 + 0.3 * L / D, -8.4 + 0.9 * ease_(L / D));
  vec3 ta = vec3(0.0, 0.05, 0.0);
  vec2 pp = p - vec2(0.0, 360.0);
  vec3 rd = camRay(pp, ta - ro, 0.0, 0.6);
  vec3 col = vec3(0.01, 0.006, 0.005) + vec3(0.3, 0.07, 0.01) * 0.12 * ss(-200.0, -1000.0, p.y);
  float t = -ro.z / rd.z;
  if (t > 0.0) {
    vec2 uv = (ro + rd * t).xy;
    float r = length(uv);
    if (r < 1.05) {
      float e = 0.0025;
      float h0 = dialH(uv), hx = dialH(uv + vec2(e, 0.0)), hy = dialH(uv + vec2(0.0, e));
      vec3 n = normalize(vec3(-(hx - h0) / e, -(hy - h0) / e, 1.0));
      n.z = -n.z; // the face looks toward -z (the camera)
      vec3 alb = vec3(0.045, 0.04, 0.038) * (0.7 + 0.6 * vfbm(uv * 5.0, 4));
      // light from the twelve hours: each lit slot a red-hot coal lighting the stone round it
      vec3 lit = vec3(0.0); float emit = 0.0;
      float a = atan(uv.x, uv.y);
      for (int k = 0; k < 12; k++) {
        float ak = float(k) / 12.0 * 6.28318;
        vec2 c = 0.815 * vec2(sin(ak), cos(ak));
        float on = hourLit(k);
        float flick = 0.85 + 0.15 * sin(T * 7.0 + float(k) * 2.3);
        vec3 lv = vec3(c - uv, -0.06); float dl = length(lv);
        lit += vec3(1.0, 0.3, 0.05) * on * flick * max(dot(n, lv / dl) * -1.0 * -1.0, 0.0) * 0.02 / (dl * dl + 0.01) * (1.0 + RING);
      }
      // the slots glow where their hour is lit
      float sec = a / 6.28318 * 12.0; int kk = int(mod(floor(sec + 0.5), 12.0));
      float onK = 0.0;
      for (int k = 0; k < 12; k++) if (k == kk) onK = hourLit(k);
      float slotM = ss(-0.01, -0.03, h0 + 0.0) * ss(0.72, 0.74, r) * ss(0.91, 0.89, r);
      vec3 coal = mix(vec3(0.6, 0.06, 0.0), vec3(2.0, 0.7, 0.12), 0.5 + 0.5 * vfbm(uv * 30.0 + T * 0.6, 3)) * (0.8 + 0.5 * RING);
      vec3 c = alb * (vec3(0.05, 0.05, 0.06) + lit * 6.0);
      c += vec3(0.25, 0.22, 0.2) * 0.04 * pow(max(dot(n, normalize(vec3(-0.5, 0.6, -0.6))), 0.0), 3.0);
      c = mix(c, coal * onK, slotM * onK);
      // the hand: a bronze blade from the centre, its counterweight behind, a hub
      float ha = HA * 6.28318;
      vec2 hd = vec2(sin(ha), cos(ha));
      vec2 q = vec2(dot(uv, vec2(hd.y, -hd.x)), dot(uv, hd));
      float blade = max(abs(q.x) - mix(0.035, 0.006, clamp(q.y / 0.85, 0.0, 1.0)), max(q.y - 0.86, -q.y - 0.22));
      blade = min(blade, length(uv) - 0.07);
      vec2 qs = q - vec2(0.02, -0.03);
      float shadow = max(abs(qs.x) - mix(0.04, 0.01, clamp(qs.y / 0.85, 0.0, 1.0)), max(qs.y - 0.86, -qs.y - 0.22));
      c *= 1.0 - 0.6 * ss(0.02, -0.01, shadow);
      float bm = ss(0.003, -0.003, blade);
      vec3 bronze = vec3(0.55, 0.32, 0.14) * (0.15 + 0.85 * ss(-0.03, 0.0, -abs(q.x) + 0.01)) * (0.2 + 1.2 * RING * 0.5) + vec3(1.0, 0.45, 0.12) * 0.25 * ss(0.012, 0.0, abs(q.x));
      c = mix(c, bronze, bm);
      c *= ss(1.05, 1.03, r);
      col = mix(col, c, ss(1.05, 1.035, r));
      // the whole ring breathing heat at the end
      col += vec3(1.0, 0.3, 0.05) * 0.25 * RING * exp(-pow((r - 0.815) / 0.08, 2.0));
    }
  }
  col = col / (1.0 + 0.4 * col);
  col *= mix(1.0, 0.45, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 17 — وما أدراك ما يوم الدين (تعظيم لشأن يوم القيامة). No people: magnitude. Close over the curve of the Earth, its thin
// blue air at the rim, the sun about to rise along its edge. The camera draws back and back: the whole world becomes a
// small sphere hung in the dark. What is the Day of Judgement, beside which this is small.
P.s17 = { note: 'cinematic (new style): drawing back from the curve of the Earth until it is a small sphere in the dark', glsl: CINE_HEAD + /* glsl */ `
const vec3 SUNV = vec3(0.86, 0.18, 0.47);
float land(vec3 n) { return fbm(n * 1.6 + 2.0, 5) + 0.15 * fbm(n * 6.0, 3); }
vec3 shade(vec2 p) {
  float back = ease_(ss(-0.2, D + 0.3, L));
  float dist = mix(1.45, 11.0, back * back * 0.6 + back * 0.4);
  vec3 sv = normalize(SUNV);
  vec3 ro = vec3(0.0, 0.0, -dist);
  vec3 ta = mix(vec3(0.25, 0.95, 0.0), vec3(0.0, 0.0, 0.0), ss(0.0, 0.6, back));
  vec2 pp = p - vec2(0.0, mix(0.0, 350.0, ss(0.0, 0.7, back)));
  vec3 rd = camRay(pp, ta - ro, 0.0, 0.75);
  float pxA = 0.75 / 1920.0;
  vec3 col = skyStars(rd, pxA * 1.4) * 0.6 + milky(rd, normalize(vec3(0.3, 0.8, -0.5)), pxA) * 1.2;
  // the planet
  float b = dot(ro, rd), c = dot(ro, ro) - 1.0, h = b * b - c;
  float tmin = -b; vec3 cp = ro + rd * tmin; float dmin = length(cp);
  if (h > 0.0 && -b - sqrt(h) > 0.0) {
    float t = -b - sqrt(h);
    vec3 n = normalize(ro + rd * t);
    // slow turning of the globe
    vec3 nr = n; nr.xz = rot2(T * 0.01) * nr.xz;
    float lnd = land(nr);
    float isL = ss(-0.02, 0.03, lnd) * (1.0 - ss(0.82, 0.95, abs(nr.y)));
    float ice = ss(0.78, 0.9, abs(nr.y) + 0.1 * lnd);
    float ndl = dot(n, sv);
    float day = ss(-0.08, 0.12, ndl);
    vec3 ocean = vec3(0.01, 0.035, 0.09);
    vec3 ground = mix(vec3(0.07, 0.10, 0.04), vec3(0.28, 0.22, 0.13), ss(0.05, 0.35, lnd + 0.15 * fbm(nr * 8.0, 2)));
    vec3 alb = mix(ocean, ground, isL);
    alb = mix(alb, vec3(0.8, 0.85, 0.9), ice);
    float cl = ss(0.05, 0.45, fbm(nr * 3.2 + vec3(T * 0.004, 0.0, 0.0), 5) + 0.25 * fbm(nr * 9.0, 3));
    alb = mix(alb, vec3(0.85, 0.87, 0.9), cl * 0.85);
    vec3 cc = alb * max(ndl, 0.0) * 1.6 * day;
    // the sun's glint on the ocean
    vec3 hv = normalize(sv - rd);
    cc += vec3(1.0, 0.85, 0.6) * pow(max(dot(n, hv), 0.0), 60.0) * (1.0 - isL) * (1.0 - cl) * day * 1.5;
    // the night side: the lights of towns along the coasts and rivers, faint
    float towns = ss(0.75, 0.95, vn(nr.xy * 180.0 + nr.z * 90.0)) * isL * ss(0.1, 0.35, lnd) * (1.0 - cl * 0.8);
    // the air seen from above: blue haze on the lit face, thicker toward the rim
    float mu = max(dot(n, -rd), 0.0);
    cc = mix(cc, vec3(0.3, 0.5, 0.95) * day * 0.6, (1.0 - mu) * 0.55 * day + 0.06);
    col = cc;
    col += mix(vec3(1.0, 0.45, 0.15), vec3(0.35, 0.6, 1.0), ss(-0.1, 0.35, ndl)) * pow(1.0 - mu, 6.0) * ss(-0.3, 0.1, ndl) * 0.8;
  }
  // the rim of the atmosphere: a thin luminous band, blue where the sun reaches, warm at the terminator
  float alt = dmin - 1.0;
  float facing = dot(normalize(cp), sv);
  bool hitP = h > 0.0 && -b - sqrt(h) > 0.0;
  float band = hitP ? 0.0 : exp(-max(alt, 0.0) / 0.014) * step(0.0, tmin);
  vec3 rimC = mix(vec3(1.0, 0.45, 0.15), vec3(0.35, 0.6, 1.0), ss(-0.1, 0.35, facing));
  col += rimC * band * ss(-0.35, 0.15, facing) * 1.3;
  // the sun itself, just breaking the rim
  float sd = max(dot(rd, sv), 0.0);
  col += vec3(1.0, 0.85, 0.65) * (pow(sd, 3000.0) * 8.0 + pow(sd, 200.0) * 0.4) * (h > 0.0 && -b - sqrt(h) > 0.0 ? 0.0 : 1.0);
  col = col / (1.0 + 0.3 * col);
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 18 — ثم ما أدراك ما يوم الدين (ثم أكده). The question again, stronger: the scale again, far greater. A spiral galaxy fills
// the frame, its arms of blue stars, its dust lanes, its warm core. The camera draws back without stopping: the galaxy
// becomes one among many, then one among countless; at «يوم الدين» the deep field of galaxies fills everything.
P.s18 = { note: 'cinematic (new style): from one spiral galaxy back to a deep field of countless galaxies', glsl: CINE_HEAD + /* glsl */ `
vec3 galaxy(vec2 q, float r0, float ang, float tiltc, float seed, float pxs) {
  // q relative to the centre, r0 the radius; a tilted disc with arms, lanes, a core
  q = rot2(ang) * q; q.y /= tiltc;
  float r = length(q) / r0, a = atan(q.y, q.x);
  if (r > 1.6) return vec3(0.0);
  float wind = 2.6 + 1.2 * hash11(seed);
  float arms = 0.5 + 0.5 * cos(2.0 * (a - log(r + 0.02) * wind) + seed);
  arms = pow(arms, 3.0);
  float detail = pxs < 0.02 ? vfbm(q / r0 * 9.0 + seed, 4) : 0.5;
  float disc = exp(-r / 0.28);
  float core = exp(-r * r / 0.006) * 1.6 + exp(-r / 0.09) * 0.6;
  float lanes = pxs < 0.02 ? ss(0.55, 0.75, vfbm(vec2(a * 3.0 - log(r + 0.02) * wind * 3.0, r * 6.0) + seed, 4)) * arms : 0.0;
  vec3 c = vec3(1.0, 0.78, 0.5) * core;
  c += vec3(0.55, 0.65, 1.0) * disc * (0.25 + 1.6 * arms * (0.6 + 0.8 * detail)) * (1.0 - 0.7 * lanes);
  c += vec3(1.0, 0.45, 0.6) * disc * arms * ss(0.72, 0.85, detail) * 1.2;
  c *= 1.0 - 0.65 * lanes * ss(0.05, 0.3, r);
  return c * ss(1.6, 1.0, r);
}
vec3 field(vec2 q, float S) {
  // the deep field: galaxies of every size and shape, laid in cells at several scales
  vec3 c = vec3(0.0);
  for (int l = 0; l < 3; l++) {
    float cs = 70.0 * pow(3.2, float(l));
    vec2 g = q / cs; vec2 gi = floor(g);
    for (int j = 0; j < 4; j++) {
      vec2 o = vec2(float(j / 2), float(j - 2 * (j / 2))) - 0.5 + step(0.5, fract(g)) - 0.5;
      vec2 ci = gi + o;
      float h = hash12(ci + float(l) * 17.0);
      if (h > 0.55) continue;
      vec2 cpos = (ci + 0.2 + 0.6 * hash22(ci + float(l) * 5.0)) * cs;
      float rr = cs * (0.06 + 0.12 * hash12(ci + 3.0)) * (l == 0 ? 0.7 : 1.0);
      if (length(q - cpos) > rr * 1.7) continue;
      float kind = hash12(ci + 9.0);
      float pxs = 1.0 / (rr * S);
      vec3 gc;
      if (kind < 0.55) gc = galaxy(q - cpos, rr, hash12(ci + 4.0) * 6.28, 0.25 + 0.75 * hash12(ci + 6.0), h * 40.0, pxs);
      else { vec2 e = rot2(hash12(ci + 4.0) * 6.28) * (q - cpos); e.y /= 0.4 + 0.6 * hash12(ci + 7.0); float rd = length(e) / rr; gc = vec3(1.0, 0.8, 0.55) * (exp(-rd * rd * 6.0) * 1.2 + exp(-rd * 3.0) * 0.3) * ss(1.6, 1.0, rd); }
      c += gc * (0.5 + 0.8 * hash12(ci + 8.0));
    }
  }
  return c;
}
vec3 shade(vec2 p) {
  float A = ss(0.0, D, L);
  float S = exp(mix(0.0, 4.2, ease_(A) * 0.6 + A * 0.4));           // the zoom: S grows ~65×
  float stp = ss(WS[4] - 0.2, WS[5] + 0.6, L);
  vec2 pp = (p - vec2(0.0, 330.0));
  vec2 q = pp * S / 60.0;                                             // world units: the main galaxy has radius 15
  q = rot2(0.15 * A) * q;
  vec3 col = vec3(0.0);
  // the near foreground stars of our own galaxy, thinning away
  col += stars(p * 1.0, 1.0) * 0.25 * (1.0 - ss(0.0, 0.35, A));
  col += galaxy(q, 15.0, 0.6, 0.55, 2.0, 1.0 / (15.0 * 60.0 / S));
  col += field(q + vec2(400.0, 300.0), 60.0 / S) * ss(0.05, 0.3, A) * (0.8 + 0.5 * stp);
  col *= 0.75;
  col = col / (1.0 + 0.35 * col);
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 19 — يوم لا تملك نفس لنفس شيئا والأمر يومئذ لله (أي لا يقدر أحد على نفع أحد ولا خلاصه مما هو فيه …). Before dawn on a wide
// sea under heavy cloud. Two small boats, each with its own lamp, tied together by one rope. At «لا تملك» the rope parts;
// at «نفس لنفس» each boat drifts its own way, its lamp lighting only itself; at «شيئا» they are far apart on the dark.
// At «والأمر يومئذ لله» the cloud opens and a broad light comes down over the whole sea; everything lies still under it.
P.s19 = { note: 'cinematic (new style): two lamp-lit boats on a dark sea; the rope parts, they drift apart; light over the whole sea', glsl: CINE_HEAD + /* glsl */ `
const float F = 1500.0, HC = 2.2, HY = 470.0;
float CUT, DRIFT, OPEN;
vec2 toScr(vec3 w) { return vec2(w.x / w.z * F, HY + (w.y - HC) / w.z * F); }
vec3 boatW(float s) { return vec3(s * (1.05 + 2.3 * DRIFT), 0.0, 11.0 + 3.0 * DRIFT * (s > 0.0 ? 1.0 : 0.4)); }
float swell(vec2 xz) { return 0.05 * sin(xz.x * 0.6 + T * 0.9) * sin(xz.y * 0.5 + T * 0.7) + 0.03 * sin(xz.x * 1.7 - xz.y * 1.1 + T * 1.3); }
vec3 skyC(vec2 p) {
  float el = (p.y - HY) / 900.0;
  vec2 uv = vec2(p.x / 900.0, 1.0 / max(el + 0.08, 0.03)) * vec2(1.0, 0.25);
  float cl = vfbm(uv * 1.6 + vec2(T * 0.01, 0.0), 5);
  vec3 c = mix(vec3(0.055, 0.065, 0.085), vec3(0.025, 0.03, 0.045), ss(0.0, 0.8, el));
  c *= 0.7 + 0.6 * cl;
  // the opening: a broad break in the cloud above, its edges silvered, shafts falling from it
  vec2 oc = vec2(60.0, 1000.0);
  float od = length((p - oc) * vec2(0.8, 1.6)) - 520.0 * OPEN - 120.0 * OPEN * (cl - 0.5);
  float hole = ss(250.0, -250.0, od) * OPEN;
  vec3 bright = vec3(0.62, 0.6, 0.52) * (1.15 - 0.7 * cl);
  c = mix(c, bright, hole * 0.8 * ss(0.15, 0.6, 1.0 - cl + 0.4 * hole));
  c += vec3(0.6, 0.55, 0.45) * exp(-abs(od) / 80.0) * OPEN * 0.25 * ss(0.4, 0.7, cl);
  return c;
}
vec3 shade(vec2 p) {
  CUT = ss(WS[2] - 0.1, WS[2] + 0.15, L);
  DRIFT = ease_(ss(WS[2], WS[6], L));
  OPEN = ease_(ss(WS[6] - 0.1, D - 0.2, L));
  vec3 col;
  if (p.y > HY) col = skyC(p);
  else {
    float z = F * HC / max(HY - p.y, 0.5); float x = p.x * z / F; vec2 xz = vec2(x, z);
    float e = 0.05 + 0.01 * z;
    vec2 wq = xz * vec2(1.0, 0.7);
    float h0 = vfbm(wq * 1.2 + vec2(T * 0.1, T * 0.25), 4) + 0.4 * vfbm(wq * 4.0 + vec2(-T * 0.2, T * 0.5), 3);
    float hx = vfbm((wq + vec2(e, 0.0)) * 1.2 + vec2(T * 0.1, T * 0.25), 4) + 0.4 * vfbm((wq + vec2(e, 0.0)) * 4.0 + vec2(-T * 0.2, T * 0.5), 3);
    float hz = vfbm((wq + vec2(0.0, e)) * 1.2 + vec2(T * 0.1, T * 0.25), 4) + 0.4 * vfbm((wq + vec2(0.0, e)) * 4.0 + vec2(-T * 0.2, T * 0.5), 3);
    vec3 n = normalize(vec3(-(hx - h0) / e * 0.25, 1.0, -(hz - h0) / e * 0.25));
    vec3 rd = normalize(vec3(x, -HC, z));
    vec3 r = reflect(rd, n);
    // reflected sky: look up the sky at the mirrored screen point
    vec2 rp = vec2(p.x + r.x * 400.0, HY + r.y / max(r.z, 0.05) * F);
    vec3 refl = skyC(rp) * vec3(0.8, 0.82, 0.86) * mix(1.0, 0.6, OPEN);
    float fr = 0.03 + 0.97 * pow(1.0 - max(dot(-rd, n), 0.0), 5.0);
    col = mix(vec3(0.006, 0.01, 0.014), refl, clamp(fr * 1.2 + 0.1, 0.0, 1.0));
    // the light from the opening lying on the sea, spreading out from beneath it to the whole sea
    float lit = ss(0.0, 1.0, OPEN * 1.3 - length((xz - vec2(0.5, 40.0)) / vec2(30.0, 45.0)) * 0.9);
    col += vec3(0.55, 0.52, 0.45) * lit * (0.15 + 0.6 * pow(max(dot(r, normalize(vec3(0.05, 0.8, 0.6))), 0.0), 6.0)) * 0.4;
    col = mix(col, vec3(0.04, 0.045, 0.055) + vec3(0.3, 0.3, 0.27) * OPEN * 0.35, 1.0 - exp(-z / 260.0));
    // each lamp's own glitter on the water, straight below it toward us
    for (int s = 0; s < 2; s++) {
      float sg = s == 0 ? -1.0 : 1.0;
      vec3 bw = boatW(sg);
      vec2 lp = toScr(bw + vec3(0.0, 1.05, 0.0));
      float dx = (p.x - lp.x) / (F / bw.z);
      float below = ss(lp.y, lp.y - 40.0, p.y);
      float gl = exp(-dx * dx / 0.06) * below * exp(-max(lp.y - 40.0 - p.y, 0.0) / 260.0);
      col += vec3(1.0, 0.62, 0.25) * gl * ss(0.7, 0.95, h0 + 0.35 * n.x + 0.2) * 0.9;
      col += vec3(1.0, 0.6, 0.25) * 0.06 * exp(-length((xz - bw.xz) / vec2(1.4, 1.0))) ;
    }
  }
  // the rope: from boat to boat, slack and sagging; at تملك it parts and the two ends fall
  {
    vec3 a = boatW(-1.0) + vec3(0.42, 0.18, 0.0), b = boatW(1.0) + vec3(-0.42, 0.18, 0.0);
    vec2 sa = toScr(a), sb = toScr(b);
    float u = clamp((p.x - sa.x) / max(sb.x - sa.x, 1.0), 0.0, 1.0);
    float sag = 10.0 + 30.0 * CUT;
    float yr = mix(sa.y, sb.y, u) - sag * 4.0 * u * (1.0 - u);
    // after the cut each half hangs from its own boat into the water
    float gw = 0.03 + 0.42 * DRIFT;
    float gap = ss(0.5 - gw - 0.01, 0.5 - gw, u) * ss(0.5 + gw + 0.01, 0.5 + gw, u);
    float vis = (1.0 - CUT * gap) * step(sa.x, p.x) * step(p.x, sb.x);
    yr = max(yr - CUT * 20.0 * ss(0.15, 0.5, min(u, 1.0 - u)), mix(sa.y, sb.y, u) - 22.0 * (F / 16.0 / 94.0));
    col = mix(col, vec3(0.32, 0.2, 0.1), ss(2.6, 1.0, abs(p.y - yr)) * vis * 0.95);
  }
  // the two boats: small open hulls, a mast with a lamp; the lamp lights its own boat and nothing beyond it
  for (int s = 0; s < 2; s++) {
    float sg = s == 0 ? -1.0 : 1.0;
    vec3 bw = boatW(sg);
    float sc = F / bw.z;
    float bob = 0.03 * sin(T * 1.3 + sg * 2.0);
    vec2 c0 = toScr(bw + vec3(0.0, bob, 0.0));
    vec2 q = (p - c0) / sc;
    q = rot2(0.04 * sin(T * 1.1 + sg)) * q;
    // hull: a shallow crescent, wider at the gunwale
    float hull = max(abs(q.x) - 0.75 + 0.35 * ss(0.12, -0.1, q.y) * (abs(q.x) / 0.75), max(q.y - 0.22, -q.y - 0.12));
    hull = max(hull, length(vec2(q.x * 0.55, q.y - 0.9)) - 1.0);
    float mast = max(abs(q.x - 0.1 * sg) - 0.018, max(q.y - 1.05, -q.y + 0.1));
    float lamp = length((q - vec2(0.1 * sg, 1.08)) / vec2(0.07, 0.1)) - 1.0;
    float m = ss(1.0 / sc, -1.0 / sc, min(hull, mast));
    vec3 hc = vec3(0.025, 0.02, 0.018) + vec3(0.9, 0.5, 0.2) * 0.25 * ss(0.22, 0.0, abs(q.y - 0.2)) * ss(0.8, 0.0, length(q - vec2(0.1 * sg, 0.2)));
    hc += vec3(0.4, 0.38, 0.33) * OPEN * 0.12;
    col = mix(col, hc, m);
    float lm = ss(0.3, -0.3, lamp);
    col = mix(col, vec3(2.4, 1.6, 0.8), lm);
    float lr = length(p - toScr(bw + vec3(0.1 * sg, 1.08 + bob, 0.0)));
    col += vec3(1.0, 0.6, 0.25) * (exp(-lr / (0.12 * sc)) * 0.8 + exp(-lr / (0.6 * sc)) * 0.12);
  }
  // shafts of light falling from the opening onto the sea
  {
    vec2 oc = vec2(60.0, 1150.0);
    vec2 dv = p - oc; float ang = atan(dv.x, -dv.y);
    float sh = (0.5 + 0.5 * vfbm(vec2(ang * 12.0, T * 0.05), 3)) * ss(0.7, 0.0, abs(ang)) * ss(-200.0, 300.0, p.y + 0.0) * ss(1500.0, 300.0, length(dv));
    col += vec3(0.6, 0.57, 0.5) * 0.2 * sh * OPEN;
  }
  col *= 0.9;
  col = col / (1.0 + 0.3 * col);
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };


// INTRO — نور الهداية. Night in the desert, deep and still under the stars. On the sand close to us stands an old brass
// oil lamp, cold. A spark; the wick catches; the small flame steadies and its light spreads out over the ripples of the
// sand and up the nearest dune: the light of guidance, beginning from one small flame.
P.intro = { note: 'cinematic: a brass oil lamp on night sand is lit; its light spreads over the dunes', glsl: CINE_HEAD + /* glsl */ `
const float F = 1983.0, HC = 0.55, HY = 470.0;
float lampSD(vec2 q) {
  // body: a low, wide, rounded vessel; spout to the right; loop handle to the left; small foot
  float body = length((q - vec2(0.0, 0.33)) / vec2(1.0, 0.42)) * 0.42 - 0.42 * 0.62;
  body = max(body, -(q.y - 0.12));
  float spout = 1e5;
  { vec2 a = vec2(0.45, 0.42), b = vec2(1.0, 0.56); vec2 pa = q - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); spout = length(pa - ba * h) - mix(0.13, 0.055, h); }
  float handle = abs(length((q - vec2(-0.62, 0.5)) / vec2(0.8, 1.0)) - 0.17) - 0.035;
  handle = max(handle, q.x + 0.5);
  float foot = length(max(abs(q - vec2(0.0, 0.08)) - vec2(0.22, 0.05), 0.0)) - 0.02;
  float lid = length((q - vec2(-0.05, 0.6)) / vec2(1.0, 0.6)) - 0.12;
  return min(min(min(body, spout), min(handle, foot)), lid);
}
vec3 shade(vec2 p) {
  float spark = ss(0.55, 0.75, L) * (1.0 - ss(0.9, 1.3, L));
  float flame = ss(0.8, 1.6, L);
  float spread = ease_(ss(1.0, 3.2, L));
  vec3 rd = camRay(p - vec2(0.0, HY - 0.0), vec3(0.0, 0.0, 1.0), 0.0, 0.9);
  // sky: deep night, many stars, the Milky Way low
  vec3 col = mix(vec3(0.010, 0.012, 0.024), vec3(0.002, 0.003, 0.008), ss(0.0, 0.6, rd.y));
  col += skyStars(rd, 0.0011) * 0.8 + milky(rd, normalize(vec3(0.5, 0.25, -0.6)), 0.0011) * 0.8;
  // far dunes: two layers of silhouette, lit faintly by starlight, then by the lamp's glow at their foot
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    float y = HY + 30.0 - 60.0 * fk + 70.0 * (1.0 - fk * 0.5) * (vfbm(vec2(p.x * (0.0018 + 0.001 * fk) + fk * 5.0, 0.0), 4) - 0.3);
    float m = ss(y + 1.0, y - 1.0, p.y);
    vec3 dc = vec3(0.016, 0.014, 0.016) * (1.0 + fk) + vec3(0.6, 0.35, 0.15) * 0.06 * spread * fk * exp(-abs(p.x) / 500.0);
    col = mix(col, dc, m);
  }
  // the near sand: wind ripples in perspective, lit by the flame
  float yN = HY - 90.0;
  if (p.y < yN) {
    float z = F * HC / (yN - p.y + 40.0), X = p.x * z / F;
    vec2 g = vec2(X, z);
    float rip = sin(g.y * 28.0 + g.x * 6.0 + 3.0 * vfbm(g * 2.0, 3));
    vec3 sand = vec3(0.022, 0.019, 0.020) * (0.9 + 0.15 * rip);
    // the flame's light on the sand: falls off with distance from the lamp at (0, 2.3)
    float dl = length(g - vec2(0.0, 2.3));
    float lit = flame * (exp(-dl * dl / (0.25 + 9.0 * spread * spread)) + 0.25 * exp(-dl / (0.6 + 3.0 * spread)));
    sand += vec3(1.0, 0.55, 0.22) * 0.45 * lit * (0.75 + 0.25 * rip);
    col = sand;
  }
  // the lamp
  vec2 lc = vec2(0.0, yN - F * HC / 2.3 + 40.0 + 2.0);
  float S = 165.0;
  vec2 q = (p - lc) / S;
  float d = lampSD(q) * S;
  float lm = ss(1.0, -1.0, d);
  vec2 wick = lc + vec2(1.0, 0.6) * S;
  // brass: dark until the flame, then warm highlights on the side toward it and a rim
  vec2 nq = normalize(vec2(lampSD(q + vec2(0.003, 0.0)) - lampSD(q - vec2(0.003, 0.0)), lampSD(q + vec2(0.0, 0.003)) - lampSD(q - vec2(0.0, 0.003))) + 1e-5);
  vec2 tw = normalize(wick - p);
  vec3 brass = vec3(0.025, 0.018, 0.010) + vec3(0.9, 0.55, 0.2) * (0.06 + 0.5 * flame) * pow(max(dot(nq, tw), 0.0), 3.0) * ss(-8.0, 0.0, d);
  brass += vec3(0.6, 0.35, 0.12) * 0.15 * flame * (0.5 + 0.5 * sin(q.x * 40.0 + q.y * 6.0)) * ss(-30.0, -10.0, d) * ss(0.2, 0.6, q.y);
  col = mix(col, brass, lm);
  // the flame: a small teardrop, white at the root, gold, flickering
  vec2 fq = (p - wick - vec2(0.0, 4.0)) / vec2(14.0, 40.0);
  float fl = 0.92 + 0.08 * sin(T * 13.0) * sin(T * 7.7 + 1.0);
  fq.x += 0.12 * sin(T * 5.0 + fq.y * 3.0) * fq.y;
  float fd = length(vec2(fq.x * (1.0 + 1.2 * max(fq.y, 0.0)), fq.y - 0.35)) - 0.55 * fl;
  float fm = ss(0.05, -0.15, fd) * step(-0.4, fq.y);
  col += mix(vec3(1.5, 0.75, 0.25), vec3(2.4, 2.0, 1.4), ss(0.2, -0.3, fd)) * fm * flame;
  col += vec3(1.0, 0.6, 0.25) * flame * (0.35 * exp(-length(p - wick - vec2(0.0, 20.0)) / 60.0) + 0.08 * exp(-length(p - wick) / 260.0)) * fl;
  // the spark that lights it
  col += vec3(2.0, 1.4, 0.8) * spark * exp(-dot(p - wick, p - wick) / 30.0);
  col *= mix(1.0, 0.6, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// BASMALA — بسم الله الرحمن الرحيم. A quiet stone room in the morning. High in the wall, a window of carved lattice: a
// pattern of eight-pointed stars. At «بسم» the sun reaches it and a beam stands in the air; at «الله» the lattice's
// pattern lies sharp across the floor; at «الرحمن» the light warms and widens; at «الرحيم» it rests, and dust turns in it.
P.basmala = { note: 'cinematic: morning light through a star lattice lays its pattern on a stone floor, word by word', glsl: CINE_HEAD + /* glsl */ `
const float F = 1983.0, HC = 1.5, HY = 620.0;
// eight-point star lattice; returns 1 where light passes (the openings), 0 on the carved wood
float lattice(vec2 u) {
  vec2 c = (fract(u + 0.5) - 0.5);
  float d1 = sdBox(c, vec2(0.27)), d2 = sdBox(rot2(0.7854) * c, vec2(0.27));
  float star = min(d1, d2);
  float bars = min(abs(c.x), abs(c.y));
  float wood = min(abs(star) - 0.035, min(abs(max(d1, d2) + 0.08) - 0.03, bars - 0.03 + 1e3 * step(0.0, -star)));
  wood = min(wood, abs(length(c) - 0.12) - 0.02);
  return ss(0.0, 0.02, wood);
}
vec3 shade(vec2 p) {
  float b0 = ss(WS[0] - 0.15, WS[0] + 0.4, L);
  float sharp = ss(WS[1] - 0.1, WS[1] + 0.4, L);
  float warm = ss(WS[2] - 0.1, WS[2] + 0.6, L);
  float rest = ss(WS[3] - 0.1, WS[3] + 0.8, L);
  // the room: a dim stone wall behind, a floor in perspective
  vec3 col = vec3(0.020, 0.017, 0.015) * (0.8 + 0.4 * vfbm(p * vec2(0.004, 0.01), 4));
  // ashlar courses in the wall
  col *= 0.85 + 0.15 * ss(0.0, 3.0, abs(fract(p.y / 90.0) - 0.5) * 90.0) * ss(0.0, 3.0, abs(fract(p.x / 170.0 + 0.5 * floor(p.y / 90.0)) - 0.5) * 170.0);
  // the window, high on the left; its lattice lit from behind by the sky
  vec2 wc = vec2(-250.0, 800.0), ws = vec2(150.0, 220.0);
  float inW = step(abs(p.x - wc.x), ws.x) * step(abs(p.y - wc.y), ws.y);
  float arch = length((p - wc - vec2(0.0, ws.y)) / vec2(ws.x, ws.x)) - 1.0;
  inW = max(inW, step(arch, 0.0) * step(wc.y + ws.y, p.y));
  float open = lattice((p - wc) / 75.0);
  col = mix(col, vec3(1.0, 0.92, 0.75) * (0.3 + 1.2 * b0) * open + vec3(0.04, 0.025, 0.015) * (1.0 - open), inW);
  // the floor
  if (p.y < 60.0) {
    float z = F * HC / (60.0 - p.y + 140.0), X = p.x * z / F;
    vec3 fl = vec3(0.030, 0.026, 0.022) * (0.75 + 0.4 * vfbm(vec2(X, z) * 1.5, 4));
    fl *= 0.9 + 0.1 * ss(0.0, 0.03, abs(fract(X * 1.2) - 0.5)) * ss(0.0, 0.03, abs(fract(z * 1.2) - 0.5));
    // the light's patch: the window's pattern thrown across the floor, slanting toward us and to the right
    vec2 u = vec2(X + 0.55 * z, z * 0.9) / 0.38;
    vec2 pc = vec2(0.5, 3.2);
    vec2 pq = vec2(X - 0.55 * (z - pc.y) * 0.0, z) - pc;
    float patch = ss(1.3, 1.15, abs(pq.x - 0.35 * pq.y) / (0.9 + 0.35 * warm)) * ss(1.9, 1.7, abs(pq.y) / (1.0 + 0.3 * warm));
    float pat = mix(0.55, lattice(u + vec2(0.0, 0.0)), sharp);
    vec3 lc = mix(vec3(1.0, 0.95, 0.85), vec3(1.0, 0.78, 0.5), warm);
    fl += lc * 0.55 * patch * pat * b0;
    // light bounced from the patch into the room
    col = fl;
  }
  col += vec3(0.5, 0.38, 0.25) * 0.05 * (b0 + warm) * exp(-length(p - vec2(80.0, -100.0)) / 700.0);
  // the beam in the air, from the window down to the floor, with dust that turns in it
  vec2 a = wc - vec2(0.0, 40.0), bpt = vec2(220.0, -120.0);
  vec2 ba = bpt - a; float h = clamp(dot(p - a, ba) / dot(ba, ba), 0.0, 1.0);
  float wd = mix(120.0, 260.0 + 60.0 * warm, h);
  float beam = ss(wd, wd * 0.5, length(p - a - ba * h)) * ss(0.0, 0.1, h) * ss(1.0, 0.85, h);
  float dust = vfbm(p * 0.01 + vec2(T * 0.03, -T * 0.02), 4);
  col += vec3(1.0, 0.85, 0.6) * 0.09 * beam * b0 * (0.6 + 0.8 * dust) * (0.8 + 0.4 * warm);
  for (int i = 0; i < 40; i++) {
    float fi = float(i);
    float hh = hash11(fi);
    vec2 mp = a + ba * (0.15 + 0.75 * hash11(fi + 3.0)) + vec2(-1.0, 1.0) * (hash11(fi + 6.0) - 0.5) * 200.0;
    mp += 25.0 * vec2(sin(T * 0.3 + fi), cos(T * 0.23 + fi * 1.7));
    float tw = 0.5 + 0.5 * sin(T * 2.0 + fi * 3.0);
    col += vec3(1.0, 0.9, 0.7) * 0.5 * rest * tw * exp(-dot(p - mp, p - mp) / (2.0 + 4.0 * hh)) * beam;
  }
  col *= mix(1.0, 0.6, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// OUTRO — Blue hour over the dunes, after sunset, the first star out. A lone traveller, seen from behind, faceless, walks
// away up the long slope of a dune carrying a small lantern; a line of footprints runs back toward us. Quiet; the end.
P.outro = { note: 'cinematic: blue hour; a lone traveller with a lantern walks away over the dunes', glsl: CINE_HEAD + /* glsl */ `
const float F = 1983.0, HC = 1.6, HY = 500.0;
vec3 shade(vec2 p) {
  // sky: blue hour, a band of last light low on the horizon, one bright star
  float hy = (p.y - HY) / 460.0;
  vec3 col = mix(vec3(0.40, 0.30, 0.30), vec3(0.08, 0.12, 0.24), ss(0.0, 0.35, hy));
  col = mix(col, vec3(0.02, 0.03, 0.07), ss(0.3, 1.0, hy));
  col += vec3(1.3, 1.25, 1.1) * exp(-dot(p - vec2(220.0, 820.0), p - vec2(220.0, 820.0)) / 5.0);
  col += vec3(0.5, 0.5, 0.6) * 0.04 * exp(-length(p - vec2(220.0, 820.0)) / 40.0);
  // the dune: a long ridge rising away to the right; the traveller climbs its slope
  float ridge = HY - 40.0 + 140.0 * ss(-600.0, 500.0, p.x) - 40.0 * ss(300.0, 600.0, p.x) + 12.0 * (vfbm(vec2(p.x * 0.004, 0.0), 3) - 0.5);
  if (p.y < ridge) {
    float k = ridge - p.y;
    vec3 sand = mix(vec3(0.20, 0.16, 0.20), vec3(0.07, 0.07, 0.11), ss(0.0, 900.0, k));
    // the sky's last light on the face toward it; wind ripples
    sand *= 0.9 + 0.12 * sin(p.y * 0.12 + p.x * 0.02 + 3.0 * vfbm(p * 0.01, 3)) * ss(1400.0, 200.0, k);
    sand += vec3(0.3, 0.2, 0.18) * 0.12 * exp(-k / 25.0);
    col = sand;
  }
  // the traveller walks away up the slope; the camera stays
  float pr = clamp(L / max(D, 1.0), 0.0, 1.0);
  vec2 path0 = vec2(-60.0, -300.0), path1 = vec2(130.0, 410.0);
  vec2 base = mix(path0, path1, 0.35 + 0.45 * pr);
  float ht = mix(330.0, 120.0, 0.35 + 0.45 * pr);
  // footprints back toward us
  for (int i = 0; i < 26; i++) {
    float fi = float(i);
    float s = 0.35 + 0.45 * pr - fi * 0.028;
    if (s < 0.0) break;
    vec2 fp = mix(path0, path1, s) + vec2(mod(fi, 2.0) < 0.5 ? -1.0 : 1.0, 0.0) * mix(14.0, 5.0, s);
    float sz = mix(14.0, 4.0, s);
    vec2 d = (p - fp) / vec2(sz * 0.6, sz * 0.3);
    col *= 1.0 - 0.45 * exp(-dot(d, d)) * ss(0.0, 0.05, 0.35 + 0.45 * pr - s);
  }
  vec2 q = (p - base) / ht;
  if (abs(q.x) < 0.5 && q.y > -0.05 && q.y < 1.1) {
    float d = robeSD(q, L * 5.0, 0.05, 0.0);
    float a = ss(1.2 / ht, -1.2 / ht, d);
    vec3 fc = vec3(0.025, 0.025, 0.04) + vec3(0.6, 0.45, 0.4) * 0.25 * ss(-0.02, 0.0, d) * ss(0.4, 1.0, q.y);
    col = mix(col, fc, a);
  }
  // the lantern in the right hand, swinging gently, its warm light on the sand
  vec2 lp = base + vec2(0.17, 0.46) * ht + vec2(0.012 * sin(L * 5.0), 0.0) * ht;
  float r = length(p - lp);
  col += vec3(1.6, 0.9, 0.4) * exp(-r * r / (0.0004 * ht * ht + 2.0)) + vec3(1.0, 0.6, 0.25) * 0.15 * exp(-r / (0.5 * ht));
  col += vec3(1.0, 0.6, 0.25) * 0.06 * exp(-length((p - base) / vec2(1.0, 0.3)) / (0.6 * ht));
  col *= mix(1.0, 0.6, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// ════════ new style, round 3: intro, basmala, 1–12, outro ════════

// INTRO — نور الهداية. First light: high on a peak above a sea of cloud before sunrise. The sun's rim comes up over the far
// edge of the cloud; its light runs out across the cloud tops toward us, gilding them; a few dark summits stand out of it.
P.intro = { note: 'cinematic (new style): above a sea of cloud, the sun rises and its light runs across the cloud tops', glsl: CINE_HEAD + /* glsl */ `
vec3 SUND; float RISE;
float billowI(vec2 x) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * (1.0 - abs(2.0 * vn(x) - 1.0)); x = rot2(0.7) * x * 2.03 + 3.1; a *= 0.5; } return s; }
float cloudH(vec2 xz) { return 2.6 * billowI(xz * 0.035 + vec2(T * 0.004, 0.0)) + 0.35 * billowI(xz * 0.2); }
float peaksH(vec2 xz) { return 16.0 * pow(ridged(xz * 0.006 + 3.0, 5), 4.0) - 2.5 + (xz.y < 60.0 ? -100.0 : 0.0); }
vec3 skyI(vec3 rd) {
  float el = rd.y;
  vec3 c = mix(vec3(1.0, 0.58, 0.3), vec3(0.22, 0.26, 0.48), ss(0.0, 0.22, el));
  c = mix(c, vec3(0.07, 0.1, 0.22), ss(0.2, 0.8, el));
  float sg = max(dot(rd, SUND), 0.0);
  c += vec3(1.0, 0.6, 0.3) * (0.5 * pow(sg, 10.0) + 0.8 * pow(sg, 120.0)) * (0.4 + 0.6 * RISE);
  c += vec3(3.0, 2.4, 1.6) * ss(0.99975, 0.99985, sg) * RISE;
  return c;
}
vec3 shade(vec2 p) {
  RISE = ease_(ss(0.3, 2.6, L));
  SUND = normalize(vec3(0.0, mix(-0.012, 0.02, RISE), 1.0));
  vec3 ro = vec3(0.0, 5.5, T * 0.4);
  vec2 pp = p - vec2(0.0, 380.0);
  vec3 rd = camRay(pp, vec3(0.0, -0.06, 1.0), 0.0, 0.8);
  vec3 col = skyI(rd);
  // march the cloud deck and the summits through it
  float t = 0.5; bool hit = false; float hm = 0.0;
  for (int i = 0; i < 70; i++) {
    vec3 x = ro + rd * t;
    float hc = cloudH(x.xz), hp = peaksH(x.xz);
    float h = max(hc, hp);
    float d = x.y - h;
    if (d < 0.002 * t) { hit = true; hm = hp > hc ? 1.0 : 0.0; break; }
    t += max(d * 0.6, 0.02 + 0.01 * t);
    if (t > 400.0) break;
  }
  if (hit) {
    vec3 x = ro + rd * t; vec2 e = vec2(0.03 + 0.002 * t, 0.0);
    float h0 = max(cloudH(x.xz), peaksH(x.xz));
    vec3 n = normalize(vec3(h0 - max(cloudH(x.xz + e), peaksH(x.xz + e)), e.x, h0 - max(cloudH(x.xz + e.yx), peaksH(x.xz + e.yx))));
    // the light front: the sun's light runs across the cloud from the far edge toward us
    float front = ss(0.0, 1.0, (x.z - ro.z) / 250.0 + RISE * 1.4 - 0.5);
    float sunL = max(dot(n, normalize(SUND + vec3(0.0, 0.08, 0.0))), 0.0);
    vec3 c;
    if (hm > 0.5) c = vec3(0.02, 0.02, 0.03) + vec3(0.9, 0.45, 0.2) * 0.3 * sunL * front;
    else {
      c = vec3(0.07, 0.08, 0.15) * (0.4 + 0.6 * n.y);
      c += vec3(1.0, 0.62, 0.34) * pow(sunL, 1.5) * 1.6 * front;
      c += vec3(1.0, 0.65, 0.4) * 0.3 * front * ss(1.6, 2.4, cloudH(x.xz));
      c += vec3(1.0, 0.6, 0.3) * 0.25 * front * pow(1.0 - max(n.y, 0.0), 2.0);
    }
    c = mix(c, vec3(0.8, 0.5, 0.32) * (0.4 + 0.6 * RISE), 1.0 - exp(-t / 1200.0));
    col = c;
  }
  col = pow(col, vec3(1.15)) * 0.85;
  col *= mix(1.0, 0.55, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// BASMALA — بسم الله الرحمن الرحيم. Macro at dawn: a broad green leaf, four drops of dew along its central vein, the world
// behind soft and out of focus. With each word, one more drop catches the first sun and kindles: four words, four drops.
P.basmala = { note: 'cinematic (new style): macro of dew on a leaf; one drop kindles with each word of the basmala', glsl: CINE_HEAD + /* glsl */ `
vec3 bokehBG(vec2 p) {
  vec3 c = mix(vec3(0.02, 0.04, 0.02), vec3(0.30, 0.26, 0.14), ss(-600.0, 1000.0, p.y + 0.3 * p.x));
  for (int i = 0; i < 18; i++) {
    float fi = float(i);
    vec2 bc = vec2((hash11(fi * 3.3) - 0.5) * 1300.0, (hash11(fi * 7.9) - 0.2) * 1700.0);
    float r = 50.0 + 90.0 * hash11(fi * 1.7);
    float d = length(p - bc) - r;
    c += mix(vec3(0.5, 0.55, 0.25), vec3(1.0, 0.8, 0.45), hash11(fi * 5.0)) * 0.12 * ss(4.0, -4.0, d) * (0.7 + 0.3 * ss(-r, 0.0, d));
  }
  return c;
}
vec3 shade(vec2 p) {
  vec2 pp = p - vec2(0.0, 300.0);
  // slow push in
  pp /= 1.0 + 0.06 * L;
  vec3 col = bokehBG(p);
  // the leaf: a broad blade lying diagonally, its midrib and side veins, light coming through it
  vec2 q = rot2(-0.42) * pp;
  float w = 520.0 * sqrt(max(1.0 - pow(q.x / 1100.0, 2.0), 0.0));
  float leaf = abs(q.y + 0.00008 * q.x * q.x) - w;
  float lm = ss(2.0, -2.0, leaf);
  if (lm > 0.0) {
    float qy = q.y + 0.00008 * q.x * q.x;
    float mid = abs(qy);
    float side = abs(fract((q.x - abs(qy) * 0.9) / 95.0) - 0.5) * 95.0;
    float veins = ss(6.0, 0.0, mid) + 0.5 * ss(2.5, 0.0, side) * ss(10.0, 30.0, mid);
    float cells = vfbm(q * 0.012, 4);
    vec3 lc = mix(vec3(0.02, 0.06, 0.012), vec3(0.16, 0.30, 0.05), cells * 0.5 + 0.5 * ss(-w, w * 0.6, qy)) * (0.6 + 0.6 * ss(-900.0, 600.0, q.x));
    lc += vec3(0.45, 0.55, 0.18) * 0.18 * veins;
    lc *= 0.8 + 0.25 * ss(0.0, w, mid);
    col = mix(col, lc, lm);
  }
  // the four drops along the midrib; drop k kindles at word k
  for (int k = 0; k < 4; k++) {
    float fk = float(k);
    vec2 dc0 = vec2(-420.0 + 290.0 * fk, 0.00008 * pow(-420.0 + 290.0 * fk, 2.0) * -1.0 + 6.0);
    vec2 dc = rot2(0.42) * dc0;
    float R = 62.0 + 18.0 * hash11(fk * 3.0);
    vec2 v = (pp - dc) / R;
    float r = length(v);
    float on = ss(WS[k] - 0.05, WS[k] + 0.25, L);
    // shadow of the drop on the leaf
    col *= 1.0 - 0.35 * ss(1.25, 0.9, length(v - vec2(0.18, -0.22)));
    if (r < 1.0) {
      float z = sqrt(1.0 - r * r);
      // the world seen through the drop: refracted, flipped, brighter
      vec3 inside = bokehBG(dc * vec2(1.0, 1.0) - v * R * 3.5) * 1.4;
      inside = mix(inside, vec3(0.25, 0.4, 0.12), 0.25);
      vec3 c = inside * (0.55 + 0.45 * z);
      c *= mix(0.4, 1.0, ss(0.98, 0.7, r));                     // dark rim
      c += vec3(1.0, 0.95, 0.85) * 0.9 * exp(-length(v - vec2(-0.32, 0.38)) * 9.0);   // the window highlight
      // the kindling: the sun caught in the drop, a warm caustic at its foot
      c += vec3(1.0, 0.75, 0.4) * on * (0.6 * exp(-length(v - vec2(0.2, -0.45)) * 5.0) + 0.25 * z);
      col = mix(col, c, ss(1.0, 0.96, r));
    }
    // the sparkle: a small star of light on the drop's crown
    vec2 sp = pp - (dc + vec2(-0.32, 0.38) * R);
    float star = (exp(-abs(sp.x) / 2.0) * exp(-abs(sp.y) / 60.0) + exp(-abs(sp.y) / 2.0) * exp(-abs(sp.x) / 60.0)) * 0.5 + exp(-length(sp) / 8.0);
    col += vec3(1.0, 0.9, 0.7) * star * on * (0.8 + 0.2 * sin(T * 6.0 + fk));
    col += vec3(1.0, 0.75, 0.4) * on * 0.12 * exp(-length(pp - dc) / 160.0);
  }
  col *= 0.85;
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 1 — إذا السماء انفطرت (أي انشقت). Dusk under a low, unbroken ceiling of cloud over a dark tableland. At «انفطرت» a rift
// tears across the ceiling from the horizon to overhead; its edges burn and a hard white light pours down through it.
P.s1 = { note: 'cinematic (new style): a low cloud ceiling over a tableland tears open from horizon to zenith', glsl: CINE_HEAD + /* glsl */ `
float billow1(vec2 x) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * (1.0 - abs(2.0 * vn(x) - 1.0)); x = rot2(0.7) * x * 2.03 + 3.1; a *= 0.5; } return s; }
vec3 shade(vec2 p) {
  float OPEN = ease_(ss(WS[2] - 0.1, D, L));
  float crack = ss(WS[2] - 0.15, WS[2] + 0.25, L);
  vec3 rd = camRay(p - vec2(0.0, 120.0), vec3(0.0, 0.3, 1.0), 0.0, 1.0);
  vec3 col;
  float H = 1.2;
  if (rd.y > 0.0) {
    float t = H / rd.y; vec2 xz = (rd * t).xz;
    float th = billow1(xz * 0.9 + vec2(T * 0.05, 0.0));
    float th2 = billow1(xz * 3.0 + 7.0);
    // the rift: a ragged tear running across the sky from side to side, widening
    float cz = 2.6 + 0.5 * sin(xz.x * 0.4) + 1.2 * (vfbm(vec2(xz.x * 0.35, 2.0), 4) - 0.5) + 0.3 * (vfbm(vec2(xz.x * 2.5, 5.0), 3) - 0.5);
    float reach = mix(0.0, 30.0, ss(WS[2] - 0.15, WS[2] + 0.6, L));      // the tear runs outward from the middle
    float wdt = (0.01 + 0.45 * OPEN * (0.3 + 1.0 * vfbm(vec2(xz.x * 1.2, 9.0), 4))) * crack * ss(reach + 1.0, reach - 1.0, abs(xz.x));
    float dx = abs(xz.y - cz) - wdt + (0.35 * (th - 0.5) + 0.12 * (th2 - 0.5)) * ss(0.0, 0.3, wdt);
    vec3 under = vec3(0.05, 0.045, 0.06) * (0.15 + 1.6 * th * th) * (0.5 + 0.8 * th2);
    under += vec3(0.45, 0.22, 0.12) * 0.25 * exp(-t / 6.0) * (1.0 - th);       // the dusk low in the west under the deck
    // the cloud near the tear is lit from the opening
    under += vec3(1.0, 0.8, 0.55) * exp(-max(dx, 0.0) / (0.15 + 0.35 * OPEN)) * crack * (0.3 + 0.7 * th * th2) * 0.7;
    vec3 beyond = mix(vec3(0.55, 0.65, 0.85), vec3(1.2, 1.05, 0.85), ss(0.3, 0.0, abs(xz.y - cz))) * (0.7 + 0.5 * vfbm(xz * 1.5 + T * 0.1, 3));
    col = mix(beyond, under, ss(-0.02 * t * 0.05, 0.02 * t * 0.05 + 0.01, dx));
    col += vec3(1.0, 0.55, 0.2) * ss(0.06, 0.0, abs(dx)) * crack * 0.6;           // the burning edge
    col = mix(col, vec3(0.2, 0.12, 0.09), 1.0 - exp(-t / 30.0));
  } else {
    // the tableland: dark ground, lit along a band where the light falls through
    float t = 0.02 / -rd.y; vec2 xz = (rd * t).xz;
    float g = vfbm(xz * 40.0, 4);
    col = vec3(0.025, 0.022, 0.02) * (0.6 + 0.6 * g);
    float band = exp(-abs(xz.y * 30.0 - 2.0) / (0.6 + 6.0 * OPEN)) * OPEN;
    col += vec3(1.0, 0.85, 0.6) * 0.35 * band * (0.6 + 0.4 * g);
    col = mix(col, vec3(0.2, 0.12, 0.09), 1.0 - exp(-t / 3.0));
  }
  col *= 0.85;
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 2 — وإذا الكواكب انتثرت (أي تساقطت). Deep space; the planets hang in a long arc across the dark, lit from one side:
// a banded giant, a ringed world, a red one, small rocky ones. At «انتثرت» the arc breaks: they scatter and fall away.
P.s2 = { note: 'cinematic (new style): the planets hang in an arc; at انتثرت they scatter and fall away', glsl: CINE_HEAD + /* glsl */ `
vec3 planet(vec2 v, int k, float spin) {
  // v in units of the radius; returns colour, alpha in a separate pass
  float r = length(v); float z = sqrt(max(1.0 - r * r, 0.0));
  vec3 n = vec3(v, z);
  vec3 ld = normalize(vec3(-0.75, 0.35, 0.55));
  float dif = max(dot(n, ld), 0.0);
  vec3 sp = n; sp.xz = rot2(spin) * sp.xz;
  vec3 alb;
  if (k == 0) { float b = sp.y * 9.0 + 0.6 * fbm(sp * 3.0, 3); alb = mix(vec3(0.75, 0.6, 0.45), vec3(0.45, 0.3, 0.2), 0.5 + 0.5 * sin(b)); }
  else if (k == 1) { float b = sp.y * 6.0 + 0.3 * fbm(sp * 2.0, 2); alb = mix(vec3(0.85, 0.78, 0.6), vec3(0.65, 0.55, 0.38), 0.5 + 0.5 * sin(b)); }
  else if (k == 2) { alb = mix(vec3(0.55, 0.22, 0.1), vec3(0.75, 0.45, 0.25), 0.5 + 0.5 * fbm(sp * 4.0, 4)); }
  else if (k == 3) { alb = mix(vec3(0.35, 0.33, 0.32), vec3(0.6, 0.58, 0.55), 0.5 + 0.5 * fbm(sp * 6.0, 4)); }
  else { alb = mix(vec3(0.3, 0.55, 0.7), vec3(0.7, 0.85, 0.95), 0.5 + 0.5 * fbm(sp * 2.5, 3)); }
  vec3 c = alb * (dif * 1.3 + 0.015);
  c += vec3(0.5, 0.6, 0.9) * 0.15 * pow(1.0 - z, 3.0) * dif;
  return c;
}
vec3 shade(vec2 p) {
  float SC = ease_(ss(WS[2] - 0.1, D + 0.4, L));
  float reveal = ss(-0.1, WS[1] + 0.3, L);
  vec3 col = skyStars(normalize(vec3(p / 1300.0, 1.0)), 0.0005) * 0.8 + milky(normalize(vec3(p / 1300.0, 1.0)), normalize(vec3(0.6, 0.7, 0.2)), 0.0005) * 1.5;
  for (int k = 0; k < 6; k++) {
    float fk = float(k);
    int kind = k == 0 ? 0 : (k == 1 ? 1 : (k == 2 ? 2 : (k == 3 ? 3 : (k == 4 ? 4 : 3))));
    float R = k == 0 ? 75.0 : (k == 1 ? 58.0 : (k == 4 ? 46.0 : 24.0 + 5.0 * fk));
    float ax = -400.0 + 160.0 * fk;
    vec2 c0 = vec2(ax, 470.0 + 60.0 * cos(ax / 300.0) - 60.0);
    // the scattering: each flies outward and falls away at its own speed, shrinking into the depth
    vec2 dir = normalize(vec2(c0.x * 0.004 + (hash11(fk * 3.1) - 0.5) * 1.4, 0.4 - hash11(fk * 7.3)));
    float sp = 300.0 + 400.0 * hash11(fk * 5.7);
    float S2 = SC * SC;
    vec2 c = c0 + dir * sp * S2 * 1.0 + vec2(0.0, -520.0) * S2 * SC;
    R *= mix(1.0, 0.35 + 0.5 * hash11(fk * 9.1), SC);
    vec2 dv = p - c;
    vec2 v = dv / R;
    float r = length(v);
    if (kind == 1) {
      // the ringed world: rings behind and in front
      vec2 rv = rot2(0.35) * v; rv.y /= 0.28;
      float rr = length(rv);
      float ring = ss(1.45, 1.5, rr) * ss(2.3, 2.2, rr) * (0.6 + 0.4 * sin(rr * 40.0)) * (rv.y > 0.0 || r > 1.0 ? 1.0 : 0.0);
      col = mix(col, vec3(0.75, 0.68, 0.52) * (0.5 + 0.5 * ss(0.0, 1.0, -rv.x * 0.5 + 0.6)), ring * 0.8 * reveal);
    }
    if (r < 1.0) col = mix(col, planet(v, kind, T * 0.2 + fk + SC * 6.0) * reveal, ss(1.0, 0.98, r));
    if (kind == 1) {
      vec2 rv = rot2(0.35) * v; rv.y /= 0.28; float rr = length(rv);
      float ring = ss(1.45, 1.5, rr) * ss(2.3, 2.2, rr) * (0.6 + 0.4 * sin(rr * 40.0)) * (rv.y < 0.0 && r < 1.0 ? 1.0 : 0.0);
      col = mix(col, vec3(0.75, 0.68, 0.52) * 0.8, ring * 0.8 * reveal);
    }
  }
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 3 — وإذا البحار فجرت (قال ابن عباس: فجر الله بعضها في بعض. وقال قتادة: اختلط عذبها بمالحها). From high above, a great river
// mouth: the brown fresh water of the river and the deep blue salt sea meet along a sharp line. At «فجرت» the line breaks:
// the waters burst into each other in great swirls until fresh and salt are mixed.
P.s3 = { note: 'cinematic (new style): from above, river and sea meet at a sharp line; at فجرت they burst into each other', glsl: CINE_HEAD + /* glsl */ `
vec3 shade(vec2 p) {
  float MIX = ease_(ss(WS[2] - 0.15, D - 0.1, L));
  vec2 q = p / 700.0 + vec2(0.0, -0.1);
  q = rot2(0.02 * L) * q * (1.0 - 0.05 * L);
  // swirls: eddies roll up all along the meeting line and wind the two waters into each other
  vec2 w = q;
  w += (vec2(vfbm(q * 1.5 + vec2(T * 0.05, 0.0), 4), vfbm(q * 1.5 + vec2(5.2, T * 0.05), 4)) - 0.5) * (0.05 + 0.25 * MIX);
  for (int i = 0; i < 9; i++) {
    float fi = float(i);
    float vx = -1.0 + 0.25 * fi + 0.06 * (hash11(fi) - 0.5);
    vec2 vc = vec2(vx, 0.25 * sin(vx * 1.3) + 0.15);
    vec2 d = w - vc; float r2 = dot(d, d);
    float rr = 0.012 + 0.012 * hash11(fi * 3.0);
    float ang = MIX * (5.0 + 3.0 * hash11(fi * 7.0)) * exp(-r2 / rr) * (mod(fi, 2.0) < 0.5 ? 1.0 : -1.0);
    w = vc + rot2(ang) * d;
  }
  // the front: a sharp curve across the frame, fresh above, salt below
  float front = w.y - 0.25 * sin(w.x * 1.3) - 0.15 + 0.03 * (vfbm(w * 8.0, 3) - 0.5);
  float m = ss(-0.01 - 0.25 * MIX, 0.01 + 0.25 * MIX, front);
  vec3 fresh = mix(vec3(0.07, 0.08, 0.03), vec3(0.17, 0.15, 0.06), vfbm(w * 3.0, 4));
  vec3 salt = mix(vec3(0.01, 0.06, 0.14), vec3(0.03, 0.14, 0.24), vfbm(w * 2.5 + 3.0, 4));
  vec3 col = mix(salt, fresh, m);
  // a line of foam and drift along the meeting, torn into threads as it breaks
  float edge = exp(-abs(front) / (0.006 + 0.02 * MIX)) * (0.5 + 0.5 * vfbm(w * 20.0, 3));
  col += vec3(0.55, 0.52, 0.45) * edge * (0.5 - 0.3 * MIX);
  // waves and the low sun glinting on them
  float wv = vfbm(q * vec2(14.0, 30.0) + vec2(T * 0.3, 0.0), 3);
  col += vec3(0.9, 0.85, 0.7) * pow(wv, 8.0) * 0.5;
  col += vec3(0.35, 0.4, 0.45) * 0.10 * vfbm(q * vec2(2.0, 6.0) + vec2(T * 0.1, 0.0), 3);
  col *= 0.85 + 0.25 * wv;
  // the land at the top: a sandy shore and green delta, the river channel running into the sea
  float shore = q.y - 1.25 - 0.12 * sin(q.x * 2.0) - 0.05 * vfbm(q * 6.0, 3);
  float chan = abs(q.x + 0.1 * sin(q.y * 3.0)) - 0.18 - 0.1 * ss(0.95, 1.6, q.y) * -1.0;
  float landM = ss(0.0, 0.01, shore) * ss(0.0, 0.02, chan);
  vec3 landC = mix(vec3(0.55, 0.48, 0.34), vec3(0.12, 0.2, 0.08), ss(0.02, 0.15, shore) * vfbm(q * 4.0, 4) * 1.6);
  col = mix(col, landC, landM);
  col += vec3(0.25, 0.3, 0.38) * 0.12 * ss(-0.8, 0.8, q.y);
  col *= 0.8;
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 4 — وإذا القبور بعثرت (قال ابن عباس: بُحِثت. وقال السدي: تُبعثر: تُحرَّك فيخرج من فيها). Late, low sun behind a wide plain
// of old earthen mounds in long rows, quiet. At «بعثرت» they are torn open, one after another away from us: the earth is
// thrown up from inside each, clods and dust against the light.
P.s4 = { note: 'cinematic (new style): rows of earthen mounds; at بعثرت they burst open one after another, earth thrown up', glsl: CINE_HEAD + /* glsl */ `
const float F = 1500.0, HC = 1.6, HY = 380.0;
vec2 MP(int k) { float fk = float(k); float row = floor(fk / 3.0), col = mod(fk, 3.0) - 1.0; return vec2(col * 3.2 + 0.8 * (hash11(fk) - 0.5) + 0.6 * mod(row, 2.0), 6.0 + row * 3.6); }
float burstT(int k) { vec2 m = MP(k); return WS[2] - 0.1 + (m.y - 6.0) * 0.045 + 0.08 * hash11(float(k) * 3.0); }
vec3 shade(vec2 p) {
  vec3 sunC = vec3(1.0, 0.6, 0.3);
  vec3 col;
  if (p.y > HY) {
    float el = (p.y - HY) / 900.0;
    col = mix(vec3(0.95, 0.55, 0.28), vec3(0.2, 0.22, 0.35), ss(0.0, 0.6, el));
    col += sunC * 0.8 * exp(-length(p - vec2(80.0, HY + 40.0)) / 120.0) + vec3(2.0, 1.5, 1.0) * ss(34.0, 28.0, length(p - vec2(80.0, HY + 40.0)));
  } else {
    float z = F * HC / max(HY - p.y, 0.5), x = p.x * z / F;
    float g = vfbm(vec2(x, z) * 2.0, 4);
    col = mix(vec3(0.05, 0.035, 0.025), vec3(0.14, 0.09, 0.05), g);
    col += sunC * 0.12 * exp(-abs(p.x - 80.0) / 300.0) * exp(-z / 40.0) * 0.0;
    col = mix(col, vec3(0.6, 0.38, 0.22), 1.0 - exp(-z / 90.0));
  }
  // the mounds, drawn far to near: long low humps with a bright rim where the sun grazes them
  for (int k = 26; k >= 0; k--) {
    vec2 m = MP(k);
    float sc = F / m.y;
    vec2 c = vec2(m.x * sc, HY - HC * sc);
    float bt = burstT(k), a = L - bt;
    float open = ss(0.0, 0.25, a);
    float hgt = 0.45 * (1.0 - 0.6 * open);
    vec2 v = (p - c) / sc;
    float hump = v.y - hgt * (1.0 - pow(v.x / 1.1, 2.0));
    float mm = ss(0.6 / sc + 0.0, -0.6 / sc, hump) * step(abs(v.x), 1.1) * step(-0.08, v.y);
    if (mm > 0.0) {
      float rim = ss(-0.06, 0.0, hump);
      vec3 mc = vec3(0.06, 0.04, 0.03) * (0.6 + 0.5 * vfbm(v * 6.0 + float(k), 3));
      mc += sunC * 0.6 * rim;
      // torn open: a dark pit in the top
      mc *= 1.0 - 0.7 * open * ss(0.6, 0.2, length(v - vec2(0.0, hgt * 0.6)) / 1.0);
      mc = mix(mc, vec3(0.6, 0.38, 0.22), 1.0 - exp(-m.y / 90.0));
      col = mix(col, mc, mm);
    }
    // the burst: a plume of dust lit from behind and clods thrown up and falling
    if (a > 0.0 && a < 3.0) {
      float hgtP = (1.0 + 2.5 * a) ;
      vec2 u = vec2(v.x / (0.6 + 0.9 * a), (v.y - 0.2) / hgtP);
      float plume = ss(1.0, 0.2, length(u)) * (0.4 + 0.6 * vfbm(vec2(v.x * 3.0, v.y * 2.0 - a * 2.0) + float(k), 4)) * exp(-a * 0.7);
      col = mix(col, vec3(0.75, 0.5, 0.3) * (0.6 + 0.6 * ss(-0.5, 1.0, u.y)), plume * 0.7);
      for (int j = 0; j < 7; j++) {
        float fj = float(j);
        vec2 v0 = vec2((hash11(fj + float(k) * 7.0) - 0.5) * 3.0, 2.5 + 2.5 * hash11(fj * 3.0 + float(k)));
        vec2 cp = v0 * a + vec2(0.0, -4.9 * a * a);
        if (cp.y < -0.1) continue;
        float d = length(v - cp - vec2(0.0, 0.3));
        col = mix(col, vec3(0.05, 0.035, 0.02), ss(0.07, 0.04, d));
      }
    }
  }
  col *= 0.85;
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 4 — (rebuilt as a lit 3D field) وإذا القبور بعثرت.
P.s4 = { note: 'cinematic (new style): rows of earthen mounds against a low sun; at بعثرت they burst open one after another', glsl: CINE_HEAD + /* glsl */ `
const vec3 SUN4 = vec3(0.08, 0.10, 1.0);
const float GX = 2.2, GZ = 3.4;
vec2 cellC(vec2 id) { return vec2(id.x * GX + 0.7 * (hash12(id) - 0.5) + 0.8 * mod(id.y, 2.0), 6.0 + id.y * GZ + 0.6 * (hash12(id + 3.0) - 0.5)); }
float burstT(vec2 id) { return WS[2] - 0.1 + id.y * GZ * 0.04 + 0.1 * hash12(id * 1.7); }
float hf(vec2 xz) {
  float h = 0.04 * vfbm(xz * 1.5, 3);
  vec2 id0 = vec2(floor((xz.x + GX * 0.5) / GX), floor((xz.y - 6.0 + GZ * 0.5) / GZ));
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 id = id0 + vec2(float(i), float(j));
    if (id.y < 0.0) continue;
    vec2 c = cellC(id); vec2 d = xz - c;
    float open = ss(0.0, 0.3, L - burstT(id));
    float m = exp(-(d.x * d.x / 0.12 + d.y * d.y / 0.55));
    h += 0.32 * m * (1.0 - 0.8 * open) - 0.15 * open * exp(-(d.x * d.x / 0.05 + d.y * d.y / 0.25));
  }
  return h;
}
vec3 shade(vec2 p) {
  vec3 ro = vec3(0.0, 1.7, 0.0);
  vec2 pp = p - vec2(0.0, 380.0);
  vec3 rd = camRay(pp, vec3(0.0, -0.08, 1.0), 0.0, 0.75);
  float sg = max(dot(rd, normalize(SUN4)), 0.0);
  vec3 sky = mix(vec3(0.95, 0.55, 0.28), vec3(0.2, 0.22, 0.35), ss(0.0, 0.4, rd.y));
  sky += vec3(1.0, 0.6, 0.3) * (0.4 * pow(sg, 20.0) + 2.0 * ss(0.9996, 0.9998, sg));
  vec3 col = sky;
  float t = 0.5; bool hit = false;
  for (int i = 0; i < 64; i++) {
    vec3 x = ro + rd * t;
    float d = x.y - hf(x.xz);
    if (d < 0.002 * t) { hit = true; break; }
    t += max(d * 0.7, 0.01 * t);
    if (t > 120.0) break;
  }
  if (hit) {
    vec3 x = ro + rd * t; vec2 e = vec2(0.01 + 0.002 * t, 0.0);
    float h0 = hf(x.xz);
    vec3 n = normalize(vec3(h0 - hf(x.xz + e), e.x, h0 - hf(x.xz + e.yx)));
    float g = vfbm(x.xz * 3.0, 4);
    vec3 alb = mix(vec3(0.16, 0.11, 0.07), vec3(0.3, 0.2, 0.12), g);
    float back = max(dot(n, normalize(SUN4 + vec3(0.0, 0.25, 0.0))), 0.0);
    float rim = pow(1.0 - max(dot(n, -rd), 0.0), 3.0) * max(dot(n, vec3(0.0, 0.3, 1.0)), 0.0);
    vec3 c = alb * (vec3(0.18, 0.2, 0.3) * (0.4 + 0.6 * n.y) + vec3(1.0, 0.6, 0.3) * back * 0.8);
    c += vec3(1.0, 0.6, 0.3) * rim * 0.6;
    c = mix(c, sky * 0.8, 1.0 - exp(-t / 70.0));
    col = c;
  }
  // the bursts: dust thrown up against the sun, clods rising and falling
  for (int j = 0; j < 9; j++) for (int i = -1; i <= 1; i++) {
    vec2 id = vec2(float(i), float(j));
    float a = L - burstT(id);
    if (a < 0.0 || a > 3.0) continue;
    vec2 c = cellC(id);
    float dep; vec2 sc = projP(vec3(c.x, 0.3, c.y), ro, vec3(0.0, -0.08, 1.0), 0.75, dep) + vec2(0.0, 380.0);
    float k = 960.0 / tan(0.375) / dep;
    vec2 v = (p - sc) / k;
    vec2 u = vec2(v.x / (0.4 + 0.8 * a), (v.y - 0.2 - 0.6 * a) / (0.6 + 1.6 * a));
    float plume = ss(1.0, 0.0, length(u)) * (0.55 + 0.45 * vfbm(vec2(v.x * 3.0, v.y * 2.0 - a * 2.0) + id * 5.0, 4)) * exp(-a * 0.9);
    vec3 pc = vec3(0.35, 0.22, 0.13) + vec3(1.0, 0.6, 0.3) * 0.45 * ss(0.2, 1.0, length(u)) ;
    col = mix(col, pc, plume * 0.9);
    for (int q = 0; q < 6; q++) {
      float fq = float(q);
      vec2 v0 = vec2((hash12(id + fq * 7.0) - 0.5) * 2.4, 2.2 + 2.2 * hash12(id * 3.0 + fq));
      vec2 cp = v0 * a + vec2(0.0, -4.9 * a * a) + vec2(0.0, 0.2);
      if (cp.y < 0.0) continue;
      col = mix(col, vec3(0.08, 0.05, 0.03) + vec3(1.0, 0.6, 0.3) * 0.3 * ss(0.0, 0.05, (v - cp).y), ss(0.045, 0.025, length(v - cp)) * ss(0.0, 0.05, a));
    }
  }
  col *= 0.85;
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 5 — علمت نفس ما قدمت وأخرت. A ploughed field in grey morning mist, low over the furrows. At «قدمت» seedlings rise out
// of the furrows ahead in a wave running away from us: what was sent ahead. At «وأخرت» the camera turns to look back, and
// the furrows behind rise green too: what was left behind. Every row known.
P.s5 = { note: 'cinematic (new style): a single line of footprints across a salt flat at dawn; prints ahead kindle at قدمت, the camera draws back and the prints behind kindle at وأخرت', glsl: CINE_HEAD + /* glsl */ `
float FA, FB;
float printD(vec2 xz, out float litK) {
  float i = floor(xz.y / 0.72);
  float zc = (i + 0.5) * 0.72;
  float side = mod(i, 2.0) < 0.5 ? -1.0 : 1.0;
  vec2 c = vec2(0.13 * side + 0.02 * (hash11(i) - 0.5), zc);
  vec2 q = xz - c; q = rot2(0.08 * side) * q;
  float sole = length(q / vec2(0.048, 0.115) - vec2(0.0, 0.1)) ;
  float heel = length((q - vec2(0.0, -0.075)) / vec2(0.042, 0.05));
  float e = min(sole, heel);
  float zr = zc;
  litK = zr > 0.0 ? ss(zr - 0.2, zr + 0.6, FA) : ss(-zr - 0.2, -zr + 0.6, FB);
  return ss(1.05, 0.7, e);
}
vec3 sky5(vec3 rd) {
  float y = rd.y;
  vec3 c = mix(vec3(0.95, 0.72, 0.55), vec3(0.55, 0.6, 0.75), ss(0.0, 0.25, y));
  c = mix(c, vec3(0.2, 0.27, 0.45), ss(0.2, 0.7, y));
  c += vec3(1.0, 0.75, 0.45) * 0.5 * exp(-length(rd.xz - vec2(-0.25, 0.97)) * 6.0) * ss(0.15, -0.02, y);
  return c;
}
vec3 shade(vec2 p) {
  FA = 34.0 * ease_(ss(WS[3] - 0.15, WS[4] - 0.2, L));
  FB = 14.0 * ease_(ss(WS[4] - 0.1, D, L));
  float B = ease_(ss(WS[4] - 0.4, D, L));
  vec3 ro = vec3(0.26, 0.85 + 1.6 * B, -0.4 - 5.0 * B);
  vec3 fw = vec3(-0.08, -0.2 - 0.16 * B, 1.0);
  vec3 rd = camRay(p - vec2(0.0, 250.0), fw, 0.0, 0.85);
  vec3 col = sky5(rd);
  if (rd.y < 0.0) {
    float t = -ro.y / rd.y;
    vec2 xz = ro.xz + rd.xz * t;
    float px = t * 0.0012;
    // salt crust: polygonal ridges
    vec2 g = xz * 1.3, gi = floor(g), gf = fract(g);
    float d1 = 9.0, d2 = 9.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 o = vec2(float(i), float(j)); vec2 r = o + hash22(gi + o) - gf; float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    float edge = sqrt(d2) - sqrt(d1);
    float ridge = ss(0.045 + px * 12.0, 0.0, edge);
    float tex = vfbm(xz * 6.0, 3);
    vec3 salt = vec3(0.5, 0.45, 0.41) * (0.8 + 0.3 * tex);
    salt = mix(salt, vec3(0.85, 0.8, 0.74), ridge * 0.8);
    salt *= 1.0 - 0.25 * ss(0.3, 0.0, edge) * (1.0 - ridge);
    // footprints: a dent, its far rim catching the low sun, a film of water mirroring the sky, and light kindled in it
    float lk; float dp = printD(xz, lk);
    float e = 0.01; float lk2;
    float dz = printD(xz + vec2(0.0, e), lk2) - printD(xz - vec2(0.0, e), lk2);
    float dx = printD(xz + vec2(e, 0.0), lk2) - printD(xz - vec2(e, 0.0), lk2);
    float slope = (dz * 0.97 - dx * 0.25) / (2.0 * e) * 0.04;
    salt *= 1.0 - 0.45 * dp + clamp(slope, -0.6, 0.6) * 0.9;
    vec3 rr = reflect(rd, vec3(0.0, 1.0, 0.0));
    salt = mix(salt, sky5(rr) * 0.8, dp * 0.55);
    salt += vec3(1.0, 0.7, 0.35) * 1.4 * dp * lk;
    salt += vec3(1.0, 0.72, 0.4) * 0.12 * lk * ss(1.0, 0.0, length(fract(xz / vec2(9.0, 0.72)) - 0.5)) * 0.0;
    vec3 haze = sky5(normalize(vec3(rd.x, 0.02, rd.z)));
    col = mix(salt * vec3(1.0, 0.92, 0.85), haze, 1.0 - exp(-t / 45.0));
  }
  col *= 0.72;
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 6 — يا أيها الإنسان ما غرك بربك الكريم (… ما غرك يا ابن آدم بربك الكريم أي العظيم حتى أقدمت على معصيته). Blue hour over a
// wide valley. Close before us drifts a soap bubble, its skin swirling with colour, the whole world mirrored small in it:
// what deceives. At «غرك» its colours flare; at «الكريم» it bursts into a fine spray, and the vast quiet valley remains.
P.s6 = { note: 'cinematic (new style): an iridescent soap bubble drifts before a vast valley at blue hour; it bursts at الكريم', glsl: CINE_HEAD + /* glsl */ `
vec3 valley(vec2 p) {
  float el = (p.y - 260.0) / 900.0;
  vec3 c = mix(vec3(0.55, 0.45, 0.5), vec3(0.1, 0.16, 0.32), ss(0.0, 0.7, el));
  c = mix(c, vec3(0.03, 0.05, 0.12), ss(0.6, 1.2, el));
  c += vec3(1.0, 0.95, 0.9) * skyStars(normalize(vec3(p / 1400.0, 1.0)), 0.0005) * ss(0.4, 0.9, el) * 0.6;
  // ridges stepping away, each paler
  for (int k = 0; k < 4; k++) {
    float fk = float(k);
    float y = 300.0 - 110.0 * fk + 90.0 * (vfbm(vec2(p.x * 0.0014 + fk * 3.0, fk), 4) - 0.4) * (1.0 + fk * 0.5);
    float m = ss(y + 1.0, y - 1.0, p.y);
    vec3 rc = mix(vec3(0.28, 0.3, 0.42), vec3(0.04, 0.05, 0.09), fk / 3.0);
    c = mix(c, rc, m);
  }
  // a river glinting far below
  float rv = abs(p.x - 120.0 * sin(p.y * 0.004) - 60.0) - 10.0 * ss(-50.0, -700.0, p.y);
  c += vec3(0.5, 0.5, 0.6) * 0.25 * ss(4.0, 0.0, rv) * ss(-0.0, -60.0, p.y - 0.0) * ss(-800.0, -100.0, p.y);
  return c;
}
vec3 shade(vec2 p) {
  float flare = ss(WS[4] - 0.1, WS[4] + 0.4, L) * (1.0 - ss(WS[6] - 0.05, WS[6] + 0.05, L));
  float pop = L - WS[6] - 0.05;
  vec3 col = valley(p);
  vec2 bc = vec2(-30.0 + 40.0 * sin(L * 0.6), 470.0 + 30.0 * sin(L * 0.9));
  float R = 230.0 + 15.0 * sin(L * 1.3) + 25.0 * flare;
  vec2 v = (p - bc) / R;
  float r = length(v);
  if (pop < 0.0) {
    // the bubble: thin-film colour from thickness swirls, rim brighter, the valley mirrored inside, two window highlights
    float z = sqrt(max(1.0 - r * r, 0.0));
    float thick = 0.5 + 0.5 * vfbm(v * 2.0 + vec2(T * 0.2, -T * 0.15) + 3.0 * vec2(sin(L * 0.7), cos(L * 0.5)) * 0.2, 4) + 0.6 * (1.0 - z) + 0.3 * v.y;
    vec3 film = 0.5 + 0.5 * cos(6.2832 * (thick * (2.2 + 1.5 * flare) + vec3(0.0, 0.33, 0.67)));
    float fres = 0.04 + 0.96 * pow(1.0 - z, 4.0);
    vec3 refl = valley(bc - v * R * 1.8 * vec2(1.0, -1.0) * 0.6 + vec2(0.0, 200.0));
    float a = clamp(fres * 0.9 + 0.08, 0.0, 1.0) * ss(1.0, 0.985, r);
    col = mix(col, col * 0.9 + film * refl * 1.6 + film * 0.06 * (1.0 + 2.0 * flare), a);
    col += vec3(1.0, 0.95, 0.9) * (exp(-length(v - vec2(-0.42, 0.45)) * 14.0) * 1.2 + exp(-length(v - vec2(0.35, -0.4)) * 25.0) * 0.4) * ss(1.0, 0.98, r);
  } else {
    // the burst: the film flies off as a fine spray of droplets, fading
    for (int i = 0; i < 60; i++) {
      float fi = float(i);
      float ang = fi * 2.3999 + hash11(fi) * 0.4;
      float rr = 1.0 + pop * (2.0 + 2.5 * hash11(fi * 3.0));
      vec2 dp = bc + vec2(cos(ang), sin(ang)) * rr * R + vec2(0.0, -400.0 * pop * pop);
      float d = length(p - dp);
      col += vec3(0.8, 0.85, 1.0) * exp(-d * d / 6.0) * exp(-pop * 2.5) * 0.9;
    }
    col += vec3(0.6, 0.7, 0.9) * 0.3 * exp(-pop * 10.0) * ss(1.3, 0.9, r) * ss(0.6, 1.0, r);
  }
  col *= 0.95;
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 7 — الذي خلقك فسواك فعدلك (أي جعلك سوياً مستقيماً معتدل القامة منتصبها، في أحسن الهيئات والأشكال). A nautilus shell cut in
// half, in darkness, its pearl lit by a soft raking light. At «خلقك» its chambers are laid down one by one along the
// spiral; at «فسواك» each wall settles into true proportion; at «فعدلك» the shell turns upright and the light runs over it.
P.s7 = { note: 'cinematic (new style): a halved nautilus; chambers form along the spiral, then it turns upright in the light', glsl: CINE_HEAD + /* glsl */ `
const float BB = 0.17703;   // growth per radian: r = a e^{b θ}, one turn ×3.03
vec3 shade(vec2 p) {
  float build = ease_(ss(WS[1] - 0.1, WS[2] + 0.1, L));
  float settle = ease_(ss(WS[2] - 0.05, WS[3], L));
  float upright = ease_(ss(WS[3] - 0.1, D, L));
  vec2 c0 = vec2(0.0, 380.0);
  vec2 q = rot2(mix(-0.7, 0.0, upright)) * (p - c0) / (1.0 + 0.04 * L);
  float r = length(q), th = atan(q.y, q.x);
  vec3 col = vec3(0.012, 0.011, 0.012) + vec3(0.04, 0.035, 0.03) * exp(-length(p - c0) / 700.0);
  // which whorl: the outer wall radius at this angle
  float a = 12.0;
  float n = floor((log(max(r, 1.0) / a) / BB - th) / 6.2832);
  float th1 = th + 6.2832 * n, th2 = th1 + 6.2832;
  float r1 = a * exp(BB * th1), r2 = a * exp(BB * th2);
  float u = (r - r1) / max(r2 - r1, 1e-3);           // 0 at the inner whorl's wall, 1 at the outer
  float thTot = th2;                                    // angle along the spiral of the outer wall
  float thMax = mix(2.0, 6.2832 * 3.3, build);          // how far the shell has grown
  if (r < 360.0 && thTot < thMax + 0.3 && r2 > 0.0) {
    // the septa: chamber walls every 0.42 rad of growth, curved back toward the centre
    float sAng = (thTot - 0.25 * u * mix(1.6, 1.0, settle)) / 0.42;
    float sf = abs(fract(sAng) - 0.5) * 0.42 * r;
    float septum = ss(3.0, 1.0, sf) * step(thTot, thMax - 0.42);
    float wall = ss(0.06, 0.0, u) + ss(0.94, 1.0, u);
    float inside = 1.0 - max(septum, wall);
    // nacre: a pearl sheen shifting with angle and the light
    float lA = mix(-1.2, 1.8, upright) + 0.3 * sin(L);
    float sheen = 0.5 + 0.5 * cos(th * 2.0 - lA + u * 2.0);
    vec3 pearl = mix(vec3(0.75, 0.7, 0.62), vec3(0.95, 0.9, 0.85), sheen);
    pearl += (0.5 + 0.5 * cos(6.2832 * (u * 1.5 + th * 0.3 + vec3(0.0, 0.33, 0.67)))) * 0.12 * sheen;
    vec3 chamber = mix(vec3(0.04, 0.035, 0.03), vec3(0.22, 0.18, 0.14), ss(0.0, 1.0, u)) * (0.4 + 0.6 * sheen);
    vec3 cc = mix(pearl * (0.6 + 0.6 * sheen), chamber, inside);
    // the outermost whorl's outside: warm striped shell, only the last turn
    float outerTurn = step(thMax - 6.2832, thTot);
    float grown = ss(thMax + 0.3, thMax, thTot);
    cc *= 0.35 + 0.65 * ss(-1.0, 1.0, cos(th - lA));
    col = mix(col, cc, grown * ss(361.0, 358.0, r));
    // the open mouth at the growing edge glows faintly while it is being built
    col += vec3(1.0, 0.8, 0.6) * 0.3 * exp(-abs(thTot - thMax) * 4.0) * (1.0 - settle) * build * ss(0.0, 0.3, u);
  }
  col *= 0.9;
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 8 — في أي صورة ما شاء ركبك (قال مجاهد: في أي شبه أب أو أم أو خال أو عم … يخلقه على شكل حسن مستقيم معتدل تام). Macro: the
// fine ridges of a fingertip's print, pressed in light on dark glass, raking warm light across them. With «صورة», «شاء» and
// «ركبك» the pattern changes: an arch, a loop, a whorl; every one a form of its own, assembled as He willed.
P.s8 = { note: 'cinematic (new style): macro of fingerprint ridges in raking light; it becomes an arch, a loop, a whorl on the words', glsl: CINE_HEAD + /* glsl */ `
float phaseOf(vec2 q, int k) {
  if (k == 0) { return q.y * 1.0 + 0.35 * q.y * 0.0 + 60.0 * exp(-q.x * q.x / 30000.0) * ss(-260.0, 120.0, q.y) * 0.0 + 0.0015 * q.x * q.x * ss(200.0, -200.0, q.y) * 0.0 + 70.0 * exp(-q.x * q.x / 40000.0); }
  if (k == 1) { vec2 c = q - vec2(-40.0, 30.0); return length(c * vec2(1.0, 1.5)) + 0.4 * c.x + 50.0 * ss(-50.0, 150.0, -c.x) * ss(60.0, -60.0, c.y); }
  vec2 c = q - vec2(10.0, 20.0); return length(c * vec2(1.0, 1.25)) + 6.0 * atan(c.y, c.x) / 6.2832 * 14.0;
}
vec3 shade(vec2 p) {
  float m1 = ss(WS[2] - 0.15, WS[2] + 0.35, L), m2 = ss(WS[4] - 0.15, WS[4] + 0.35, L), m3 = ss(WS[5] - 0.15, WS[5] + 0.35, L);
  vec2 q = (p - vec2(0.0, 380.0)) / (1.05 - 0.02 * L);
  q += 6.0 * vec2(vfbm(q * 0.01, 3), vfbm(q * 0.01 + 4.0, 3));
  float ph0 = q.y * 0.6 + 70.0 * exp(-q.x * q.x / 40000.0) * 0.0 + 80.0 * exp(-q.x * q.x / 60000.0);
  float ph = mix(ph0, phaseOf(q, 0), 0.0);
  ph = mix(q.y + 90.0 * exp(-q.x * q.x / 50000.0), phaseOf(q, 1), m2 * (1.0 - m3));
  ph = mix(ph, phaseOf(q, 2), m3);
  ph = mix(q.y * 0.9 + 0.001 * q.x * q.x, ph, m1);
  float per = 13.0;
  float ridge = 0.5 + 0.5 * cos(ph / per * 6.2832);
  // breaks and pores in the ridges, as in a real print
  float br = ss(0.25, 0.35, vfbm(q * 0.05, 3));
  ridge *= 0.75 + 0.25 * br;
  ridge *= 1.0 - 0.6 * ss(0.92, 0.97, vn(q * 0.12));
  // the print's outline: an oval fading at its edges
  float ov = length((p - vec2(0.0, 380.0)) / vec2(360.0, 470.0));
  float pm = ss(1.0, 0.75, ov + 0.06 * (vfbm(p * 0.01, 3) - 0.5));
  // raking light: shade the ridge relief by its slope toward the light
  float dr = cos((ph + 1.5) / per * 6.2832) - cos((ph - 1.5) / per * 6.2832);
  float lit = 0.5 + 0.5 * dr;
  vec3 ink = vec3(1.0, 0.72, 0.42) * (0.15 + 0.85 * lit) * ridge;
  vec3 col = vec3(0.01, 0.012, 0.015);
  col += ink * pm * 0.55;
  col += vec3(1.0, 0.75, 0.45) * 0.06 * exp(-length(p - vec2(-500.0, 900.0)) / 700.0);
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 7 (rebuilt on the user's request) — الذي خلقك فسواك فعدلك. A drop (نطفة) falls into the dark and divides into cells at
// «خلقك»; at «فسواك» a skeleton is raised like a building on a construction grid, bone by bone from the feet up; at «فعدلك»
// a smooth, faceless sculpted body closes over it and stands upright, a plumb line and level lines showing it in balance.
P.s7 = { note: 'cinematic (new style): a drop divides into cells, a skeleton is built up on a grid like a building, a faceless body closes over it, upright and balanced', glsl: CINE_HEAD + /* glsl */ `
float capR(vec2 p, vec2 a, vec2 b, float ra, float rb) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - mix(ra, rb, h); }
float ell(vec2 p, vec2 c, vec2 r) { return (length((p - c) / r) - 1.0) * min(r.x, r.y); }
float bodyD(vec2 p) {
  vec2 q = vec2(abs(p.x), p.y);
  float d = ell(p, vec2(0.0, 702.0), vec2(30.0, 39.0));
  d = smin(d, capR(p, vec2(0.0, 640.0), vec2(0.0, 672.0), 14.0, 12.0), 8.0);
  float t = ell(p, vec2(0.0, 566.0), vec2(66.0, 66.0));
  t = smin(t, ell(p, vec2(0.0, 482.0), vec2(56.0, 62.0)), 18.0);
  t = smin(t, ell(p, vec2(0.0, 432.0), vec2(66.0, 44.0)), 16.0);
  t = smin(t, capR(q, vec2(0.0, 616.0), vec2(78.0, 610.0), 22.0, 19.0), 14.0);
  d = smin(d, t, 10.0);
  float lg = capR(q, vec2(34.0, 425.0), vec2(38.0, 265.0), 30.0, 19.0);
  lg = smin(lg, capR(q, vec2(38.0, 265.0), vec2(40.0, 122.0), 19.0, 11.0), 6.0);
  lg = smin(lg, ell(q, vec2(43.0, 106.0), vec2(16.0, 10.0)), 6.0);
  d = smin(d, lg, 10.0);
  float ar = capR(q, vec2(84.0, 606.0), vec2(97.0, 472.0), 17.0, 12.0);
  ar = smin(ar, capR(q, vec2(97.0, 472.0), vec2(105.0, 350.0), 12.0, 9.0), 5.0);
  ar = smin(ar, ell(q, vec2(107.0, 324.0), vec2(10.0, 24.0)), 5.0);
  return smin(d, ar, 5.0);
}
float BONE, BEDGE;
void bone(float d, float e) { BONE = max(BONE, e * ss(1.2, -1.2, d)); BEDGE = max(BEDGE, e * ss(1.5, 0.0, abs(d + 1.8)) ); }
float el(float P, float a) { return ease_(ss(a, a + 0.12, P)); }
void skeleton(vec2 p, float P) {
  BONE = 0.0; BEDGE = 0.0;
  float e; vec2 q;
  e = el(P, 0.0);  q = vec2(abs(p.x), p.y - (1.0 - e) * 50.0);
  bone(min(capR(q, vec2(40.0, 262.0), vec2(41.0, 122.0), 7.0, 5.5), min(length(q - vec2(40.0, 262.0)) - 10.0, length(q - vec2(41.0, 120.0)) - 8.0)), e);
  bone(ell(q, vec2(44.0, 106.0), vec2(14.0, 6.0)), e);
  e = el(P, 0.08); q = vec2(abs(p.x), p.y - (1.0 - e) * 50.0);
  bone(min(capR(q, vec2(33.0, 418.0), vec2(39.0, 274.0), 7.5, 6.5), min(length(q - vec2(27.0, 422.0)) - 10.0, length(q - vec2(39.0, 270.0)) - 11.0)), e);
  e = el(P, 0.18); q = vec2(abs(p.x), p.y - (1.0 - e) * 50.0);
  bone(max(abs(ell(q, vec2(0.0, 438.0), vec2(58.0, 34.0))) - 6.0, q.y - 458.0), e);
  bone(ell(q, vec2(0.0, 432.0), vec2(13.0, 22.0)), e);
  for (int i = 0; i < 18; i++) {
    float fi = float(i);
    e = el(P, 0.26 + fi * 0.014); q = vec2(abs(p.x), p.y - (1.0 - e) * 40.0);
    float w = 10.0 - 3.0 * ss(12.0, 17.0, fi);
    bone(sdBox(q - vec2(0.0, 458.0 + fi * 11.5), vec2(w, 4.0)) - 1.2, e);
  }
  for (int k = 0; k < 10; k++) {
    float fk = float(k);
    e = el(P, 0.5 + fk * 0.018); q = vec2(abs(p.x), p.y - (1.0 - e) * 40.0);
    float yk = 612.0 - 12.5 * fk, wk = 38.0 + 15.0 * sin(3.1416 * (fk + 1.5) / 12.0);
    float f = yk - 34.0 * (q.x / wk) * (q.x / wk), fp = -68.0 * q.x / (wk * wk);
    float dd = abs(q.y - f) / sqrt(1.0 + fp * fp) - 3.2;
    bone(max(dd, max(q.x - wk, 8.0 - q.x)), e);
  }
  e = el(P, 0.62); q = vec2(abs(p.x), p.y - (1.0 - e) * 40.0);
  bone(capR(p - vec2(0.0, (1.0 - e) * 40.0), vec2(0.0, 612.0), vec2(0.0, 522.0), 5.0, 3.5), e);
  bone(capR(q, vec2(8.0, 630.0), vec2(76.0, 620.0), 3.8, 3.5), e);
  e = el(P, 0.7); q = vec2(abs(p.x), p.y - (1.0 - e) * 50.0);
  bone(min(capR(q, vec2(86.0, 604.0), vec2(97.0, 478.0), 6.0, 5.0), min(length(q - vec2(85.0, 607.0)) - 10.0, length(q - vec2(97.0, 474.0)) - 8.0)), e);
  e = el(P, 0.77); q = vec2(abs(p.x), p.y - (1.0 - e) * 50.0);
  bone(min(capR(q, vec2(95.0, 468.0), vec2(102.0, 352.0), 3.6, 3.4), capR(q, vec2(101.0, 468.0), vec2(110.0, 352.0), 3.2, 3.0)), e);
  bone(ell(q, vec2(107.0, 328.0), vec2(8.0, 18.0)), e);
  e = el(P, 0.86); q = vec2(abs(p.x), p.y - (1.0 - e) * 60.0);
  bone(min(ell(q, vec2(0.0, 708.0), vec2(29.0, 34.0)), ell(q, vec2(0.0, 680.0), vec2(20.0, 14.0))), e);
  bone(capR(q, vec2(0.0, 650.0), vec2(0.0, 666.0), 5.0, 5.0), e);
}

float VES_A, VES_V;
void vessel(vec2 q, vec2 a, vec2 b, float t0, float t1, float Pv, float r) {
  float k = ss(t0, t1, Pv);
  if (k <= 0.0) return;
  vec2 e = mix(a, b, k);
  VES_A = max(VES_A, ss(0.8, -0.8, capR(q, a, e, r * 0.7, r * 0.6)));
  VES_V = max(VES_V, ss(0.8, -0.8, capR(q - vec2(4.0, 2.0), a, e, r * 0.65, r * 0.55)));
}
void vessels(vec2 p, float Pv) {
  VES_A = 0.0; VES_V = 0.0;
  vec2 q = vec2(abs(p.x), p.y);
  // from the heart: the arch up, the carotids to the head; down the trunk, the iliacs into the legs; out along the arms
  vessel(p, vec2(8.0, 552.0), vec2(4.0, 612.0), 0.0, 0.12, Pv, 2.8);
  vessel(q, vec2(4.0, 612.0), vec2(12.0, 655.0), 0.1, 0.25, Pv, 2.2);
  vessel(q, vec2(12.0, 655.0), vec2(16.0, 700.0), 0.22, 0.38, Pv, 1.9);
  vessel(p, vec2(4.0, 548.0), vec2(2.0, 448.0), 0.08, 0.3, Pv, 2.8);
  vessel(q, vec2(2.0, 448.0), vec2(26.0, 412.0), 0.28, 0.4, Pv, 2.3);
  vessel(q, vec2(26.0, 412.0), vec2(37.0, 270.0), 0.38, 0.62, Pv, 2.2);
  vessel(q, vec2(37.0, 270.0), vec2(41.0, 120.0), 0.6, 0.85, Pv, 1.9);
  vessel(q, vec2(6.0, 612.0), vec2(76.0, 610.0), 0.12, 0.32, Pv, 2.2);
  vessel(q, vec2(76.0, 610.0), vec2(95.0, 478.0), 0.3, 0.55, Pv, 2.0);
  vessel(q, vec2(95.0, 478.0), vec2(105.0, 340.0), 0.52, 0.78, Pv, 1.8);
  // fine branches
  for (int i = 0; i < 8; i++) {
    float fi = float(i); float y = 300.0 + 50.0 * fi;
    vec2 a = vec2(i < 4 ? 39.0 : 2.0, y), b = a + vec2(i < 4 ? -14.0 : 34.0, -26.0 + 6.0 * hash11(fi));
    if (i >= 4) a = vec2(2.0, 440.0 + 35.0 * (fi - 4.0)), b = a + vec2(30.0 + 8.0 * hash11(fi), 10.0);
    vessel(q, a, b, 0.55 + 0.04 * fi, 0.75 + 0.04 * fi, Pv, 1.1);
  }
}
vec4 organs(vec2 p, float Po) {
  vec3 c = vec3(0.0); float a = 0.0, e, d, sc;
  vec2 q = vec2(abs(p.x), p.y);
  float tex = vfbm(p * 0.09, 3);
  // brain in the skull
  e = ease_(ss(0.0, 0.18, Po)); sc = mix(0.6, 1.0, e);
  d = ell((p - vec2(0.0, 712.0)) / sc + vec2(0.0, 712.0), vec2(0.0, 712.0), vec2(24.0, 25.0));
  if (d < 0.0 && e > 0.0) { float g = 0.5 + 0.5 * sin(vfbm(p * 0.12, 3) * 18.0); c = vec3(0.68, 0.44, 0.42) * (0.45 + 0.55 * g); a = e; }
  // lungs
  e = ease_(ss(0.15, 0.4, Po)); sc = mix(0.6, 1.0, e);
  d = ell((q - vec2(27.0, 572.0)) / sc + vec2(27.0, 572.0), vec2(27.0, 572.0), vec2(22.0, 40.0));
  if (d < 0.0 && e > 0.0) { c = vec3(0.55, 0.19, 0.2) * (0.55 + 0.6 * tex) * (0.75 + 0.35 * ss(20.0, -10.0, q.x - 27.0)); a = e; }
  // heart, beating
  e = ease_(ss(0.08, 0.28, Po)); float beat = 1.0 + 0.06 * pow(max(sin(L * 7.5), 0.0), 6.0);
  vec2 h = (p - vec2(9.0, 552.0)) / (mix(0.6, 1.0, e) * beat); h = rot2(0.35) * h;
  d = min(length(h / vec2(15.0, 19.0) + vec2(0.0, 0.1)) - 1.0, length((h - vec2(-6.0, 10.0)) / vec2(10.0, 9.0)) - 1.0);
  if (d < 0.0 && e > 0.0) { c = vec3(0.65, 0.08, 0.07) * (0.7 + 0.4 * tex); a = e; }
  // liver (the person's right), stomach (left)
  e = ease_(ss(0.32, 0.52, Po)); sc = mix(0.6, 1.0, e);
  d = ell((p - vec2(-18.0, 516.0)) / sc + vec2(-18.0, 516.0), vec2(-18.0, 516.0), vec2(34.0, 15.0));
  if (d < 0.0 && e > 0.0) { c = vec3(0.45, 0.13, 0.1) * (0.7 + 0.4 * tex); a = e; }
  e = ease_(ss(0.42, 0.62, Po)); sc = mix(0.6, 1.0, e);
  d = ell((p - vec2(24.0, 506.0)) / sc + vec2(24.0, 506.0), vec2(24.0, 506.0), vec2(17.0, 13.0));
  if (d < 0.0 && e > 0.0) { c = vec3(0.6, 0.33, 0.28) * (0.7 + 0.4 * tex); a = e; }
  // intestines: a coiled tube filling the belly
  e = ease_(ss(0.55, 0.8, Po)); sc = mix(0.6, 1.0, e);
  vec2 iq = (p - vec2(0.0, 465.0)) / sc;
  d = length(iq / vec2(40.0, 27.0)) - 1.0;
  if (d < 0.0 && e > 0.0) {
    float coil = sin(iq.x * 0.32 + 3.0 * sin(iq.y * 0.21)) * sin(iq.y * 0.35 + 2.0 * sin(iq.x * 0.18));
    c = vec3(0.66, 0.38, 0.32) * (0.35 + 0.65 * ss(-0.6, 0.6, coil)); a = e;
  }
  // kidneys behind, glimpsed
  e = ease_(ss(0.7, 0.9, Po));
  d = ell(q, vec2(34.0, 492.0), vec2(8.0, 13.0));
  if (d < 0.0 && e > 0.0 && a < 0.01) { c = vec3(0.5, 0.15, 0.12); a = e; }
  return vec4(c, a);
}
vec3 shade(vec2 pIn) {
  vec2 p = (pIn - vec2(0.0, 40.0)) / 0.9 + vec2(0.0, 100.0);
  float C = ss(WS[1] - 0.12, WS[2] - 0.15, L);
  float P = ss(WS[2] - 0.25, WS[3] - 0.43, L);
  float Po = ss(WS[3] - 0.63, WS[3] + 0.07, L);
  float Pv = ss(WS[3] - 0.13, WS[3] + 0.47, L);
  float F = ease_(ss(WS[3] + 0.37, WS[3] + 1.0, L));
  vec3 col = vec3(0.012, 0.012, 0.014) + vec3(0.07, 0.06, 0.05) * exp(-length((p - vec2(-200.0, 700.0)) / vec2(700.0, 900.0)));
  col += vec3(0.03, 0.028, 0.025) * ss(100.0, 60.0, p.y) * ss(-300.0, 60.0, p.y);
  // the construction grid: head-unit levels and a plumb line, like a builder's drawing
  float grid = 0.0;
  for (int k = 0; k <= 8; k++) { float y = 102.0 + 80.0 * float(k); grid = max(grid, ss(1.2, 0.0, abs(p.y - y)) * ss(170.0, 150.0, abs(p.x)) * (0.5 + 0.5 * step(0.5, fract(p.x / 12.0)))); }
  float plumb = ss(1.2, 0.0, abs(p.x)) * ss(80.0, 100.0, p.y) * ss(800.0, 760.0, p.y);
  float scaf = ss(0.0, 0.15, P) * (1.0 - 0.7 * F);
  col += vec3(0.9, 0.65, 0.3) * (grid * 0.18 + plumb * 0.3) * scaf;
  // the drop, falling into the dark
  vec2 cc = vec2(0.0, 472.0);
  float fall = ss(0.0, max(WS[1] - 0.05, 0.2), L);
  if (C < 0.01) {
    vec2 dp = vec2(0.0, mix(960.0, cc.y, fall * fall));
    vec2 v = (p - dp) / vec2(13.0, 13.0 + 10.0 * (1.0 - fall));
    float r = length(v);
    float z = sqrt(max(1.0 - r * r, 0.0));
    col = mix(col, vec3(0.55, 0.6, 0.65) * (0.3 + 0.7 * z) + vec3(1.0) * exp(-length(v - vec2(-0.35, 0.4)) * 8.0), ss(1.0, 0.9, r));
  }
  // cells dividing: 1, 2, 4 ... 32, a pearly cluster
  float cellA = ss(0.0, 0.02, C) * (1.0 - ss(0.2, 0.55, P));
  if (cellA > 0.0) {
    float n = exp2(floor(min(C * 5.99, 5.0)));
    float sub = fract(C * 5.99);
    float Rc = 15.0 + 12.0 * C;
    float rc = Rc / sqrt(n) * 1.08 * (0.9 + 0.1 * ss(0.0, 0.3, sub));
    vec3 acc = vec3(0.0); float aa = 0.0;
    for (int i = 0; i < 32; i++) {
      float fi = float(i); if (fi >= n) break;
      float rr = n < 1.5 ? 0.0 : Rc * sqrt((fi + 0.5) / n) * 0.82;
      vec2 c = cc + rr * vec2(cos(fi * 2.39996 + C), sin(fi * 2.39996 + C));
      vec2 v = (p - c) / rc; float r = length(v);
      if (r < 1.0) {
        float z = sqrt(1.0 - r * r);
        vec3 cl = vec3(0.75, 0.66, 0.6) * (0.25 + 0.75 * max(dot(normalize(vec3(v, z)), normalize(vec3(-0.5, 0.6, 0.6))), 0.0)) + vec3(0.9, 0.7, 0.5) * 0.25 * pow(1.0 - z, 2.0);
        float a = ss(1.0, 0.92, r);
        acc = acc + cl * a * (1.0 - aa); aa = aa + a * (1.0 - aa);
      }
    }
    col = mix(col, acc / max(aa, 1e-3), aa * cellA);
    col += vec3(1.0, 0.8, 0.55) * 0.12 * exp(-length(p - cc) / 50.0) * cellA;
  }
  // the skeleton raised bone by bone
  skeleton(p, P);
  vec3 boneC = vec3(0.82, 0.76, 0.64) * (0.55 + 0.25 * vfbm(p * 0.05, 2)) * (0.75 + 0.25 * ss(-200.0, 200.0, -p.x + p.y * 0.3 - 450.0 * 0.3));
  col = mix(col, boneC * 0.85, BONE * (1.0 - F));
  col += vec3(1.0, 0.75, 0.4) * 0.15 * BEDGE * (1.0 - BONE) * (1.0 - F);
  // the organs pressed into place one after another, like clay, the ribs still over the lungs
  vec4 og = organs(p, Po);
  col = mix(col, og.rgb, og.a * 0.92 * (1.0 - F));
  col = mix(col, boneC * 0.85, BONE * 0.22 * og.a * (1.0 - F));
  col += vec3(1.0, 0.6, 0.4) * 0.12 * og.a * (1.0 - ss(0.0, 0.25, fract(Po * 6.0))) * (1.0 - F) * (1.0 - step(1.0, Po));
  // the vessels branching out from the heart
  vessels(p, Pv);
  float pulse = 0.5 + 0.5 * sin(length(p - vec2(8.0, 552.0)) * 0.05 - L * 9.0);
  col = mix(col, vec3(0.5, 0.05, 0.04) * (0.8 + 0.5 * pulse), VES_A * (1.0 - F));
  col = mix(col, vec3(0.1, 0.14, 0.38) * (0.9 + 0.3 * pulse), VES_V * (1.0 - VES_A) * (1.0 - F));
  col += vec3(1.0, 0.3, 0.2) * 0.05 * VES_A * pulse * (1.0 - F);
  // the body closing over it: faceless, smooth, sculpted like warm stone, upright
  float d = bodyD(p);
  if (F > 0.0 && d < 2.0) {
    vec2 e = vec2(1.5, 0.0);
    float hx = exp(-max(-bodyD(p - e.xy), 0.0) / 11.0) - exp(-max(-bodyD(p + e.xy), 0.0) / 11.0);
    float hy = exp(-max(-bodyD(p - e.yx), 0.0) / 11.0) - exp(-max(-bodyD(p + e.yx), 0.0) / 11.0);
    vec3 n = normalize(vec3(-hx, -hy, 0.2));
    vec3 Ld = normalize(vec3(-0.55, 0.5, 0.65));
    float dif = max(dot(n, Ld), 0.0);
    float rim = pow(1.0 - n.z, 3.0) * ss(-0.2, 0.6, n.x * 0.6 + n.y * 0.4 + 0.3);
    vec3 skin = vec3(0.6, 0.52, 0.45) * (0.12 + 0.85 * dif) + vec3(1.0, 0.82, 0.6) * 0.35 * rim;
    skin *= 0.92 + 0.08 * vfbm(p * 0.03, 3);
    float reveal = ss(0.0, 1.0, F * 1.4 - (p.y - 100.0) / 700.0 * 0.4);
    col = mix(col, skin, ss(1.5, -1.5, d) * reveal);
  }
  // balance: the plumb line and level lines at shoulders and hips glow as it stands true
  float lv = max(ss(1.4, 0.0, abs(p.y - 616.0)), ss(1.4, 0.0, abs(p.y - 432.0))) * ss(150.0, 120.0, abs(p.x));
  float glowB = F * (1.0 - 0.6 * ss(WS[3] + 0.8, D, L));
  col += vec3(1.0, 0.75, 0.35) * (lv * 0.5 + plumb * 0.6) * glowB * ss(0.0, 1.0, 1.0 - ss(-1.0, 1.0, bodyD(p)) * 0.6);
  col += vec3(0.9, 0.7, 0.45) * 0.04 * exp(-abs(p.y - 96.0) / 6.0) * ss(160.0, 0.0, abs(p.x)) * max(P, F);
  col *= mix(1.0, 0.5, ss(80.0, -350.0, pIn.y) * ss(-750.0, -300.0, pIn.y));
  return col;
}` };

// 8 (rebuilt on the user's request, following on from 7) — في أي صورة ما شاء ركبك (قال مجاهد: في أي شبه أب أو أم أو خال أو عم).
// Dusk, a warm haze behind. At «صورة» a double helix rises in the middle; at «ما شاء» four kin stand out of the haze one by
// one, backlit and faceless: a father, a mother, an uncle on each side; at «ركبك» golden threads run from each of them to the
// middle and a new body is assembled there slice by slice, its build a blend of theirs.
P.s8 = { note: 'cinematic (new style): a helix rises; four faceless kin appear backlit; threads run from them and a new body is assembled slice by slice between them', glsl: CINE_HEAD + /* glsl */ `
float capR(vec2 p, vec2 a, vec2 b, float ra, float rb) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - mix(ra, rb, h); }
float ell(vec2 p, vec2 c, vec2 r) { return (length((p - c) / r) - 1.0) * min(r.x, r.y); }
float segD(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
// the faceless body in base units (feet at y 100, crown at ~741); dress = a long modest gown
float baseBody(vec2 p, float dress) {
  vec2 q = vec2(abs(p.x), p.y);
  float d = ell(p, vec2(0.0, 702.0), vec2(30.0, 39.0));
  d = smin(d, capR(p, vec2(0.0, 640.0), vec2(0.0, 672.0), 14.0, 12.0), 8.0);
  float t = ell(p, vec2(0.0, 566.0), vec2(66.0, 66.0));
  t = smin(t, ell(p, vec2(0.0, 482.0), vec2(56.0, 62.0)), 18.0);
  t = smin(t, ell(p, vec2(0.0, 432.0), vec2(66.0, 44.0)), 16.0);
  t = smin(t, capR(q, vec2(0.0, 616.0), vec2(78.0, 610.0), 22.0, 19.0), 14.0);
  d = smin(d, t, 10.0);
  float lg = capR(q, vec2(34.0, 425.0), vec2(38.0, 265.0), 30.0, 19.0);
  lg = smin(lg, capR(q, vec2(38.0, 265.0), vec2(40.0, 122.0), 19.0, 11.0), 6.0);
  lg = smin(lg, ell(q, vec2(43.0, 106.0), vec2(16.0, 10.0)), 6.0);
  d = smin(d, lg, 10.0);
  float ar = capR(q, vec2(84.0, 606.0), vec2(97.0, 472.0), 17.0, 12.0);
  ar = smin(ar, capR(q, vec2(97.0, 472.0), vec2(105.0, 350.0), 12.0, 9.0), 5.0);
  ar = smin(ar, ell(q, vec2(107.0, 324.0), vec2(10.0, 24.0)), 5.0);
  d = smin(d, ar, 5.0);
  if (dress > 0.5) {
    // a gown falling from the shoulders to the ground, and a head covering
    float g = max(abs(q.x) - mix(70.0, 118.0, ss(620.0, 110.0, p.y)), max(p.y - 625.0, 102.0 - p.y)) ;
    d = smin(d, g - 4.0, 12.0);
    d = smin(d, ell(p, vec2(0.0, 690.0), vec2(42.0, 58.0)), 14.0);
  }
  return d;
}
const float GY = 150.0;
float kin(vec2 p, float cx, float s, float w, float dress) {
  vec2 lp = vec2((p.x - cx) / (s * w), (p.y - GY) / s + 100.0);
  return baseBody(lp, dress) * s * min(w, 1.0);
}
vec3 shade(vec2 p) {
  float HX = ss(WS[1] - 0.2, WS[2] + 0.5, L);
  float K0 = ss(WS[2] + 0.05, WS[2] + 0.5, L), K1 = ss(WS[2] + 0.4, WS[3] + 0.2, L), K2 = ss(WS[3] - 0.1, WS[3] + 0.35, L), K3 = ss(WS[4] - 0.1, WS[4] + 0.35, L);
  float TH = ss(WS[4] + 0.3, WS[5], L) * (1.0 - 0.6 * ss(D - 0.5, D, L));
  float PC = ss(WS[5] - 0.2, D - 0.6, L);
  // dusk haze, a low warm light behind the figures
  vec3 col = mix(vec3(0.5, 0.3, 0.18), vec3(0.08, 0.07, 0.1), ss(GY, 900.0, p.y));
  col += vec3(1.0, 0.62, 0.3) * 0.55 * exp(-length((p - vec2(0.0, GY + 40.0)) / vec2(520.0, 230.0)));
  col *= 0.85 + 0.15 * vfbm(p * 0.004 + vec2(L * 0.05, 0.0), 3);
  vec3 ground = vec3(0.07, 0.05, 0.04) * (0.7 + 0.3 * vfbm(p * vec2(0.01, 0.04), 3));
  col = mix(col, ground + vec3(0.25, 0.14, 0.07) * exp(-(GY - p.y) / 40.0), ss(GY + 1.0, GY - 1.0, p.y));
  // dust in the light
  vec2 dg = floor(p / 9.0);
  float dm = step(0.996, hash12(dg)) * ss(0.0, 1.0, sin(L * 1.3 + hash12(dg + 3.0) * 6.28) * 0.5 + 0.5);
  col += vec3(1.0, 0.75, 0.45) * dm * 0.35 * exp(-length(p - vec2(0.0, 300.0)) / 500.0);
  // the helix rising in the middle
  float hTop = GY + 620.0 * HX;
  float hA = HX * (1.0 - ss(0.0, 0.5, PC));
  if (p.y > GY + 20.0 && p.y < hTop) {
    float ph = p.y * 0.028 + L * 1.6;
    float x1 = 46.0 * sin(ph), x2 = -46.0 * sin(ph);
    float sl = 46.0 * 0.028 * abs(cos(ph));
    float d1 = abs(p.x - x1) / sqrt(1.0 + sl * sl), d2 = abs(p.x - x2) / sqrt(1.0 + sl * sl);
    float front1 = 0.55 + 0.45 * cos(ph), front2 = 0.55 - 0.45 * cos(ph);
    float rung = ss(2.0, 0.0, abs(fract(p.y / 17.0) - 0.5) * 17.0 - 0.0) * step(abs(p.x), abs(x1)) * 0.5;
    float top = ss(hTop, hTop - 60.0, p.y);
    vec3 hc = vec3(1.0, 0.78, 0.45) * ss(3.0, 0.0, d1) * front1 + vec3(0.6, 0.8, 1.0) * ss(3.0, 0.0, d2) * front2 + vec3(0.9, 0.85, 0.75) * rung;
    col += hc * 0.9 * hA * top;
  }
  // the kin: father, mother, and an uncle on each side
  float Ks[4]; Ks[0] = K0; Ks[1] = K1; Ks[2] = K2; Ks[3] = K3;
  float cxs[4]; cxs[0] = -170.0; cxs[1] = 170.0; cxs[2] = -360.0; cxs[3] = 360.0;
  float scs[4]; scs[0] = 0.62; scs[1] = 0.56; scs[2] = 0.6; scs[3] = 0.585;
  float ws[4]; ws[0] = 1.12; ws[1] = 0.95; ws[2] = 0.98; ws[3] = 1.06;
  for (int i = 0; i < 4; i++) {
    float d = kin(p, cxs[i], scs[i], ws[i], i == 1 ? 1.0 : 0.0);
    float a = Ks[i];
    if (a > 0.0 && d < 8.0) {
      float inside = ss(1.2, -1.2, d);
      float rim = exp(min(d, 0.0) / 1.6) * inside;
      vec3 fc = vec3(0.035, 0.03, 0.03) + vec3(1.0, 0.65, 0.35) * 0.9 * rim * ss(GY - 10.0, GY + 300.0, p.y + 200.0);
      col = mix(col, fc, inside * a);
      col += vec3(1.0, 0.6, 0.3) * 0.18 * exp(-max(d, 0.0) / 6.0) * (1.0 - inside) * a;
    }
  }
  // golden threads from each of them to the middle, beads of light running along them
  if (TH > 0.0) {
    float best = 1e3; float bead = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 a = vec2(cxs[i], GY + (552.0 - 100.0) * scs[i]);
      vec2 b = vec2(0.0, GY + 240.0);
      vec2 c = (a + b) * 0.5 + vec2(0.0, 140.0 + 40.0 * float(i));
      vec2 prev = a;
      for (int j = 1; j <= 16; j++) {
        float u = float(j) / 16.0;
        if (u > TH * 1.05) break;
        vec2 pt = mix(mix(a, c, u), mix(c, b, u), u);
        best = min(best, segD(p, prev, pt));
        prev = pt;
      }
      for (int k = 0; k < 4; k++) {
        float u = fract(L * 0.7 + float(k) * 0.25 + float(i) * 0.13);
        if (u > TH) continue;
        vec2 pt = mix(mix(a, c, u), mix(c, b, u), u);
        bead += exp(-dot(p - pt, p - pt) / 18.0);
      }
    }
    col += vec3(1.0, 0.75, 0.4) * (0.35 * ss(2.0, 0.0, best) + 0.9 * bead) * ss(0.0, 0.2, TH) * (1.0 - 0.7 * ss(0.85, 1.0, PC));
  }
  // the new body assembled in the middle, slice by slice sliding in from alternate sides
  if (PC > 0.0) {
    float s = 0.53, sy = (p.y - GY) / s + 100.0;
    float band = floor(sy / 22.0);
    float e = ease_(ss(band * 0.017, band * 0.017 + 0.22, PC));
    float side = mod(band, 2.0) < 0.5 ? -1.0 : 1.0;
    vec2 pp = p - vec2(side * (1.0 - e) * 45.0, (1.0 - e) * 30.0);
    float d = kin(pp, 0.0, s, 1.03, 0.0);
    float inside = ss(1.2, -1.2, d) * step(0.001, e);
    float rim = exp(min(d, 0.0) / 1.8) * inside;
    float seam = ss(2.0, 0.0, abs(fract(sy / 22.0) - 0.0) * 22.0) * (1.0 - e) + ss(1.5, 0.0, abs(fract(sy / 22.0)) * 22.0) * 0.0;
    vec3 fc = vec3(0.04, 0.035, 0.035) + vec3(1.0, 0.68, 0.38) * rim * 1.0 + vec3(1.0, 0.75, 0.4) * seam * 0.6 * inside;
    col = mix(col, fc, inside * ss(0.0, 0.35, e));
    float dk = kin(p, 0.0, s, 1.03, 0.0);
    col += vec3(1.0, 0.65, 0.35) * 0.18 * exp(-max(dk, 0.0) / 6.0) * ss(-1.0, 1.0, dk) * ss(0.8, 1.0, PC);
  }
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 9 — كلا بل تكذبون بالدين (أي إنما يحملكم على مواجهة الكريم … بالمعاصي، تكذيب في قلوبكم بالمعاد والجزاء والحساب). Inside a dark
// hall, two great doors stand ajar onto the dawn; a beam falls across the floor, dust turning in it. At «تكذبون» the doors swing
// shut on the light; by «بالدين» only a hairline of it is left at the seam, then that goes too.
P.s9 = { note: 'cinematic (new style): two great doors ajar onto dawn swing shut on the beam at تكذبون', glsl: CINE_HEAD + /* glsl */ `
const float DW = 200.0, DY0 = 110.0, ACY = 480.0;
bool inArch(vec2 q) { return (abs(q.x) < DW && q.y > DY0 && q.y < ACY) || (length(q - vec2(0.0, ACY)) < DW && q.y >= ACY); }
vec3 outside(vec2 p) {
  vec3 c = mix(vec3(1.0, 0.72, 0.45), vec3(0.45, 0.55, 0.75), ss(250.0, 900.0, p.y));
  c += vec3(1.0, 0.85, 0.6) * 1.6 * exp(-length(p - vec2(30.0, 230.0)) / 60.0);
  c = mix(c, vec3(0.35, 0.25, 0.18) * 0.8, ss(202.0, 198.0, p.y + 10.0 * sin(p.x * 0.02)));
  return c;
}
vec3 leaf(vec2 dp, float u, float side) {
  float pl = fract((dp.x + DW) / 42.0);
  float grain = vfbm(vec2(dp.x * 0.08, dp.y * 0.006) + side * 7.0, 4);
  vec3 w = vec3(0.16, 0.1, 0.06) * (0.6 + 0.7 * grain) * (0.75 + 0.25 * ss(0.0, 0.08, pl) * ss(1.0, 0.92, pl));
  float strap = 0.0;
  for (int i = 0; i < 3; i++) { float y = 200.0 + 170.0 * float(i); strap = max(strap, ss(16.0, 13.0, abs(dp.y - y))); }
  vec3 iron = vec3(0.05, 0.05, 0.055) * (0.8 + 0.4 * vfbm(dp * 0.05, 2));
  w = mix(w, iron, strap);
  vec2 rv = vec2(fract(dp.x / 42.0) - 0.5, 0.0) * 42.0; float rivet = 0.0;
  for (int i = 0; i < 3; i++) { float y = 200.0 + 170.0 * float(i); rivet = max(rivet, ss(5.0, 3.5, length(vec2(rv.x, dp.y - y)))); }
  w += vec3(0.25, 0.22, 0.2) * rivet * 0.5;
  return w;
}
vec3 shade(vec2 p) {
  float CL = ease_(ss(WS[2] - 0.15, WS[3] + 0.45, L));
  float th = mix(1.15, 0.0, CL) + 0.03 * sin(L * 0.8) * (1.0 - CL);
  float g = DW * (1.0 - cos(th));
  float seam = (1.0 - ss(WS[3] + 0.4, D - 0.2, L));
  // the hall: dark stone around the doorway
  vec2 sb = vec2(p.x / 120.0, p.y / 60.0); sb.x += 0.5 * mod(floor(sb.y), 2.0);
  vec2 sf = fract(sb);
  float joint = ss(0.03, 0.0, min(min(sf.x, 1.0 - sf.x) * 2.0, min(sf.y, 1.0 - sf.y)));
  vec3 col = vec3(0.045, 0.04, 0.038) * (0.7 + 0.5 * vfbm(p * 0.01, 3)) * (1.0 - 0.6 * joint);
  // floor
  if (p.y < DY0) col = vec3(0.04, 0.035, 0.032) * (0.7 + 0.4 * vfbm(vec2(p.x / (1.0 + (DY0 - p.y) / 200.0) * 0.02, 600.0 / (DY0 - p.y + 20.0)), 3));
  // the doorway: dawn outside through the gap, and the two leaves
  if (inArch(p)) {
    if (abs(p.x) < g) col = outside(p);
    float sc = 1.0 + 0.18 * sin(th);
    for (int s = 0; s < 2; s++) {
      float sd = s == 0 ? -1.0 : 1.0;
      float u = (sd * p.x + DW) / max(DW * cos(th), 1.0);
      if (u >= 0.0 && u <= 1.0) {
        float vy = (p.y - 300.0) / mix(1.0, sc, u) + 300.0;
        vec2 dp = vec2(-DW + DW * u, vy);
        if (inArch(vec2(dp.x * 1.0, vy))) {
          vec3 w = leaf(dp, u, sd);
          float lit = 0.18 + 0.9 * exp(-(1.0 - u) * 12.0) * (1.0 - CL * 0.8);
          col = w * lit * 1.4;
          col += vec3(1.0, 0.7, 0.4) * 0.6 * ss(0.985, 1.0, u) * (1.0 - CL);
        }
      }
    }
    // the hairline at the seam once shut
    col += vec3(1.0, 0.78, 0.5) * 1.2 * ss(2.0, 0.0, abs(p.x)) * ss(0.92, 1.0, CL) * seam;
  }
  // the beam across the floor and through the air, with dust
  float fl = DY0 - p.y;
  float beamW = g * (1.0 + max(fl, 0.0) / 160.0) + 4.0;
  float onFloor = step(0.0, fl) * ss(beamW, beamW - 20.0, abs(p.x + fl * 0.25)) * exp(-max(fl, 0.0) / 700.0);
  col += vec3(1.0, 0.72, 0.42) * 0.3 * onFloor * ss(0.0, 30.0, g);
  float air = ss(beamW + 60.0, beamW - 20.0, abs(p.x + max(fl, 0.0) * 0.25)) * ss(DY0 + 520.0, DY0 - 50.0, p.y) * ss(-500.0, DY0, p.y);
  col += vec3(1.0, 0.75, 0.45) * 0.06 * air * ss(0.0, 30.0, g);
  vec2 dg = floor(p / 7.0);
  float mote = step(0.993, hash12(dg)) * (0.5 + 0.5 * sin(L * 2.0 + hash12(dg + 5.0) * 6.28));
  col += vec3(1.0, 0.8, 0.55) * mote * air * 0.5 * ss(0.0, 30.0, g);
  col += vec3(1.0, 0.75, 0.45) * 0.08 * exp(-max(fl, 0.0) / 30.0) * ss(2.0, 0.0, abs(p.x) - g) * step(0.0, fl) * seam;
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 10 — وإن عليكم لحافظين. Night over a sleeping valley: a few windows lit low down, mist in the folds, and above it all the
// stars wheel about the pole, leaving their trails, as if every moment were being kept. At «لحافظين» the trails run on and
// close into full rings: nothing passes unwatched. (No figure is shown for the guardians.)
P.s10 = { note: 'cinematic (new style): star trails wheel about the pole over a sleeping valley and close into rings at لحافظين', glsl: CINE_HEAD + /* glsl */ `
float trails(vec2 p, vec2 pole, float sp, float len, float seed) {
  vec2 d = p - pole; float r = length(d), a = atan(d.y, d.x);
  float ri = floor(r / sp), fr = r / sp - ri - 0.5;
  float has = step(0.55, hash11(ri * 1.37 + seed));
  float a0 = hash11(ri * 7.13 + seed) * 6.2832;
  float da = mod(a0 - a, 6.2832);
  float on = ss(len + 0.02, len - 0.02, da) * has;
  float head = 0.55 + 0.45 * ss(len, 0.0, da);
  float bright = pow(hash11(ri * 3.7 + seed), 3.0);
  return on * exp(-fr * fr * sp * sp / 0.9) * head * (0.15 + 1.2 * bright);
}
vec3 shade(vec2 p) {
  float len = 0.35 + 0.25 * L / D + 5.9 * ease_(ss(WS[2] - 0.1, D - 0.15, L));
  vec2 pole = vec2(180.0, 1180.0);
  vec3 col = mix(vec3(0.02, 0.035, 0.08), vec3(0.05, 0.08, 0.16), ss(900.0, 250.0, p.y));
  col += vec3(0.15, 0.12, 0.1) * 0.25 * exp(-(p.y - 230.0) / 120.0) * step(230.0, p.y);
  float tr = trails(p, pole, 6.0, len, 1.0) + trails(p, pole, 9.3, len, 7.0) * 0.8;
  vec2 dd = p - pole;
  float temp = hash11(floor(length(dd) / 6.0) * 2.1);
  col += mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.85, 0.65), temp) * tr * 0.55;
  // hills of the valley, three ridges, the nearest darkest
  float h1 = 300.0 + 90.0 * (vfbm(vec2(p.x * 0.0018, 1.0), 4) - 0.5) + 60.0 * cos(p.x * 0.003);
  float h2 = 230.0 + 110.0 * (vfbm(vec2(p.x * 0.0025, 5.0), 4) - 0.5) - 50.0 * cos(p.x * 0.004 + 1.0);
  float h3 = 150.0 + 70.0 * (vfbm(vec2(p.x * 0.003, 9.0), 4) - 0.5) + 70.0 * ss(-500.0, 540.0, p.x);
  if (p.y < h1) col = vec3(0.025, 0.035, 0.06) + vec3(0.04, 0.05, 0.08) * exp(-(h1 - p.y) / 40.0);
  if (p.y < h2) col = vec3(0.015, 0.02, 0.035) + vec3(0.04, 0.05, 0.07) * exp(-(h2 - p.y) / 30.0) * 0.6;
  // mist lying in the fold between the ridges
  col += vec3(0.12, 0.14, 0.2) * 0.18 * exp(-abs(p.y - (h3 + 15.0)) / 22.0) * (0.6 + 0.4 * vfbm(p * vec2(0.004, 0.02) + vec2(L * 0.05, 0.0), 3));
  if (p.y < h3) {
    col = vec3(0.01, 0.012, 0.02);
    // a sleeping village on the slope: a few warm windows, most dark
    vec2 cell = floor(vec2(p.x / 26.0, (p.y - h3) / 18.0));
    vec2 cf = fract(vec2(p.x / 26.0, (p.y - h3) / 18.0));
    float band = ss(-20.0, -60.0, p.y - h3) * ss(-260.0, -120.0, p.y - h3) * ss(-480.0, -80.0, p.x) * ss(300.0, 40.0, p.x);
    float lit = step(0.96, hash12(cell)) * band;
    float win = ss(0.22, 0.12, abs(cf.x - 0.5)) * ss(0.26, 0.16, abs(cf.y - 0.5));
    col += vec3(1.0, 0.65, 0.3) * win * lit * (0.55 + 0.15 * sin(L * 0.7 + hash12(cell) * 6.0));
    col += vec3(1.0, 0.6, 0.3) * 0.03 * band * exp(-abs(p.y - h3 + 120.0) / 120.0);
  }
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 11 — كراماً كاتبين (… كراماً فلا تقابلوهم بالقبائح … فإنهم يكتبون عليكم جميع أعمالكم). Macro: a polished copper plate under a soft
// window light. At «كراماً» a gleam runs across the clean metal; at «كاتبين» a steel burin cuts, line after line, with a curl of
// bright copper rising before its point; nothing that is cut can be taken back. (No hand and no figure.)
P.s11 = { note: 'cinematic (new style): a steel burin cuts line after line into a polished copper plate, a bright shaving curling before it', glsl: CINE_HEAD + /* glsl */ `
float lineY(float x, float k) { return 640.0 - 32.0 * k + 26.0 * sin(x * 0.0075 + k * 0.5) + 9.0 * sin(x * 0.021 + k * 1.3); }
float lineDY(float x, float k) { return 26.0 * 0.0075 * cos(x * 0.0075 + k * 0.5) + 9.0 * 0.021 * cos(x * 0.021 + k * 1.3); }
const float X0 = -380.0, X1 = 380.0, NL = 11.0;
vec3 shade(vec2 p) {
  float U = 3.0 + (NL - 3.0) * ss(WS[1] - 0.25, D - 0.1, L);
  float gleam = ss(WS[0] - 0.1, WS[1], L);
  // the plate: polished copper, fine brushing, the soft reflection of a window drifting
  vec3 cu = vec3(0.55, 0.28, 0.16) * (0.85 + 0.15 * vfbm(vec2(p.x * 0.002, p.y * 0.08), 3));
  cu += vec3(1.0, 0.7, 0.5) * 0.35 * exp(-length((p - vec2(-180.0 + 20.0 * L, 520.0)) / vec2(260.0, 360.0)));
  cu += vec3(1.0, 0.8, 0.6) * 0.5 * exp(-abs(p.x + p.y * 0.4 - mix(-700.0, 900.0, gleam)) / 50.0) * ss(0.0, 0.2, gleam) * ss(1.0, 0.8, gleam);
  vec3 col = cu * 0.85;
  // engraved lines: dark grooves swelling and tapering, the lower lip catching the light
  float k0 = floor((640.0 - p.y) / 32.0 + 0.5);
  for (int j = -1; j <= 1; j++) {
    float k = k0 + float(j);
    if (k < 0.0 || k >= NL) continue;
    float f = clamp(U - k, 0.0, 1.0);
    float xe = mix(X0, X1, f);
    if (p.x < X0 || p.x > xe) continue;
    float t = (p.x - X0) / (X1 - X0);
    float w = 1.0 + 3.2 * sin(3.1416 * t) * (0.8 + 0.2 * sin(k * 2.0));
    float dy = (p.y - lineY(p.x, k)) / sqrt(1.0 + pow(lineDY(p.x, k), 2.0));
    float groove = ss(w, w - 1.0, abs(dy));
    col = mix(col, vec3(0.08, 0.035, 0.02), groove);
    col += vec3(1.0, 0.72, 0.5) * 0.6 * ss(1.3, 0.0, abs(dy + w)) * ss(0.5, 1.5, w);
    col += vec3(0.3, 0.15, 0.08) * 0.4 * ss(1.0, 0.0, abs(dy - w));
  }
  // the burin at the cutting point of the current line, coming from lower right; a shaving curling before it
  float kc = clamp(floor(U), 0.0, NL - 1.0);
  float fc = clamp(U - kc, 0.0, 1.0);
  vec2 head = vec2(mix(X0, X1, fc), lineY(mix(X0, X1, fc), kc));
  vec2 dir = normalize(vec2(0.75, -0.66));
  vec2 lq = p - head; vec2 ll = vec2(dot(lq, dir), dot(lq, vec2(-dir.y, dir.x)));
  float halfW = mix(2.0, 15.0, ss(0.0, 60.0, ll.x));
  float tool = ss(1.0, -1.0, abs(ll.y) - halfW) * step(0.0, ll.x) * ss(420.0, 380.0, ll.x);
  vec3 steel = mix(vec3(0.15, 0.16, 0.18), vec3(0.85, 0.88, 0.92), ss(-halfW, halfW, ll.y) * 0.8 + 0.1 * sin(ll.x * 0.01));
  steel += vec3(1.0) * 0.5 * ss(2.0, 0.0, abs(ll.y - halfW * 0.4));
  col = mix(col, steel, tool);
  col *= 1.0 - 0.35 * exp(-length(p - head - dir * 140.0 - vec2(10.0, -25.0)) / 60.0) * (1.0 - tool);
  vec2 sc = head + vec2(-10.0, 16.0);
  vec2 sd = p - sc; float sr = length(sd), sa = atan(sd.y, sd.x) + 3.1416;
  float spd = 1e3;
  for (int n = 0; n < 3; n++) { float rr = 3.0 + 2.0 * (sa + 6.2832 * float(n)); spd = min(spd, abs(sr - rr)); }
  float shav = ss(1.8, 0.4, spd) * step(sr, 16.0) * step(0.02, fc) * step(fc, 0.98);
  col = mix(col, vec3(1.0, 0.65, 0.4) * 1.1, shav);
  col += vec3(1.0, 0.85, 0.6) * 0.8 * exp(-length(p - head) / 5.0) * step(0.02, fc) * step(fc, 0.98);
  col *= 0.95 - 0.35 * ss(500.0, 1100.0, length(p - vec2(0.0, 520.0)));
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// 12 — يعلمون ما تفعلون. An endless vaulted archive: shelves of rolled scrolls on either hand running away out of sight under
// stone arches, a lamp at each arch. At «يعلمون» the seals on the nearest scrolls warm; at «تفعلون» seal after seal lights,
// racing down the length of the hall: all of it known.
P.s12 = { note: 'cinematic (new style): an endless vaulted archive of scrolls; seal after seal lights down the hall at تفعلون', glsl: CINE_HEAD + /* glsl */ `
const float WX = 2.0, WH = 3.2, VR = 2.0;
vec3 shade(vec2 p) {
  vec3 ro = vec3(0.0, 1.45, L * 0.7);
  vec3 rd = camRay(p - vec2(0.0, 260.0), vec3(0.0, 0.02, 1.0), 0.0, 0.95);
  float Z = ro.z + 0.8 + 2.5 * ss(WS[0], WS[1], L) + 40.0 * ease_(ss(WS[2] - 0.15, D, L));
  float t = 1e4; int kind = 0;
  if (abs(rd.x) > 1e-4) { float tw = (sign(rd.x) * WX - ro.x) / rd.x; float y = ro.y + rd.y * tw; if (tw > 0.0 && y < WH && y > 0.0) { t = tw; kind = 1; } }
  if (rd.y < 0.0) { float tf = -ro.y / rd.y; if (tf < t) { t = tf; kind = 2; } }
  { // barrel vault
    float oy = ro.y - WH; float a = rd.x * rd.x + rd.y * rd.y, b = 2.0 * (ro.x * rd.x + oy * rd.y), c = ro.x * ro.x + oy * oy - VR * VR;
    float disc = b * b - 4.0 * a * c;
    if (disc > 0.0) { float tv = (-b + sqrt(disc)) / (2.0 * a); vec3 x = ro + rd * tv; if (tv > 0.0 && x.y >= WH && tv < t) { t = tv; kind = 3; } }
  }
  vec3 x = ro + rd * t;
  float zl = floor(x.z / 2.4 + 0.5) * 2.4;
  vec3 lamp = vec3(0.0, WH + 0.9, zl);
  float lgt = 0.25 + 1.4 / (1.0 + dot(x - lamp, x - lamp) * 0.9);
  vec3 col = vec3(0.0);
  if (kind == 1) {
    float u = mod(x.z, 0.9), w = x.y - 0.3;
    float shelfI = floor(w / 0.55), sv = mod(w, 0.55);
    vec3 wood = vec3(0.12, 0.07, 0.04) * (0.7 + 0.5 * vfbm(vec2(x.z * 3.0, x.y * 30.0), 3));
    col = wood * 0.5;
    if (w > 0.0 && shelfI < 5.0 && u > 0.05 && sv > 0.05) {
      vec2 g = vec2(u - 0.05, sv - 0.05);
      vec2 ci = floor(g / vec2(0.16, 0.155)); vec2 cf = g - (ci + 0.5) * vec2(0.16, 0.155);
      float hsh = hash12(ci + vec2(floor(x.z / 0.9) * 7.0, shelfI * 13.0 + sign(x.x) * 31.0));
      float rr = 0.062 + 0.012 * hsh;
      float r = length(cf);
      if (r < rr && ci.x < 5.0 && ci.y < 3.0) {
        float roll = 0.5 + 0.5 * sin(r * 260.0 + hsh * 6.0);
        col = mix(vec3(0.3, 0.25, 0.18), vec3(0.5, 0.43, 0.32), roll) * (0.45 + 0.55 * ss(rr, rr * 0.5, r));
        float seal = ss(0.034, 0.028, r);
        float on = ss(x.z - 0.3, x.z + 0.3, Z + 3.0 * (hsh - 0.5));
        col = mix(col, mix(vec3(0.25, 0.03, 0.02), vec3(1.6, 0.95, 0.4), on), seal);
        col += vec3(1.0, 0.6, 0.25) * 0.9 * exp(-r / 0.03) * on;
      } else col = vec3(0.03, 0.02, 0.015);
    }
    float board = ss(0.04, 0.03, sv) * step(0.0, w);
    col = mix(col, wood, board);
    col = mix(col, wood * 0.8, ss(0.05, 0.04, u));
  } else if (kind == 2) {
    vec2 tl = fract(x.xz / vec2(1.0, 1.0));
    float jt = ss(0.02, 0.0, min(min(tl.x, 1.0 - tl.x), min(tl.y, 1.0 - tl.y)));
    col = vec3(0.12, 0.1, 0.085) * (0.7 + 0.3 * vfbm(x.xz * 2.0, 3)) * (1.0 - 0.5 * jt);
    // the glow of the lamps and lit seals mirrored in the polished stone
    col += vec3(1.0, 0.7, 0.4) * 0.12 * exp(-abs(x.x) * 1.5) * (0.6 + 0.4 * cos(x.z * 2.618));
  } else if (kind == 3) {
    float rib = ss(0.12, 0.06, abs(mod(x.z, 2.4) - 1.2) - 1.05);
    col = mix(vec3(0.1, 0.085, 0.07), vec3(0.2, 0.17, 0.13), rib) * (0.7 + 0.3 * vfbm(x.xz * 3.0, 3));
  }
  col *= lgt;
  // the lamps themselves
  for (int i = 0; i < 12; i++) {
    vec3 lp = vec3(0.0, WH + 0.9, (floor(ro.z / 2.4) + 1.0 + float(i)) * 2.4);
    vec3 v = lp - ro; float tz = dot(v, rd); if (tz < 0.0) continue;
    float dl = length(v - rd * tz);
    col += vec3(1.0, 0.7, 0.4) * (exp(-dl * dl / (0.0003 * tz * tz)) * 1.2 + exp(-dl / (0.04 * tz)) * 0.06) * step(tz, t + 0.5);
  }
  col = mix(col, vec3(0.05, 0.035, 0.025), 1.0 - exp(-t / 16.0));
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

// outro — after rain, the weather clears over a green valley at golden hour, the last drops falling through the light, a
// rainbow standing over it; the brand and @nuuralhidayaa sit in the overlay.
P.outro = { note: 'cinematic (new style): rain clearing over a green valley at golden hour, a rainbow', glsl: CINE_HEAD + /* glsl */ `
vec3 shade(vec2 p) {
  float clr = ss(0.0, 3.5, L);
  vec3 col = mix(vec3(0.95, 0.7, 0.45), vec3(0.35, 0.45, 0.62), ss(250.0, 950.0, p.y));
  col += vec3(1.0, 0.8, 0.5) * 0.7 * exp(-length(p - vec2(-560.0, 330.0)) / 260.0);
  // rain clouds breaking up and drifting off
  float cl = vfbm(p * vec2(0.0016, 0.0035) + vec2(L * 0.06, 0.0), 5);
  float cov = ss(0.35 + 0.35 * clr, 0.75 + 0.2 * clr, cl) * ss(320.0, 700.0, p.y);
  vec3 cc = mix(vec3(0.28, 0.27, 0.3), vec3(1.0, 0.75, 0.5), ss(0.5, 0.8, cl) * 0.6 + 0.4 * exp(-length(p - vec2(-560.0, 330.0)) / 500.0));
  col = mix(col, cc, cov * 0.85);
  // the rainbow, faint, its inside a touch brighter
  vec2 rc = vec2(250.0, -250.0);
  float rr = length(p - rc), rb = (rr - 820.0) / 55.0;
  vec3 spec = clamp(vec3(1.5 - abs(rb - 0.85) * 2.2, 1.4 - abs(rb - 0.45) * 2.2, 1.4 - abs(rb - 0.05) * 2.2), 0.0, 1.0);
  float rbA = ss(0.0, 0.25, rb + 0.1) * ss(1.2, 0.9, rb) * ss(0.5, 2.5, L) * (1.0 - cov) * ss(150.0, 400.0, p.y);
  col += spec * 0.22 * rbA;
  col *= 1.0 + 0.06 * ss(820.0, 700.0, rr) * ss(150.0, 400.0, p.y);
  // ridges stepping down to a green valley, lit gold from the left
  for (int k = 0; k < 4; k++) {
    float fk = float(k);
    float y = 330.0 - 70.0 * fk + 80.0 * (vfbm(vec2(p.x * (0.0012 + 0.0005 * fk) + fk * 5.0, fk), 4) - 0.5) + 40.0 * fk * sin(p.x * 0.002 + fk);
    if (p.y < y) {
      float slope = vfbm(vec2(p.x * 0.004, p.y * 0.01) + fk, 3);
      vec3 g = mix(vec3(0.12, 0.2, 0.08), vec3(0.4, 0.45, 0.15), slope * ss(400.0, -500.0, p.x) * 0.9);
      g *= 0.5 + 0.5 * exp(-(y - p.y) / 70.0);
      g = mix(g, vec3(0.6, 0.55, 0.5), 0.55 * (1.0 - fk / 3.0) * 0.6);
      col = g * mix(1.0, 0.55, fk / 3.0) + vec3(0.6, 0.5, 0.35) * 0.15 * (1.0 - fk / 3.0);
    }
  }
  // the river catching the sky
  float rv = abs(p.x - 140.0 * sin(p.y * 0.006) - 40.0) - mix(3.0, 30.0, ss(130.0, -200.0, p.y));
  col = mix(col, vec3(0.9, 0.75, 0.55) * 0.7, ss(2.0, -2.0, rv) * ss(140.0, 110.0, p.y) * ss(-400.0, -100.0, p.y));
  // the last rain falling through the light
  vec2 rp = vec2(p.x + p.y * 0.18, p.y + L * 1600.0);
  vec2 ri = floor(rp / vec2(9.0, 140.0));
  float drop = step(0.9, hash12(ri)) * ss(1.0, 0.0, abs(fract(rp.x / 9.0) - 0.5) * 9.0) * ss(0.0, 0.3, fract(rp.y / 140.0)) * ss(0.7, 0.3, fract(rp.y / 140.0));
  col += vec3(1.0, 0.85, 0.65) * 0.12 * drop * (1.0 - clr);
  col += vec3(0.6, 0.6, 0.6) * 0.08 * exp(-abs(p.y - 180.0) / 40.0) * (0.5 + 0.5 * vfbm(p * vec2(0.003, 0.02) + vec2(L * 0.05, 0.0), 3));
  col *= mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}` };

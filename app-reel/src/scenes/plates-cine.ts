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

// 5 — علمت نفس ما قدمت وأخرت. Moonlit dunes seen from a crest. One line of footprints runs from beside the camera
// down the slope, across the valley and over the next crests to the horizon. The prints light in gold from both
// ends at once, the nearest and the farthest, toward the middle, until the whole road is visible: what was sent
// ahead and what was left behind.
P.s5 = { note: 'cinematic: a line of footprints across moonlit dunes lights up from both ends', glsl: CINE_HEAD + /* glsl */ `
vec3 RO; vec3 FW = vec3(0.0, -0.3, 1.0);
const vec3 MD = vec3(-0.88, 0.3, 0.25);
float pathX(float z) { return 3.0 * sin(z * 0.02 + 0.6) + 14.0 * ss(10.0, 60.0, z) * (1.0 - 0.6 * ss(60.0, 160.0, z)) + 10.0 * (vfbm(vec2(z * 0.006, 2.0), 3) - 0.5); }
float duneH(vec2 xz) {
  float w = xz.y * 0.045 + 2.6 * vfbm(xz * 0.006, 3) + xz.x * 0.03;
  float s = fract(w / 6.2831 + 0.25);
  // gentle windward slope, steeper lee face, rounded crest
  float up = ss(0.0, 0.78, s), dn = ss(1.0, 0.8, s);
  float crest = up * dn;
  crest = crest * crest * (3.0 - 2.0 * crest);
  float mound = 16.0 * exp(-dot(xz - vec2(0.0, -6.0), xz - vec2(0.0, -6.0)) / 900.0);
  return mound + 7.0 * crest * (0.75 + 0.5 * vfbm(xz * 0.01 + 3.0, 2)) * ss(20.0, 70.0, length(xz));
}
float ripples(vec2 xz, float t) {
  float r = sin(xz.y * 7.0 + xz.x * 2.0 + 6.0 * vfbm(xz * 0.35, 3));
  return (0.008 * r + 0.006 * vfbm(xz * 2.0, 2)) * ss(60.0, 8.0, t) * (0.4 + 0.6 * vfbm(xz * 0.15 + 9.0, 2));
}
const float STEP = 0.74;
const float NPR = 330.0;
// what was sent ahead (the far half) lights at «قدمت», from the horizon back toward the middle;
// what was left behind (the near half) lights at «وأخرت», from our feet forward. Both stay lit.
float lit5(float u) {
  float ahead = ease_(clamp((L - WS[3] + 0.1) / max(WS[4] - WS[3], 0.4), 0.0, 1.0));
  float behind = ease_(clamp((L - WS[4] + 0.1) / max(WE[4] - WS[4] + 0.3, 0.5), 0.0, 1.0));
  float sa = (1.0 - u) * 2.0, sb = u * 2.0;
  return u > 0.5 ? ss(sa - 0.04, sa + 0.01, ahead * 1.04) : ss(sb - 0.04, sb + 0.01, behind * 1.04);
}
// footprint field for the print nearest xz: (depth 0..1, lit 0..1, rim 0..1)
vec3 prints(vec2 xz) {
  float i = floor(xz.y / STEP + 0.5);
  vec3 r = vec3(0.0);
  for (int k = -1; k <= 1; k++) {
    float j = i + float(k);
    if (j < 0.0 || j > NPR) continue;
    float z = j * STEP, side = mod(j, 2.0) < 0.5 ? -1.0 : 1.0;
    float dx = pathX(z + 0.5) - pathX(z - 0.5);
    vec2 dir = normalize(vec2(dx, 1.0)), nrm = vec2(dir.y, -dir.x);
    vec2 c = vec2(pathX(z), z) + nrm * side * 0.13 + vec2(hash11(j) - 0.5, hash11(j + 7.0) - 0.5) * 0.05;
    vec2 q = xz - c; q = vec2(dot(q, nrm), dot(q, dir));
    // a foot: heel and ball as two soft ovals, sunk into the sand with a pushed-up rim
    float heel = length((q - vec2(0.0, -0.08)) / vec2(0.045, 0.06));
    float ball = length((q - vec2(side * 0.01, 0.07)) / vec2(0.055, 0.075));
    float d = min(heel, ball) + 0.15 * (vn(q * 60.0 + j) - 0.5);
    float pit = ss(1.15, 0.6, d), rim = ss(0.9, 1.25, d) * ss(1.9, 1.25, d);
    float u = j / NPR;
    float l = lit5(u);
    if (pit + rim > r.x + r.z) r = vec3(pit, l, rim);
  }
  return r;
}
float H(vec2 xz, float t) { return duneH(xz) + ripples(xz, t); }
float Hp(vec2 xz, float t) { vec3 f = prints(xz); return H(xz, t) - 0.035 * f.x + 0.012 * f.z; }
vec3 skyC(vec3 rd) {
  vec3 md = normalize(MD);
  vec3 c = mix(vec3(0.03, 0.034, 0.05), vec3(0.004, 0.005, 0.012), ss(0.0, 0.45, rd.y));
  float mg = max(dot(rd, md), 0.0);
  c += vec3(0.12, 0.12, 0.13) * pow(mg, 8.0) * 0.4;
  float pxA = 2.0 * tan(0.65) / 1152.0;
  c += skyStars(rd, pxA) * 0.7 * ss(0.97, 0.8, mg);
  c += milky(rd, normalize(vec3(0.5, 0.45, -0.6)), pxA) * 0.9;
  return c;
}
vec3 shade(vec2 p) {
  RO = vec3(pathX(-1.0) + 0.45, 0.0, -1.0 + 3.0 * ease_(A));
  RO.y = duneH(RO.xz) + 1.7;
  vec3 rd = camRay(p, FW, 0.0, 1.3);
  vec3 md = normalize(MD);
  vec3 col = skyC(rd);
  // march the dune heightfield
  float t = 0.5, hit = 0.0;
  for (int k = 0; k < 90; k++) {
    vec3 w = RO + rd * t;
    float d = w.y - duneH(w.xz);
    if (d < 0.003 * t) { hit = 1.0; break; }
    t += max(d * 0.5, 0.004 * t);
    if (t > 2500.0) break;
  }
  if (hit > 0.5) {
    // one secant refinement
    vec3 w = RO + rd * t; vec2 xz = w.xz;
    float near = ss(140.0, 50.0, t);
    vec3 pf = near > 0.0 ? prints(xz) : vec3(0.0);
    float e = 0.012 + 0.003 * t;
    float hc = near > 0.0 ? Hp(xz, t) : H(xz, t);
    float hx = near > 0.0 ? Hp(xz + vec2(e, 0.0), t) : H(xz + vec2(e, 0.0), t);
    float hz = near > 0.0 ? Hp(xz + vec2(0.0, e), t) : H(xz + vec2(0.0, e), t);
    vec3 n = normalize(vec3(-(hx - hc) / e, 1.0, -(hz - hc) / e));
    float dif = max(0.0, dot(n, md));
    vec3 alb = vec3(0.21, 0.175, 0.135) * (0.88 + 0.24 * vfbm(xz * 0.9, 3));
    col = alb * (vec3(0.05, 0.05, 0.065) * (0.5 + 0.5 * n.y) + vec3(1.6, 1.56, 1.48) * pow(dif, 1.2));
    // the lit prints: warm light pooled in the pit, the rim catching it
    vec3 gold = vec3(1.0, 0.62, 0.22);
    float fl = 0.9 + 0.1 * sin(T * 2.3 + xz.y * 0.7);
    col = mix(col, col * 0.6, pf.y * ss(0.0, 0.4, pf.x));
    col += gold * (pf.x * 1.9 + pf.z * 0.45) * pf.y * fl * (0.7 + 0.3 * ss(4.0, 30.0, t));
    // far prints are sub-pixel: add their light as a soft line along the path
    float pd = abs(xz.x - pathX(xz.y));
    float u = xz.y / (STEP * NPR);
    float lf = lit5(u) * step(0.0, u) * step(u, 1.0);
    col += gold * lf * exp(-pd * pd / (2.0e-6 * t * t + 0.02)) * 0.35 * ss(40.0, 120.0, t);
    float fog = 1.0 - exp(-t / 450.0);
    col = mix(col, vec3(0.022, 0.025, 0.038), fog);
  }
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
// Dawn on a high ridge, the sun not yet up. On the crest, seen from behind and against the light, a dark human
// silhouette with no face, realistic, not glowing: at «خلقك» it is there, folded and curled on the rock; at
// «فسواك» it unfolds and kneels up; at «فعدلك» it stands fully upright and straight. Inside it a faint
// X-ray of the spine: the vertebrae, bent in a C at first, come into a straight, balanced column; a plumb line
// confirms it.
P.s7 = { note: 'cinematic: at dawn on a ridge a faceless silhouette rises from curled to upright; its spine comes straight', glsl: CINE_HEAD + /* glsl */ `
// pose: 0 ankle, 1 knee, 2 hip, 3 spine bend control, 4 neck, 5 head, 6 shoulder, 7 elbow, 8 hand (local px, ground y=0)
vec2 PZ[9];
void poseAt(float s1, float s2) {
  vec2 a[9]; vec2 b[9]; vec2 c[9];
  // curled: crouched on the feet, knees drawn to the chest, arms round them, head down on the knees
  a[0] = vec2(-5.0, 12.0); a[1] = vec2(50.0, 118.0); a[2] = vec2(-55.0, 62.0); a[3] = vec2(-92.0, 178.0);
  a[4] = vec2(2.0, 236.0); a[5] = vec2(44.0, 226.0); a[6] = vec2(-6.0, 214.0); a[7] = vec2(58.0, 156.0); a[8] = vec2(70.0, 84.0);
  // kneeling up, the back still bent, head bowed
  b[0] = vec2(-120.0, 14.0); b[1] = vec2(16.0, 22.0); b[2] = vec2(-18.0, 178.0); b[3] = vec2(-46.0, 290.0);
  b[4] = vec2(4.0, 382.0); b[5] = vec2(34.0, 410.0); b[6] = vec2(-6.0, 362.0); b[7] = vec2(22.0, 280.0); b[8] = vec2(36.0, 204.0);
  // standing upright and straight
  c[0] = vec2(0.0, 12.0); c[1] = vec2(2.0, 148.0); c[2] = vec2(0.0, 290.0); c[3] = vec2(-4.0, 405.0);
  c[4] = vec2(0.0, 512.0); c[5] = vec2(2.0, 556.0); c[6] = vec2(0.0, 492.0); c[7] = vec2(2.0, 392.0); c[8] = vec2(4.0, 300.0);
  for (int i = 0; i < 9; i++) PZ[i] = mix(mix(a[i], b[i], s1), c[i], s2);
}
float sdSeg2(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float smn7(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
vec2 bez(vec2 a, vec2 c, vec2 b, float t) { return mix(mix(a, c, t), mix(c, b, t), t); }
// the body silhouette, seen from behind and a little to the side
float body(vec2 q) {
  vec2 hip = PZ[2], neck = PZ[4], ctl = PZ[3];
  float d = 1e5;
  // torso: discs along the spine curve, a little forward of it, broad at the shoulders and the pelvis
  for (int i = 0; i <= 8; i++) {
    float t = float(i) / 8.0;
    vec2 s = bez(hip, ctl, neck, t), tg = normalize(bez(hip, ctl, neck, t + 0.01) - s + 1e-4);
    vec2 nf = vec2(tg.y, -tg.x);
    float r = 36.0 + 6.0 * exp(-pow(t / 0.15, 2.0)) + 11.0 * exp(-pow((t - 0.72) / 0.16, 2.0)) - 5.0 * exp(-pow((t - 0.38) / 0.12, 2.0)) - 8.0 * ss(0.85, 1.0, t);
    d = smn7(d, length(q - s - nf * 14.0) - r, 14.0);
  }
  vec2 hipF = hip + vec2(6.0, 0.0);
  // seat and shoulder blade, on the back side of the spine
  vec2 tg0 = normalize(ctl - hip + 1e-4), bk0 = vec2(-tg0.y, tg0.x);
  d = smn7(d, length(q - hip - bk0 * 8.0 + tg0 * 6.0) - 36.0, 12.0);
  vec2 sb = bez(hip, ctl, neck, 0.74), tg1 = normalize(bez(hip, ctl, neck, 0.75) - sb + 1e-4);
  d = smn7(d, length(q - sb - vec2(-tg1.y, tg1.x) * 4.0) - 33.0, 14.0);
  d = smn7(d, sdSeg2(q, hipF, PZ[1], 40.0, 25.0), 10.0);
  d = smn7(d, sdSeg2(q, PZ[1], PZ[0], 24.0, 14.0), 6.0);
  vec2 k2 = PZ[1] + vec2(-10.0, 0.0), a2 = PZ[0] + vec2(-16.0, 0.0);
  if (PZ[0].y < 13.0 && PZ[1].y > 100.0 && PZ[0].x > -30.0) { d = smn7(d, sdSeg2(q, k2, a2, 23.0, 13.0), 6.0); d = smn7(d, sdSeg2(q, hipF + vec2(-6.0, 0.0), k2, 36.0, 23.0), 8.0); }
  vec2 calf = mix(PZ[1], PZ[0], 0.3), sh = normalize(PZ[0] - PZ[1] + 1e-4);
  d = smn7(d, length(q - calf - vec2(-sh.y, sh.x) * 6.0) - 22.0, 10.0);
  d = smn7(d, sdSeg2(q, PZ[0], PZ[0] + vec2(34.0, -6.0), 11.0, 8.0), 6.0);
  d = smn7(d, sdSeg2(q, neck, mix(neck, PZ[5], 0.5), 15.0, 15.0), 8.0);
  vec2 hd = PZ[5] - neck; float ang = atan(hd.x, hd.y);
  vec2 hq = rot2(ang) * (q - PZ[5]);
  d = smn7(d, length(hq / vec2(25.0, 31.0)) * 25.0 - 25.0, 8.0);
  d = smn7(d, sdSeg2(q, PZ[6], PZ[7], 15.0, 12.0), 8.0);
  d = smn7(d, sdSeg2(q, PZ[7], PZ[8], 11.0, 9.0), 5.0);
  return d;
}
// the ridge the figure kneels on, and far ranges in the dawn haze
float crest(float x) { return 150.0 - 2.2e-4 * x * x - 60.0 * ss(150.0, 540.0, abs(x)) + 26.0 * (vfbm(vec2(x * 0.012, 3.1), 4) - 0.5) + 6.0 * (vn(vec2(x * 0.08, 1.0)) - 0.5); }
float range(float x, float k) { return 230.0 + 40.0 * k + 120.0 * (1.0 - 0.45 * k) * ridged(vec2(x * (0.0022 - 0.0004 * k) + 7.0 * k, k * 3.0), 5) - 40.0 * k; }
vec3 shade(vec2 p) {
  float s0 = ss(WS[1] - 0.25, WS[1] + 0.35, L);            // «خلقك»: the figure is there
  float s1 = ease_(ss(WS[2] - 0.1, WS[2] + 0.75, L));      // «فسواك»: it unfolds and kneels up
  float s2 = ease_(ss(WS[3] - 0.15, WS[3] + 0.85, L));     // «فعدلك»: it stands, upright and straight
  float dawn = ss(0.0, 1.0, L / max(D, 1.0));
  // a slow push toward the figure
  float zoom = 1.0 + 0.06 * ease_(ss(0.0, D, L));
  vec2 v = p / zoom + vec2(0.0, 20.0);
  // sky: deep blue overhead, through grey violet to a band of orange behind the far ranges; the sun just below
  float h = (v.y - 150.0) / 800.0;
  vec3 sunP = vec3(260.0, 205.0, 0.0);
  vec3 col = mix(vec3(0.75, 0.33, 0.10), vec3(0.30, 0.22, 0.30), ss(0.0, 0.28, h));
  col = mix(col, vec3(0.06, 0.08, 0.16), ss(0.18, 0.75, h));
  col = mix(col, vec3(0.018, 0.025, 0.06), ss(0.6, 1.15, h));
  float sg = length((v - sunP.xy) * vec2(1.0, 1.6));
  col += vec3(1.0, 0.55, 0.22) * (0.55 * exp(-sg / 120.0) + 0.25 * exp(-sg / 420.0)) * (0.7 + 0.5 * dawn);
  col *= 0.75 + 0.35 * dawn;
  // thin high cloud catching the first light
  float cl = vfbm(vec2(v.x * 0.0016 + T * 0.004, v.y * 0.0065), 5);
  float band = ss(0.5, 0.75, cl) * ss(300.0, 480.0, v.y) * ss(900.0, 620.0, v.y);
  col = mix(col, mix(vec3(0.5, 0.22, 0.12), vec3(1.1, 0.55, 0.28), ss(700.0, 360.0, v.y)) * (0.7 + 0.5 * dawn), band * 0.7);
  // the last stars, going out
  vec3 rd = normalize(vec3(v / 960.0, 1.0));
  col += skyStars(rd, 0.0011) * 0.5 * ss(0.55, 1.0, h) * (1.0 - 0.8 * dawn);
  // far ranges, three layers, the near ones darker
  for (int k = 0; k < 3; k++) {
    float fk = float(k);
    float y = range(v.x + 30.0 * fk * (zoom - 1.0) * 20.0, fk);
    float m = ss(1.5, -1.5, v.y - y);
    vec3 haze = mix(vec3(0.42, 0.24, 0.20), vec3(0.16, 0.12, 0.16), fk / 2.0) * (0.75 + 0.35 * dawn);
    vec3 lit = haze * (0.85 + 0.15 * vfbm(v * 0.01 + fk, 3));
    col = mix(col, lit * (1.0 - 0.12 * ss(0.0, 200.0, y - v.y)), m);
    // mist pooled in the valleys between the ranges
    col = mix(col, vec3(0.62, 0.38, 0.30) * (0.7 + 0.4 * dawn), 0.4 * ss(60.0, 0.0, abs(v.y - (y - 30.0))) * m * (1.0 - fk / 3.0) * vfbm(vec2(v.x * 0.004 + T * 0.01, fk), 3));
  }
  // the near crest: black rock, a warm rim where the dawn grazes its edge
  float cy = crest(v.x);
  float onRock = ss(1.2, -1.2, v.y - cy);
  vec3 rock = vec3(0.012, 0.011, 0.013) * (0.7 + 0.6 * vfbm(v * vec2(0.02, 0.05), 4));
  rock += vec3(0.5, 0.25, 0.1) * 0.18 * exp(-max(cy - v.y, 0.0) / 5.0) * (0.6 + 0.4 * dawn);
  col = mix(col, rock, onRock);
  // the figure
  vec2 base = vec2(-40.0, crest(-40.0) - 6.0);
  poseAt(s1, s2);
  vec2 q = (v - base) / 0.86;
  float d = body(q) * 0.86;
  float e = 1.5;
  float dx = body(q + vec2(e, 0.0)) - body(q - vec2(e, 0.0)), dy = body(q + vec2(0.0, e)) - body(q - vec2(0.0, e));
  vec2 n = normalize(vec2(dx, dy) + 1e-5);
  vec2 sunDir = normalize(sunP.xy - v);
  float fig = ss(1.0, -1.0, d) * s0;
  vec3 skin = vec3(0.010, 0.009, 0.010);
  // backlit rim: the edge facing the dawn picks up a fine warm line, as a real body against the light does
  float rim = ss(-7.0, 0.0, d) * pow(max(dot(n, sunDir), 0.0), 1.5);
  skin += vec3(0.85, 0.42, 0.16) * 0.32 * rim * (0.6 + 0.4 * dawn);
  // fine transmitted glow at the very edge of thin parts (hair, fingers) from the low sun: subtle
  skin += vec3(0.5, 0.2, 0.08) * 0.05 * ss(-3.0, 0.0, d);
  // the spine within, as on an X-ray: 24 vertebrae along the curve, the column bent then straight
  vec3 xr = vec3(0.0);
  {
    vec2 hip = PZ[2], neck = PZ[4], ctl = PZ[3];
    float vis = s0 * (0.55 + 0.45 * ss(WS[2] - 0.2, WS[2] + 0.3, L)) * (1.0 - 0.35 * ss(WS[3] + 1.2, D, L));
    float best = 1e5, bi = 0.0;
    for (int i = 0; i < 24; i++) {
      float t = (float(i) + 0.5) / 24.0;
      vec2 s = bez(hip, ctl, neck, t * 1.04 - 0.02), tg = normalize(bez(hip, ctl, neck, t * 1.04 - 0.01) - s + 1e-4);
      vec2 nb = vec2(-tg.y, tg.x);
      vec2 lq = vec2(dot(q - s, nb) + 3.0, dot(q - s, tg));
      float w = mix(12.0, 6.0, t), hh = mix(7.0, 4.6, t);
      // body of the vertebra and its spinous process pointing back
      float bd = length(lq / vec2(w * 0.8, hh)) * hh - hh;
      float sp = sdSeg2(lq, vec2(w * 0.5, 0.0), vec2(w + 6.0, -4.0), 2.6, 1.2);
      float vd = min(bd, sp);
      if (vd < best) { best = vd; bi = t; }
    }
    float bone = ss(1.0, -1.0, best);
    float edge = ss(2.0, 0.0, abs(best + 1.5));
    vec3 bc = vec3(0.30, 0.27, 0.22);
    xr = bc * (0.16 * bone + 0.10 * edge) * vis;
    // the column comes into line: once straight, a faint warm wash runs up it from the sacrum to the skull
    float run = ss(WS[3] + 0.45, WS[3] + 1.4, L);
    xr += vec3(0.42, 0.30, 0.18) * 0.09 * bone * ss(0.12, 0.0, bi - run) * s2;
  }
  vec3 figc = skin + xr * ss(0.0, -10.0, d);
  col = mix(col, figc, fig);
  // the plumb line of a true stance: heel, hip and crown on one vertical
  float pl = ss(WS[3] + 0.5, WS[3] + 1.1, L) * (1.0 - 0.6 * ss(WS[3] + 1.8, D, L));
  float pdx = abs(q.x - 1.0);
  float pin = step(-30.0, q.y) * step(q.y, 620.0) * (1.0 - fig * 0.6);
  col += vec3(0.8, 0.62, 0.35) * 0.12 * ss(1.4, 0.3, pdx) * pin * pl;
  // tick marks at heel, hip and crown
  for (int k = 0; k < 3; k++) {
    float ty = k == 0 ? 12.0 : (k == 1 ? 290.0 : 586.0);
    col += vec3(0.8, 0.62, 0.35) * 0.14 * ss(1.2, 0.2, abs(q.y - ty)) * ss(14.0, 10.0, abs(q.x)) * pl;
  }
  // a breath of ground mist in front of the crest
  col = mix(col, vec3(0.20, 0.13, 0.12) * (0.7 + 0.4 * dawn), 0.25 * ss(cy - 10.0, cy - 160.0, v.y) * ss(-400.0, cy - 100.0, v.y) * vfbm(vec2(v.x * 0.003 - T * 0.02, v.y * 0.01), 3));
  col *= mix(1.0, 0.55, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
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

// 13 — إن الأبرار لفي نعيم. A garden in soft, sourceless light: a long still pool between clipped hedges and rows
// of cypress, small fountains along its axis, and at the far end a tall pointed arch glowing from within.
// The camera glides gently along the water. Calm, abundant, unhurried.
P.s13 = { note: 'cinematic: a long garden pool between cypresses, fountains, a glowing arch at the end', glsl: CINE_HEAD + /* glsl */ `
const float WZ = 58.0;
float archSD(vec2 q, float w, float spring, float top) {
  float R = (w * w + (top - spring) * (top - spring)) / (2.0 * w);
  float upper = max(length(q - vec2(w - R, spring)) - R, length(q - vec2(R - w, spring)) - R);
  float rect = max(abs(q.x) - w, -q.y);
  return q.y > spring ? max(upper, -q.y) : rect;
}
vec3 skyG(vec3 rd) {
  float el = max(rd.y, 0.0);
  vec3 c = mix(vec3(1.0, 0.82, 0.64), vec3(0.55, 0.66, 0.85), pow(ss(0.0, 0.5, el), 0.7));
  c = mix(c, vec3(0.32, 0.42, 0.66), ss(0.3, 1.0, el));
  return c * 0.75;
}
float boxT(vec3 ro, vec3 rd, vec3 bmin, vec3 bmax, out vec3 n) {
  vec3 inv = 1.0 / rd; vec3 t0 = (bmin - ro) * inv, t1 = (bmax - ro) * inv;
  vec3 tn = min(t0, t1), tf = max(t0, t1);
  float a = max(max(tn.x, tn.y), tn.z), b = min(min(tf.x, tf.y), tf.z);
  if (a > b || b < 0.0 || a < 0.0) return 1e9;
  n = a == tn.x ? vec3(-sign(rd.x), 0.0, 0.0) : (a == tn.y ? vec3(0.0, -sign(rd.y), 0.0) : vec3(0.0, 0.0, -sign(rd.z)));
  return a;
}
// trace the garden without the pool surface (used for reflections and for everything above the water)
vec3 scene(vec3 ro, vec3 rd, out float tOut) {
  float tb = 1e9; vec3 col = skyG(rd); vec3 n;
  // ground/walk
  float tg = rd.y < 0.0 ? (ro.y - 0.0) / -rd.y : 1e9;
  // end wall with the iwan
  float tw = rd.z > 0.0 ? (WZ - ro.z) / rd.z : 1e9;
  vec3 ww = ro + rd * tw;
  if (tw < tb && abs(ww.x) < 16.0 && ww.y > 0.0 && ww.y < 15.0 + 1.5 * step(abs(ww.x), 5.5)) {
    tb = tw;
    float a = archSD(vec2(ww.x, ww.y), 3.2, 7.0, 11.5);
    float a2 = archSD(vec2(abs(ww.x) - 9.5, ww.y), 1.6, 4.5, 6.8);
    vec3 stone = vec3(0.78, 0.66, 0.52) * (0.9 + 0.1 * vfbm(ww.xy * 3.0, 3));
    // a band of tile ornament around the arch
    float frame = ss(0.6, 0.5, abs(max(abs(ww.x) - 4.4, -(ww.y - 0.0)) ) ) * step(ww.y, 13.0);
    stone = mix(stone, vec3(0.2, 0.36, 0.42), 0.35 * ss(0.3, 0.0, abs(a + 0.7)) );
    col = stone * 0.85;
    col *= 0.85 + 0.15 * ss(0.0, -0.2, a2);
    float inside = ss(0.03, -0.03, a);
    col = mix(col, vec3(1.25, 1.12, 0.92) * (0.9 + 0.2 * ss(11.0, 2.0, ww.y)) * (0.75 + 0.45 * wOn(3)), inside);
    col = mix(col, vec3(0.55, 0.5, 0.45), ss(0.03, -0.03, a2) * 0.6);
    // the glow from within spilling onto the facade
    col += vec3(0.4, 0.33, 0.24) * exp(-max(a, 0.0) / 1.2) * (1.0 - inside) * 0.5;
  }
  // hedges
  for (int s = 0; s < 2; s++) {
    float sg = s == 0 ? -1.0 : 1.0;
    float tH = boxT(ro, rd, vec3(sg > 0.0 ? 2.6 : -3.6, 0.0, 2.0), vec3(sg > 0.0 ? 3.6 : -2.6, 0.9, 54.0), n);
    if (tH < tb) {
      tb = tH; vec3 w = ro + rd * tH;
      float leaf = vfbm(vec2(w.z * 6.0 + w.x * 6.0, w.y * 6.0), 4);
      col = vec3(0.1, 0.2, 0.09) * (0.5 + 0.8 * leaf) * (0.6 + 0.5 * max(n.y, 0.0) + 0.2 * max(-n.x * sg, 0.0));
    }
  }
  // cypresses: tall ellipsoids in two rows
  for (int i = 0; i < 18; i++) {
    float fi = float(i), sg = mod(fi, 2.0) < 0.5 ? -1.0 : 1.0;
    vec3 c = vec3(sg * 5.6, 3.6, 5.0 + floor(fi * 0.5) * 5.6);
    vec3 rad = vec3(0.55, 3.8, 0.55);
    vec3 oc = (ro - c) / rad, d = rd / rad;
    float b = dot(oc, d), a = dot(d, d), cc = dot(oc, oc) - 1.0, h = b * b - a * cc;
    if (h > 0.0) {
      float t = (-b - sqrt(h)) / a;
      if (t > 0.0 && t < tb) {
        tb = t; vec3 w = ro + rd * t; vec3 nn = normalize((w - c) / (rad * rad));
        float leaf = vfbm(vec2(atan(nn.z, nn.x) * 3.0, w.y * 3.0) + fi, 4);
        col = vec3(0.05, 0.12, 0.06) * (0.4 + 0.9 * leaf) * (0.55 + 0.45 * (nn.y * 0.5 + 0.5)) + vec3(0.25, 0.18, 0.1) * pow(max(dot(nn, normalize(vec3(0.0, 0.3, 1.0))), 0.0), 3.0) * 0.12;
      }
    }
  }
  if (tg < tb) {
    tb = tg; vec3 w = ro + rd * tg;
    // pale stone paving with joints; lawn beyond the hedges
    vec2 g = fract(w.xz / vec2(0.9, 0.9)); float joint = ss(0.02, 0.05, min(min(g.x, 1.0 - g.x), min(g.y, 1.0 - g.y)));
    vec3 pave = vec3(0.74, 0.66, 0.56) * (0.85 + 0.15 * vfbm(w.xz * 2.0, 3)) * (0.75 + 0.25 * joint);
    vec3 lawn = vec3(0.12, 0.22, 0.08) * (0.6 + 0.6 * vfbm(w.xz * 3.0, 4));
    col = abs(w.x) > 3.6 ? lawn : pave;
    col *= 0.75;
  }
  // aerial haze toward the arch
  col = mix(col, skyG(vec3(rd.x, 0.05, rd.z)), (1.0 - exp(-tb / 120.0)) * 0.6);
  tOut = tb;
  return col;
}
vec3 shade(vec2 p) {
  vec3 ro = vec3(0.0, 2.3, -4.0 + 7.0 * ease_(A));
  vec3 fw = vec3(0.0, -0.07, 1.0);
  vec3 rd = camRay(p, fw, 0.0, 0.9);
  float tS; vec3 col = scene(ro, rd, tS);
  // the pool: |x| < 1.6, from z = 3 to 52, surface a little below the paving
  float tp = rd.y < 0.0 ? (ro.y + 0.05) / -rd.y : 1e9;
  vec3 wp = ro + rd * tp;
  if (tp < tS + 0.5 && abs(wp.x) < 1.6 && wp.z > 3.0 && wp.z < 52.0) {
    vec2 rip = vec2(vn(wp.xz * 3.0 + T * 0.6) - 0.5, vn(wp.xz * 3.0 - T * 0.5 + 7.0) - 0.5) * 0.04;
    // fountain rings disturb the water near each jet
    for (int k = 0; k < 6; k++) {
      vec2 fc = vec2(0.0, 8.0 + float(k) * 7.5); float r = length(wp.xz - fc);
      rip += normalize(wp.xz - fc + 0.001) * sin(r * 24.0 - T * 9.0) * exp(-r * 1.6) * 0.05;
    }
    vec3 n = normalize(vec3(rip.x, 1.0, rip.y));
    vec3 rr = reflect(rd, n); float tR;
    vec3 refl = scene(wp + n * 0.01, rr, tR);
    float fr = 0.04 + 0.96 * pow(1.0 - max(dot(-rd, n), 0.0), 5.0);
    vec3 deep = vec3(0.04, 0.1, 0.12);
    col = mix(deep, refl, clamp(fr * 1.8 + 0.25, 0.0, 1.0));
    // the stone lip of the pool
    col *= ss(1.6, 1.5, abs(wp.x)) * 0.25 + 0.75;
  }
  // fountain jets: arcs of droplets lit by the sky
  for (int k = 0; k < 6; k++) {
    vec3 base = vec3(0.0, -0.05, 8.0 + float(k) * 7.5);
    for (int j = 0; j < 14; j++) {
      float fj = float(j);
      float ph = fract(fj / 14.0 + T * 0.6 + float(k) * 0.37);
      float ang = 6.2832 * hash11(fj + float(k) * 20.0);
      vec3 v = vec3(0.12 * cos(ang), 1.0, 0.12 * sin(ang)) * 2.6;
      float tt = ph * 0.55;
      vec3 wp2 = base + v * tt + vec3(0.0, -4.9 * tt * tt, 0.0);
      float dep; vec2 sp = projP(wp2, ro, fw, 0.9, dep);
      if (dep < 0.3) continue;
      float rad = max(0.035 / dep / tan(0.45) * 960.0, 1.0);
      col += vec3(1.0, 0.97, 0.92) * 0.55 * exp(-dot(p - sp, p - sp) / (rad * rad)) * (1.0 - ph);
    }
  }
  col *= 0.8;
  col *= mix(1.0, 0.45, ss(150.0, -250.0, p.y) * ss(-800.0, -350.0, p.y));
  return col;
}` };

// 14 — وإن الفجار لفي جحيم. Night, at the lip of a black chasm. At first only darkness and a faint red breath
// from below; the camera tips forward and down, and far below rivers of molten rock move along the floor,
// lighting the walls from beneath. Smoke climbs out of the depth.
P.s14 = { note: 'cinematic: the camera tips over the edge of a black chasm; magma rivers far below', glsl: CINE_HEAD + /* glsl */ `
#define A AW_

const float DEP = 900.0;
float W(vec3 p) { return 70.0 + 0.06 * -p.y + 45.0 * vfbm(vec2(p.y * 0.006, p.z * 0.004), 4) + 18.0 * vfbm(vec2(p.y * 0.03, p.z * 0.03) + 5.0, 3); }
float map(vec3 p) {
  float wall = W(p) - abs(p.x);
  float d = min(max(p.y, wall), p.y + DEP);
  return d;
}
float magma(vec2 xz, out float flow) {
  vec2 q = xz * 0.006;
  float n = vfbm(q + vec2(0.0, T * 0.03), 5);
  float ch = 1.0 - abs(n - 0.5) * 2.0;
  flow = vfbm(xz * 0.03 + vec2(0.0, -T * 0.6), 4);
  return ss(0.82, 0.97, ch);
}
vec3 shade(vec2 p) {
  AW_ = warpA(0.08, 1, 0.45, 3);
  float tip = ease_(ss(0.08, 0.75, A));
  vec3 ro = vec3(-30.0, 25.0, -40.0 + 30.0 * A);
  vec3 fw = normalize(vec3(0.15, mix(-0.12, -2.2, tip), 1.0));
  vec3 rd = camRay(p, fw, 0.0, 1.0);
  vec3 col = vec3(0.006, 0.005, 0.008) + vec3(0.02, 0.015, 0.02) * ss(0.0, -0.3, -rd.y) * 0.0;
  // night sky above the rim: very dark, a few stars, a red cast low
  col += skyStars(rd, 2.0 * tan(0.5) / 1152.0) * 0.4 * ss(0.0, 0.2, rd.y);
  float t = 1.0, hit = 0.0;
  for (int i = 0; i < 110; i++) {
    float d = map(ro + rd * t);
    if (d < 0.002 * t) { hit = 1.0; break; }
    t += d * 0.6;
    if (t > 4000.0) break;
  }
  if (hit > 0.5) {
    vec3 w = ro + rd * t;
    vec2 e = vec2(0.5 + 0.001 * t, 0.0);
    vec3 n = normalize(vec3(map(w + e.xyy) - map(w - e.xyy), map(w + e.yxy) - map(w - e.yxy), map(w + e.yyx) - map(w - e.yyx)));
    float depth = clamp(-w.y / DEP, 0.0, 1.0);
    if (w.y < -DEP + 2.0) {
      float fl; float m = magma(w.xz, fl);
      vec3 crust = vec3(0.02, 0.012, 0.01) * (0.5 + vfbm(w.xz * 0.05, 4));
      vec3 hot = mix(vec3(1.4, 0.3, 0.04), vec3(2.6, 1.3, 0.35), ss(0.4, 0.8, fl));
      col = mix(crust + vec3(0.25, 0.05, 0.01) * ss(0.5, 0.8, 1.0 - abs(vfbm(w.xz * 0.006, 5) - 0.5) * 2.0), hot * (0.7 + 0.5 * fl), m);
    } else {
      // rock walls: dark basalt, lit from below by the glow (stronger the deeper), with strata
      float strata = 0.7 + 0.3 * vfbm(vec2(w.y * 0.08, w.z * 0.01), 3);
      vec3 rock = vec3(0.05, 0.04, 0.035) * strata * (0.6 + 0.6 * vfbm(w.yz * 0.1, 4));
      float up = max(-n.y, 0.0) * 0.6 + 0.4 * max(dot(n, normalize(vec3(-sign(w.x), -0.6, 0.0))), 0.0);
      vec3 glow = vec3(1.2, 0.32, 0.06) * pow(depth, 3.0) * (0.25 + 0.9 * up);
      col = rock * (0.03 + glow * 2.0) + rock * vec3(0.03, 0.03, 0.04) * max(n.y, 0.0);
    }
    // heat haze / smoke absorption with depth
    col = mix(col, vec3(0.05, 0.015, 0.008), (1.0 - exp(-t / 2500.0)) * 0.5);
  }
  // smoke climbing out of the depth: soft columns, lit red from below
  float sm = 0.0;
  for (int k = 0; k < 3; k++) {
    float fk = float(k);
    vec2 q = p * vec2(0.002, 0.0012) + vec2(fk * 3.1, -T * (0.05 + 0.02 * fk));
    float n = vfbm(q + vfbm(q * 2.0 + fk, 3) * 0.6, 5);
    sm += ss(0.5, 0.8, n) * (0.4 - 0.1 * fk);
  }
  vec3 smc = mix(vec3(0.03, 0.025, 0.025), vec3(0.3, 0.08, 0.03), ss(-960.0, 400.0, -p.y) * tip);
  col = mix(col, smc, clamp(sm, 0.0, 0.7) * (0.35 + 0.4 * tip));
  col *= mix(1.0, 0.65, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y));
  return col;
}
#undef A
` };

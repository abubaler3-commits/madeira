// al-ʿĀdiyāt (100), the "ad film" edition: every verse is cut like a commercial, two or more shots per verse, a hard
// cut on a recited word, a new camera angle at each cut (low tracking, extreme close-up, macro, drone top-down,
// frontal against the sun), slow motion, anamorphic flares, a warm/teal grade. The tafsir drives each shot: the
// horses' panting breath (ضبح), the hoof striking fire from rock (قدح), the charge at dawn, the dust, the plunge into
// the midst of the host. No riders, no people: the oath is by the horses.
import type { Plate } from './plates';
import { CINE_HEAD } from './plates-cine';
import { LIGHT_GLSL, MESH_PLATE_GLSL } from './horse-mesh';

export const AD: Record<string, Plate> = {};
const P = AD;

const AD_HEAD = CINE_HEAD + /* glsl */ `
float capR(vec2 p, vec2 a, vec2 b, float ra, float rb) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - mix(ra, rb, h); }
float ell(vec2 p, vec2 c, vec2 r) { return (length((p - c) / r) - 1.0) * min(r.x, r.y); }
float segDist(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
// commercial grade: teal in the shadows, warm highlights, a touch of contrast
vec3 adGrade(vec3 c) {
  float l = dot(c, vec3(0.3, 0.59, 0.11));
  c = mix(c, c * vec3(0.82, 0.97, 1.12), ss(0.35, 0.0, l) * 0.55);
  c = mix(c, c * vec3(1.08, 1.0, 0.9), ss(0.3, 0.9, l) * 0.5);
  return c;
}
// anamorphic flare: long horizontal streak + core glow
vec3 flareA(vec2 p, vec2 c, float I, vec3 tint) {
  vec2 d = p - c;
  return tint * I * (exp(-abs(d.y) / 2.5) * exp(-abs(d.x) / 700.0) * 0.7 + exp(-length(d) / 55.0) * 0.9 + exp(-length(d) / 260.0) * 0.25);
}
// a white pop on a hard cut (one or two frames)
float cutPop(float L, float tc) { return exp(-abs(L - tc) * 45.0) * 0.35; }
// the text band under the verse is kept darker
vec3 band(vec3 c, vec2 p) { return c * mix(1.0, 0.5, ss(80.0, -350.0, p.y) * ss(-750.0, -300.0, p.y)); }

// ---- a galloping horse, side view, in body units (1 = nose-to-rump about 1.4); faces +x; ground at y = -0.62
float legD(vec2 q, vec2 hip, float a1, float a2, float l1, float l2, float r1) {
  vec2 k = hip + l1 * vec2(sin(a1), -cos(a1));
  vec2 f = k + l2 * vec2(sin(a1 + a2), -cos(a1 + a2));
  float d = capR(q, hip, k, r1, r1 * 0.5);
  d = min(d, capR(q, k, f, r1 * 0.42, r1 * 0.33));
  return min(d, length(q - f) - r1 * 0.5);
}
float legCyc(float u, float fwd, float back) { // hip angle over a stride: stance sweeps back, swing returns forward
  return u < 0.42 ? mix(fwd, back, u / 0.42) : mix(back, fwd, ease_((u - 0.42) / 0.58));
}
float foldCyc(float u) { return u < 0.42 ? 0.0 : pow(sin(3.1416 * (u - 0.42) / 0.58), 0.8); }
float horseD(vec2 q, float ph) {
  float W = 6.2832;
  q.y -= 0.03 * sin(W * ph * 2.0 + 0.6);
  q = rot2(0.045 * sin(W * ph + 0.5)) * q;
  // barrel, deep chest, rounded quarters
  float d = ell(q, vec2(0.0, 0.01), vec2(0.36, 0.19));
  d = smin(d, ell(q, vec2(0.26, 0.0), vec2(0.2, 0.235)), 0.1);
  d = smin(d, ell(q, vec2(-0.28, 0.045), vec2(0.22, 0.225)), 0.1);
  d = smin(d, ell(q, vec2(-0.4, 0.13), vec2(0.12, 0.115)), 0.08);           // croup
  // neck: thick at the withers, arched, thinning to the poll
  float nk = 0.045 * sin(W * ph + 0.3);
  vec2 poll = vec2(0.55, 0.52 + nk), muz = vec2(0.79, 0.31 + nk);
  float neck = capR(q, vec2(0.22, 0.12), poll - vec2(0.03, 0.03), 0.165, 0.072);
  neck = smin(neck, ell(q, mix(vec2(0.22, 0.12), poll, 0.45) + vec2(-0.035, 0.05), vec2(0.13, 0.1)), 0.06);
  d = smin(d, neck, 0.07);
  // head: broad jaw tapering to the muzzle, ears pricked
  float head = capR(q, poll, muz, 0.075, 0.048);
  head = smin(head, ell(q, poll + vec2(0.035, -0.08), vec2(0.075, 0.07)), 0.04);
  head = smin(head, ell(q, muz + vec2(-0.01, -0.005), vec2(0.05, 0.045)), 0.02);
  d = smin(d, head, 0.035);
  d = min(d, capR(q, poll + vec2(-0.02, 0.02), poll + vec2(-0.045, 0.11), 0.022, 0.006));
  d = min(d, capR(q, poll + vec2(0.0, 0.02), poll + vec2(-0.01, 0.105), 0.02, 0.006));
  // mane and tail streaming in the wind of the run
  float mane = capR(q, vec2(0.18, 0.27), poll + vec2(-0.05, 0.0), 0.05, 0.025);
  mane += 0.035 * (vn(q * vec2(16.0, 7.0) + vec2(T * 6.0, 0.0)) - 0.35);
  d = min(d, mane);
  vec2 tp = vec2(-0.49, 0.16); float tail = 1e3;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    vec2 tn = tp + vec2(-0.065, -0.006 - 0.007 * fi + 0.028 * sin(W * ph * 2.0 - fi * 0.7));
    tail = smin(tail, capR(q, tp, tn, 0.04 + 0.006 * fi, 0.044 + 0.006 * fi), 0.03);
    tp = tn;
  }
  tail += 0.03 * (vn(q * vec2(9.0, 22.0) + vec2(T * 5.0, 0.0)) - 0.4);
  d = min(d, tail);
  // legs, rotary gallop: hind pair, then fore pair, then the gathered flight
  float offs[4]; offs[0] = 0.0; offs[1] = 0.09; offs[2] = 0.33; offs[3] = 0.44;
  for (int i = 0; i < 4; i++) {
    float u = fract(ph + offs[i]);
    if (i < 2) {
      // stifle to hock (gaskin, sloping back), hock to fetlock (cannon, forward)
      float a1 = legCyc(u, 0.2, -0.8) - 0.2, a2 = 0.45 + 0.9 * foldCyc(u);
      vec2 hip = vec2(-0.3, -0.06);
      vec2 k = hip + 0.32 * vec2(sin(a1), -cos(a1));
      vec2 f = k + 0.36 * vec2(sin(a1 + a2), -cos(a1 + a2));
      float l = capR(q, hip + vec2(0.04, 0.08), k, 0.11, 0.04);
      l = min(l, capR(q, k, f, 0.032, 0.026));
      l = min(l, ell(q, f + 0.035 * vec2(sin(a1 + a2 + 0.6), -cos(a1 + a2 + 0.6)), vec2(0.03, 0.026)));
      d = smin(d, l, 0.02);
    } else {
      // forearm, then cannon folding back from the knee in the swing
      float a1 = legCyc(u, 0.62, -0.45), a2 = -1.75 * foldCyc(u);
      vec2 hip = vec2(0.27, -0.1);
      vec2 k = hip + 0.3 * vec2(sin(a1), -cos(a1));
      vec2 f = k + 0.33 * vec2(sin(a1 + a2), -cos(a1 + a2));
      float l = capR(q, hip + vec2(0.0, 0.06), k, 0.08, 0.037);
      l = min(l, capR(q, k, f, 0.03, 0.024));
      l = min(l, ell(q, f + 0.03 * vec2(sin(a1 + a2 + 0.5), -cos(a1 + a2 + 0.5)), vec2(0.03, 0.026)));
      d = smin(d, l, 0.02);
    }
  }
  return d;
}
vec3 sparks(vec2 p, vec2 o, float age, float seed, float spread, float zoom) {
  vec3 acc = vec3(0.0);
  if (age < 0.0) return acc;
  for (int i = 0; i < 70; i++) {
    float fi = float(i);
    float a = 1.5708 + (hash11(fi * 1.7 + seed) - 0.5) * spread;
    float sp = (380.0 + 900.0 * hash11(fi * 3.1 + seed)) * zoom;
    vec2 v = vec2(cos(a), sin(a) * 0.8 + 0.2) * sp;
    float life = 0.35 + 0.7 * hash11(fi * 5.3 + seed);
    if (age > life) continue;
    vec2 g = vec2(0.0, -900.0) * zoom;
    vec2 x1 = o + v * age + 0.5 * g * age * age;
    vec2 x0 = o + v * max(age - 0.035, 0.0) + 0.5 * g * pow(max(age - 0.035, 0.0), 2.0);
    float d = segDist(p, x0, x1);
    float k = 1.0 - age / life;
    vec3 hot = mix(vec3(1.0, 0.25, 0.05), vec3(1.6, 1.1, 0.6), k);
    acc += hot * exp(-d * d / (2.0 * zoom)) * k * 1.4;
  }
  return acc;
}
// ---- a 3D galloping horse (body units: nose to rump about 1.3, hooves at y -0.7), faces +x, z is its left/right
float sdEll(vec3 p, vec3 r) { float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / max(k1, 1e-5); }
float sdCap(vec3 p, vec3 a, vec3 b, float ra, float rb) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - mix(ra, rb, h); }
float hLegCyc(float u, float fwd, float back) { return u < 0.42 ? mix(fwd, back, u / 0.42) : mix(back, fwd, ease_((u - 0.42) / 0.58)); }
float hFold(float u) { return u < 0.42 ? 0.0 : pow(sin(3.1416 * (u - 0.42) / 0.58), 0.8); }
// a horse's head: a long wedge, deep cheeks at the top tapering to a soft muzzle, flat face, flared nostrils
float headSD(vec3 q, vec3 poll, vec3 muz) {
  vec3 top = poll + vec3(0.01, -0.03, 0.0);
  vec3 a = muz - top; float la = length(a); vec3 ax = a / la;
  vec3 up = normalize(vec3(-ax.y, ax.x, 0.0));          // the face side (forehead, nose bridge)
  vec3 r = q - top;
  float t = dot(r, ax);
  float u = clamp(t / la, 0.0, 1.0);
  float ov = t < 0.0 ? -t : max(t - la, 0.0);
  float ry = mix(0.1, 0.05, ss(0.0, 1.0, u));
  float rz = mix(0.066, 0.04, ss(0.0, 0.9, u));
  // the cheek and jaw sit behind/below the axis near the top; the face line stays straight
  float sh = -0.04 * (1.0 - ss(0.0, 0.55, u));
  float v = dot(r, up) - sh;
  float w = q.z;
  vec2 e = vec2(v / ry, w / rz);
  // flatter face: squash the front half toward a plane
  if (v > 0.0) e.x *= 1.0 + 0.25 * ss(0.3, 0.9, abs(w) / rz);
  float dc = (length(e) - 1.0) * min(ry, rz);
  float d = length(vec2(max(dc, 0.0), ov)) + min(max(dc, ov), 0.0);
  // round muzzle end and chin
  d = smin(d, sdEll(q - muz + ax * 0.02 + up * 0.005, vec3(0.045, 0.048, 0.042)), 0.04);
  d = smin(d, sdEll(q - top - ax * 0.1 + up * 0.075, vec3(0.09, 0.08, 0.062)), 0.05);
  // nostrils: shallow dents on each side of the muzzle front
  vec3 nq = q - muz - ax * 0.03 - up * 0.01; nq.z = abs(nq.z) - 0.03;
  d = max(d, -(length(nq / vec3(0.022, 0.014, 0.012)) - 1.0) * 0.012);
  // eyes: a small bulge high on the sides
  vec3 eq = q - top - ax * 0.07 - up * 0.03; eq.z = abs(eq.z) - 0.05;
  d = max(d, -(length(eq) - 0.011));
  return d;
}
float HMAT; // 0 coat, 1 mane/tail, 2 hoof
float horse3(vec3 q, float ph) {
  float W = 6.2832;
  q.y -= 0.03 * sin(W * ph * 2.0 + 0.6);
  q.xy = rot2(0.045 * sin(W * ph + 0.5)) * q.xy;
  float d = sdEll(q - vec3(0.0, 0.01, 0.0), vec3(0.37, 0.19, 0.165));
  d = smin(d, sdEll(q - vec3(0.25, -0.02, 0.0), vec3(0.17, 0.22, 0.15)), 0.1);
  d = smin(d, sdEll(q - vec3(-0.29, 0.02, 0.0), vec3(0.2, 0.2, 0.165)), 0.1);
  d = smin(d, sdEll(q - vec3(-0.34, 0.1, 0.0), vec3(0.16, 0.09, 0.12)), 0.08);
  d = smin(d, sdEll(q - vec3(0.12, 0.16, 0.0), vec3(0.14, 0.06, 0.08)), 0.08);
  float nk = 0.045 * sin(W * ph + 0.3);
  vec3 poll = vec3(0.55, 0.53 + nk, 0.0), muz = vec3(0.86, 0.26 + nk, 0.0);
  vec3 nq = q; nq.z *= 1.35;
  float neck = sdCap(nq, vec3(0.2, 0.1, 0.0), poll - vec3(0.02, 0.06, 0.0), 0.17, 0.088);
  d = smin(d, neck, 0.07);
  float head = headSD(q, poll, muz);
  d = smin(d, head, 0.06);
  vec3 eq = q; eq.z = abs(eq.z);
  d = smin(d, sdCap(eq, poll + vec3(-0.015, 0.0, 0.03), poll + vec3(0.0, 0.085, 0.04), 0.022, 0.007), 0.015);
  d = smin(d, sdEll(q - vec3(0.36, 0.38 + 0.6 * nk, 0.0), vec3(0.17, 0.07, 0.06)), 0.07);
  HMAT = 0.0;
  // mane: a thin crest along the top of the neck, hair blown back
  vec3 mq = q - vec3(0.0, 0.0, 0.0);
  float mane = sdCap(mq, vec3(0.17, 0.28, 0.0), poll + vec3(-0.05, 0.01, 0.0), 0.045, 0.022);
  mane = max(mane, abs(q.z) - 0.03) + 0.025 * (vn(vec2(q.x * 30.0, q.z * 20.0) + vec2(T * 3.0, 0.0)) - 0.4);
  // tail
  vec3 tp = vec3(-0.45, 0.15, 0.0); float tail = sdCap(q, vec3(-0.38, 0.13, 0.0), tp, 0.05, 0.035);
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    vec3 tn = tp + vec3(-0.065, -0.006 - 0.007 * fi + 0.028 * sin(W * ph * 2.0 - fi * 0.7), 0.01 * sin(W * ph + fi));
    tail = smin(tail, sdCap(q, tp, tn, 0.022 + 0.006 * fi, 0.028 + 0.006 * fi), 0.02);
    tp = tn;
  }
  tail += 0.035 * (vn(vec2(q.y * 26.0, q.z * 26.0) + vec2(q.x * 3.0, T * 2.0)) - 0.4) + 0.01;
  float hair = min(mane, tail);
  // legs
  float offs[4]; offs[0] = 0.0; offs[1] = 0.09; offs[2] = 0.33; offs[3] = 0.44;
  float lg = 1e3, hoof = 1e3;
  for (int i = 0; i < 4; i++) {
    float u = fract(ph + offs[i]);
    float sz = mod(float(i), 2.0) < 0.5 ? -0.095 : 0.095;
    vec3 hip, k, f, g; float a1, a2, a3;
    if (i < 2) {
      a1 = hLegCyc(u, 0.2, -0.8) - 0.15; a2 = 0.5 + 0.85 * hFold(u); a3 = -0.75 - 0.5 * hFold(u);
      hip = vec3(-0.3, -0.04, sz);
      k = hip + 0.34 * vec3(sin(a1), -cos(a1), 0.0);
      f = k + 0.27 * vec3(sin(a1 + a2 - 0.55), -cos(a1 + a2 - 0.55), 0.0);
      g = f + 0.1 * vec3(sin(a1 + a2 + a3 + 0.4), -cos(a1 + a2 + a3 + 0.4), 0.0);
      lg = smin(lg, sdCap(q, hip + vec3(0.05, 0.08, 0.0), k, 0.11, 0.042), 0.03);
      lg = smin(lg, length(q - k - vec3(-0.015, 0.0, 0.0)) - 0.038, 0.02);
    } else {
      a1 = hLegCyc(u, 0.62, -0.45); a2 = -1.7 * hFold(u); a3 = 0.6 + 0.4 * hFold(u);
      hip = vec3(0.26, -0.08, sz * 0.85);
      k = hip + 0.3 * vec3(sin(a1), -cos(a1), 0.0);
      f = k + 0.27 * vec3(sin(a1 + a2), -cos(a1 + a2), 0.0);
      g = f + 0.1 * vec3(sin(a1 + a2 + a3), -cos(a1 + a2 + a3), 0.0);
      lg = smin(lg, sdCap(q, hip + vec3(0.0, 0.1, 0.0), k, 0.085, 0.04), 0.03);
      lg = smin(lg, length(q - k) - 0.036, 0.015);
    }
    lg = smin(lg, sdCap(q, k, f, 0.028, 0.022), 0.015);
    lg = smin(lg, length(q - f) - 0.03, 0.012);
    lg = smin(lg, sdCap(q, f, g, 0.024, 0.026), 0.01);
    vec3 hd = normalize(g - f);
    hoof = min(hoof, sdCap(q, g, g + hd * 0.06, 0.03, 0.042));
  }
  d = smin(d, lg, 0.03);
  float m = min(d, min(hair, hoof));
  HMAT = m == hair ? 1.0 : (m == hoof ? 2.0 : 0.0);
  return m;
}
vec3 horseN(vec3 q, float ph) {
  vec2 e = vec2(0.003, -0.003);
  return normalize(e.xyy * horse3(q + e.xyy, ph) + e.yyx * horse3(q + e.yyx, ph) + e.yxy * horse3(q + e.yxy, ph) + e.xxx * horse3(q + e.xxx, ph));
}
// trace a horse placed at hp, heading angle hd (around y), scale hs; returns t or -1, and the local hit
float traceHorse(vec3 ro, vec3 rd, vec3 hp, float hd, float hs, float ph, out vec3 lq, out vec3 lrd) {
  vec3 o = (ro - hp) / hs; o.xz = rot2(hd) * o.xz;
  vec3 d = rd; d.xz = rot2(hd) * d.xz;
  lrd = d;
  // bounding sphere
  vec3 c = vec3(0.0, -0.05, 0.0); float R = 1.05;
  vec3 oc = o - c; float b = dot(oc, d), cc = dot(oc, oc) - R * R, h = b * b - cc;
  if (h < 0.0) return -1.0;
  h = sqrt(h); float t = max(-b - h, 0.0), tE = -b + h;
  for (int i = 0; i < 70; i++) {
    vec3 x = o + d * t;
    float s = horse3(x, ph);
    if (s < 0.0015) { lq = x; return t * hs; }
    t += s * 0.9;
    if (t > tE) break;
  }
  return -1.0;
}
// shade a horse hit: dark bay coat with sheen, strong rim against the low sun, sky fill
vec3 shadeHorse(vec3 lq, vec3 lrd, float ph, vec3 sunL, vec3 sunC, vec3 skyC) {
  float mat = HMAT;
  horse3(lq, ph); mat = HMAT;
  vec3 n = horseN(lq, ph);
  vec3 v = -lrd;
  vec3 base = mat == 1.0 ? vec3(0.025, 0.018, 0.014) : (mat == 2.0 ? vec3(0.04, 0.035, 0.03) : vec3(0.13, 0.065, 0.035));
  if (mat == 0.0) {
    base = mix(base, vec3(0.03, 0.022, 0.018), ss(-0.3, -0.42, lq.y));             // black lower legs
    base = mix(base, vec3(0.05, 0.03, 0.022), ss(0.74, 0.86, lq.x) * ss(0.42, 0.3, lq.y)); // dark muzzle
    base *= 0.85 + 0.3 * vn(lq.xy * vec2(40.0, 140.0) + lq.z * 30.0);               // short coat, laid along the body
  }
  float dif = max(dot(n, sunL), 0.0);
  float wrap = max(dot(n, sunL) * 0.5 + 0.5, 0.0);
  float fres = pow(1.0 - max(dot(n, v), 0.0), 5.0);
  float back = pow(max(dot(-v, sunL), 0.0), 2.0);
  vec3 hlf = normalize(sunL + v);
  float spec = pow(max(dot(n, hlf), 0.0), 40.0) * (mat == 0.0 ? 0.35 : 0.0);
  float ao = clamp(horse3(lq + n * 0.04, ph) / 0.04, 0.0, 1.0);
  vec3 c = base * (sunC * dif * 1.1 + skyC * (0.25 + 0.35 * n.y) * ao);
  c += sunC * spec;
  c += sunC * fres * (0.2 + 0.9 * back) * (0.4 + 0.6 * wrap) * (mat == 1.0 ? 0.8 : 1.0);
  return c;
}

// ---- a photographic 3D desert: sand heightfield, up to 5 galloping horses, volumetric backlit dust, low sun
// configure the globals, then call world(ro, rd)
int NH; vec3 HP[5]; float HPH[5]; float HHD[5]; float HSC[5];
vec3 SUNL; vec3 SUNC; vec3 SKYC; float DUSTK; float DUSTH; float HAZE; float SKYS = 1.0; float DT0 = 0.0; float DT1 = 60.0;
bool SETUP = false; vec3 CRO = vec3(0.0); vec3 CFW = vec3(0.0, 0.0, 1.0); float CFOV = 1.0;
float NIGHT = 0.0; float MOONR = 0.03; vec3 HORC = vec3(1.0, 0.66, 0.38) * 0.9; vec3 MIDC = vec3(0.32, 0.38, 0.55); vec3 ZENC = vec3(0.1, 0.13, 0.25); vec3 FOGC = vec3(0.5, 0.42, 0.38); vec3 FOGS = vec3(1.0, 0.7, 0.42) * 0.9;
float ROCKX = -1e5; int GROUNDM = 0; float DUNEK = 0.0; float LODT = 0.0; float SHR = 40.0; vec3 FLASHP = vec3(0.0); float FLASHI = 0.0;
${LIGHT_GLSL}
${MESH_PLATE_GLSL}
vec3 vorI(vec2 x) { vec2 i = floor(x), f = fract(x); float d1 = 9.0, d2 = 9.0, id = 0.0; for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { vec2 g = vec2(float(a), float(b)); vec2 o = hash22(i + g) * 0.8 + 0.1; float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; id = h21(i + g + 7.7); } else if (d < d2) d2 = d; } return vec3(d1, d2, id); }
// natural rocky desert: uneven ground, flint stones of many sizes half buried in sand, gravel between
vec2 rockW(vec2 xz) { return xz + 0.14 * vec2(vn(xz * 3.1), vn(xz * 3.1 + 3.3)) + 0.05 * vec2(vn(xz * 11.0 + 1.7), vn(xz * 11.0 + 9.1)) - 0.095; }
// stone profile: flat-ish top, steep broken flanks, a lumpy cap; d and r in cell units
float stoneP(float d, float r, float lump) { float k = clamp((r - d) / (r * 0.4), 0.0, 1.0); return k * k * (3.0 - 2.0 * k) * (0.75 + 0.5 * lump); }
float rockyH(vec2 xz) {
  float g = 0.06 * vfbm(xz * 0.5, 3) - 0.03;
  vec2 w = rockW(xz);
  vec3 a = vorI(w * 2.0);
  float ra = (0.2 + 0.2 * fract(a.z * 7.3));
  float lump = vn(xz * 14.0 + a.z * 30.0);
  float big = a.z < 0.38 ? (0.035 + 0.07 * fract(a.z * 13.1)) * stoneP(a.x, ra, lump) : 0.0;
  vec3 b = vorI(w * 6.0 + 1.3);
  float rb = 0.22 + 0.15 * fract(b.z * 5.7);
  float mid = b.z < 0.33 ? 0.02 * stoneP(b.x, rb, vn(xz * 30.0 + b.z * 9.0)) : 0.0;
  vec3 c = vorI(xz * 19.0 + 4.1);
  float grav = c.z < 0.5 ? 0.006 * stoneP(c.x, 0.3, 0.5) : 0.0;
  return g + max(big, max(mid, grav));
}
float rockyMask(vec2 xz) {
  vec2 w = rockW(xz);
  vec3 a = vorI(w * 2.0); float ra = 0.2 + 0.2 * fract(a.z * 7.3);
  vec3 b = vorI(w * 6.0 + 1.3); float rb = 0.22 + 0.15 * fract(b.z * 5.7);
  vec3 c = vorI(xz * 19.0 + 4.1);
  float m = a.z < 0.38 ? ss(ra, ra * 0.8, a.x) : 0.0;
  m = max(m, b.z < 0.33 ? ss(rb, rb * 0.78, b.x) : 0.0);
  m = max(m, c.z < 0.5 ? ss(0.3, 0.2, c.x) * 0.8 : 0.0);
  return m;
}
float rockM(vec2 xz) { return ROCKX < -1e4 ? 1.0 : ss(ROCKX, ROCKX + 0.5, xz.x + 0.35 * vn(xz * 2.0) - 0.17); }
vec2 vorC(vec2 x) { vec2 i = floor(x), f = fract(x); float d1 = 9.0, d2 = 9.0; for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { vec2 g = vec2(float(a), float(b)); vec2 o = hash22(i + g) * 0.8 + 0.1; float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } return vec2(d1, d2); }
float sandH(vec2 xz) {
  if (GROUNDM == 1) {
    float m = rockM(xz);
    float sand = 0.012 * sin(dot(xz, vec2(0.8, 0.6)) * 9.0 + 3.0 * vn(xz * 0.7)) + 0.03 * vn(xz * 0.9);
    if (m <= 0.0) return sand;
    return sand + m * rockyH(xz);
  }
  float r = 0.018 * sin(dot(xz, vec2(0.8, 0.6)) * 9.0 + 3.0 * vn(xz * 0.7) + 7.0 * vn(xz * 0.21)) * (0.6 + 0.4 * vn(xz * 0.3)) * ss(30.0, 6.0, LODT);
  float h = r + 0.05 * vn(xz * 0.9) + 0.35 * vfbm(xz * 0.035, 3);
  if (DUNEK > 0.0) h += DUNEK * (ridged(xz * vec2(0.012, 0.02), 4) - 0.4);
  return h;
}
vec3 sandN(vec2 xz) { float e = GROUNDM == 1 ? 0.006 : 0.02; return normalize(vec3(sandH(xz - vec2(e, 0.0)) - sandH(xz + vec2(e, 0.0)), 2.0 * e, sandH(xz - vec2(0.0, e)) - sandH(xz + vec2(0.0, e)))); }
float traceSand(vec3 ro, vec3 rd) {
  if (rd.y > 0.02) return -1.0;
  float t = 0.05, lh = 0.0, ly = 0.0;
  float tM = 400.0;
  for (int i = 0; i < 140; i++) {
    vec3 x = ro + rd * t; float h = x.y - sandH(x.xz);
    if (h < 0.0) {
      float a = lh, b = t;
      for (int j = 0; j < 6; j++) { float m = 0.5 * (a + b); vec3 y = ro + rd * m; if (y.y - sandH(y.xz) < 0.0) b = m; else a = m; }
      return 0.5 * (a + b);
    }
    lh = t; ly = h;
    t += max(0.02, 0.45 * h) + t * 0.035;
    if (t > tM) break;
  }
  return rd.y < -0.002 ? min(t, tM) : -1.0;
}
// soft shadow of the horses on a world point toward the sun
float horseShadow(vec3 x) {
  float s = 1.0;
  for (int i = 0; i < 5; i++) {
    if (i >= NH) break;
    vec3 o = (x - HP[i]) / HSC[i]; o.xz = rot2(HHD[i]) * o.xz;
    vec3 d = SUNL; d.xz = rot2(HHD[i]) * d.xz;
    vec3 oc = o - vec3(0.0, -0.05, 0.0); float b = dot(oc, d), h = b * b - dot(oc, oc) + 1.1;
    if (h < 0.0 || -b + sqrt(h) < 0.0) continue;
    float t = max(-b - sqrt(h), 0.02);
    for (int k = 0; k < 40; k++) {
      float dd = horse3(o + d * t, HPH[i]);
      s = min(s, 6.0 * dd / t);
      t += clamp(dd, 0.02, 0.35);
      if (s < 0.02 || t > 12.0) break;
    }
  }
  return clamp(s, 0.0, 1.0);
}
void setNight() { NIGHT = 1.0; HORC = vec3(0.07, 0.09, 0.15); MIDC = vec3(0.025, 0.035, 0.075); ZENC = vec3(0.006, 0.009, 0.022);
  FOGC = vec3(0.04, 0.055, 0.1); FOGS = vec3(0.32, 0.4, 0.58); }
void setNoon() { HORC = vec3(1.0, 0.86, 0.66) * 1.1; MIDC = vec3(0.62, 0.72, 0.86); ZENC = vec3(0.3, 0.45, 0.75);
  FOGC = vec3(0.95, 0.8, 0.6); FOGS = vec3(1.0, 0.86, 0.65); }
vec3 skyCol(vec3 rd) {
  float e = rd.y * SKYS;
  vec3 c = mix(HORC, MIDC, ss(-0.02, 0.35, e));
  c = mix(c, ZENC, ss(0.3, 0.9, e));
  float sd = max(dot(rd, SUNL), 0.0);
  if (NIGHT > 0.5) {
    // stars, finer and fainter toward the horizon
    vec2 sv = vec2(atan(rd.x, rd.z), rd.y) * 900.0;
    vec2 cell = floor(sv); float hs = h21(cell);
    float st = step(0.996, hs) * ss(0.6, 0.0, length(fract(sv) - 0.5)) * (0.4 + 1.6 * h21(cell + 7.0));
    c += vec3(0.75, 0.82, 1.0) * st * ss(0.0, 0.12, rd.y) * 0.8;
    // the moon: a large telephoto disc with maria, a cool halo
    float ang = acos(clamp(dot(rd, SUNL), -1.0, 1.0));
    vec3 ax = normalize(cross(SUNL, vec3(0.0, 1.0, 0.0))); vec3 ay = cross(ax, SUNL);
    vec2 mq = vec2(dot(rd, ax), dot(rd, ay)) / MOONR;
    float r2m = dot(mq, mq);
    float disc = ss(1.0, 0.99, sqrt(r2m));
    vec2 sq = mq / (0.35 + 0.65 * sqrt(max(1.0 - r2m, 0.0)));
    float mar = ss(0.46, 0.62, vfbm(sq * 1.4 + 3.0, 5));
    vec2 cv = vorC(sq * 7.0); float crat = ss(0.08, 0.0, abs(cv.x - 0.22)) * 0.25 - ss(0.2, 0.0, cv.x) * 0.15;
    float limb = 0.55 + 0.45 * pow(max(1.0 - r2m, 0.0), 0.35);
    vec3 mc = vec3(1.0, 0.97, 0.9) * limb * (1.0 - 0.24 * mar + crat * (1.0 - mar)) * (0.9 + 0.1 * vn(sq * 40.0));
    c = mix(c, mc * 1.05, disc);
    c += SUNC * (0.06 * exp(-ang / (MOONR * 1.3)) + 0.03 * exp(-ang / (MOONR * 8.0))) * (1.0 - disc);
  } else {
    c += SUNC * (0.08 * pow(sd, 8.0) + 0.35 * pow(sd, 120.0) + 6.0 * ss(0.99985, 0.99995, sd));
  }
  return c;
}
// density of the dust kicked up by the horses: trails behind each, low and boiling
float dustD(vec3 x) {
  float d = 0.0;
  for (int i = 0; i < 5; i++) {
    if (i >= NH) break;
    vec3 r = x - HP[i]; r.xz = rot2(HHD[i]) * r.xz; r /= HSC[i];
    float behind = -r.x;
    float w = 0.35 + 0.12 * max(behind, 0.0);
    float tr = ss(-0.4, 0.4, behind) * exp(-max(behind, 0.0) * 0.09) * exp(-r.z * r.z / (w * w)) * exp(-max(x.y, 0.0) / (DUSTH * (0.4 + 0.12 * max(behind, 0.0))));
    d += tr;
  }
  float n = 0.5 * vfbm(x.xy * vec2(0.3, 0.42) / max(DUSTH * 0.6, 1.0) + vec2(x.z * 0.13 + T * 0.18, -T * 0.25), 4) + 0.5 * vfbm(x.xz * 0.4 + vec2(T * 0.2, 0.0), 3);
  float n2 = vn(x.xz * 1.6 + vec2(x.y * 0.9, 0.0) - T * 0.5);
  return d * ss(0.25, 0.75, n * 0.8 + n2 * 0.35) * DUSTK;
}
// the scanned horse, lit like everything else: black coat, a soft sheen, a hot rim against the light
vec3 shadeMesh(vec3 x, vec3 n, vec3 alb, vec3 rd) {
  alb = pow(alb, vec3(2.2));
  float sh = meshShadow(x + n * 0.04 + SUNL * 0.06);
  vec3 v = -rd, hv = normalize(SUNL + v);
  float ndl = dot(n, SUNL), wrap = max((ndl + 0.3) / 1.3, 0.0);
  float r2 = 0.33 * 0.33, ndh = max(dot(n, hv), 0.0), dd = ndh * ndh * (r2 * r2 - 1.0) + 1.0;
  float spec = r2 * r2 / (3.14159 * dd * dd) * 0.25 * (0.04 + 0.96 * pow(1.0 - max(dot(hv, v), 0.0), 5.0)) * max(ndl, 0.0);
  float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
  float back = pow(max(dot(rd, SUNL), 0.0), 3.0);
  vec3 c = alb * (SUNC * wrap * sh * 1.1 + SKYC * (0.45 + 0.4 * n.y));
  c += SUNC * spec * sh * 1.4;
  c += SUNC * fres * (0.06 + 1.1 * back) * mix(0.35, 1.0, sh) + SKYC * fres * 0.25;
  if (FLASHI > 0.0) { vec3 fl = FLASHP - x; float fd = length(fl); c += (alb + 0.03) * vec3(1.0, 0.5, 0.18) * FLASHI * max(dot(n, fl / fd), 0.0) / (1.0 + fd * fd * 6.0); }
  return c;
}
vec3 world(vec3 ro, vec3 rd, vec2 p) {
  float tH = 1e9; int hi = -1; vec3 lq, lrd, bq, brd;
  vec3 gA, gN; float gT = 0.0, gC = 0.0;
  bool gb = gbRead(p, gA, gN, gT, gC);
  if (GBON < 0.5) for (int i = 0; i < 5; i++) {
    if (i >= NH) break;
    float t = traceHorse(ro, rd, HP[i], HHD[i], HSC[i], HPH[i], bq, brd);
    if (t > 0.0 && t < tH) { tH = t; hi = i; lq = bq; lrd = brd; }
  }
  float tS = traceSand(ro, rd);
  vec3 col; float tEnd;
  if (hi >= 0 && (tS < 0.0 || tH < tS)) {
    float ph = 0.0; for (int i = 0; i < 5; i++) if (i == hi) ph = HPH[i];
    col = shadeHorse(lq, lrd, ph, normalize(vec3(rot2(0.0) * SUNL.xz, SUNL.y).xzy), SUNC, SKYC);
    // rotate the sun into the horse frame
    vec3 sl = SUNL; for (int i = 0; i < 5; i++) if (i == hi) sl.xz = rot2(HHD[i]) * sl.xz;
    col = shadeHorse(lq, lrd, ph, sl, SUNC, SKYC);
    tEnd = tH;
  } else if (tS > 0.0) {
    LODT = tS / max(abs(rd.y) * 3.0 + 0.3, 0.3); vec3 x = ro + rd * tS; vec3 n = sandN(x.xz); LODT = 0.0;
    float grain = 0.85 + 0.3 * h21(floor(x.xz * 300.0));
    vec3 alb = vec3(0.62, 0.42, 0.27) * grain;
    float rk = 0.0;
    if (GROUNDM == 1) {
      rk = rockM(x.xz);
      float onStone = rockyMask(x.xz);
      float sid = vorI(rockW(x.xz) * 2.0).z; vec3 stoneC = mix(vec3(0.32, 0.28, 0.24), vec3(0.62, 0.54, 0.44), fract(sid * 17.3) * 0.7 + 0.3 * vn(x.xz * 3.0 + 5.0)) * (0.75 + 0.35 * vn(x.xz * 40.0));
      stoneC = mix(stoneC, vec3(0.1, 0.085, 0.075), ss(0.6, 0.9, vn(x.xz * 11.0 + 2.0)) * 0.35);
      vec3 crev = vec3(0.5, 0.36, 0.24) * (0.8 + 0.25 * h21(floor(x.xz * 250.0)));
      alb = mix(alb, mix(crev, stoneC, onStone), rk);
    }
    float dif = max(dot(n, SUNL), 0.0);
    float sh = GBON > 0.5 ? meshShadow(x + n * 0.02) : (tS < SHR ? horseShadow(x + n * 0.02) : 1.0);
    col = alb * (SUNC * dif * sh * 1.2 + SKYC * (0.35 + 0.25 * n.y));
    if (GROUNDM == 1) col += SUNC * 0.6 * rk * pow(max(dot(reflect(rd, n), SUNL), 0.0), 24.0) * sh;
    if (FLASHI > 0.0) { vec3 fl = FLASHP - x; float fd = length(fl); col += (alb + 0.15) * vec3(1.0, 0.5, 0.18) * FLASHI * max(dot(n, fl / fd), 0.0) / (1.0 + fd * fd * 6.0); }
    float glint = step(0.9993, h21(floor(x.xz * 600.0) + floor(T * 8.0))) * pow(max(dot(reflect(rd, n), SUNL), 0.0), 8.0);
    col += SUNC * glint * 1.2 * sh * ss(12.0, 1.0, tS);
    tEnd = tS;
  } else { col = skyCol(rd); tEnd = 400.0; }
  if (gb && (tS < 0.0 || gT < tS + 0.05)) {
    vec3 hc = shadeMesh(ro + rd * gT, gN, gA, rd);
    col = mix(col, hc, clamp(gC, 0.0, 1.0)); if (gC > 0.5) tEnd = gT;
  }
  // aerial haze toward the sun
  float fog = (1.0 - exp(-tEnd * HAZE)) * (tEnd > 399.0 ? ss(0.5, 0.0, rd.y * SKYS) * 0.8 : 1.0);
  vec3 fogC = mix(FOGC, FOGS, pow(max(dot(rd, SUNL), 0.0), 6.0));
  col = mix(col, fogC, fog);
  // the dust volume, lit from behind
  if (DUSTK > 0.0) {
    float tMax = min(tEnd, DT1), dt = max(tMax - DT0, 0.0) / 36.0;
    float tr = 1.0; vec3 acc = vec3(0.0);
    float t = DT0 + dt * (0.35 + 0.3 * h21(p + fract(T) * 31.0));
    float ph = pow(max(dot(rd, SUNL), 0.0), 5.0) * 1.6 + 0.12;
    for (int k = 0; k < 36; k++) {
      vec3 x = ro + rd * t;
      if (x.y < 4.0 + 4.0 * DUSTH) {
        float dd = dustD(x);
        if (dd > 0.002) {
          vec3 li = SUNC * ph * (0.6 + 0.4 * ss(0.0, 2.5, x.y)) + SKYC * 0.4;
          acc += tr * dd * dt * li * mix(vec3(1.0, 0.78, 0.58), vec3(0.85, 0.92, 1.05), NIGHT) * 0.5;
          tr *= exp(-dd * dt * 1.3);
        }
      }
      t += dt;
    }
    col = col * tr + acc;
  }
  return col;
}

// hoof sole of leg i in the horse's local frame (mirrors horse3's legs, body bob included)
vec3 hoofL(int i, float ph) {
  float offs = i == 0 ? 0.0 : (i == 1 ? 0.09 : (i == 2 ? 0.33 : 0.44));
  float u = fract(ph + offs);
  float sz = mod(float(i), 2.0) < 0.5 ? -0.095 : 0.095;
  vec3 hip, k, f, g; float a1, a2, a3;
  if (i < 2) {
    a1 = hLegCyc(u, 0.2, -0.8) - 0.15; a2 = 0.5 + 0.85 * hFold(u); a3 = -0.75 - 0.5 * hFold(u);
    hip = vec3(-0.3, -0.04, sz); k = hip + 0.34 * vec3(sin(a1), -cos(a1), 0.0);
    f = k + 0.27 * vec3(sin(a1 + a2 - 0.55), -cos(a1 + a2 - 0.55), 0.0);
    g = f + 0.1 * vec3(sin(a1 + a2 + a3 + 0.4), -cos(a1 + a2 + a3 + 0.4), 0.0);
  } else {
    a1 = hLegCyc(u, 0.62, -0.45); a2 = -1.7 * hFold(u); a3 = 0.6 + 0.4 * hFold(u);
    hip = vec3(0.26, -0.08, sz * 0.85); k = hip + 0.3 * vec3(sin(a1), -cos(a1), 0.0);
    f = k + 0.27 * vec3(sin(a1 + a2), -cos(a1 + a2), 0.0);
    g = f + 0.1 * vec3(sin(a1 + a2 + a3), -cos(a1 + a2 + a3), 0.0);
  }
  g += normalize(g - f) * 0.06;
  return g + vec3(0.0, 0.03 * sin(6.2832 * ph * 2.0 + 0.6), 0.0);
}
vec3 toWorld(int h, vec3 l) { vec3 w = l * HSC[h]; w.xz = rot2(-HHD[h]) * w.xz; return HP[h] + w; }
float headTo(vec2 dxz) { return atan(dxz.y, dxz.x); }
// a burst of streaking particles from c (world), age in seconds: sparks (hot) or grains (sand)
vec3 burst(vec2 p, vec3 c, float age, float seed, vec3 ro, vec3 fw, float fov, vec3 bias, float spd, float hot) {
  vec3 acc = vec3(0.0);
  if (age < 0.0 || age > 0.9) return acc;
  for (int k = 0; k < 34; k++) {
    float fk = float(k);
    vec3 hh = hash33(vec3(seed, fk, 3.7));
    float life = hot > 0.5 ? 0.18 + 0.4 * hh.x : 0.4 + 0.4 * hh.x;
    if (age > life) continue;
    vec3 dir = normalize((hash33(vec3(fk, seed, 1.3)) * 2.0 - 1.0) * vec3(1.0, 0.5, 1.0) + vec3(0.0, 0.75, 0.0) + bias);
    vec3 v = dir * spd * (0.35 + 0.65 * hh.y);
    float a0 = age, a1 = max(age - (hot > 0.5 ? 0.06 : 0.006), 0.0);
    vec3 p0 = c + v * a0 + vec3(0.0, -4.9, 0.0) * a0 * a0, p1 = c + v * a1 + vec3(0.0, -4.9, 0.0) * a1 * a1;
    float d0, d1; vec2 s0 = projP(p0, ro, fw, fov, d0), s1 = projP(p1, ro, fw, fov, d1);
    if (d0 < 0.05 || d1 < 0.05) continue;
    float w = clamp((hot > 0.5 ? 0.0025 : 0.004) / d0 / tan(fov * 0.5) * 960.0, 0.7, 4.0);
    float d = segDist(p, s0, s1);
    float fade = pow(1.0 - age / life, 1.5);
    vec3 cc = hot > 0.5 ? mix(vec3(1.0, 0.3, 0.05), vec3(1.0, 0.92, 0.75), fade * fade) * 7.0 : vec3(0.62, 0.5, 0.38) * 0.45;
    acc += cc * fade * exp(-d * d / (w * w));
  }
  return acc;
}
// a dawn sky over a desert horizon at height hy, sun at sp
vec3 dawn(vec2 p, float hy, vec2 sp, float lift) {
  float e = (p.y - hy) / 900.0;
  vec3 c = mix(vec3(1.0, 0.62, 0.32), vec3(0.42, 0.45, 0.6), ss(0.0, 0.45, e));
  c = mix(c, vec3(0.14, 0.17, 0.3), ss(0.35, 1.1, e));
  c += vec3(1.0, 0.75, 0.45) * (0.6 + 0.6 * lift) * exp(-length(p - sp) / 240.0);
  c += vec3(1.0, 0.9, 0.7) * 1.2 * lift * exp(-length(p - sp) / 45.0);
  return c;
}
`;

// intro — before sunrise, through a long lens: a flat horizon, the sky barely warm; far off a line of horses runs
// in its own dust, small and dark, and the rim of the sun is about to break. The brand rises in the overlay.
P.intro = { note: 'ad 3D: telephoto pre-dawn horizon, a far line of horses in their dust, the sun about to break', glsl: AD_HEAD + /* glsl */ `
vec3 shade(vec2 p) {
  float k = ss(0.0, 3.6, L);
  NH = 5;
  for (int i = 0; i < 5; i++) { float fi = float(i);
    HP[i] = vec3(-14.0 + T * 11.0 - 3.6 * fi + 1.5 * hash11(fi), 0.0, 175.0 + 4.0 * hash11(fi + 3.0));
    HSC[i] = 1.6; HPH[i] = fract(T * 2.1 + fi * 0.29); HHD[i] = 0.0; HP[i].y = sandH(HP[i].xz) + 0.72 * HSC[i]; }
  SUNL = normalize(vec3(0.02, mix(-0.012, 0.0, k), 1.0)); SKYS = 7.0; DT0 = 150.0; DT1 = 210.0;
  SUNC = vec3(1.0, 0.6, 0.32) * 1.6; SKYC = vec3(0.35, 0.38, 0.55) * 0.5;
  DUSTK = 3.0; DUSTH = 1.4; HAZE = 0.004; SHR = 0.0;
  vec3 ro = vec3(0.0, 1.7, 0.0);
  vec3 fw = normalize(vec3(0.0, 0.009, 1.0));
  if (SETUP) { CRO = ro; CFW = fw; CFOV = 2.0 * atan((1.0 - 0.04 * k) * tan(0.5 * (0.12))); return vec3(0.0); }
  vec3 rd = camRay(p * (1.0 - 0.04 * k), fw, 0.0, 0.12);
  vec3 col = world(ro, rd, p) * mix(0.35, 0.6, k);
  float dS; vec2 sp = projP(ro + SUNL * 100.0, ro, fw, 0.12, dS);
  col += flareA(p, sp, 0.12 * k, vec3(1.0, 0.6, 0.3));
  col *= ss(0.0, 0.5, L);
  return band(adGrade(col), p);
}` };

P.basmala = { note: 'ad: blue hour, sand streaming off a dune crest in slow motion, slow dolly', glsl: AD_HEAD + /* glsl */ `
vec3 shade(vec2 p) {
  vec2 q = p + vec2(L * 40.0, 0.0);
  vec3 col = mix(vec3(0.55, 0.45, 0.48), vec3(0.08, 0.11, 0.22), ss(250.0, 950.0, p.y));
  col += vec3(1.0, 0.7, 0.45) * 0.25 * exp(-(p.y - 250.0) / 90.0) * step(250.0, p.y);
  float crest = 330.0 + 140.0 * sin(q.x * 0.0022 + 0.6) + 40.0 * vfbm(vec2(q.x * 0.004, 1.0), 3);
  float slope = cos(q.x * 0.0022 + 0.6);
  if (p.y < crest) {
    float side = ss(-0.25, 0.25, slope + 0.3 * (vfbm(q * 0.003, 3) - 0.5));
    vec3 sand = mix(vec3(0.05, 0.06, 0.1), vec3(0.32, 0.25, 0.25), side);
    float rp = sin((q.x * 0.3 + q.y * 1.6) * 0.09 + 3.0 * vfbm(q * 0.006, 3));
    sand *= 0.95 + 0.05 * rp;
    col = sand * (0.6 + 0.4 * exp(-(crest - p.y) / 120.0));
    col += vec3(0.9, 0.6, 0.45) * 0.25 * ss(6.0, 0.0, crest - p.y) * side;
  }
  float above = p.y - crest;
  float veil = vfbm(vec2(q.x * 0.004 + L * 0.5, above * 0.01), 4);
  float vm = ss(260.0, 0.0, above) * ss(-10.0, 20.0, above) * ss(0.35, 0.75, veil);
  col += vec3(0.85, 0.65, 0.55) * 0.22 * vm;
  vec2 g = floor(vec2(q.x * 0.5 + L * 120.0, p.y) / 4.0);
  col += vec3(1.0, 0.85, 0.7) * step(0.997, hash12(g)) * ss(200.0, 0.0, above) * step(0.0, above) * 0.6;
  col *= ss(0.0, 0.4, L);
  return band(adGrade(col), p);
}` };


// 1 — والعاديات ضبحا (يقسم تعالى بالخيل إذا أجريت … فعدت وضبحت، وهو الصوت الذي يسمع من الفرس حين تعدو).
// Shot A, «والعاديات»: a long lens tracks the horses running at sunrise, backlit, their dust glowing.
// Cut on «ضبحا»: close on one head at full stretch, in slow motion; each stride drives a burst of breath out of
// the nostrils into the low sun: the panting the verse names.
P.s1 = { note: 'ad 3D: telephoto tracking of horses running into the sunrise; cut to a slow-motion head close-up, breath bursting at ضبحا', glsl: AD_HEAD + /* glsl */ `
vec3 shade(vec2 p) {
  float tc = WS[1] - 0.06;
  vec3 col;
  if (L < tc) {
    float camX = T * 12.0;
    NH = 4;
    HP[0] = vec3(camX + 0.0, 0.0, 42.0); HP[1] = vec3(camX - 3.2, 0.0, 45.0); HP[2] = vec3(camX + 3.0, 0.0, 47.5); HP[3] = vec3(camX - 6.0, 0.0, 49.0);
    for (int i = 0; i < 4; i++) { float fi = float(i); HSC[i] = 1.6; HPH[i] = fract(T * 2.1 + fi * 0.37); HHD[i] = 0.0;
      HP[i].x += 0.6 * sin(T * 0.6 + fi * 2.0); HP[i].y = sandH(HP[i].xz) + 0.72 * HSC[i]; }
    setNight(); MOONR = 0.021;
    SUNL = normalize(vec3(0.004, 0.047, 1.0)); SKYS = 6.0; DT0 = 30.0; DT1 = 70.0;
    SUNC = vec3(0.62, 0.74, 1.0) * 1.1; SKYC = vec3(0.12, 0.17, 0.32) * 0.5;
    DUSTK = 1.1; DUSTH = 0.9; HAZE = 0.0022; SHR = 0.0;
    vec3 ro = vec3(camX - 1.0, 1.4, 0.0);
    vec3 fw = normalize(vec3(0.0, 0.004, 1.0));
    if (SETUP) { CRO = ro; CFW = fw; CFOV = 2.0 * atan((1.0) * tan(0.5 * (0.16))); return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, 0.16);
    col = world(ro, rd, p) * 0.8;
    float dS; vec2 sp = projP(ro + SUNL * 100.0, ro, fw, 0.16, dS);
    col += flareA(p, sp, 0.06, vec3(0.6, 0.75, 1.0));
  } else {
    float lt = L - tc;
    float ph = fract(0.3 + lt * 0.75);
    float camX = lt * 4.0;
    NH = 2;
    HP[0] = vec3(camX, 0.0, 6.0); HP[1] = vec3(camX - 3.5, 0.0, 9.0);
    HSC[0] = 1.6; HSC[1] = 1.6; HPH[0] = ph; HPH[1] = fract(ph + 0.4); HHD[0] = 0.0; HHD[1] = 0.0;
    for (int i = 0; i < 2; i++) HP[i].y = sandH(HP[i].xz) + 0.72 * HSC[i];
    setNight(); MOONR = 0.05;
    SUNL = normalize(vec3(0.16, 0.1, 1.0)); SKYS = 3.0; DT0 = 2.0; DT1 = 16.0;
    SUNC = vec3(0.62, 0.74, 1.0) * 1.4; SKYC = vec3(0.12, 0.17, 0.32) * 0.5;
    DUSTK = 0.9; DUSTH = 0.9; HAZE = 0.004; SHR = 0.0;
    vec3 ro = vec3(camX + 0.9, 1.45, 0.4);
    vec3 fw = normalize(vec3(0.05, -0.02, 1.0));
    if (SETUP) { CRO = ro; CFW = fw; CFOV = 2.0 * atan((1.0) * tan(0.5 * (0.5))); return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, 0.5);
    col = world(ro, rd, p) * 0.75;
    // panting: one hard breath per stride out of the nostrils, blown back, glowing in the backlight
    for (int k = 0; k < 3; k++) {
      float age = (fract(ph + 0.15) + float(k)) / 0.75;
      vec3 nos = meshNose(0, HPH[0]);
      vec3 cen = nos + vec3(-0.7 * age + 0.06, -0.08 * age, -0.25 * age);
      float dc; vec2 sc = projP(cen, ro, fw, 0.5, dc);
      float R = (0.05 + 0.35 * sqrt(age)) / dc / tan(0.25) * 960.0;
      vec2 v = (p - sc) / R;
      float dens = vfbm(v * 1.6 + vec2(age * 3.0, float(k) * 7.3 + floor(ph + 0.15) * 3.1), 4);
      float a = ss(1.0, 0.1, length(v)) * ss(0.25, 0.7, dens) * exp(-age * 1.8) * ss(0.0, 0.04, age);
      col += vec3(0.75, 0.85, 1.0) * a * 0.9;
    }
    float dS; vec2 sp = projP(ro + SUNL * 100.0, ro, fw, 0.5, dS);
    col += flareA(p, sp, 0.08, vec3(0.6, 0.75, 1.0));
  }
  col += cutPop(L, tc);
  return band(adGrade(col), p);
}` };

// 2 — فالموريات قدحا (يعني اصطكاك نعالها للصخر فتقدح منه النار). Shot A, «فالموريات»: the lens on the flint,
// tracking at hoof height in slow motion; at every footfall the shod hoof strikes the rock and fire jumps out.
// Cut on «قدحا»: a horse comes straight at the lens, a hoof lands just in front of it and throws a fan of sparks
// at the camera, the stones lit orange by them.
P.s2 = { note: 'ad 3D: slow-motion tracking at hoof height over flint, sparks at every footfall; cut to a hoof landing at the lens, sparks fanning at it', glsl: AD_HEAD + /* glsl */ `
vec3 strikes(vec2 p, int h, float rate, vec3 ro, vec3 fw, float fov, vec3 bias, float spd, out vec3 fp, out float fi) {
  vec3 acc = vec3(0.0); fi = 0.0; fp = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    float offs = -hoofOff(i);
    float ph = HPH[h];
    float u = fract(ph + offs);
    float age = u / rate;
    vec3 c = meshHoof(h, i, ph - u + 0.004);
    c.y = sandH(c.xz) + 0.005;
    float onRock = ROCKX < -1e4 ? 1.0 : step(ROCKX + 0.9, c.x);
    acc += burst(p, c, age * (onRock > 0.5 ? 1.0 : 0.7), floor(ph + offs) * 7.0 + float(i) + float(h) * 31.0, ro, fw, fov, onRock > 0.5 ? bias : bias * 0.3, onRock > 0.5 ? spd : spd * 0.6, onRock) * (onRock > 0.5 ? 1.0 : 0.35);
    float fl = exp(-age * 16.0) * onRock;
    if (fl > fi) { fi = fl; fp = c + vec3(0.0, 0.05, 0.0); }
  }
  return acc;
}
vec3 shade(vec2 p) {
  float tc = WS[1] - 0.06;
  vec3 col;
  GROUNDM = 1;
  if (L < tc) {
    float rate = 1.15;
    float camX = T * 3.0;
    NH = 2;
    HP[0] = vec3(camX + 0.6, 0.0, 4.2); HP[1] = vec3(camX - 3.0, 0.0, 7.0);
    HSC[0] = 1.6; HSC[1] = 1.6; HPH[0] = fract(T * rate); HPH[1] = fract(T * rate + 0.45); HHD[0] = 0.0; HHD[1] = 0.0;
    for (int i = 0; i < 2; i++) HP[i].y = 0.03 + 0.72 * HSC[i];
    setNight(); MOONR = 0.03;
    SUNL = normalize(vec3(0.42, 0.12, 1.0)); SKYS = 3.0; DT0 = 0.5; DT1 = 12.0;
    SUNC = vec3(0.6, 0.72, 1.0) * 0.9; SKYC = vec3(0.1, 0.14, 0.28) * 0.45;
    DUSTK = 0.6; DUSTH = 0.5; HAZE = 0.008; SHR = 10.0;
    ROCKX = (T - L) * 3.0 + 0.6 + 1.9;
    vec3 ro = vec3(camX, 0.16, 0.0);
    vec3 fw = normalize(vec3(0.32, 0.08, 1.0));
    float fov = 0.62;
    if (SETUP) { CRO = ro; CFW = fw; CFOV = 2.0 * atan((1.0) * tan(0.5 * (fov))); return vec3(0.0); }
    vec3 fp; float fi;
    vec3 sp = strikes(p, 0, rate, ro, fw, fov, vec3(-0.4, 0.0, -0.2), 2.6, fp, fi);
    FLASHP = fp; FLASHI = fi * 1.6;
    vec3 rd = camRay(p, fw, 0.0, fov);
    col = world(ro, rd, p) * 0.8 + sp * ss(0.45, 0.6, L);
    float d0; vec2 fs = projP(fp, ro, fw, fov, d0);
    col += vec3(1.0, 0.55, 0.2) * fi * 0.9 * exp(-length(p - fs) / 90.0);
  } else {
    float lt = L - tc;
    float rate = 0.55;
    ROCKX = -1e5;
    NH = 1;
    HHD[0] = headTo(vec2(-0.25, -1.0)); HSC[0] = 1.6;
    HPH[0] = fract(0.92 + lt * rate);
    HP[0] = vec3(0.55 + 0.4 * lt, 0.03 + 0.72 * 1.6, 2.15 - 1.2 * lt);
    setNight(); MOONR = 0.06;
    SUNL = normalize(vec3(-0.3, 0.2, 1.0)); SKYS = 3.0; DT0 = 0.3; DT1 = 10.0;
    SUNC = vec3(0.6, 0.72, 1.0) * 0.8; SKYC = vec3(0.1, 0.14, 0.28) * 0.4;
    DUSTK = 0.5; DUSTH = 0.4; HAZE = 0.01; SHR = 6.0;
    vec3 ro = vec3(0.0, 0.12, -0.6);
    vec3 fw = normalize(vec3(0.15, 0.22, 1.0));
    float fov = 0.95;
    if (SETUP) { CRO = ro; CFW = fw; CFOV = 2.0 * atan((1.0) * tan(0.5 * (fov))); return vec3(0.0); }
    vec3 fp; float fi;
    vec3 sp = strikes(p, 0, rate, ro, fw, fov, vec3(-0.15, -0.1, -1.1), 3.4, fp, fi);
    FLASHP = fp; FLASHI = fi * 2.2;
    vec3 rd = camRay(p, fw, 0.0, fov);
    col = world(ro, rd, p) * 0.8 + sp * 1.2;
    float d0; vec2 fs = projP(fp, ro, fw, fov, d0);
    col += vec3(1.0, 0.55, 0.2) * fi * 1.2 * exp(-length(p - fs) / 140.0);
  }
  col += cutPop(L, tc);
  return band(adGrade(col), p);
}` };

// 3 — فالمغيرات صبحا (يعني الإغارة وقت الصباح). Shot A, «فالمغيرات»: high over the dune sea at first light, the
// camera drifts forward; a line of riders' horses races along a dune crest, every one trailing a shadow forty
// metres long. Cut on «صبحا»: low and long-lens, the sun's disc breaks the horizon behind the charge coming on.
P.s3 = { note: 'ad 3D: aerial over the dunes at first light, a line of horses racing a crest with very long shadows; cut to the sun breaking behind the oncoming charge', glsl: AD_HEAD + /* glsl */ `
vec3 shade(vec2 p) {
  float tc = WS[1] - 0.06;
  vec3 col;
  if (L < tc) {
    DUNEK = 3.0;
    NH = 5;
    float x0 = T * 12.0;
    for (int i = 0; i < 5; i++) { float fi = float(i);
      HP[i] = vec3(x0 - 4.2 * fi + 1.2 * hash11(fi), 0.0, 40.0 + 1.6 * sin(fi * 2.3));
      HSC[i] = 1.6; HPH[i] = fract(T * 2.1 + fi * 0.31); HHD[i] = 0.0; HP[i].y = sandH(HP[i].xz) + 0.72 * HSC[i]; }
    SUNL = normalize(vec3(0.85, 0.07, 0.25)); SKYS = 1.0; DT0 = 10.0; DT1 = 80.0;
    SUNC = vec3(1.0, 0.64, 0.36) * 2.2; SKYC = vec3(0.38, 0.45, 0.65) * 0.5;
    DUSTK = 1.6; DUSTH = 0.9; HAZE = 0.004; SHR = 90.0;
    vec3 ro = vec3(x0 - 14.0 + L * 3.0, 0.0, 14.0); ro.y = 24.0;
    vec3 tgt = vec3(x0 - 6.0, HP[2].y - 1.0, 40.0);
    vec3 fw = normalize(tgt - ro);
    if (SETUP) { CRO = ro; CFW = fw; CFOV = 2.0 * atan((1.0) * tan(0.5 * (0.62))); return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, 0.62);
    col = world(ro, rd, p) * 0.78;
  } else {
    float lt = L - tc;
    NH = 5;
    for (int i = 0; i < 5; i++) { float fi = float(i);
      HP[i] = vec3(-3.4 + 1.7 * fi + 0.5 * hash11(fi + 9.0), 0.0, 72.0 - 11.0 * lt - 5.0 * hash11(fi + 1.0));
      HSC[i] = 1.6; HPH[i] = fract(T * 2.1 + fi * 0.27); HHD[i] = headTo(vec2(0.3, -1.0)); HP[i].y = sandH(HP[i].xz) + 0.72 * HSC[i]; }
    float rise = ss(0.0, D - tc, lt);
    SUNL = normalize(vec3(0.004, mix(-0.003, 0.012, rise), 1.0)); SKYS = 6.0; DT0 = 50.0; DT1 = 95.0;
    SUNC = vec3(1.0, 0.62, 0.34) * mix(1.2, 2.4, rise); SKYC = vec3(0.4, 0.43, 0.6) * 0.55;
    DUSTK = 2.2; DUSTH = 1.0; HAZE = 0.006; SHR = 0.0;
    vec3 ro = vec3(0.0, 0.9, 0.0);
    vec3 fw = normalize(vec3(0.0, 0.006, 1.0));
    if (SETUP) { CRO = ro; CFW = fw; CFOV = 2.0 * atan((1.0) * tan(0.5 * (0.15))); return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, 0.15);
    col = world(ro, rd, p) * 0.7;
    float dS; vec2 sp = projP(ro + SUNL * 100.0, ro, fw, 0.15, dS);
    col += flareA(p, sp, 0.25 + 0.35 * rise, vec3(1.0, 0.68, 0.38));
  }
  col += cutPop(L, tc);
  return band(adGrade(col), p);
}` };

// 4 — فأثرن به نقعا (يعني غبارا في مكان معترك الخيول). Shot A, «فأثرن به»: the lens lies in the sand, wide; horses
// thunder across right over it, hooves throwing sand at the glass. Cut on «نقعا»: the long lens finds the dust they
// raised, a wall of it climbing into the low sun, the horses dark shapes at its foot.
P.s4 = { note: 'ad 3D: lens in the sand, horses thunder over it throwing sand; cut to a towering backlit dust wall, the horses dark at its foot', glsl: AD_HEAD + /* glsl */ `
vec3 shade(vec2 p) {
  float tc = WS[2] - 0.05;
  vec3 col;
  if (L < tc) {
    float rate = 2.1;
    NH = 3;
    for (int i = 0; i < 3; i++) { float fi = float(i);
      HP[i] = vec3(-7.0 + 12.0 * L - 2.8 * fi, 0.0, 4.5 + 3.0 * fi + 0.4 * hash11(fi));
      HSC[i] = 1.6; HPH[i] = fract(T * rate + fi * 0.35); HHD[i] = 0.0; HP[i].y = sandH(HP[i].xz) + 0.72 * HSC[i]; }
    setNoon(); HORC = vec3(0.85, 0.62, 0.4); MIDC = vec3(0.7, 0.55, 0.4); ZENC = vec3(0.45, 0.42, 0.42);
    FOGC = vec3(0.62, 0.46, 0.32); FOGS = vec3(0.9, 0.7, 0.5);
    SUNL = normalize(vec3(0.3, 0.5, 1.0)); SKYS = 1.5; DT0 = 0.2; DT1 = 18.0;
    SUNC = vec3(1.0, 0.85, 0.65) * 1.6; SKYC = vec3(0.6, 0.5, 0.42) * 0.5;
    DUSTK = 3.4; DUSTH = 1.2; HAZE = 0.09; SHR = 12.0;
    vec3 ro = vec3(0.0, 0.0, 0.0); ro.y = sandH(ro.xz) + 0.07;
    vec3 fw = normalize(vec3(0.05, 0.22, 1.0));
    float fov = 1.0;
    if (SETUP) { CRO = ro; CFW = fw; CFOV = 2.0 * atan((1.0) * tan(0.5 * (fov))); return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, fov);
    col = world(ro, rd, p) * 0.55;
    for (int h = 0; h < 3; h++) for (int i = 0; i < 4; i++) {
      float offs = -hoofOff(i);
      float ph = HPH[h], u = fract(ph + offs);
      vec3 c = meshHoof(h, i, ph - u + 0.004); c.y = sandH(c.xz);
      col += burst(p, c, u / rate * 0.8, floor(ph + offs) * 5.0 + float(i + 4 * h), ro, fw, fov, vec3(-0.6, 0.2, -0.5), 3.5, 0.0) * 0.5;
    }
  } else {
    float lt = L - tc;
    NH = 5;
    for (int i = 0; i < 5; i++) { float fi = float(i);
      HP[i] = vec3(-9.0 + 12.0 * lt + 4.5 * fi - 2.0 * hash11(fi), 0.0, 70.0 + 3.0 * hash11(fi + 5.0));
      HSC[i] = 1.6; HPH[i] = fract(T * 2.1 + fi * 0.33); HHD[i] = 0.0; HP[i].y = sandH(HP[i].xz) + 0.72 * HSC[i]; }
    setNoon(); HORC = vec3(0.85, 0.62, 0.4); MIDC = vec3(0.7, 0.55, 0.4); ZENC = vec3(0.45, 0.42, 0.42);
    SUNL = normalize(vec3(0.5, 0.55, -0.65)); SKYS = 2.0; DT0 = 45.0; DT1 = 110.0;
    SUNC = vec3(1.0, 0.85, 0.65) * 1.8; SKYC = vec3(0.6, 0.5, 0.42) * 0.6;
    DUSTK = 3.6; DUSTH = 6.0; HAZE = 0.005; SHR = 0.0;
    vec3 ro = vec3(0.0, 1.2, 0.0);
    vec3 fw = normalize(vec3(0.0, 0.05, 1.0));
    if (SETUP) { CRO = ro; CFW = fw; CFOV = 2.0 * atan((1.0 - 0.05 * lt) * tan(0.5 * (0.22))); return vec3(0.0); }
    vec3 rd = camRay(p * (1.0 - 0.05 * lt), fw, 0.0, 0.22);
    col = world(ro, rd, p) * 0.6;
  }
  col += cutPop(L, tc);
  return band(adGrade(col), p);
}` };

// 5 — فوسطن به جمعا (أي توسطن ذلك المكان كلهن جمع). Shot A, «فوسطن به»: straight down from high above, horses
// close in on one spot from every side, their dust trails drawing a star that tightens to its centre. Cut on
// «جمعا»: down among them, the camera circles the horses all together in the midst, the dust turning round them.
P.s5 = { note: 'ad 3D: top-down, horses converge from every side to the centre, dust trails drawing a closing star; cut to an orbit round them all together in the midst', glsl: AD_HEAD + /* glsl */ `
vec3 shade(vec2 p) {
  float tc = WS[2] - 0.05;
  vec3 col;
  if (L < tc) {
    NH = 5;
    float R = mix(6.5, 1.9, ease_(ss(0.0, tc + 0.4, L)));
    for (int i = 0; i < 5; i++) { float fi = float(i);
      float a = fi * 1.2566 + 0.3;
      vec2 dir = vec2(cos(a), sin(a));
      vec2 xz = dir * R * (0.85 + 0.3 * hash11(fi));
      HP[i] = vec3(xz.x, 0.0, xz.y); HHD[i] = headTo(-dir);
      HSC[i] = 1.6; HPH[i] = fract(T * 2.1 + fi * 0.29); HP[i].y = sandH(HP[i].xz) + 0.72 * HSC[i]; }
    setNoon();
    SUNL = normalize(vec3(0.35, 0.9, 0.25)); SKYS = 1.0; DT0 = 25.0; DT1 = 60.0;
    SUNC = vec3(1.0, 0.94, 0.84) * 1.9; SKYC = vec3(0.5, 0.62, 0.85) * 0.6;
    DUSTK = 1.8; DUSTH = 0.9; HAZE = 0.0005; SHR = 80.0;
    vec3 ro = vec3(0.0, 12.5 - 1.2 * L, -8.5 + 1.0 * L);
    vec3 fw = normalize(vec3(0.0, 1.0, 0.0) - ro);
    if (SETUP) { CRO = ro; CFW = fw; CFOV = 2.0 * atan((1.0) * tan(0.5 * (0.85))); return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, 0.85);
    col = world(ro, rd, p) * 0.5;
  } else {
    float lt = L - tc;
    NH = 5;
    float camX = T * 10.0;
    for (int i = 0; i < 5; i++) { float fi = float(i);
      vec2 o = vec2(cos(fi * 2.4) * 2.6, sin(fi * 2.4) * 1.8) * (0.4 + 0.6 * hash11(fi + 2.0));
      HP[i] = vec3(camX + o.x, 0.0, o.y); HHD[i] = 0.0;
      HSC[i] = 1.6; HPH[i] = fract(T * 2.1 + fi * 0.23); HP[i].y = sandH(HP[i].xz) + 0.72 * HSC[i]; }
    float an = -0.9 + 0.35 * lt;
    setNoon();
    SUNL = normalize(vec3(-0.4, 0.8, 0.45)); SKYS = 2.0; DT0 = 2.0; DT1 = 22.0;
    SUNC = vec3(1.0, 0.94, 0.84) * 1.9; SKYC = vec3(0.5, 0.62, 0.85) * 0.6;
    DUSTK = 2.0; DUSTH = 1.2; HAZE = 0.012; SHR = 20.0;
    vec3 ctr = vec3(camX + 0.5, 1.1, 0.0);
    vec3 ro = ctr + vec3(sin(an) * 10.0, 0.6, -cos(an) * 10.0);
    vec3 fw = normalize(ctr - ro);
    if (SETUP) { CRO = ro; CFW = fw; CFOV = 2.0 * atan((1.0) * tan(0.5 * (0.62))); return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, 0.62);
    col = world(ro, rd, p) * 0.72;
  }
  col += cutPop(L, tc);
  return band(adGrade(col), p);
}` };


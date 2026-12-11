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

export const AD_HEAD = CINE_HEAD + /* glsl */ `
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
const float HSPD = 3.8;   // ground speed per gallop cycle (m/cycle at HSC 1.6): the rig's planted hooves slide back exactly this fast
int NH; vec3 HP[5]; float HPH[5]; float HHD[5]; float HSC[5];
vec3 SUNL; vec3 SUNC; vec3 SKYC; float DUSTK; float DUSTH; float HAZE; float SKYS = 1.0; float DT0 = 0.0; float DT1 = 60.0;
bool SETUP = false; vec3 CRO = vec3(0.0); vec3 CFW = vec3(0.0, 0.0, 1.0); float CFOV = 1.0;
float GRV = 0.0; float GOPEN = 0.0;
// v9: a field of graves (low mounds, a plain upright stone at the head of each) on the cracked plain
const vec2 GSP = vec2(2.6, 3.6);
vec2 gCell(vec2 xz) { return floor(xz / GSP); }
vec2 gCtr(vec2 c) { return (c + 0.5) * GSP + (fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453) - 0.5) * vec2(0.5, 0.35); }
float GWR = -1.0; vec2 GW0 = vec2(0.0); float SLITK = 1.0; float CRKV = 1.0;   // with GWR >= 0 the graves open in a wave out to radius GWR from GW0
float gOpen(vec2 c) { float o = GOPEN * (0.55 + 0.45 * fract(sin(dot(c, vec2(41.3, 289.1))) * 15731.7)); if (GWR >= 0.0) o *= ss(GWR, GWR - 1.6, length(gCtr(c) - GW0)); return o; }
// the open slit of a grave: 1 inside the torn earth
float gSlit(vec2 xz) { vec2 c = gCell(xz); vec2 q = xz - gCtr(c); float op = gOpen(c); return op <= 0.0 ? 0.0 : ss(0.06 + 0.28 * op, 0.02, abs(q.x + 0.04 * sin(q.y * 7.0 + c.x))) * ss(0.95, 0.75, abs(q.y)) * min(op * 3.0, 1.0); }
float TRK = 0.0; float TRKX = 1e5; float RKD = 0.0; float CRK = 0.0; float ERUPT = 0.0; float REVEAL = -1e5; float LAG = 0.0;
float NIGHT = 0.0; float MOONR = 0.03; vec3 HORC = vec3(1.0, 0.66, 0.38) * 0.9; vec3 MIDC = vec3(0.32, 0.38, 0.55); vec3 ZENC = vec3(0.1, 0.13, 0.25); vec3 FOGC = vec3(0.5, 0.42, 0.38); vec3 FOGS = vec3(1.0, 0.7, 0.42) * 0.9;
// studio mode (concept 2): a black infinity cyclorama, a dark satin floor, one key light
float STUDIO = 0.0; vec3 CYCD = vec3(0.0, 0.25, 1.0); vec3 CYCC = vec3(0.35, 0.25, 0.15); vec2 POOL = vec2(0.0); float POOLR = 3.0; vec3 POOLC = vec3(0.0);
float CLD = 0.0; float BOWLK = 0.0; vec2 BOWLC = vec2(0.0); vec3 SANDA = vec3(0.62, 0.42, 0.27); float GREEN = 0.0; float BURY = -1e5; float GOLDV = 0.0; float STRATA = 0.0; float DUSTAMB = 0.0; float MOUNDK = 0.0; float MOUNDR = 3.0; vec2 MOUNDC = vec2(0.0); float COINF = 0.0; float COINREV = 1e5;
float moundH(vec2 xz) { vec2 d = xz - MOUNDC; return MOUNDK * exp(-dot(d, d) / (MOUNDR * MOUNDR)); }
float strataU(vec2 xz) { return ss(REVEAL, REVEAL - 2.5, xz.x + 2.0 * vn(xz * 0.35)); }
float ROCKX = -1e5; int GROUNDM = 0; float DUNEK = 0.0; float LODT = 0.0; float SHR = 40.0; vec3 FLASHP = vec3(0.0); float FLASHI = 0.0;
${LIGHT_GLSL}
${MESH_PLATE_GLSL}
vec3 vorI(vec2 x) { vec2 i = floor(x), f = fract(x); float d1 = 9.0, d2 = 9.0, id = 0.0; for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { vec2 g = vec2(float(a), float(b)); vec2 o = hash22(i + g) * 0.8 + 0.1; float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; id = h21(i + g + 7.7); } else if (d < d2) d2 = d; } return vec3(d1, d2, id); }
// natural rocky desert: uneven ground, flint stones of many sizes half buried in sand, gravel between
vec2 rockW(vec2 xz) { return xz + 0.14 * vec2(vn(xz * 3.1), vn(xz * 3.1 + 3.3)) + 0.05 * vec2(vn(xz * 11.0 + 1.7), vn(xz * 11.0 + 9.1)) - 0.095; }
// stone profile: flat-ish top, steep broken flanks, a lumpy cap; d and r in cell units
float stoneP(float d, float r, float lump) { float k = clamp((r - d) / (r * 0.4), 0.0, 1.0); return k * k * (3.0 - 2.0 * k) * (0.75 + 0.5 * lump); }
float rockyH(vec2 xz) {
  if (RKD > 0.5) { // a pavement of broken flint: angular slabs, raised by their own height, split by sharp cracks
    vec2 w = rockW(xz) * 2.4; vec3 a = vorI(w); float e = a.y - a.x;
    vec3 b = vorI(w * 3.1 + 2.7); float eb = b.y - b.x;
    float slab = 0.012 + 0.05 * fract(a.z * 13.1) + 0.12 * min(e, 0.18) * fract(a.z * 5.3);
    float chip = 0.012 * fract(b.z * 7.7) * ss(0.0, 0.05, eb) + 0.003 * vn(xz * 45.0);
    return slab + chip - 0.03 * ss(0.035, 0.0, e) - 0.008 * ss(0.02, 0.0, eb);
  }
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
  if (RKD > 0.5) { vec3 a = vorI(rockW(xz) * 2.4); return ss(0.0, 0.04, a.y - a.x); }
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
// hoofprint tracks of three horses, winding along +x (v7)
float trackZ(float x) { return 2.5 * sin(x * 0.06) + 1.2 * sin(x * 0.17 + 1.0); }
float tracks(vec2 xz) {
  float zc = trackZ(xz.x), o = clamp(floor((xz.y - zc) / 1.7 + 0.5), -1.0, 1.0);
  float sp = 0.9, k = floor(xz.x / sp + 0.5), h = 0.0;
  for (int j = -1; j <= 1; j++) {
    float kk = k + float(j), kx = kk * sp + 0.3 * o;
    if (kx > TRKX - 2.2 * (o + 1.0) - 0.5) continue;
    float side = mod(kk, 2.0) < 0.5 ? -0.16 : 0.16;
    vec2 c = vec2(kx, trackZ(kx) + o * 1.7 + side);
    float d = length((xz - c) * vec2(0.8, 1.0));
    h += -0.05 * ss(0.12, 0.03, d) + 0.015 * ss(0.2, 0.13, d) * ss(0.07, 0.13, d);
  }
  return h;
}
// the long lagoon of the oasis (v6): > 0 inside
float lagoonIn(vec2 xz) { return 4.0 + 0.9 * vn(vec2(xz.x * 0.12, 3.0)) - abs(xz.y - 19.0 - 2.5 * sin(xz.x * 0.07)); }
// an eight-fold star lattice (v10): distance to its lines
float star8(vec2 q) {
  vec2 a = abs(fract(q) - 0.5); vec2 r = rot2(0.7854) * q * 1.0; vec2 b = abs(fract(r * 0.7071 + 0.5) - 0.5);
  float d = min(min(a.x, a.y), min(b.x, b.y) * 1.414);
  float c = length(fract(q) - 0.5); d = min(d, abs(c - 0.27));
  return d;
}
float revealK(vec2 xz) { return ss(REVEAL, REVEAL - 0.9, xz.x + 0.6 * vn(xz * 1.3) + 0.25 * vn(xz * 5.0)); }
float sandH(vec2 xz) {
  if (GROUNDM == 5) return 0.0;
  if (GROUNDM == 2) { // a cracked clay plain; ERUPT opens the cracks and heaves the plates
    vec3 v = vorI(xz * 0.55); float edge = v.y - v.x;
    float open = ss(0.025 + 0.25 * ERUPT, 0.0, edge) * min(ERUPT * 3.0, 1.0);
    float lift = ERUPT * (0.15 + 0.55 * fract(v.z * 13.1)) * ss(0.0, 0.5, edge);
    float craq = ss(0.02, 0.0, edge) * 0.02;
    float gm = 0.0;
    if (GRV > 0.0) { vec2 c = gCell(xz); vec2 q = xz - gCtr(c); gm = GRV * 0.17 * exp(-(q.x * q.x / 0.12 + q.y * q.y / 0.55)) - 0.9 * gSlit(xz); }
    return 0.04 * vfbm(xz * 0.8, 3) + lift - open * 0.9 - craq + gm;
  }
  if (GROUNDM == 3) { // smooth sand over a stone floor carved with a star lattice; REVEAL strips the sand
    float u = revealK(xz);
    float sand = 0.05 + 0.012 * sin(dot(xz, vec2(0.3, 0.95)) * 11.0 + 2.0 * vn(xz * 1.5)) + 0.02 * vn(xz * 0.8);
    float floor_ = -0.004 * ss(0.025, 0.0, star8(xz * 0.9));
    return mix(sand, floor_, u);
  }
  if (GROUNDM == 1) {
    float m = rockM(xz);
    float sand = 0.012 * sin(dot(xz, vec2(0.8, 0.6)) * 9.0 + 3.0 * vn(xz * 0.7)) + 0.03 * vn(xz * 0.9);
    if (m <= 0.0) return sand;
    return sand + m * rockyH(xz);
  }
  float r = 0.018 * sin(dot(xz, vec2(0.8, 0.6)) * 9.0 + 3.0 * vn(xz * 0.7) + 7.0 * vn(xz * 0.21)) * (0.6 + 0.4 * vn(xz * 0.3)) * ss(30.0, 6.0, LODT);
  float h = r + 0.05 * vn(xz * 0.9) + 0.35 * vfbm(xz * 0.035, 3);
  if (DUNEK > 0.0) h += DUNEK * (ridged(xz * vec2(0.012, 0.02), 4) - 0.4);
  if (TRK > 0.0) h += tracks(xz);
  if (LAG > 0.0) h = mix(h, -0.35, ss(-0.5, 1.2, lagoonIn(xz)));
  if (STRATA > 0.0) { float u = strataU(xz); h = mix(h, 0.25 * vfbm(xz * 0.035, 3) + 0.9 * ridged(xz * vec2(0.07, 0.045), 3) - 0.55, u); }
  if (MOUNDK > 0.0) h += moundH(xz) * (1.0 + 0.06 * vn(xz * 3.0));
  if (BOWLK > 0.0) { vec2 d = xz - BOWLC; h += BOWLK * (1.0 - exp(-dot(d, d) / 500.0)); }
  return h;
}
vec3 sandN(vec2 xz) { float e = GROUNDM == 1 ? 0.006 : 0.02; return normalize(vec3(sandH(xz - vec2(e, 0.0)) - sandH(xz + vec2(e, 0.0)), 2.0 * e, sandH(xz - vec2(0.0, e)) - sandH(xz + vec2(0.0, e)))); }
float traceSand(vec3 ro, vec3 rd) {
  if (rd.y > 0.02) return -1.0;
  float t = 0.05, lh = 0.0, ly = 0.0;
  float tM = 400.0;
  for (int i = 0; i < 200; i++) {
    LODT = t; vec3 x = ro + rd * t; float h = x.y - sandH(x.xz);
    if (h < 0.0) {
      float a = lh, b = t;
      for (int j = 0; j < 8; j++) { float m = 0.5 * (a + b); vec3 y = ro + rd * m; if (y.y - sandH(y.xz) < 0.0) b = m; else a = m; }
      LODT = 0.0; return 0.5 * (a + b);
    }
    lh = t; ly = h;
    t += max(0.02, 0.4 * h) + t * 0.03;
    if (t > tM) break;
  }
  LODT = 0.0; return rd.y < -0.002 ? min(t, tM) : -1.0;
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
// concept 3 daylight: a cumulus layer at 300 m drifting with the wind, and the shadows it throws on the ground
float cloudM(vec2 q) { return ss(0.5, 0.72, vfbm(q * 0.006 + vec2(T * 0.012, T * 0.004), 5)); }
float cloudSh(vec3 x) { if (CLD <= 0.0) return 1.0; vec2 q = x.xz + SUNL.xz / max(SUNL.y, 0.15) * (300.0 - x.y); return 1.0 - 0.75 * CLD * cloudM(q); }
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
    vec2 mq = vec2(dot(rd, ax), dot(rd, ay)) / max(MOONR, 1e-4);
    float r2m = dot(mq, mq);
    float disc = ss(1.0, 0.99, sqrt(r2m));
    vec2 sq = mq / (0.35 + 0.65 * sqrt(max(1.0 - r2m, 0.0)));
    float mar = ss(0.46, 0.62, vfbm(sq * 1.4 + 3.0, 5));
    vec2 cv = vorC(sq * 7.0); float crat = ss(0.08, 0.0, abs(cv.x - 0.22)) * 0.25 - ss(0.2, 0.0, cv.x) * 0.15;
    float limb = 0.55 + 0.45 * pow(max(1.0 - r2m, 0.0), 0.35);
    vec3 mc = vec3(1.0, 0.97, 0.9) * limb * (1.0 - 0.24 * mar + crat * (1.0 - mar)) * (0.9 + 0.1 * vn(sq * 40.0));
    c = mix(c, mc * 1.05, disc);
    c += SUNC * (0.06 * exp(-ang / (MOONR * 1.3 + 1e-5)) + 0.03 * exp(-ang / (MOONR * 8.0 + 1e-5))) * (1.0 - disc);
  } else {
    c += SUNC * (0.08 * pow(sd, 8.0) + 0.35 * pow(sd, 120.0) + 6.0 * ss(0.99985, 0.99995, sd));
    if (CLD > 0.0 && rd.y > 0.0) {
      vec2 q = rd.xz / max(rd.y, 0.01) * 300.0; float m = cloudM(q) * CLD * ss(0.0, 0.1, rd.y);
      float lit = 0.75 + 0.25 * vfbm(q * 0.02 + 3.0, 3) + 0.5 * pow(sd, 6.0);
      c = mix(c, mix(vec3(0.72, 0.76, 0.84), vec3(1.0, 0.98, 0.95), ss(0.4, 0.9, lit)) * 1.25, m);
    }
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
  if (ERUPT > 0.0) { vec3 v = vorI(x.xz * 0.55); float e = v.y - v.x; d += 2.2 * exp(-e * e / (0.01 + 0.06 * ERUPT)) * exp(-max(x.y, 0.0) / (0.4 + 7.0 * ERUPT)) * ss(0.0, 0.15, ERUPT); }
  float n = 0.5 * vfbm(x.xy * vec2(0.3, 0.42) / max(DUSTH * 0.6, 1.0) + vec2(x.z * 0.13 + T * 0.18, -T * 0.25), 4) + 0.5 * vfbm(x.xz * 0.4 + vec2(T * 0.2, 0.0), 3);
  float n2 = vn(x.xz * 1.6 + vec2(x.y * 0.9, 0.0) - T * 0.5);
  return d * ss(0.25, 0.75, n * 0.8 + n2 * 0.35) * DUSTK;
}
// the scanned horse, lit like everything else: black coat, a soft sheen, a hot rim against the light
vec3 shadeMesh(vec3 x, vec3 n, vec3 alb, vec3 rd) {
  alb = pow(alb, vec3(2.2));
  float sh = meshShadow(x + n * 0.04 + SUNL * 0.06) * cloudSh(x);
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
vec3 studioBG(vec3 rd) {
  vec3 c = vec3(0.006, 0.0065, 0.008) + vec3(0.01, 0.009, 0.008) * ss(-0.1, 0.4, rd.y);
  return c + CYCC * pow(max(dot(rd, normalize(CYCD)), 0.0), 7.0) + CYCC * 0.07 * pow(max(dot(rd, normalize(CYCD)), 0.0), 1.5);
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
    vec3 alb = SANDA * grain;
    if (CLD > 0.0) alb *= 0.8 + 0.4 * vfbm(x.xz * 0.06, 3);
    float rk = 0.0;
    if (GROUNDM == 1) {
      rk = rockM(x.xz);
      float onStone = rockyMask(x.xz);
      float sid = vorI(rockW(x.xz) * 2.0).z; vec3 stoneC = mix(vec3(0.32, 0.28, 0.24), vec3(0.62, 0.54, 0.44), fract(sid * 17.3) * 0.7 + 0.3 * vn(x.xz * 3.0 + 5.0)) * (0.75 + 0.35 * vn(x.xz * 40.0));
      stoneC = mix(stoneC, vec3(0.1, 0.085, 0.075), ss(0.6, 0.9, vn(x.xz * 11.0 + 2.0)) * 0.35); stoneC *= mix(1.0, 0.42, RKD);
      vec3 crev = mix(vec3(0.5, 0.36, 0.24), vec3(0.075, 0.07, 0.068), RKD) * (0.8 + 0.25 * h21(floor(x.xz * 250.0)));
      alb = mix(alb, mix(crev, stoneC, onStone), rk);
    }
    if (GROUNDM == 2) { vec3 v = vorI(x.xz * 0.55); float e = v.y - v.x; alb = CLD > 0.0 ? mix(SANDA * 0.72, SANDA * 0.95, vn(x.xz * 3.0)) * grain : mix(vec3(0.42, 0.37, 0.32), vec3(0.55, 0.48, 0.4), vn(x.xz * 3.0)) * grain; alb *= mix(mix(1.0, 0.25, CRKV), 1.0, ss(0.0, 0.03 + 0.2 * ERUPT, e)); }
    float crk = 0.0; if (GROUNDM == 2 && CRK > 0.0) { vec3 v = vorI(x.xz * 0.55); float e = v.y - v.x; crk = CRK * exp(-e * e / (0.0004 + 0.02 * ERUPT)) * (0.6 + 0.4 * vn(x.xz * 2.0 + T)); }
    if (GROUNDM == 3) { float u = revealK(x.xz); alb = mix(alb, vec3(0.3, 0.27, 0.25) * grain, u); }
    if (STUDIO > 0.5) alb = vec3(0.02, 0.019, 0.018) * (0.92 + 0.16 * vn(x.xz * 9.0));
    float vg = 0.0, gv = 0.0;
    if (STRATA > 0.0) { float u = strataU(x.xz); // wind-carved sandstone, its layers swirling
      float b = 0.5 + 0.5 * sin(x.y * 26.0 + 2.5 * vn(x.xz * 0.25) + 0.8 * vn(x.xz * 3.0));
      vec3 sc = mix(vec3(0.56, 0.3, 0.18), vec3(0.88, 0.68, 0.5), b) * (0.9 + 0.15 * vn(x.xz * 30.0));
      alb = mix(alb, sc, u); }
    if (GREEN > 0.0) { // a desert floor in bloom after rain; BURY drifts sand over it from -x
      vg = GREEN * ss(0.42, 0.66, vfbm(x.xz * 0.9, 4)) * ss(BURY, BURY + 2.5, x.x + 2.5 * vn(x.xz * 0.5));
      float tuft = h21(floor(x.xz * 90.0)), fl = step(0.97, h21(floor(x.xz * 55.0) + 3.1));
      vec3 vc = mix(vec3(0.1, 0.2, 0.05), vec3(0.3, 0.42, 0.12), tuft);
      vc = mix(vc, mix(vec3(0.95, 0.78, 0.18), vec3(0.92, 0.9, 0.86), step(0.5, h21(floor(x.xz * 55.0) + 8.0))), fl);
      alb = mix(alb, vc, vg * (0.65 + 0.35 * tuft)); }
    if (GOLDV > 0.0 && GROUNDM == 1) { gv = GOLDV * rk * ss(0.03, 0.0, abs(vfbm(x.xz * 0.45, 4) - 0.5)) * (0.6 + 0.4 * vn(x.xz * 20.0));
      alb = mix(alb, vec3(0.95, 0.68, 0.28), gv); }
    float dif = max(dot(n, SUNL), 0.0);
    float sh = GBON > 0.5 ? meshShadow(x + n * 0.02) : (tS < SHR ? horseShadow(x + n * 0.02) : 1.0);
    sh *= cloudSh(x);
    col = alb * (SUNC * dif * sh * 1.2 + SKYC * (0.35 + 0.25 * n.y));
    col *= 1.0 - 0.4 * vg * h21(floor(x.xz * 140.0));
    if (MOUNDK > 0.0 || COINF > 0.0) { // gold coins: a heap of them, and loose coins the wind uncovers in the sand
      float heap = MOUNDK > 0.0 ? ss(0.03, 0.15, moundH(x.xz)) : 0.0;
      float loose = COINF * ss(COINREV, COINREV - 2.0, x.x + 1.5 * vn(x.xz * 0.6));
      vec3 v = vorI(x.xz * 13.0);
      float here = step(1.0 - max(heap, loose * 0.45), fract(v.z * 13.7));
      float disc = ss(0.37, 0.32, v.x) * here, rim = ss(0.05, 0.0, abs(v.x - 0.33)) * here;
      float lod = ss(3.0, 22.0, tS); disc = mix(disc, max(heap, loose * 0.4) * 0.85, lod);
      vec3 cn = normalize(n + (hash33(vec3(v.z * 91.0, 5.0, 7.0)) - 0.5) * vec3(1.3, 0.0, 1.3));
      float sp = pow(max(dot(reflect(rd, cn), SUNL), 0.0), 50.0);
      float tw = step(0.993, h21(floor(x.xz * 260.0) + floor(T * 12.0))) * lod;
      vec3 gold = vec3(1.0, 0.7, 0.28);
      vec3 cc = gold * (SUNC * (0.35 + 0.65 * max(dot(cn, SUNL), 0.0)) * sh * 0.75 + SKYC * 0.45) * (1.0 - 0.3 * rim) + SUNC * gold * sh * (3.5 * sp + 5.0 * tw);
      col = mix(col, cc, disc);
    }
    if (gv > 0.0) col += vec3(1.0, 0.8, 0.45) * SUNC * gv * (pow(max(dot(reflect(rd, n), SUNL), 0.0), 20.0) * 1.5 + step(0.995, h21(floor(x.xz * 400.0) + floor(T * 10.0))) * 6.0) * sh;
    col += vec3(1.0, 0.78, 0.45) * crk * 4.0;
    if (STUDIO > 0.5) { vec2 dq = x.xz - POOL; col += POOLC * exp(-dot(dq, dq) / (POOLR * POOLR)) * sh * 0.5;
      col += SUNC * 0.35 * pow(max(dot(reflect(rd, n), SUNL), 0.0), 40.0) * sh + studioBG(reflect(rd, n)) * 0.25; }
    if (GRV > 0.0) { float sl = gSlit(x.xz); col = mix(col, vec3(1.0, 0.82, 0.55) * 3.0 * SLITK, sl * ss(0.0, -0.2, x.y)); }
    if (GROUNDM == 3) { float u = revealK(x.xz), l = star8(x.xz * 0.9); col += vec3(1.0, 0.78, 0.45) * (u * (exp(-l * l / 0.00025) * 3.0 + exp(-l / 0.05) * 0.35) + (1.0 - u) * step(-1e4, REVEAL) * ss(REVEAL - 2.0, REVEAL, x.x) * exp(-l * l / 0.0008) * 0.25); }
    if (GROUNDM == 1) col += SUNC * 0.6 * rk * pow(max(dot(reflect(rd, n), SUNL), 0.0), 24.0) * sh;
    if (FLASHI > 0.0) { vec3 fl = FLASHP - x; float fd = length(fl); col += (alb + 0.15) * vec3(1.0, 0.5, 0.18) * FLASHI * max(dot(n, fl / fd), 0.0) / (1.0 + fd * fd * 6.0); }
    float glint = step(0.9993, h21(floor(x.xz * 600.0) + floor(T * 8.0))) * pow(max(dot(reflect(rd, n), SUNL), 0.0), 8.0);
    glint *= 1.0 - STUDIO;
    col += SUNC * glint * 1.2 * (1.0 - 0.75 * NIGHT) * sh * ss(12.0, 1.0, tS);
    tEnd = tS;
  } else { col = STUDIO > 0.5 ? studioBG(rd) : skyCol(rd); tEnd = 400.0; }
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
          vec3 li = SUNC * (ph + DUSTAMB) * (0.6 + 0.4 * ss(0.0, 2.5, x.y)) + SKYC * 0.4 + vec3(1.0, 0.75, 0.42) * CRK * 2.5 * exp(-max(x.y, 0.0) / 2.0);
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
    HP[i] = vec3(-16.0 + T * 2.1 * HSPD - 6.2 * fi + 0.8 * hash11(fi), 0.0, 172.0 + 7.0 * mod(fi, 2.0) + 2.0 * hash11(fi + 3.0));
    HSC[i] = 1.6; HPH[i] = fract(T * 2.1 + fi * 0.29); HHD[i] = 0.0; HP[i].y = sandH(HP[i].xz) + 0.72 * HSC[i]; }
  SUNL = normalize(vec3(0.02, mix(-0.012, 0.0, k), 1.0)); SKYS = 7.0; DT0 = 150.0; DT1 = 210.0;
  SUNC = vec3(1.0, 0.6, 0.32) * 1.6; SKYC = vec3(0.35, 0.38, 0.55) * 0.5;
  DUSTK = 3.0; DUSTH = 1.4; HAZE = 0.004; SHR = 0.0;
  vec3 ro = vec3(0.0, 1.7, 0.0);
  vec3 fw = normalize(vec3(0.0, 0.034, 1.0));
  if (SETUP) { CRO = ro; CFW = fw; CFOV = 2.0 * atan((1.0 - 0.04 * k) * tan(0.5 * (0.12))); return vec3(0.0); }
  vec3 rd = camRay(p * (1.0 - 0.04 * k), fw, 0.0, 0.12);
  vec3 col = world(ro, rd, p) * mix(0.35, 0.6, k);
  float dS; vec2 sp = projP(ro + SUNL * 100.0, ro, fw, 0.12, dS);
  col += flareA(p, sp, 0.12 * k, vec3(1.0, 0.6, 0.3));
  col *= ss(0.0, 0.5, L);
  return band(adGrade(col), p);
}` };

P.basmala = { note: 'ad: a slow push through a dark pointed stone arch toward first light over the desert; beams of dawn and drifting dust through the opening', glsl: AD_HEAD + /* glsl */ `
// pointed arch opening: two circles of radius R about (+-(R-W), SPR), plus the straight jambs below the springing line
const float AW = 330.0, SPR = 120.0, AR = 560.0;
float archD(vec2 p) {
  float c = AR - AW;
  float up = max(length(p - vec2(-c, SPR)) - AR, length(p - vec2(c, SPR)) - AR);
  float jamb = abs(p.x) - AW;
  return p.y > SPR ? max(up, -(p.y - SPR) - 1e4) : jamb;
}
vec3 shade(vec2 p) {
  float k = ease_(clamp(L / D, 0.0, 1.0));
  vec2 q = p / (1.0 + 0.16 * k) + vec2(0.0, 60.0 * k);           // the push-in through the doorway
  vec2 sp = vec2(70.0, 60.0);                                   // where the sun is about to rise
  float hz = 50.0 + 10.0 * sin(q.x * 0.004);
  // beyond the arch: dawn sky, layered dunes, the glow of the coming sun
  vec3 sky = mix(vec3(1.0, 0.62, 0.38), vec3(0.32, 0.36, 0.55), ss(hz, hz + 520.0, q.y));
  sky = mix(sky, vec3(0.05, 0.07, 0.15), ss(hz + 400.0, hz + 1150.0, q.y));
  sky += vec3(1.0, 0.7, 0.42) * 0.9 * exp(-length((q - sp) * vec2(0.5, 1.4)) / 170.0);
  vec3 col = sky;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float dl = hz - 20.0 - 55.0 * fi + 26.0 * sin(q.x * (0.006 - 0.0012 * fi) + fi * 2.1) + 14.0 * vfbm(vec2(q.x * 0.01, fi), 3);
    vec3 dc = mix(vec3(0.62, 0.38, 0.3), vec3(0.09, 0.07, 0.09), 0.3 + 0.33 * fi);
    float rim = exp(-(dl - q.y) / 6.0) * step(q.y, dl) * (1.0 - 0.3 * fi);
    if (q.y < dl) col = mix(dc, sky, 0.45 - 0.13 * fi) + vec3(1.0, 0.7, 0.45) * 0.35 * rim;
  }
  col += vec3(1.0, 0.75, 0.5) * 0.08 * ss(0.4, 0.8, vfbm(vec2(q.x * 0.003 + L * 0.06, q.y * 0.012), 4)) * ss(hz + 200.0, hz - 40.0, q.y);
  // the stone wall around the opening, lit only by what spills through it
  float ad = archD(q);
  if (ad > 0.0) {
    float tex = vfbm(q * 0.012, 4), fine = vn(q * 0.15);
    vec2 lat = abs(fract(rot2(0.7854) * q / 64.0) - 0.5);                 // a faint carved lattice in the stone
    float carve = ss(0.03, 0.0, min(lat.x, lat.y)) * ss(60.0, 140.0, ad) * 0.5;
    vec3 stone = vec3(0.09, 0.075, 0.065) * (0.7 + 0.5 * tex + 0.1 * fine) * (1.0 - carve);
    float spill = exp(-ad / 110.0);
    col = stone * (0.25 + 1.8 * spill) + vec3(1.0, 0.62, 0.36) * 0.55 * exp(-ad / 9.0);
    col *= 0.85 + 0.15 * ss(-900.0, 200.0, q.y);
  }
  // the threshold: light from the opening falls across the floor toward the camera
  float fl = -700.0;
  if (q.y < fl) {
    float spread = AW + (fl - q.y) * 0.55;
    float pool = ss(spread, spread - 120.0, abs(q.x - 0.25 * (fl - q.y))) * exp(-(fl - q.y) / 600.0);
    col = vec3(0.05, 0.04, 0.035) * (0.6 + 0.4 * vfbm(q * 0.02, 3)) + vec3(1.0, 0.68, 0.42) * 0.45 * pool;
  }
  // beams of dawn through the doorway and dust turning in them
  vec2 dv = q - sp; float ang = atan(dv.x, -dv.y), dist = length(dv);
  float beam = pow(vn(vec2(ang * 22.0, 0.15 * L)), 3.0) * ss(180.0, 600.0, dist) * exp(-dist / 1300.0);
  float through = ss(AW + 260.0, AW - 40.0, abs(q.x - 0.0) ) * ss(SPR + 700.0, SPR + 300.0, q.y);
  col += vec3(1.0, 0.72, 0.45) * 0.22 * beam * through * ss(0.0, 1.2, L);
  for (int k2 = 0; k2 < 40; k2++) {
    vec3 h = hash33(vec3(float(k2), 4.0, 9.0));
    vec2 c = vec2((h.x - 0.5) * 900.0 + 25.0 * sin(T * 0.4 + h.z * 6.0), mod(h.y * 1500.0 + T * (12.0 + 18.0 * h.z), 1500.0) - 800.0);
    float r = length(q - c), R = 1.5 + 3.5 * h.z;
    col += vec3(1.0, 0.82, 0.6) * 0.5 * ss(R, R * 0.3, r) * through * (0.4 + 0.6 * h.x);
  }
  col *= ss(0.0, 0.5, L);
  return band(adGrade(col), p);
}` };


// 1 — والعاديات ضبحا (يقسم تعالى بالخيل إذا أجريت … فعدت وضبحت، وهو الصوت الذي يسمع من الفرس حين تعدو).
// Night before dawn, a cold moon. Shot A, «والعاديات»: extreme low angle tracking right beside the chest and the
// pounding forelegs, sand thrown into the moonlight. Shot B: a whip-pan lands on the whole war-horse in silhouette at
// full speed against the moonlit sky. Shot C, «ضبحا»: tight side profile of the head, a thick backlit breath of steam
// out of the nostrils at every stride (الضبح).
P.s1 = { note: 'ad 3D night: low three-quarter front, two horses coming on in slow motion, whole in frame; whip-pan to the full silhouette at speed; tight profile of the head, backlit steam of the breath at ضبحا', cut: [[0, 0.52], [1, -0.05]], glsl: AD_HEAD + /* glsl */ `
vec3 shade(vec2 p) {
  float c1 = WS[0] + 0.52, c2 = WS[1] - 0.05;
  vec3 col;
  setNight();
  SKYC = vec3(0.12, 0.17, 0.32) * 0.5;
  if (L < c1) {
    // low and ahead, three-quarter front: two horses come on in slow motion, the whole of each in frame
    float rate = 1.0, camX = T * rate * HSPD;
    NH = 2;
    HP[0] = vec3(camX, 0.0, 2.6); HP[1] = vec3(camX - 4.4, 0.0, 6.5);
    HSC[0] = 1.6; HSC[1] = 1.6; HPH[0] = fract(T * rate); HPH[1] = fract(T * rate + 0.43); HHD[0] = 0.0; HHD[1] = 0.0;
    for (int i = 0; i < 2; i++) HP[i].y = sandH(HP[i].xz) + 0.72 * HSC[i];
    MOONR = 0.03;
    SUNL = normalize(vec3(0.3, 0.16, 1.0)); SKYS = 3.0; DT0 = 0.4; DT1 = 10.0;
    SUNC = vec3(0.62, 0.74, 1.0) * 1.6;
    DUSTK = 1.0; DUSTH = 0.35; HAZE = 0.01; SHR = 0.0;
    vec3 ro = vec3(camX + 7.2 - 0.25 * L, 0.55, -1.2); ro.y += sandH(ro.xz);
    vec3 fw = normalize(vec3(camX - 1.2, sandH(vec2(camX, 3.5)) + 0.6, 3.6) - ro);
    float fov = 0.62;
    if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, fov);
    col = world(ro, rd, p) * 0.8;
    for (int h = 0; h < 2; h++) for (int i = 0; i < 4; i++) {
      float ph = HPH[h], u = fract(ph - hoofOff(i));
      vec3 c = meshHoof(h, i, ph - u + 0.004); c.y = sandH(c.xz);
      col += burst(p, c, u / rate * 0.7, floor(ph - hoofOff(i)) * 5.0 + float(i + 4 * h), ro, fw, fov, vec3(-0.8, 0.35, -0.5), 2.4, 0.0) * vec3(0.75, 0.8, 0.95) * 0.85;
    }
  } else if (L < c2) {
    // whip-pan: the camera swings fast onto the whole horse running flat out, black against the moonlit sky
    float lt = L - c1, rate = 2.0, camX = T * rate * HSPD;
    NH = 1;
    HP[0] = vec3(camX + 0.4, 0.0, 19.0); HSC[0] = 1.6; HPH[0] = fract(T * rate); HHD[0] = 0.0;
    HP[0].y = sandH(HP[0].xz) + 0.72 * HSC[0];
    MOONR = 0.04;
    SUNL = normalize(vec3(-0.12, 0.13, 1.0)); SKYS = 5.0; DT0 = 8.0; DT1 = 40.0;
    SUNC = vec3(0.62, 0.74, 1.0) * 1.2;
    DUSTK = 1.2; DUSTH = 0.8; HAZE = 0.003; SHR = 0.0;
    float whip = 0.85 * (1.0 - ease_(ss(0.0, 0.2, lt)));
    vec3 ro = vec3(camX, 0.35, 0.0);
    vec3 fw = normalize(vec3(sin(-whip), -0.115, cos(whip)));
    float fov = 0.55;
    if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, fov);
    col = world(ro, rd, p) * 0.8;
    for (int i = 0; i < 4; i++) {
      float ph = HPH[0], u = fract(ph - hoofOff(i));
      vec3 c = meshHoof(0, i, ph - u + 0.004); c.y = sandH(c.xz);
      col += burst(p, c, u / rate * 0.7, floor(ph - hoofOff(i)) * 5.0 + float(i), ro, fw, fov, vec3(-0.9, 0.3, 0.0), 3.0, 0.0) * vec3(0.75, 0.8, 0.95) * 0.6;
    }
    float dS; vec2 sp = projP(ro + SUNL * 100.0, ro, fw, fov, dS);
    col += flareA(p, sp, 0.08, vec3(0.6, 0.75, 1.0));
  } else {
    // ضبحا: tight profile of the head, slow motion, the breath forced out in a thick steaming jet, backlit by the moon
    float lt = L - c2;
    float ph = fract(0.3 + lt * 0.75);
    float camX = lt * 0.75 * HSPD;
    NH = 1;
    HP[0] = vec3(camX, 0.0, 4.6); HSC[0] = 1.6; HPH[0] = ph; HHD[0] = 0.0;
    HP[0].y = sandH(HP[0].xz) + 0.72 * HSC[0];
    MOONR = 0.05;
    SUNL = normalize(vec3(-0.35, 0.1, 1.0)); SKYS = 3.0; DT0 = 2.0; DT1 = 16.0;
    SUNC = vec3(0.62, 0.74, 1.0) * 1.4;
    DUSTK = 0.6; DUSTH = 0.9; HAZE = 0.004; SHR = 0.0;
    vec3 nos0 = meshNose(0, ph);
    vec3 ro = vec3(HP[0].x + 0.95, nos0.y + 0.15, 0.0);
    vec3 fw = normalize(vec3(HP[0].x + 0.75, nos0.y - 0.3, 4.6) - ro);
    float fov = 0.5;
    if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, fov);
    col = world(ro, rd, p) * 0.75;
    for (int k = 0; k < 3; k++) {
      float age = (fract(ph + 0.15) + float(k)) / 0.75;
      vec3 nos = meshNose(0, HPH[0]);
      vec3 cen = nos + vec3(-0.55 * age + 0.08, 0.06 * age, -0.2 * age);
      float dc; vec2 sc = projP(cen, ro, fw, fov, dc);
      float R = (0.06 + 0.3 * sqrt(age)) / dc / tan(0.25) * 960.0;
      vec2 v = (p - sc) / R;
      float dens = vfbm(v * 1.8 + vec2(age * 3.0, float(k) * 7.3 + floor(ph + 0.15) * 3.1), 4);
      float a = ss(1.0, 0.1, length(v)) * ss(0.25, 0.65, dens) * exp(-age * 1.8) * ss(0.0, 0.04, age);
      // backlit: the steam glows where it lies between the lens and the moon
      float bl = 0.7 + 0.6 * pow(max(dot(normalize(cen - ro), SUNL), 0.0), 6.0);
      col += vec3(0.82, 0.9, 1.0) * a * 1.3 * bl * ss(0.0, 0.25, age);
    }
    float dS; vec2 sp = projP(ro + SUNL * 100.0, ro, fw, fov, dS);
    col += flareA(p, sp, 0.08, vec3(0.6, 0.75, 1.0));
  }
  col += cutPop(L, c1) + cutPop(L, c2);
  return band(adGrade(col), p);
}` };

// 2 — فالموريات قدحا (يعني اصطكاك نعالها للصخر فتقدح منه النار). Shot A, «فالموريات»: the lens on the flint,
// tracking at hoof height in slow motion; at every footfall the shod hoof strikes the rock and fire jumps out.
// Cut on «قدحا»: a horse comes straight at the lens, a hoof lands just in front of it and throws a fan of sparks
// at the camera, the stones lit orange by them.
P.s2 = { note: 'ad 3D: low slow-motion side shot, the whole horse over a pavement of broken flint, sparks at every footfall; cut on قدحا to the legs, a shod hoof striking the flint and throwing a fan of sparks', cut: [[1, -0.06]], glsl: AD_HEAD + /* glsl */ `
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
  GROUNDM = 1; ROCKX = -1e5; RKD = 1.0;
  setNight(); MOONR = 0.025;
  SKYS = 3.0; SKYC = vec3(0.1, 0.14, 0.28) * 0.4;
  NH = 1; HHD[0] = 0.0; HSC[0] = 1.6;
  if (L < tc) {
    // ultra slow motion, lens on the basalt: one iron-shod forehoof comes down and slams onto the jagged rock
    float rate = 0.16, spd = rate * HSPD;
    float ph = hoofOff(0) - 0.12 + L * rate;           // its contact comes about 0.75 s into the shot
    HPH[0] = fract(ph);
    float tC = (hoofOff(0) - (hoofOff(0) - 0.12)) / rate;
    HP[0] = vec3(-1.0 + spd * (L - tC), 0.0, 1.6); HP[0].y = sandH(HP[0].xz) + 0.72 * 1.6 - 0.02;
    vec3 hpC = vec3(-1.0, HP[0].y, 1.6);
    vec3 cP = meshHoof(0, 0, hoofOff(0) + 0.004) - HP[0] + hpC; cP.y = sandH(cP.xz);
    SUNL = normalize(vec3(-0.9, 0.12, 0.45)); SUNC = vec3(0.6, 0.72, 1.0) * 1.2;
    DT0 = 0.2; DT1 = 6.0; DUSTK = 0.3; DUSTH = 0.25; HAZE = 0.01; SHR = 0.0;
    vec3 ro = cP + vec3(3.3 - 0.3 * L, 0.3, -3.4 + 0.2 * L);
    vec3 fw = normalize(cP + vec3(-0.7, 0.05, 0.1) - ro);
    float fov = 0.95;
    if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
    vec3 fp; float fi;
    vec3 sp = strikes(p, 0, rate * 3.0, ro, fw, fov, vec3(-0.4, 0.2, -0.5), 1.3, fp, fi);
    FLASHP = fp; FLASHI = fi * 2.2;
    vec3 rd = camRay(p, fw, 0.0, fov);
    col = world(ro, rd, p) * 0.8 + sp * 1.6;
    float d0; vec2 fs = projP(fp, ro, fw, fov, d0);
    col += vec3(1.0, 0.55, 0.2) * fi * 1.1 * exp(-length(p - fs) / 120.0);
  } else {
    // قدحا: tight on the point of impact; the next strike throws a fan of orange-gold sparks into the dark
    float lt = L - tc;
    float rate = 0.3, spd = rate * HSPD;
    float ph = hoofOff(1) - 0.04 + lt * rate;
    HPH[0] = fract(ph);
    float tC = 0.04 / rate;
    HP[0] = vec3(-0.6 + spd * (lt - tC), 0.0, 1.4); HP[0].y = sandH(HP[0].xz) + 0.72 * 1.6 - 0.02;
    vec3 hpC = vec3(-0.6, HP[0].y, 1.4);
    vec3 cP = meshHoof(0, 1, hoofOff(1) + 0.004) - HP[0] + hpC; cP.y = sandH(cP.xz);
    SUNL = normalize(vec3(0.8, 0.1, 0.6)); SUNC = vec3(0.6, 0.72, 1.0) * 0.8;
    DT0 = 0.2; DT1 = 6.0; DUSTK = 0.3; DUSTH = 0.25; HAZE = 0.01; SHR = 0.0;
    vec3 ro = cP + vec3(-0.35 + 0.12 * lt, 0.16, -2.7 + 0.15 * lt);
    vec3 fw = normalize(cP + vec3(-0.3, 0.12, 0.0) - ro);
    float fov = 0.85;
    if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
    vec3 fp; float fi;
    vec3 sp = strikes(p, 0, rate * 2.0, ro, fw, fov, vec3(0.3, 0.5, -0.6), 1.6, fp, fi);
    FLASHP = fp; FLASHI = fi * 3.0;
    vec3 rd = camRay(p, fw, 0.0, fov);
    col = world(ro, rd, p) * 0.8 + sp * 2.2;
    float d0; vec2 fs = projP(fp, ro, fw, fov, d0);
    col += vec3(1.0, 0.55, 0.2) * fi * 1.5 * exp(-length(p - fs) / 140.0);
  }
  col += cutPop(L, tc);
  return band(adGrade(col), p);
}` };

// 3 — فالمغيرات صبحا (يعني الإغارة وقت الصباح). Shot A, «فالمغيرات»: high over the dune sea at first light, the
// camera drifts forward; a line of riders' horses races along a dune crest, every one trailing a shadow forty
// metres long. Cut on «صبحا»: low and long-lens, the sun's disc breaks the horizon behind the charge coming on.
P.s3 = { note: 'ad 3D: aerial over the dunes at first light, a line of horses racing a crest with very long shadows; fast-track low beside the charge; cut to the sun breaking behind the oncoming charge', cut: [[0, 0.55], [1, -0.06]], glsl: AD_HEAD + /* glsl */ `
vec3 shade(vec2 p) {
  float tc = WS[1] - 0.06, cf = WS[0] + 0.55;
  vec3 col;
  if (L < cf) {
    DUNEK = 2.0;
    NH = 4;
    float x0 = T * 2.1 * HSPD + 260.0;
    for (int i = 0; i < 4; i++) { float fi = float(i);
      HP[i] = vec3(x0 - 2.7 * fi + 0.6 * hash11(fi), 0.0, 40.0 + 1.6 * sin(fi * 2.3));
      HSC[i] = 1.6; HPH[i] = fract(T * 2.1 + fi * 0.31); HHD[i] = 0.0; HP[i].y = sandH(HP[i].xz) + 0.72 * HSC[i]; }
    SUNL = normalize(vec3(0.85, 0.17, 0.35)); SKYS = 1.0; DT0 = 10.0; DT1 = 80.0;
    SUNC = vec3(1.0, 0.64, 0.36) * 2.2; SKYC = vec3(0.38, 0.45, 0.65) * 0.5;
    DUSTK = 1.6; DUSTH = 0.9; HAZE = 0.004; SHR = 90.0;
    vec3 ro = vec3(x0 - 12.0 + L * 3.0, 0.0, 18.0); ro.y = 22.0;
    vec3 tgt = vec3(x0 - 3.6, HP[2].y - 3.0, 40.0);
    vec3 fw = normalize(tgt - ro);
    if (SETUP) { CRO = ro; CFW = fw; CFOV = 2.0 * atan((1.0) * tan(0.5 * (0.62))); return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, 0.62);
    col = world(ro, rd, p) * 0.78;
  } else if (L < tc) {
    // fast-track: low beside the charge at full gallop, the camera racing level with the lead horse, the dawn sky
    // behind them and the sand streaming past under the lens
    float lt = L - cf, rate = 2.4, camX = T * rate * HSPD;
    DUNEK = 0.4;
    NH = 2;
    for (int i = 0; i < 2; i++) { float fi = float(i);
      HP[i] = vec3(camX - 0.6 - 2.6 * fi + 0.3 * hash11(fi + 3.0), 0.0, 11.5 + 2.6 * fi);
      HSC[i] = 1.6; HPH[i] = fract(T * rate + fi * 0.37); HHD[i] = 0.0; HP[i].y = sandH(HP[i].xz) + 0.72 * HSC[i]; }
    SUNL = normalize(vec3(-0.55, 0.06, 1.0)); SKYS = 4.0; DT0 = 1.0; DT1 = 30.0;
    SUNC = vec3(1.0, 0.62, 0.34) * 1.9; SKYC = vec3(0.38, 0.42, 0.62) * 0.5;
    DUSTK = 1.4; DUSTH = 0.8; HAZE = 0.006; SHR = 0.0;
    vec3 ro = vec3(camX + 0.3 * lt, 0.0, 0.0); ro.y = sandH(ro.xz) + 0.45 + 0.03 * sin(T * rate * 6.2832);
    vec3 fw = normalize(vec3(-0.12, -0.12, 1.0));
    float fov = 0.75;
    if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, fov);
    col = world(ro, rd, p) * 0.75;
    for (int h = 0; h < 2; h++) for (int i = 0; i < 4; i++) {
      float offs = -hoofOff(i), ph = HPH[h], u = fract(ph + offs);
      vec3 c = meshHoof(h, i, ph - u + 0.004); c.y = sandH(c.xz);
      col += burst(p, c, u / rate * 0.8, floor(ph + offs) * 5.0 + float(i + 4 * h), ro, fw, fov, vec3(-0.9, 0.3, -0.3), 3.5, 0.0) * vec3(1.0, 0.72, 0.48) * 0.6;
    }
    float dS; vec2 sp = projP(ro + SUNL * 100.0, ro, fw, fov, dS);
    col += flareA(p, sp, 0.1, vec3(1.0, 0.68, 0.38));
  } else {
    float lt = L - tc;
    NH = 5;
    for (int i = 0; i < 5; i++) { float fi = float(i);
      HP[i] = vec3(-3.4 + 1.7 * fi + 0.5 * hash11(fi + 9.0), 0.0, 72.0 - 5.0 * hash11(fi + 1.0)) + vec3(0.287, 0.0, -0.958) * (2.1 * HSPD * lt);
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
    col += flareA(p, sp, 0.12 + 0.18 * rise, vec3(1.0, 0.68, 0.38));
  }
  col += cutPop(L, tc) + cutPop(L, cf);
  return band(adGrade(col), p);
}` };

// 4 — فأثرن به نقعا (يعني غبارا في مكان معترك الخيول). Shot A, «فأثرن به»: the lens lies in the sand, wide; horses
// thunder across right over it, hooves throwing sand at the glass. Cut on «نقعا»: the long lens finds the dust they
// raised, a wall of it climbing into the low sun, the horses dark shapes at its foot.
P.s4 = { note: 'ad 3D: lens in the sand, horses thunder over it throwing sand; cut to a towering backlit dust wall, the horses dark at its foot; fast-track chase through the dust', cut: [[2, -0.05], [2, 0.5]], glsl: AD_HEAD + /* glsl */ `
vec3 shade(vec2 p) {
  float tc = WS[2] - 0.05, cf = WS[2] + 0.5;
  vec3 col;
  if (L < tc) {
    float rate = 2.1;
    NH = 3;
    for (int i = 0; i < 3; i++) { float fi = float(i);
      HP[i] = vec3(-2.4 + rate * HSPD * L - 2.2 * fi, 0.0, 17.0 + 3.4 * fi + 0.4 * hash11(fi));
      HSC[i] = 1.6; HPH[i] = fract(T * rate + fi * 0.35); HHD[i] = 0.0; HP[i].y = sandH(HP[i].xz) + 0.72 * HSC[i]; }
    setNoon(); HORC = vec3(0.85, 0.62, 0.4); MIDC = vec3(0.6, 0.52, 0.45); ZENC = vec3(0.3, 0.36, 0.52);
    FOGC = vec3(0.62, 0.46, 0.32); FOGS = vec3(0.9, 0.7, 0.5);
    SUNL = normalize(vec3(-0.5, 0.5, 1.0)); SKYS = 1.5; DT0 = 0.2; DT1 = 18.0;
    SUNC = vec3(1.0, 0.85, 0.65) * 1.6; SKYC = vec3(0.6, 0.5, 0.42) * 0.5;
    DUSTK = 1.5; DUSTH = 1.0; HAZE = 0.007; SHR = 12.0;
    vec3 ro = vec3(0.0, 0.0, 0.0); ro.y = sandH(ro.xz) + 0.07;
    vec3 fw = normalize(vec3(0.05, -0.02, 1.0));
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
  } else if (L < cf) {
    float lt = L - tc;
    NH = 5;
    for (int i = 0; i < 5; i++) { float fi = float(i);
      HP[i] = vec3(-7.0 + 2.1 * HSPD * lt + 3.8 * fi - 1.0 * hash11(fi), 0.0, 26.0 + 2.5 * hash11(fi + 5.0) + 1.5 * fi);
      HSC[i] = 1.6; HPH[i] = fract(T * 2.1 + fi * 0.33); HHD[i] = 0.0; HP[i].y = sandH(HP[i].xz) + 0.72 * HSC[i]; }
    setNoon(); HORC = vec3(0.85, 0.62, 0.4); MIDC = vec3(0.7, 0.55, 0.4); ZENC = vec3(0.45, 0.42, 0.42);
    SUNL = normalize(vec3(-0.55, 0.3, 0.75)); SKYS = 2.0; DT0 = 8.0; DT1 = 60.0;
    SUNC = vec3(1.0, 0.8, 0.58) * 2.2; SKYC = vec3(0.55, 0.47, 0.42) * 0.45;
    DUSTK = 3.0; DUSTH = 3.2; HAZE = 0.006; SHR = 0.0;
    vec3 ro = vec3(-1.0 + 0.6 * lt, 1.0, 0.0);
    vec3 fw = normalize(vec3(0.05, 0.1, 1.0));
    if (SETUP) { CRO = ro; CFW = fw; CFOV = 2.0 * atan((1.0 - 0.05 * lt) * tan(0.5 * (0.6))); return vec3(0.0); }
    vec3 rd = camRay(p * (1.0 - 0.05 * lt), fw, 0.0, 0.6);
    col = world(ro, rd, p) * 0.6;
  } else {
    // fast-track inside the نقع: low behind and beside the horses at full gallop, the camera chasing them through
    // the dust they raise, sand from the hind hooves flying back past the lens
    float lt = L - cf, rate = 2.3, camX = T * rate * HSPD;
    NH = 3;
    for (int i = 0; i < 3; i++) { float fi = float(i);
      HP[i] = vec3(camX + 1.6 * fi + 0.5 * hash11(fi + 7.0), 0.0, 7.0 + 2.6 * fi);
      HSC[i] = 1.6; HPH[i] = fract(T * rate + fi * 0.29); HHD[i] = 0.0; HP[i].y = sandH(HP[i].xz) + 0.72 * HSC[i]; }
    setNoon(); HORC = vec3(0.85, 0.62, 0.4); MIDC = vec3(0.7, 0.55, 0.4); ZENC = vec3(0.45, 0.42, 0.42);
    FOGC = vec3(0.62, 0.46, 0.32); FOGS = vec3(0.9, 0.7, 0.5);
    SUNL = normalize(vec3(0.6, 0.35, 1.0)); SKYS = 2.0; DT0 = 0.5; DT1 = 25.0;
    SUNC = vec3(1.0, 0.8, 0.58) * 2.0; SKYC = vec3(0.55, 0.47, 0.42) * 0.45;
    DUSTK = 2.6; DUSTH = 1.6; HAZE = 0.01; SHR = 0.0;
    vec3 ro = vec3(camX - 4.6 + 0.4 * lt, 0.0, 0.6); ro.y = sandH(ro.xz) + 0.6 + 0.04 * sin(T * rate * 6.2832);
    vec3 fw = normalize(vec3(camX + 2.0, ro.y - 1.4, 8.0) - ro);
    float fov = 0.85;
    if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, fov);
    col = world(ro, rd, p) * 0.62;
    for (int h = 0; h < 3; h++) for (int i = 0; i < 4; i++) {
      float offs = -hoofOff(i), ph = HPH[h], u = fract(ph + offs);
      vec3 c = meshHoof(h, i, ph - u + 0.004); c.y = sandH(c.xz);
      col += burst(p, c, u / rate * 0.8, floor(ph + offs) * 5.0 + float(i + 4 * h), ro, fw, fov, vec3(-1.0, 0.35, -0.6), 3.5, 0.0) * vec3(1.0, 0.8, 0.6) * 0.55;
    }
  }
  col += cutPop(L, tc) + cutPop(L, cf);
  return band(adGrade(col), p);
}` };

// 5 — فوسطن به جمعا (أي توسطن ذلك المكان كلهن جمع). Shot A, «فوسطن به»: straight down from high above, horses
// close in on one spot from every side, their dust trails drawing a star that tightens to its centre. Cut on
// «جمعا»: down among them, the camera circles the horses all together in the midst, the dust turning round them.
P.s5 = { note: 'ad 3D: top-down, horses converge from every side to the centre, dust trails drawing a closing star; cut to an orbit round them all together in the midst; fast-track drone level with the herd', cut: [[2, -0.05], [2, 0.4]], glsl: AD_HEAD + /* glsl */ `
vec3 shade(vec2 p) {
  float tc = WS[2] - 0.05, cf = WS[2] + 0.4;
  vec3 col;
  if (L < tc) {
    NH = 5;
    // slow motion: they gallop in from the edges of the frame; the ground they cover matches their stride exactly
    float R0 = 5.4, slo = (R0 - 2.5) / ((tc + 0.4) * HSPD);
    float R = 2.5 + (R0 - 2.5) * max(1.0 - L / (tc + 0.4), 0.0);
    for (int i = 0; i < 5; i++) { float fi = float(i);
      float a = fi * 1.2566 + 0.3;
      vec2 dir = vec2(cos(a), sin(a));
      vec2 xz = dir * (R + 0.5 * hash11(fi)) + vec2(0.0, 3.2);
      HP[i] = vec3(xz.x, 0.0, xz.y); HHD[i] = headTo(-dir);
      HSC[i] = 1.6; HPH[i] = fract(L * slo + fi * 0.29); HP[i].y = sandH(HP[i].xz) + 0.72 * HSC[i]; }
    setNoon();
    SUNL = normalize(vec3(0.35, 0.9, 0.25)); SKYS = 1.0; DT0 = 25.0; DT1 = 60.0;
    SUNC = vec3(1.0, 0.94, 0.84) * 1.9; SKYC = vec3(0.5, 0.62, 0.85) * 0.6;
    DUSTK = 1.8; DUSTH = 0.9; HAZE = 0.0005; SHR = 80.0;
    vec3 ro = vec3(0.0, 19.0 - 1.5 * L, -3.0 + 0.6 * L);
    vec3 fw = normalize(vec3(0.0, 1.0, -0.4) - ro);
    if (SETUP) { CRO = ro; CFW = fw; CFOV = 2.0 * atan((1.0) * tan(0.5 * (0.85))); return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, 0.85);
    col = world(ro, rd, p) * 0.34;
    col *= 1.0 - 0.55 * ss(-620.0, -380.0, p.y) * ss(220.0, -60.0, p.y);
  } else if (L < cf) {
    float lt = L - tc;
    NH = 5;
    float camX = T * 2.1 * HSPD;
    for (int i = 0; i < 5; i++) { float fi = float(i);
      vec2 o = i == 0 ? vec2(-3.0, -1.4) : i == 1 ? vec2(0.2, -0.2) : i == 2 ? vec2(-1.4, 1.2) : i == 3 ? vec2(2.6, 1.3) : vec2(1.6, -1.8);
      HP[i] = vec3(camX + o.x, 0.0, o.y); HHD[i] = 0.0;
      HSC[i] = 1.6; HPH[i] = fract(T * 2.1 + fi * 0.23); HP[i].y = sandH(HP[i].xz) + 0.72 * HSC[i]; }
    float an = -0.9 + 0.35 * lt;
    setNoon();
    SUNL = normalize(vec3(-0.4, 0.8, 0.45)); SKYS = 2.0; DT0 = 2.0; DT1 = 22.0;
    SUNC = vec3(1.0, 0.94, 0.84) * 1.9; SKYC = vec3(0.5, 0.62, 0.85) * 0.6;
    DUSTK = 2.0; DUSTH = 1.2; HAZE = 0.012; SHR = 20.0;
    vec3 ctr = vec3(camX + 0.3, 1.1, 0.0);
    vec3 ro = ctr + vec3(sin(an) * 14.0, 1.2, -cos(an) * 14.0);
    vec3 fw = normalize(ctr + vec3(0.0, -1.0, 0.0) - ro);
    if (SETUP) { CRO = ro; CFW = fw; CFOV = 2.0 * atan((1.0) * tan(0.5 * (0.6))); return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, 0.6);
    col = world(ro, rd, p) * 0.72;
    col *= 1.0 - 0.5 * ss(-620.0, -380.0, p.y) * ss(220.0, -60.0, p.y);
  } else {
    // fast-track: a low drone racing level with the whole herd galloping together in the midst, side-on from above
    float lt = L - cf, rate = 2.2, camX = T * rate * HSPD;
    NH = 5;
    for (int i = 0; i < 5; i++) { float fi = float(i);
      vec2 o = i == 0 ? vec2(-2.6, -1.2) : i == 1 ? vec2(0.4, 0.1) : i == 2 ? vec2(-1.0, 1.7) : i == 3 ? vec2(2.8, 1.4) : vec2(1.9, -1.6);
      HP[i] = vec3(camX + o.x, 0.0, 9.0 + o.y); HHD[i] = 0.0;
      HSC[i] = 1.6; HPH[i] = fract(T * rate + fi * 0.21); HP[i].y = sandH(HP[i].xz) + 0.72 * HSC[i]; }
    setNoon();
    SUNL = normalize(vec3(0.5, 0.55, 0.7)); SKYS = 2.0; DT0 = 2.0; DT1 = 30.0;
    SUNC = vec3(1.0, 0.92, 0.8) * 1.9; SKYC = vec3(0.5, 0.62, 0.85) * 0.6;
    DUSTK = 2.0; DUSTH = 1.1; HAZE = 0.008; SHR = 25.0;
    vec3 ro = vec3(camX - 0.5 + 0.6 * lt, 0.0, -1.5); ro.y = sandH(ro.xz) + 4.2 + 0.4 * lt;
    vec3 fw = normalize(vec3(camX + 0.2, -0.9, 9.0) - ro);
    float fov = 0.95;
    if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, fov);
    col = world(ro, rd, p) * 0.7;
    for (int h = 0; h < 5; h++) for (int i = 0; i < 4; i++) {
      float offs = -hoofOff(i), ph = HPH[h], u = fract(ph + offs);
      vec3 c = meshHoof(h, i, ph - u + 0.004); c.y = sandH(c.xz);
      col += burst(p, c, u / rate * 0.8, floor(ph + offs) * 5.0 + float(i + 4 * h), ro, fw, fov, vec3(-0.9, 0.3, -0.2), 3.5, 0.0) * vec3(1.0, 0.85, 0.65) * 0.45;
    }
    col *= 1.0 - 0.5 * ss(-620.0, -380.0, p.y) * ss(220.0, -60.0, p.y);
  }
  col += cutPop(L, tc) + cutPop(L, cf);
  return band(adGrade(col), p);
}` };


// ---------------------------------------------------------------------------------------------------------------
// 6 — إن الإنسان لربه لكنود (بنعم ربه لكفور جحود؛ قال الحسن: يعد المصائب وينسى نعم ربه). Shot A, the blessings: golden
// hour, a long oasis lagoon mirrors the sky, date palms black against the sun, the horses galloping along the far
// shore, a slow telephoto track. Cut on «لكنود»: macro on a flat stone in the sand, its face scratched with a tally of
// strokes added one by one, the counted misfortunes, while the oasis behind it falls out of focus.
P.s6 = { note: 'ad 3D: golden-hour oasis, palms mirrored in a still lagoon: a fast skim over the water, a rising sweep along the shore; cut on لكنود to a macro of dark rough stone, a tally carved into it stroke by stroke under raking light', cut: [[2, -0.05], [3, -0.05]], glsl: AD_HEAD + /* glsl */ `
// a date palm as a screen-space silhouette: trunk + drooping fronds, sized by perspective
float palm(vec2 p, vec3 base, float hgt, float lean, float seed, vec3 ro, vec3 fw, float fov) {
  float m = 0.0, d0; vec2 sb = projP(base, ro, fw, fov, d0);
  if (d0 < 0.5) return 0.0;
  float k = 960.0 / tan(fov * 0.5) / d0;
  if (abs(p.x - sb.x) > (hgt * 0.9 + 4.0) * k || p.y < sb.y - 20.0 || p.y > sb.y + (hgt + 4.0) * k) return 0.0;
  vec3 top = base + vec3(lean * hgt, hgt, 0.0);
  vec2 prev = sb;
  for (int i = 1; i <= 4; i++) {
    float t = float(i) / 4.0; vec3 q = base + vec3(lean * hgt * t * t, hgt * t, 0.0);
    float dq; vec2 sq = projP(q, ro, fw, fov, dq);
    float w = mix(0.22, 0.16, t) * k;
    m = max(m, ss(w, w * 0.6, segDist(p, prev, sq)));
    prev = sq;
  }
  for (int f = 0; f < 11; f++) {
    float a = float(f) * 0.571 + seed * 3.0, ln = 2.6 + 0.9 * hash11(seed + float(f));
    vec3 dir = vec3(cos(a), 0.0, sin(a));
    vec2 q0 = prev;
    for (int j = 1; j <= 4; j++) {
      float t = float(j) / 4.0;
      vec3 q = top + dir * ln * t + vec3(0.0, 0.7 * t - 1.6 * t * t * (0.6 + 0.4 * hash11(seed * 3.0 + float(f))), 0.0);
      float dq; vec2 sq = projP(q, ro, fw, fov, dq);
      float w = (0.05 + 0.32 * sin(3.1416 * t)) * k * (0.6 + 0.4 * vn(p * 0.35 / max(k * 0.03, 0.05) + float(f)));
      m = max(m, ss(w, w * 0.4, segDist(p, q0, sq)));
      q0 = sq;
    }
  }
  return m;
}
float TALLY = 0.0;
float tallyG(vec2 q) {
  float g = 1e3;
  for (int k = 0; k < 5; k++) {
    float fs = float(k); if (fs >= TALLY) break;
    float grow = clamp(TALLY - fs, 0.0, 1.0);
    vec2 a = k < 4 ? vec2(-0.1 + 0.055 * fs, -0.09) : vec2(-0.14, -0.06), b = k < 4 ? vec2(-0.1 + 0.055 * fs + 0.012, 0.09) : vec2(0.11, 0.06);
    g = min(g, segDist(q, a, mix(a, b, grow)));
  }
  return g;
}
float stoneD(vec3 x, vec3 sc) {
  vec3 q = x - sc; q.xz = rot2(0.25) * q.xz;
  vec3 bq = abs(q) - vec3(0.26, 0.035, 0.19);
  float d = length(max(bq, 0.0)) + min(max(bq.x, max(bq.y, bq.z)), 0.0) - 0.02;
  d += 0.012 * vfbm(x.xz * 9.0 + x.y * 6.0, 4) + 0.0025 * vfbm(x.xz * 70.0 + x.y * 40.0, 3);
  // the carved strokes: V-section grooves in the top face
  float g = tallyG(q.xz) + 0.0018 * (vn(q.xz * 260.0) - 0.5);   // rough, chiselled edges
  float dep = 0.055 - q.y;
  d = max(d, 0.7 * (0.011 * (1.0 - dep / 0.012) - g));
  return d;
}
vec3 shade(vec2 p) {
  float tc = WS[3] - 0.05;
  vec3 col;
  LAG = 1.0; DUNEK = 0.5;
  setNoon(); HORC = vec3(1.0, 0.6, 0.3) * 1.2; MIDC = vec3(0.75, 0.55, 0.45); ZENC = vec3(0.3, 0.32, 0.5);
  FOGC = vec3(0.7, 0.5, 0.36); FOGS = vec3(1.0, 0.7, 0.4);
  SUNL = normalize(vec3(0.42, 0.16, 1.0)); SUNC = vec3(1.0, 0.66, 0.36) * 2.1; SKYC = vec3(0.45, 0.42, 0.5) * 0.55; SKYS = 3.0;
  if (L < tc) {
    // tracking along the lagoon at water level, the horses splashing through the shallows, mirrored in the water
    float camX = T * 7.0;
    float zc = 19.0 + 2.5 * sin(camX * 0.07);
    NH = 0; MOONR = 0.0;
    for (int i = 0; i < 0; i++) { float fi = float(i);
      float hx = camX + 1.9 - 1.45 * fi + 0.3 * hash11(fi + 4.0);
      HP[i] = vec3(hx, 0.0, 19.0 + 2.5 * sin(hx * 0.07) + 7.0 + 1.2 * fi);
      HSC[i] = 1.6; HPH[i] = fract(T * 7.0 / HSPD + fi * 0.37); HHD[i] = headTo(vec2(1.0, 0.175 * cos(hx * 0.07))); HP[i].y = sandH(HP[i].xz) + 0.72 * HSC[i]; }
    DUSTK = 0.0; HAZE = 0.006; SHR = 0.0;
    float ca = WS[2] - 0.05, pit = -0.1, camH = 0.42;   // (pit, camH: the mirrored-horse lookup, unused with NH = 0)
    vec3 ro, fw; float fv;
    if (L < ca) {
      // speed-track: skimming the still water, fast and low, the palms racing past against the low sun
      ro = vec3(camX - 1.2 + 0.6 * L, 0.12, zc - 3.6 + 0.8 * L); fw = normalize(vec3(0.22, -0.02, 1.0)); fv = 0.95;
    } else {
      // a fast rising lateral sweep along the shore, the trunks slicing across the frame
      float lt = L - ca;
      ro = vec3(camX + 3.0 + 1.5 * lt, 0.5 + 1.4 * ease_(ss(0.0, 1.5, lt)), zc - 6.5); fw = normalize(vec3(-0.15, -0.04, 1.0)); fv = 0.8;
    }
    if (SETUP) { CRO = ro; CFW = fw; CFOV = fv; return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, fv);
    col = world(ro, rd, p) * 0.7;
    if (rd.y < 0.0) {
      float tW = (-0.12 - ro.y) / rd.y; vec3 xw = ro + rd * tW;
      float tS = traceSand(ro, rd);
      vec3 gA, gN; float gT, gC; bool gb = gbRead(p, gA, gN, gT, gC);
      if ((lagoonIn(xw.xz) > 0.0 || tS < 0.0) && (tS < 0.0 || tW < tS + 0.3) && (!gb || gT > tW)) {
        vec2 w = xw.xz * vec2(0.6, 2.4) + vec2(T * 0.3, T * 0.5);
        vec3 n = normalize(vec3((vn(w) - 0.5) * 0.06 + (vn(w * 3.1) - 0.5) * 0.03, 1.0, (vn(w + 7.0) - 0.5) * 0.1));
        vec3 rr = reflect(rd, n);
        float fr = 0.03 + 0.97 * pow(1.0 - max(-rd.y, 0.0), 5.0);
        float sdr = max(dot(rr, SUNL), 0.0);
        vec3 wc = (skyCol(rr) - SUNC * 6.0 * ss(0.99985, 0.99995, sdr)) * fr + vec3(0.03, 0.035, 0.03) * (1.0 - fr);
        // a soft glitter path under the sun instead of a distorted disc
        wc += SUNC * 0.25 * pow(sdr, 400.0) * ss(0.35, 0.75, vn(xw.xz * vec2(2.0, 9.0) + vec2(T * 0.8, T * 1.6)));
        // the horses mirrored: the screen point of the real image (flat mirror, horses at a known depth)
        float f = 960.0 / tan(0.5), zH = HP[0].z - ro.z, S = f * tan(-pit);
        vec2 pm = vec2(p.x + (n.x) * 300.0, -p.y + 2.0 * S - 2.0 * f * camH / zH);
        vec3 mA, mN; float mT, mC;
        if (false && gbRead(pm, mA, mN, mT, mC)) {
          vec3 mrd = camRay(pm, fw, 0.0, 1.0);
          vec3 mc = shadeMesh(ro + mrd * mT, mN, mA, mrd);
          wc = mix(wc, mc * 0.75, clamp(mC, 0.0, 1.0) * 0.9);
        }
        // white water round the legs
        float foam = 0.0;
        for (int i = 0; i < 3; i++) { vec2 dq = (xw.xz - HP[i].xz) * vec2(0.55, 1.4); foam = max(foam, exp(-dot(dq, dq) * 1.5) * ss(0.45, 0.8, vn(xw.xz * 9.0 - vec2(T * 6.0, 0.0)))); }
        // (the horses run on the far bank now, no white water)
        wc = min(wc, vec3(1.1));
        float fog = 1.0 - exp(-tW * HAZE);
        col = mix(wc, mix(FOGC, FOGS, pow(max(dot(rd, SUNL), 0.0), 6.0)), fog) * 0.7;
      }
    }
    // date palms on the far bank, black against the sun
    float pm2 = 0.0;
    for (int i = 0; i < 8; i++) {
      float fi = float(i), xk = floor(camX / 7.0) * 7.0 + (fi - 2.0) * 7.0;
      float sd = xk * 0.37;
      vec3 b = vec3(xk + 4.0 * hash11(sd), 0.0, 45.0 + 8.0 * hash11(sd + 1.0)); b.y = sandH(b.xz);
      pm2 = max(pm2, palm(p, b, 6.5 + 3.5 * hash11(sd + 2.0), (hash11(sd + 3.0) - 0.5) * 0.3, sd, ro, fw, 1.0));
    }
    vec3 gA2, gN2; float gT2, gC2; bool gb2 = gbRead(p, gA2, gN2, gT2, gC2);
    col = mix(col, vec3(0.03, 0.024, 0.022), pm2 * 0.9 * (gb2 ? 1.0 - gC2 : 1.0));
    float dS; vec2 sp = projP(ro + SUNL * 100.0, ro, fw, 1.0, dS);
    col += flareA(p, sp, 0.35, vec3(1.0, 0.68, 0.38));
  } else {
    float lt = L - tc;
    NH = 0;
    DUSTK = 0.0; HAZE = 0.02; SHR = 0.0;
    vec3 SC = vec3(0.0, sandH(vec2(0.0)) + 0.02, 0.0);
    TALLY = clamp((lt - 0.05) / 0.22, 0.0, 5.0);
    SUNL = normalize(vec3(-1.0, 0.16, 0.25)); SUNC = vec3(0.92, 0.88, 0.82) * 2.6; SKYC = vec3(0.3, 0.33, 0.42) * 0.2;
    vec3 ro = SC + vec3(-0.42 + 0.16 * lt, 0.46 - 0.05 * lt, -0.56 + 0.05 * lt);
    vec3 fw = normalize(SC + vec3(0.0, -0.1, 0.06) - ro);
    if (SETUP) { CRO = ro; CFW = fw; CFOV = 0.55; return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, 0.55);
    // background: the sand behind, out of focus and falling into shadow
    vec3 bg = vec3(0.0);
    for (int k = 0; k < 4; k++) { vec2 o = (hash22(vec2(float(k), 3.0)) - 0.5) * 30.0; bg += world(ro, camRay(p + o, fw, 0.0, 0.55), p); }
    col = bg * 0.25 * 0.15;
    float t = 0.0, hit = -1.0;
    for (int i = 0; i < 110; i++) {
      float d = stoneD(ro + rd * t, SC);
      if (d < 0.0003) { hit = t; break; }
      t += d * 0.7; if (t > 4.0) break;
    }
    if (hit > 0.0) {
      vec3 x = ro + rd * hit;
      vec2 e = vec2(0.0008, 0.0);
      vec3 n = normalize(vec3(stoneD(x + e.xyy, SC) - stoneD(x - e.xyy, SC), stoneD(x + e.yxy, SC) - stoneD(x - e.yxy, SC), stoneD(x + e.yyx, SC) - stoneD(x - e.yyx, SC)));
      vec3 q = x - SC; q.xz = rot2(0.25) * q.xz;
      float g = tallyG(q.xz), groove = ss(0.013, 0.003, g) * ss(0.0, 0.03, q.y);
      // basalt-dark, flecked, the fresh cuts pale powder
      vec3 alb = mix(vec3(0.05, 0.05, 0.055), vec3(0.13, 0.13, 0.14), vfbm(x.xz * 40.0, 4)) * (0.8 + 0.4 * h21(floor(x.xz * 900.0)));
      alb = mix(alb, vec3(0.55, 0.5, 0.44), groove * 0.7);
      // soft shadow toward the raking light (the grooves' far walls go black)
      float sh = 1.0, st = 0.002;
      for (int k = 0; k < 24; k++) { float d = stoneD(x + n * 0.0008 + SUNL * st, SC); sh = min(sh, 12.0 * d / st); st += clamp(d, 0.001, 0.02); if (sh < 0.02 || st > 0.3) break; }
      sh = clamp(sh, 0.0, 1.0);
      float dif = max(dot(n, SUNL), 0.0);
      col = alb * (SUNC * dif * sh + SKYC * (0.4 + 0.4 * n.y));
      col += SUNC * 0.25 * pow(max(dot(reflect(rd, n), SUNL), 0.0), 30.0) * sh;
    }
    float dS; vec2 sp = projP(ro + SUNL * 100.0, ro, fw, 0.55, dS);
    col += flareA(p, sp, 0.05, vec3(1.0, 0.68, 0.38));
  }
  col += cutPop(L, tc) + cutPop(L, WS[2] - 0.05);
  return band(adGrade(col), p);
}` };

// 7 — وإنه على ذلك لشهيد (قال قتادة وسفيان الثوري: وإن الله على ذلك لشهيد). Night, dark dunes. Shot A: from high
// above, a sharp shaft of light sweeps slowly across the dark land; where it passes, the hoofprints left in the sand
// light up and stay lit: nothing done is lost. Shot B, «على ذلك»: low over the tracks, the beam runs along them, each
// print igniting gold as it is reached. Shot C, «لشهيد»: wide, the whole trail glowing across the dunes.
P.s7 = { note: 'ad 3D night: a shaft of light sweeps the dark dunes and every hoofprint it touches lights up and stays lit; low along the glowing tracks; a fast track at print height; wide on the whole lit trail', cut: [[1, -0.05], [2, -0.05], [3, -0.05]], glsl: AD_HEAD + /* glsl */ `
float trkS(float x) { return 2.5 * 0.06 * cos(x * 0.06) + 1.2 * 0.17 * cos(x * 0.17 + 1.0); }
float printM(vec2 xz) { return ss(-0.008, -0.03, tracks(xz)); }
// the lit trail: prints behind the sweeping front FX glow; the beam itself is a soft disc round BC
float FX = -1e5; vec2 BC = vec2(0.0); float BR = 1.0;
vec3 litGround(vec3 ro, vec3 rd, vec3 col) {
  float tS = traceSand(ro, rd);
  if (tS < 0.0) return col;
  vec3 x = ro + rd * tS;
  float pm = printM(x.xz);
  float lit = ss(FX + 0.3, FX - 1.2, x.x) * pm;
  float age = clamp((FX - x.x) / 6.0, 0.0, 1.0);
  col += vec3(1.0, 0.74, 0.38) * lit * (1.6 - 0.8 * age);
  float bd = length(x.xz - BC) / BR;
  float beam = exp(-bd * bd * 2.2);
  vec3 n = sandN(x.xz);
  col += vec3(0.9, 0.92, 1.0) * beam * (0.25 + 0.9 * max(dot(n, normalize(vec3(0.3, 1.0, 0.2))), 0.0)) * 0.55;
  col += vec3(1.0, 0.85, 0.55) * beam * pm * 2.0;
  return col;
}
vec3 shade(vec2 p) {
  float c1 = WS[1] - 0.05, c2 = WS[3] - 0.05, cb = WS[2] - 0.05;
  vec3 col;
  setNight(); MOONR = 0.0;
  SUNL = normalize(vec3(0.55, 0.3, 0.6)); SKYS = 2.0; HAZE = 0.004;
  SUNC = vec3(0.35, 0.45, 0.8) * 0.35; SKYC = vec3(0.06, 0.08, 0.16) * 0.5;
  TRK = 1.0; TRKX = 1e5; DUNEK = 0.6; NH = 0; DUSTK = 0.0; SHR = 0.0;
  float xs = 6.0 * L;
  FX = xs; BC = vec2(xs, trackZ(xs)); BR = 1.6;
  // the horse that leaves the prints, galloping just ahead of the light
  NH = 0; { float hx = xs + 1.6; HP[0] = vec3(hx, 0.0, trackZ(hx)); HSC[0] = 1.6; HPH[0] = fract(L * 6.0 / HSPD);
    HHD[0] = headTo(normalize(vec2(1.0, trkS(hx)))); HP[0].y = sandH(HP[0].xz) + 0.72 * HSC[0]; }
  vec3 ro, fw; float fov;
  if (L < c1) {
    vec3 ctr = vec3(xs - 1.0, 0.0, trackZ(xs - 1.0));
    ro = ctr + vec3(-4.0, 13.0 + 1.5 * L, -5.0); fw = normalize(ctr + vec3(1.0, 0.0, 0.5) - ro); fov = 0.8; NH = 0;
  } else if (L < c2) {
    float lt = L - c1; NH = 0;   // low along the prints: the horse has gone on ahead, out of frame
    vec3 ctr = vec3(xs - 0.6, 0.0, trackZ(xs - 0.6));
    if (L < cb) { ro = ctr + vec3(-3.2 - 2.5 * lt, 0.9, -1.6); ro.y = sandH(ro.xz) + 0.9; fw = normalize(ctr + vec3(0.5, 0.1, 0.2) - ro); fov = 0.75; }
    else {
      // speed-track at the height of the prints, racing along them as the light catches each one
      float l2 = L - cb; vec3 c2v = vec3(xs + 1.5, 0.0, trackZ(xs + 1.5));
      ro = vec3(xs - 3.0 - 4.0 * l2, 0.0, trackZ(xs - 3.0 - 4.0 * l2) - 0.7); ro.y = sandH(ro.xz) + 0.22;
      fw = normalize(c2v - ro + vec3(0.0, 0.05, 0.0)); fov = 0.9;
    }
  } else {
    float lt = L - c2;
    vec3 ctr = vec3(xs - 8.0, 0.0, trackZ(xs - 8.0));
    ro = ctr + vec3(-14.0 - 3.0 * lt, 22.0 + 4.0 * lt, -16.0); fw = normalize(ctr + vec3(4.0, 0.0, 2.0) - ro); fov = 0.85;
  }
  if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
  vec3 rd = camRay(p, fw, 0.0, fov);
  col = world(ro, rd, p) * 0.9;
  col = litGround(ro, rd, col);
  // the shaft in the air: a cone of faint light from high above down to the beam on the ground
  vec3 top = vec3(BC.x - 6.0, 40.0, BC.y - 4.0), bot = vec3(BC.x, sandH(BC), BC.y);
  vec3 ax = normalize(bot - top);
  float acc = 0.0;
  for (int k = 0; k < 16; k++) {
    float t = (float(k) + 0.5) / 16.0 * 60.0;
    vec3 x = ro + rd * t; if (x.y < sandH(x.xz)) break;
    float s = clamp(dot(x - top, ax), 0.0, length(bot - top));
    float r = length(x - top - ax * s), R = mix(0.15, BR * 0.8, s / length(bot - top));
    acc += exp(-r * r / (R * R)) * (60.0 / 16.0);
  }
  col += vec3(0.75, 0.82, 1.0) * acc * 0.012;
  col += cutPop(L, c1) + cutPop(L, c2) + cutPop(L, cb);
  return band(adGrade(col), p);
}` };

// 8 — وإنه لحب الخير لشديد (أي وإنه لحب الخير وهو المال لشديد). A dark studio, one hard low key light. Shot A,
// «وإنه لحب»: macro, the lens glides along stacks of gold coins, rims flashing, everything beyond the focus falling into
// black. Shot B, «الخير»: low and wide, a city of gold stacks, each throwing a long dark shadow. Shot C, «لشديد»: the
// stacks climb, taller and taller, the camera tilting up with them.
P.s8 = { note: 'ad 3D dark studio: macro glide along gold coin stacks under one hard key light; low wide on towering stacks with long shadows; the stacks climb at لشديد', cut: [[1, -0.05], [2, -0.05], [3, -0.05]], glsl: AD_HEAD + /* glsl */ `
const float CR = 0.012, CT = 0.0022;
float GROW = 0.0; float STR = 1e3;
float stackH(vec2 c) { float h = hash12(c * 1.37 + 4.0); return h < 0.28 || length((c + 0.5) * 0.033) > STR ? 0.0 : (0.006 + 0.17 * pow(h, 2.2)) * GROW * (0.6 + 0.4 * hash12(c + 9.0)); }
float stacks(vec3 x) {
  float sp = 0.033, d = 1e3;
  vec2 g = floor(x.xz / sp);
  for (int i = 0; i <= 1; i++) for (int j = 0; j <= 1; j++) {
    vec2 c = g + vec2(float(i), float(j)) - 0.5 + step(0.5, fract(x.xz / sp));
    float h = stackH(c); if (h <= 0.0) continue;
    vec2 o = (hash22(c) - 0.5) * 0.006;
    vec3 q = x - vec3((c.x + 0.5) * sp + o.x, 0.0, (c.y + 0.5) * sp + o.y);
    // each coin a hair off-centre: a stack that was counted by hand
    vec2 dd = vec2(length(q.xz) - CR, abs(q.y - h * 0.5) - h * 0.5);
    float s = min(max(dd.x, dd.y), 0.0) + length(max(dd, 0.0)) - 0.0003;
    d = min(d, s);
  }
  // a stack outside the 2x2 neighbourhood is at least ~0.02 away: never step farther than that
  return min(d, 0.018);
}
float map8(vec3 x, out int m) { float a = x.y, b = stacks(x); m = b < a ? 1 : 0; return min(a, b); }
vec3 n8(vec3 x) { int m; vec2 e = vec2(0.00015, 0.0); return normalize(vec3(map8(x + e.xyy, m) - map8(x - e.xyy, m), map8(x + e.yxy, m) - map8(x - e.yxy, m), map8(x + e.yyx, m) - map8(x - e.yyx, m))); }
// the studio: black, a warm softbox low on the key side, a cool strip high behind
vec3 env8(vec3 r) {
  vec3 c = vec3(0.004, 0.0035, 0.003);
  c += vec3(1.0, 0.75, 0.45) * 2.2 * ss(0.75, 0.95, dot(r, normalize(SUNL + vec3(0.0, 0.15, 0.0))));
  c += vec3(0.6, 0.7, 1.0) * 0.22 * ss(0.85, 0.97, dot(r, normalize(vec3(-SUNL.x, 0.6, -SUNL.z))));
  return c;
}
vec3 shade(vec2 p) {
  float c1 = WS[2] - 0.05, c2 = WS[3] - 0.05;
  vec3 col;
  SUNC = vec3(1.0, 0.82, 0.6) * 3.0; SKYC = vec3(0.4, 0.45, 0.6) * 0.05;
  vec3 ro, fw; float fov, foc;
  if (L < c1) {
    SUNL = normalize(vec3(-0.85, 0.22, 0.45));
    GROW = 0.55; STR = 0.4;
    float ca = WS[1] - 0.05;
    if (L < ca) { ro = vec3(-0.16 + 0.09 * L, 0.035, -0.36); fw = normalize(vec3(0.3, -0.1, 1.0)); fov = 0.55; foc = 0.24; }
    else { float l2 = L - ca; ro = vec3(-0.34, 0.045, -0.28 + 0.22 * l2); fw = normalize(vec3(1.0, -0.1, 0.2)); fov = 0.62; foc = 0.3; }   // a fast side dolly along the lit faces of the stacks
  } else if (L < c2) {
    float lt = L - c1;
    SUNL = normalize(vec3(-0.9, 0.12, 0.3));
    GROW = 0.8; STR = 0.28;
    ro = vec3(0.08 * lt - 0.09, 0.022, -0.52 + 0.03 * lt); fw = normalize(vec3(0.05, 0.08, 1.0)); fov = 0.85; foc = 0.5;
  } else {
    float lt = L - c2;
    SUNL = normalize(vec3(-0.9, 0.12, 0.3));
    GROW = 0.8 + 1.1 * ease_(ss(0.0, 1.4, lt)); STR = 0.28;
    ro = vec3(0.03, 0.02, -0.5 + 0.03 * lt); fw = normalize(vec3(0.0, 0.16 + 0.14 * ss(0.0, 1.6, lt), 1.0)); fov = 0.85; foc = 0.42;
  }
  if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; NH = 0; return vec3(0.0); }
  vec3 rd = camRay(p, fw, 0.0, fov);
  float t = 0.0, hit = -1.0; int m = 0;
  for (int i = 0; i < 240; i++) {
    float d = map8(ro + rd * t, m);
    if (d < 0.0001 * (1.0 + t * 4.0)) { hit = t; break; }
    t += d * 0.7; if (t > 2.0) break;
  }
  col = vec3(0.004, 0.0035, 0.003);
  if (hit > 0.0) {
    vec3 x = ro + rd * hit; map8(x, m); vec3 n = n8(x);
    // hard shadow from the low key: long dark shadows across the floor
    float sh = 1.0, st = 0.0015; int mm;
    for (int k = 0; k < 40; k++) { float d = map8(x + n * 0.0004 + SUNL * st, mm); sh = min(sh, 24.0 * d / st); st += clamp(d, 0.0006, 0.02); if (sh < 0.01 || st > 0.6) break; }
    sh = clamp(sh, 0.0, 1.0);
    vec3 r = reflect(rd, n);
    if (m == 1) { // polished gold
      vec3 F0 = vec3(1.0, 0.74, 0.32);
      float fr = pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
      vec3 F = F0 + (1.0 - F0) * fr;
      vec3 hv = normalize(SUNL - rd); float ndh = max(dot(n, hv), 0.0);
      float sp = pow(ndh, 400.0) * 30.0 + pow(ndh, 40.0) * 1.0;
      col = F * (env8(r) + SUNC * sp * sh) + F0 * SUNC * 0.12 * max(dot(n, SUNL), 0.0) * sh;
      // coin seams on the sides: a thin dark line between coins, each coin a touch brighter or duller
      float cy = x.y / CT, fs = fract(cy), side = 1.0 - abs(n.y);
      col *= mix(1.0, mix(0.3, 1.0, ss(0.0, 0.14, min(fs, 1.0 - fs))) * (0.85 + 0.3 * h21(vec2(floor(cy), floor(x.x * 30.3) + floor(x.z * 30.3) * 7.0))), side);
    } else { // black lacquer floor: dim, with a soft reflection of the light
      float fr = 0.04 + 0.96 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
      col = vec3(0.012, 0.01, 0.009) * (SUNC * max(dot(n, SUNL), 0.0) * sh * 0.6 + 0.02) + env8(r) * fr * 0.5;
      // the gold's warm bounce onto the floor near the stacks
      float dS = stacks(x + vec3(0.0, 0.004, 0.0));
      col += vec3(1.0, 0.7, 0.3) * 0.03 * exp(-dS / 0.01) * sh;
    }
    // depth of field: out-of-focus depths fall away into the dark
    float blur = abs(hit - foc) / foc;
    col *= exp(-blur * blur * 0.6);
  }
  col *= 0.6;
  col += cutPop(L, c1) + cutPop(L, c2) + cutPop(L, WS[1] - 0.05);
  return band(adGrade(col), p);
}` };

// 9 — أفلا يعلم إذا بعثر ما في القبور (أي أخرج ما فيها من الأموات). Dusk, nearly dark. Shot A, «أفلا يعلم إذا»: a slow
// push low over a vast plain of dry cracked earth; deep in the cracks a faint light begins. Shot B, «بعثر»: close, the
// earth tears open, slabs heave, and a hard golden-white light floods up from below through the dust. Shot C, «ما في
// القبور»: high and wide, the whole plain broken open, every crack burning with the light rising out of it.
P.s9 = { note: 'ad 3D dusk: a quiet field of graves (low mounds, plain upright stones) on cracked earth; at بعثر the earth over them tears open, stones tilt and golden light floods up; wide on the whole field opened, columns of light rising out of every grave', cut: [[1, -0.05], [3, -0.05], [6, -0.05]], glsl: AD_HEAD + /* glsl */ `
float TILT = 0.0;
float gStone(vec3 x) {
  vec2 c0 = gCell(x.xz); float d = 1e3;
  for (int j = -1; j <= 1; j++) {
    vec2 c = c0 + vec2(0.0, float(j));
    vec2 g = gCtr(c); float h = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453);
    vec3 q = x - vec3(g.x + 0.03 * (h - 0.5), -0.06, g.y + 0.98);
    q.xz = rot2(0.12 * (h - 0.5)) * q.xz;
    float tl = TILT * gOpen(c) / max(GOPEN, 1e-3) * (0.25 + 0.5 * h) * (h > 0.5 ? 1.0 : -1.0);
    q.yz = rot2(tl) * q.yz; q.xy = rot2(0.4 * tl * (h - 0.5)) * q.xy;
    q.y -= 0.3;
    vec3 b = abs(q) - vec3(0.15, 0.32, 0.035);
    float s = length(max(b, 0.0)) + min(max(b.x, max(b.y, b.z)), 0.0) - 0.012;
    s = max(s, length(q.xy - vec2(0.0, 0.17)) - 0.165 - 0.32 * step(q.y, 0.17)); // rounded top
    d = min(d, s);
  }
  d += 0.004 * vfbm(x.xy * 30.0 + x.z * 11.0, 2);
  return min(d, 0.5);
}
vec3 shade(vec2 p) {
  float c1 = WS[3] - 0.05, c2 = WS[6] - 0.05;
  vec3 col;
  GROUNDM = 2; GRV = 1.0;
  setNoon(); HORC = vec3(0.42, 0.26, 0.2); MIDC = vec3(0.12, 0.1, 0.14); ZENC = vec3(0.03, 0.03, 0.06);
  FOGC = vec3(0.12, 0.08, 0.07); FOGS = vec3(0.4, 0.22, 0.14);
  SUNL = normalize(vec3(0.6, 0.09, 1.0)); SUNC = vec3(1.0, 0.55, 0.3) * 0.8; SKYC = vec3(0.2, 0.18, 0.25) * 0.4; SKYS = 3.0;
  NH = 0; SHR = 0.0;
  vec3 ro, fw; float fov; float rise = 0.0;
  float dbr = -1.0;
  if (L < c1) {
    // macro, the lens a hand above the parched earth: it shudders, the dry crust fractures into deep fissures that
    // race across the ground and open, dust shaking off the surface
    GRV = 0.0; GOPEN = 0.0; TILT = 0.0;
    float q = ss(c1 - 1.1, c1, L);
    ERUPT = 0.16 * q * q; CRK = 0.02 + 0.25 * q * q; DUSTK = 0.4 * q; DUSTH = 0.25; HAZE = 0.02; DT0 = 0.2; DT1 = 6.0;
    SUNL = normalize(vec3(-0.9, 0.08, 0.45)); SUNC = vec3(1.0, 0.55, 0.3) * 1.2;
    float shake = 0.006 * q * (0.5 + 0.5 * sin(T * 37.0));
    float ca = WS[1] - 0.05;
    if (L < ca) { ro = vec3(0.4 + 1.6 * L, 0.32, 0.6 * L); fw = normalize(vec3(sin(T * 61.0) * shake, -0.42 + cos(T * 53.0) * shake, 1.0)); fov = 0.85; }
    else {
      // speed-track sideways through the field of graves, the stones whipping past in the foreground
      float l2 = L - ca; GRV = 1.0; CRK = 0.02 + 0.1 * q * q; ERUPT = 0.0;
      ro = vec3(-4.0 + 3.2 * l2, 0.75, 2.2); fw = normalize(vec3(0.55 + sin(T * 61.0) * shake, -0.16, 1.0)); fov = 0.8;
    }
  } else if (L < c2) {
    // بعثر: an intense golden-white light erupts up from beneath the broken earth, silhouetting the dust and the
    // debris thrown up through it, every fragment rimmed with light
    float lt = L - c1;
    GRV = 0.0; GOPEN = 0.0; TILT = 0.0;
    ERUPT = 0.16 + 0.24 * ease_(ss(0.0, 0.5, lt)); CRK = 1.0 + 1.1 * ss(0.0, 0.4, lt);
    DUSTK = 0.7; DUSTH = 1.0; HAZE = 0.012; DT0 = 0.5; DT1 = 10.0;
    HORC = vec3(0.12, 0.08, 0.06); MIDC = vec3(0.03, 0.03, 0.04); ZENC = vec3(0.01, 0.01, 0.02); FOGC = vec3(0.06, 0.045, 0.035); FOGS = vec3(0.1, 0.07, 0.05);
    SUNL = normalize(vec3(0.2, 0.05, 1.0)); SUNC = vec3(1.0, 0.55, 0.3) * 0.2;
    float shake = 0.01 * exp(-lt * 3.0);
    ro = vec3(0.6, 0.75 + 0.25 * lt, 0.3 - 0.2 * lt); fw = normalize(vec3(sin(T * 61.0) * shake, -0.36 + cos(T * 53.0) * shake, 1.0)); fov = 0.85;
    dbr = lt;
  } else {
    // ما في القبور: wide, the whole field opened, a column of light rising out of every grave
    float lt = L - c2;
    ERUPT = 0.3; GOPEN = 1.0; TILT = 0.55; CRK = 1.2; DUSTK = 0.4; DUSTH = 1.5; HAZE = 0.014; DT0 = 4.0; DT1 = 80.0;
    float lm = 1.8 * ease_(ss(0.0, 3.2, lt));  // the slot is long with this reciter: settle instead of drifting into the glare
    ro = vec3(-3.0 + 1.0 * lm, 7.0 + 1.5 * lm, -9.0); fw = normalize(vec3(0.12, -0.62, 1.0)); fov = 0.9;
    rise = 1.0 - 0.3 * ss(1.2, 3.2, lt);
  }
  if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
  vec3 rd = camRay(p, fw, 0.0, fov);
  col = world(ro, rd, p) * 0.75;
  float tS = traceSand(ro, rd); if (tS < 0.0) tS = 200.0;
  if (dbr >= 0.0) {
    // debris: dark fragments of crust thrown up through the light, slow motion, rimmed from below
    for (int k = 0; k < 30; k++) {
      vec3 h = hash33(vec3(float(k), 7.0, 3.0)), h2 = hash33(vec3(float(k), 1.0, 9.0));
      vec3 c0 = vec3(0.6 + (h.x - 0.5) * 3.0, 0.0, 1.5 + 4.0 * h.y);
      float a = dbr - 0.25 * h.z; if (a < 0.0) continue;
      vec3 v = vec3((h2.x - 0.5) * 0.8, 1.2 + 1.6 * h2.y, (h2.z - 0.5) * 0.6);
      vec3 x = c0 + v * a + vec3(0.0, -1.2, 0.0) * a * a;
      float dk; vec2 sk = projP(x, ro, fw, fov, dk); if (dk < 0.1) continue;
      float R = (0.012 + 0.05 * h.z * h.z) / dk / tan(fov * 0.5) * 960.0;
      // an angular shard: a tumbling convex polygon of five random faces
      vec2 dv = p - sk; float rot = a * (h2.x - 0.5) * 5.0 + h.x * 6.28;
      float sd = -1e3;
      for (int j = 0; j < 5; j++) { vec3 hj = hash33(vec3(float(k), float(j), 5.0)); float an = rot + (float(j) + 0.6 * hj.x) * 1.2566; sd = max(sd, dot(dv, vec2(cos(an), sin(an))) - R * (0.55 + 0.45 * hj.y)); }
      float inside = ss(1.0, -1.0, sd);
      float rim = exp(-pow(sd / max(1.2, 0.1 * R), 2.0)) * ss(0.3, -0.8, dv.y / max(length(dv), 1e-3)) * ss(3.0, 8.0, R);
      col = mix(col, vec3(0.01, 0.008, 0.006), inside) + vec3(1.0, 0.82, 0.55) * rim * 2.0 * ss(0.0, 0.1, a);
    }
  }
  // the headstones
  float t = 0.05, hit = -1.0;
  for (int i = 0; i < 90; i++) {
    if (GRV <= 0.0) break;
    vec3 x = ro + rd * t; float d = gStone(x);
    if (d < 0.0008 * (1.0 + t)) { hit = t; break; }
    t += d * 0.8; if (t > min(tS, 60.0)) break;
  }
  if (hit > 0.0) {
    vec3 x = ro + rd * hit; vec2 e = vec2(0.002, 0.0);
    vec3 n = normalize(vec3(gStone(x + e.xyy) - gStone(x - e.xyy), gStone(x + e.yxy) - gStone(x - e.yxy), gStone(x + e.yyx) - gStone(x - e.yyx)));
    vec3 alb = mix(vec3(0.34, 0.31, 0.27), vec3(0.5, 0.46, 0.4), vfbm(x.xy * 9.0 + x.z * 3.0, 3)) * (0.85 + 0.25 * vn(x.xz * 40.0 + x.y * 20.0));
    float dif = max(dot(n, SUNL), 0.0);
    vec3 sc = alb * (SUNC * dif * 1.1 + SKYC * (0.4 + 0.3 * n.y));
    // the light from the opened ground below washes up their faces
    sc += alb * vec3(1.0, 0.72, 0.4) * GOPEN * 1.4 * exp(-max(x.y, 0.0) * 3.0) * (0.5 + 0.5 * max(-n.y, 0.0) + 0.3);
    float fog = 1.0 - exp(-hit * HAZE);
    col = mix(sc, FOGC, fog) * 0.75;
  }
  // columns of light rising out of the open graves (screen-space, over the nearby cells)
  if (rise > 0.0) {
    vec2 cc = gCell(ro.xz + normalize(vec2(fw.x, fw.z) + 1e-4) * 10.0);
    vec3 acc = vec3(0.0);
    for (int i = -3; i <= 3; i++) for (int j = -3; j <= 4; j++) {
      vec2 c = cc + vec2(float(i), float(j)); float op = gOpen(c); if (op <= 0.0) continue;
      vec2 g = gCtr(c);
      vec3 b = vec3(g.x, 0.0, g.y), tp = b + vec3(0.0, 2.0 + 14.0 * rise * op, 0.0);
      float d0, d1; vec2 s0 = projP(b, ro, fw, fov, d0), s1 = projP(tp, ro, fw, fov, d1);
      if (d0 <= 0.2 || d1 <= 0.2) continue;
      vec2 ab = s1 - s0; float h = clamp(dot(p - s0, ab) / max(dot(ab, ab), 1e-3), 0.0, 1.0);
      float w = 1100.0 / d0 * (0.25 + 0.35 * h);
      float r = length(p - s0 - ab * h);
      float fl = 0.75 + 0.25 * sin(h * 23.0 - T * 4.0 + c.x * 3.0 + c.y);
      acc += vec3(1.0, 0.8, 0.5) * op * (exp(-r * r / (w * w)) * 0.9 + exp(-r / (w * 3.0)) * 0.12) * (1.0 - h) * fl;
    }
    col += acc * rise * 0.5;
    // keep the verse and tafsir readable over the glowing field: a soft dark band behind the text
    col *= 1.0 - 0.5 * ss(-620.0, -380.0, p.y) * ss(160.0, -60.0, p.y);
  }
  if (dbr >= 0.0) col *= 0.8 * (1.0 - 0.6 * ss(-620.0, -380.0, p.y) * ss(220.0, -60.0, p.y));
  col += cutPop(L, c1) + cutPop(L, c2) + cutPop(L, WS[1] - 0.05);
  return band(adGrade(col), p);
}` };

// 9 (repeated) — أفلا يعلم إذا بعثر ما في القبور, recited a second time: «تناثر القبور للخروج». Night, a cold moon.
// Shot A, «أفلا يعلم إذا»: low along a row of graves, the stones black against the moon, the ground trembling, grains
// hopping off the mounds. Shot B, «بعثر ما في القبور»: from high above, the graves burst open one after another in a
// wave running out from the middle of the field, the earth over each thrown out and scattered in every direction,
// the stones toppling, a low glow in every opened grave.
P.s10 = { note: 'ad 3D night (repeat of v9): low along moonlit graves, the ground trembling; from high above the graves burst open in a spreading wave, their earth thrown out and scattered, stones toppling', cut: [[3, -0.05]], glsl: AD_HEAD + /* glsl */ `
float TILT = 0.0;
float gStone(vec3 x) {
  vec2 c0 = gCell(x.xz); float d = 1e3;
  for (int j = -1; j <= 1; j++) {
    vec2 c = c0 + vec2(0.0, float(j));
    vec2 g = gCtr(c); float h = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453);
    vec3 q = x - vec3(g.x + 0.03 * (h - 0.5), -0.06, g.y + 0.98);
    q.xz = rot2(0.12 * (h - 0.5)) * q.xz;
    float tl = TILT * min(gOpen(c) * 2.0, 1.0) * (0.35 + 0.6 * h) * (h > 0.5 ? 1.0 : -1.0);
    q.yz = rot2(tl) * q.yz; q.xy = rot2(0.5 * tl * (h - 0.5)) * q.xy;
    q.y -= 0.3;
    vec3 b = abs(q) - vec3(0.15, 0.32, 0.035);
    float s = length(max(b, 0.0)) + min(max(b.x, max(b.y, b.z)), 0.0) - 0.012;
    s = max(s, length(q.xy - vec2(0.0, 0.17)) - 0.165 - 0.32 * step(q.y, 0.17));
    d = min(d, s);
  }
  d += 0.004 * vfbm(x.xy * 30.0 + x.z * 11.0, 2);
  return min(d, 0.5);
}
const float WSPD = 3.2;   // speed of the bursting wave across the field (m/s)
vec3 shade(vec2 p) {
  float c1 = WS[3] - 0.05;
  vec3 col;
  GROUNDM = 2; GRV = 1.0; ERUPT = 0.0; CRK = 0.0; SLITK = 0.28; CRKV = 0.3;
  setNight(); MOONR = 0.045;
  SUNL = normalize(vec3(-0.45, 0.3, 0.85)); SUNC = vec3(0.62, 0.74, 1.0) * 1.35; SKYC = vec3(0.12, 0.17, 0.32) * 0.5; SKYS = 3.0;
  NH = 0; SHR = 0.0; DUSTH = 0.6; HAZE = 0.02; DT0 = 0.3; DT1 = 30.0;
  vec3 ro, fw; float fov; float lt = 0.0; bool wide = L >= c1;
  GW0 = vec2(0.4, 8.0);
  if (!wide) {
    // low along the row, the stones against the moon; the ground shudders harder as بعثر nears
    float q = ss(0.0, c1, L);
    GOPEN = 0.0; GWR = -1.0; TILT = 0.0; DUSTK = 0.15 + 0.35 * q * q;
    float shake = 0.004 * q * q * (0.5 + 0.5 * sin(T * 41.0));
    ro = vec3(-0.9 + 0.18 * L, 0.32, 1.0 + 0.55 * L); ro.y += sandH(ro.xz);
    fw = normalize(vec3(0.32 + sin(T * 63.0) * shake, -0.1 + cos(T * 57.0) * shake, 1.0)); fov = 0.78;
  } else {
    // high above, the wave of bursting graves runs out from the middle of the field
    lt = L - c1;
    GOPEN = 1.0; GWR = 0.6 + WSPD * lt; TILT = 0.75; DUSTK = 0.5 + 0.6 * ss(0.0, 1.5, lt); DUSTH = 1.2; HAZE = 0.012; DT1 = 60.0;
    float k = ease_(ss(0.0, 4.0, lt));
    ro = vec3(GW0.x - 1.5 + 0.8 * k, 7.5 + 3.5 * k, GW0.y - 8.5 - 2.0 * k);
    fw = normalize(vec3(GW0.x, 0.0, GW0.y + 0.6) - ro); fov = 0.95;
  }
  if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
  vec3 rd = camRay(p, fw, 0.0, fov);
  col = world(ro, rd, p) * 0.8;
  float tS = traceSand(ro, rd); if (tS < 0.0) tS = 200.0;
  // the headstones
  float t = 0.05, hit = -1.0;
  for (int i = 0; i < 90; i++) {
    vec3 x = ro + rd * t; float d = gStone(x);
    if (d < 0.0008 * (1.0 + t)) { hit = t; break; }
    t += d * 0.8; if (t > min(tS, 60.0)) break;
  }
  if (hit > 0.0) {
    vec3 x = ro + rd * hit; vec2 e = vec2(0.002, 0.0);
    vec3 n = normalize(vec3(gStone(x + e.xyy) - gStone(x - e.xyy), gStone(x + e.yxy) - gStone(x - e.yxy), gStone(x + e.yyx) - gStone(x - e.yyx)));
    vec3 alb = mix(vec3(0.34, 0.31, 0.27), vec3(0.5, 0.46, 0.4), vfbm(x.xy * 9.0 + x.z * 3.0, 3)) * (0.85 + 0.25 * vn(x.xz * 40.0 + x.y * 20.0));
    float dif = max(dot(n, SUNL), 0.0);
    vec3 sc = alb * (SUNC * dif * 1.1 + SKYC * (0.4 + 0.3 * n.y));
    sc += alb * vec3(1.0, 0.72, 0.4) * min(gOpen(gCell(x.xz)) * 2.0, 1.0) * 0.6 * exp(-max(x.y, 0.0) * 3.0);
    float fog = 1.0 - exp(-hit * HAZE);
    col = mix(sc, FOGC, fog) * 0.8;
  }
  if (!wide) {
    // grains of earth hopping off the mounds as the ground trembles
    float q = ss(0.0, c1, L);
    for (int k = 0; k < 40; k++) {
      vec3 h = hash33(vec3(float(k), 3.0, 11.0));
      vec2 c = gCell(ro.xz) + vec2(floor(h.x * 3.0) - 1.0, 1.0 + floor(h.y * 4.0));
      vec2 g = gCtr(c) + (h.xy - 0.5) * vec2(0.5, 1.2);
      float per = 0.35 + 0.3 * h.z, a = fract(T / per + h.x);
      vec3 x = vec3(g.x, sandH(g) + 0.12 * q * (1.0 + h.z) * 4.0 * a * (1.0 - a), g.y);
      float dk; vec2 sk = projP(x, ro, fw, fov, dk); if (dk < 0.2) continue;
      float R = 0.012 / dk / tan(fov * 0.5) * 960.0;
      col += vec3(0.75, 0.82, 1.0) * 0.6 * q * exp(-dot(p - sk, p - sk) / (R * R + 1.0));
    }
  } else {
    // the earth of every grave the wave reaches is thrown out and scattered: dark clods, rimmed by the moon and by
    // the glow below, flying out in every direction and falling back
    vec2 cc = gCell(GW0);
    for (int i = -2; i <= 2; i++) for (int j = -2; j <= 3; j++) {
      vec2 c = cc + vec2(float(i), float(j)); vec2 g = gCtr(c);
      float tO = (length(g - GW0) - 0.6) / WSPD; float a0 = lt - tO; if (a0 < 0.0) continue;
      float dg; vec2 sg = projP(vec3(g.x, 0.0, g.y), ro, fw, fov, dg); if (dg < 0.3) continue;
      float reach = 3.2 / dg / tan(fov * 0.5) * 960.0; if (length(p - sg) > reach) continue;
      for (int k = 0; k < 16; k++) {
        vec3 h = hash33(vec3(c * 7.0 + float(k), 5.0)), h2 = hash33(vec3(float(k), c.yx * 3.0 + 1.0));
        float a = a0 - 0.12 * h.z; if (a < 0.0 || a > 1.6) continue;
        float an = h.x * 6.2832; vec2 dir = vec2(cos(an), sin(an));
        vec3 v = vec3(dir.x * (0.8 + 1.6 * h.y), 2.2 + 2.2 * h2.x, dir.y * (0.8 + 1.6 * h.y));
        vec3 x = vec3(g.x, 0.05, g.y) + vec3((h2.y - 0.5) * 0.3, 0.0, (h2.z - 0.5) * 1.2) + v * a + vec3(0.0, -4.9, 0.0) * a * a;
        if (x.y < -0.05) continue;
        float dk; vec2 sk = projP(x, ro, fw, fov, dk); if (dk < 0.2) continue;
        float R = (0.06 + 0.12 * h.z * h.z) / dk / tan(fov * 0.5) * 960.0;
        vec2 dv = p - sk; float rot = a * (h2.x - 0.5) * 8.0 + h.x * 6.28;
        float sd = -1e3;
        for (int m = 0; m < 5; m++) { vec3 hm = hash33(vec3(float(k), float(m), c.x + 9.0 * c.y)); float am = rot + (float(m) + 0.6 * hm.x) * 1.2566; sd = max(sd, dot(dv, vec2(cos(am), sin(am))) - R * (0.55 + 0.45 * hm.y)); }
        float inside = ss(1.0, -1.0, sd);
        float rim = exp(-pow(sd / max(1.0, 0.12 * R), 2.0)) * (0.5 + 0.5 * ss(-0.3, 0.8, dot(normalize(dv + 1e-3), normalize(vec2(-0.45, 0.3)))));
        col = mix(col, vec3(0.05, 0.043, 0.036), inside) + vec3(0.7, 0.8, 1.0) * rim * 0.35;
      }
      // a puff of dust where it burst
      float r = length(p - sg) / (reach * 0.45); float pa = a0;
      col += vec3(0.5, 0.55, 0.68) * 0.45 * exp(-r * r * 2.0) * ss(0.0, 0.15, pa) * exp(-pa * 1.2) * (0.6 + 0.4 * vfbm((p - sg) / max(reach, 1.0) * 6.0 + pa, 3));
    }
    col *= 1.0 - 0.45 * ss(-620.0, -380.0, p.y) * ss(160.0, -60.0, p.y);
  }
  col += cutPop(L, c1);
  return band(adGrade(col), p);
}` };

// 10 — وحصل ما في الصدور (يعني أبرز وأظهر ما كانوا يسرون في نفوسهم). Shot A, «وحصل ما في»: a dark, heavy obsidian
// core turning slowly, wrapped in dense swirling black smoke: what is hidden. Shot B, «الصدور»: the shell cracks from
// within, lines of light racing over it, then its plates break away outward as the smoke parts, and a pure,
// transparent, radiant light stands bared where nothing can be concealed.
P.s11 = { note: 'ad 3D: a black obsidian core turning in dense black smoke; at الصدور the shell cracks from within, the plates break away and the smoke parts, baring a pure radiant inner light', cut: [[3, -0.05]], glsl: AD_HEAD + /* glsl */ `
float OPEN = 0.0;
vec3 LP = vec3(0.0, 0.6, 3.2);
const float R0 = 0.55;
float smokeD(vec3 x) {
  vec3 q = x * 0.6 + vec3(0.0, -T * 0.1, T * 0.06);
  q.xz = rot2(T * 0.15 + 0.4 * length(x.xz - LP.xz)) * q.xz;   // swirling round the core
  float d = 0.5 + 0.5 * fbm(q, 5);
  d = ss(0.4, 0.72, d + 0.06 * fbm(q * 3.1 + 7.0, 3));
  float r = length(x - LP);
  d *= ss(R0 * 0.95, R0 * 1.4, r);                               // hugging the shell, never inside it
  d *= ss(OPEN, OPEN + 1.2 + 0.6 * (0.5 + 0.5 * fbm(vec3(normalize(x - LP).xy * 1.4, (x.z - LP.z) * 0.8 + T * 0.3), 3)), r);
  return d;
}
// 3D cells: x = distance to the nearest seed, y = distance to the edge, z = cell id
vec3 vor3(vec3 x) {
  vec3 g = floor(x), f = fract(x); float d1 = 8.0, d2 = 8.0; float id = 0.0;
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec3 o = vec3(float(i), float(j), float(k)); vec3 h = hash33(g + o);
    float d = length(o + h - f);
    if (d < d1) { d2 = d1; d1 = d; id = dot(g + o, vec3(1.0, 57.0, 113.0)); } else if (d < d2) d2 = d;
  }
  return vec3(d1, d2 - d1, id);
}
vec3 shade(vec2 p) {
  float tc = WS[3] - 0.05;
  vec3 col = vec3(0.0);
  vec3 ro, fw; float fov, core, frac, spl;
  float spin = 0.25 * T;
  if (L < tc) {
    OPEN = -3.0; core = 0.0; frac = 0.0; spl = 0.0;
    ro = vec3(0.12 - 0.08 * L, 0.17, -0.6 + 0.3 * L); fw = vec3(0.0, 0.0, 1.0); fov = 0.9;
  } else {
    float lt = L - tc;
    frac = ss(0.0, 0.3, lt); spl = ease_(ss(0.25, 1.4, lt));
    OPEN = -0.4 + 3.5 * ease_(ss(0.15, 1.3, lt)); core = 0.4 + 1.6 * ss(0.05, 0.8, lt);
    ro = vec3(0.0, 0.21, -0.1 + 0.15 * lt); fw = vec3(0.0, 0.0, 1.0); fov = 0.9;
  }
  if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; NH = 0; return vec3(0.0); }
  vec3 rd = camRay(p, fw, 0.0, fov);
  // the shell: a sphere of plates; each plate flies outward when it splits, the gaps between them open
  float tHit = 1e5; vec3 sc = vec3(0.0); float edgeGlow = 0.0;
  {
    vec3 oc = ro - LP;
    for (int it = 0; it < 2; it++) {
      float Rs = R0;
      if (it == 1 && tHit < 1e4) { vec3 u = normalize(ro + rd * tHit - LP); u.xz = rot2(spin) * u.xz; vec3 v = vor3(u * 2.6); Rs = R0 * (1.0 + spl * (0.35 + 0.5 * fract(v.z * 0.137))); }
      float b = dot(oc, rd), c = dot(oc, oc) - Rs * Rs, h = b * b - c;
      if (h < 0.0) { if (it == 0) break; else continue; }
      float sq = sqrt(h);
      for (int side = 0; side < 2; side++) {
        float t = side == 0 ? -b - sq : -b + sq; if (t < 0.0) continue;
        vec3 u = normalize(ro + rd * t - LP); vec3 uu = u; uu.xz = rot2(spin) * uu.xz; vec3 v = vor3(uu * 2.6);
        float gap = spl * 0.22 + frac * 0.006;
        if (v.y < gap) { if (side == 0) continue; else break; }
        if (it == 1 || side == 0) { tHit = t; edgeGlow = exp(-pow((v.y - gap) / (0.02 + 0.03 * frac), 2.0)) * frac;
          // conchoidal facets: each plate a slightly different glassy plane
          vec3 hn = hash33(vec3(v.z, 1.0, 2.0)) - 0.5;
          vec3 n = normalize(u + 0.25 * hn + 0.04 * vec3(vn(uu.xy * 14.0) - 0.5, vn(uu.yz * 14.0) - 0.5, 0.0));
          vec3 r = reflect(rd, n);
          float fr = 0.04 + 0.96 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
          vec3 env = vec3(0.55, 0.62, 0.8) * 0.9 * ss(0.6, 0.95, dot(r, normalize(vec3(-0.6, 0.7, -0.4)))) + vec3(0.5, 0.55, 0.7) * 0.5 * ss(0.1, 0.9, dot(r, normalize(vec3(0.8, 0.1, 0.6)))) + vec3(0.25, 0.27, 0.35) * 0.06;
          env += vec3(1.0, 0.75, 0.45) * core * 0.6 * ss(0.3, 1.0, dot(r, normalize(LP - (ro + rd * t))));
          sc = vec3(0.006) + env * fr + vec3(0.9, 0.95, 1.0) * pow(max(dot(r, normalize(vec3(-0.6, 0.7, -0.4))), 0.0), 120.0) * 2.0;
          sc += vec3(1.0, 0.82, 0.55) * edgeGlow * (2.0 + 3.0 * core);
          break; }
      }
    }
  }
  // the smoke, marched to the shell (or through the gaps), lit faintly from outside and, once open, from the core
  float tr = 1.0, t = 0.2 + 0.15 * h21(p + fract(T) * 17.0);
  vec3 acc = vec3(0.0);
  float tEnd = min(tHit, dot(LP - ro, rd) + 2.0);
  for (int i = 0; i < 48; i++) {
    if (t > tEnd) break;
    vec3 x = ro + rd * t;
    float d = smokeD(x);
    if (d > 0.01) {
      float dl = length(LP - x);
      vec3 li = vec3(1.0, 0.82, 0.55) * core * 2.2 / (1.0 + dl * dl * 3.0) + vec3(0.02, 0.024, 0.035) + vec3(0.25, 0.3, 0.4) * 0.12 * max(x.y - LP.y + 0.6, 0.0);
      acc += tr * d * li * 0.2;
      tr *= exp(-d * 0.2 * (OPEN < -2.0 ? 1.2 : 1.6));
      if (tr < 0.02) break;
    }
    t += 0.2;
  }
  vec3 beyond;
  if (tHit < 1e4) beyond = sc;
  else {
    // the bared light: a clear, radiant sphere of it, rays streaming out through the parting veils
    vec3 oc = LP - ro; float tc2 = dot(oc, rd); float dd = length(oc - rd * tc2);
    beyond = vec3(1.0, 0.95, 0.85) * core * (1.6 * exp(-dd * dd / 0.05) + 0.5 * exp(-dd / 0.35)) + vec3(0.004, 0.004, 0.007);
    float dc; vec2 scr = projP(LP, ro, fw, fov, dc); vec2 v = p - scr;
    float ray = pow(clamp(0.5 + 0.6 * fbm(vec3(normalize(v + 1e-4) * 3.5, T * 0.4), 3), 0.0, 1.0), 3.0) * exp(-length(v) / 600.0);
    beyond += vec3(1.0, 0.8, 0.5) * ray * core * 0.35 * spl;
  }
  col = acc + beyond * tr;
  col *= 0.6;
  col += cutPop(L, tc);
  return band(adGrade(col), p);
}` };

// 10 (repeated) — وحصل ما في الصدور, recited a second time. حُصِّل: sifted out, extracted, as gold is sifted from the sand.
// Shot A, «وحصل ما في»: a brass sieve in a dark studio, raking warm key light; the dark sand runs out through the mesh
// in thin backlit streams and flecks of gold are left glinting on the wires. Shot B, «الصدور»: straight down into
// the emptied sieve; every gold fleck slides to the centre and gathers into one bright, bared heap of light.
P.s12 = { note: 'ad 3D dark studio (repeat of v10): a brass sieve; dark sand runs out through the mesh in backlit streams, leaving gold; at الصدور, top-down, the gold gathers in the centre into one bright heap', cut: [[3, -0.05]], glsl: AD_HEAD + /* glsl */ `
float MND = 0.2;
float hS(vec2 xz) { float r2 = dot(xz, xz); return MND * max(0.0, 1.0 - r2) * (0.85 + 0.3 * vn(xz * 5.0)) + 0.004 * vn(xz * 50.0) * ss(0.0, 0.05, MND); }
float sieveD(vec3 x, out int m) {
  float r = length(x.xz);
  float d1 = max(max(x.y - hS(x.xz), r - 0.975), -x.y - 0.012);
  float d2 = max(abs(r - 1.0) - 0.024, abs(x.y - 0.06) - 0.1);
  m = d1 < d2 ? 1 : 2;
  return min(d1 * 0.7, d2);
}
vec3 shade(vec2 p) {
  float c1 = WS[3] - 0.05;
  vec3 ro, fw, tg; float fov, lt;
  if (L < c1) {
    lt = L; MND = 0.2 - 0.09 * ss(0.0, 1.9, L);
    ro = vec3(0.35 - 0.08 * L, -1.25, -3.1 + 0.14 * L); tg = vec3(0.0, -0.75, 0.0); fov = 0.95;
  } else {
    lt = L - c1; MND = 0.11 * (1.0 - ease_(ss(0.0, 1.0, lt))) + 0.003;
    ro = vec3(0.02, 3.7 - 0.25 * lt, -0.4); tg = vec3(0.0, 0.0, 0.1); fov = 0.62;
  }
  fw = normalize(tg - ro);
  if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; NH = 0; return vec3(0.0); }
  SUNL = normalize(vec3(0.85, 0.45, -0.25));
  vec3 rd = camRay(p, fw, 0.0, fov);
  vec3 col = vec3(0.007, 0.006, 0.005) + vec3(0.9, 0.6, 0.35) * 0.03 * exp(-length(p - vec2(380.0, 500.0)) / 700.0);
  float t = 0.0, hit = -1.0; int m = 1;
  for (int i = 0; i < 140; i++) { float d = sieveD(ro + rd * t, m); if (d < 0.0004 * (1.0 + t)) { hit = t; break; } t += d; if (t > 6.0) break; }
  if (hit > 0.0) {
    vec3 x = ro + rd * hit; int mm; sieveD(x, m);
    vec2 e = vec2(0.0006, 0.0);
    vec3 n = normalize(vec3(sieveD(x + e.xyy, mm) - sieveD(x - e.xyy, mm), sieveD(x + e.yxy, mm) - sieveD(x - e.yxy, mm), sieveD(x + e.yyx, mm) - sieveD(x - e.yyx, mm)));
    vec3 hv = normalize(SUNL - rd);
    float dif = max(dot(n, SUNL), 0.0), spc = pow(max(dot(n, hv), 0.0), 60.0);
    vec3 F0 = vec3(1.0, 0.72, 0.38);
    if (m == 2) {
      vec3 F = F0 + (1.0 - F0) * pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
      col = F * (vec3(1.0, 0.75, 0.45) * (0.5 * dif + 6.0 * spc) + 0.05);
    } else {
      float th = hS(x.xz);
      if (n.y < -0.5) {
        vec2 gu = x.xz * 70.0, gq = abs(fract(gu) - 0.5), fwu = fwidth(gu);
        vec2 wu = 1.0 - smoothstep(vec2(0.1), vec2(0.1) + fwu * 1.5, gq);
        float wr = mix(max(wu.x, wu.y), 0.4, ss(0.3, 0.8, max(fwu.x, fwu.y)));
        float lit = 0.25 + 0.75 * exp(-dot(x.xz - vec2(0.3, -0.2), x.xz - vec2(0.3, -0.2)) / 0.5);
        vec3 holes = vec3(0.05, 0.035, 0.022) * (0.6 + 0.8 * vn(x.xz * 90.0 + vec2(0.0, T * 3.0))) * ss(0.0, 0.05, th);
        col = mix(holes, F0 * vec3(1.0, 0.75, 0.45) * 0.09 * lit + F0 * 0.6 * pow(max(dot(reflect(rd, n), SUNL), 0.0), 30.0) * 0.0, wr);
        col += vec3(1.0, 0.75, 0.45) * 0.05 * lit * wr;
      } else {
      // the mesh: fine brass wires where the sand has run out, dark holes between them
      vec2 gg = x.xz * 70.0, g = abs(fract(gg) - 0.5), fwv = fwidth(gg);
      vec2 w2 = 1.0 - smoothstep(vec2(0.1), vec2(0.1) + fwv * 1.5, g);
      float wire = mix(max(w2.x, w2.y), 0.4, ss(0.3, 0.8, max(fwv.x, fwv.y)));
      float bare = ss(0.03, 0.004, th);
      vec3 sand = vec3(0.12, 0.09, 0.062) * (0.9 + 0.2 * vn(x.xz * 160.0)) * (0.3 + 1.3 * dif);
      vec3 mesh = mix(vec3(0.003), F0 * (vec3(1.0, 0.75, 0.45) * (0.6 * dif + 4.0 * spc) + 0.04), wire);
      col = mix(sand, mesh, bare);
      }
    }
  }
  // the sand running out through the mesh in thin streams, backlit (shot A: seen below the front rim)
  if (L < c1) {
    float flow = 0.4 + 0.6 * ss(0.0, 0.5, L);
    for (int j = 0; j < 70; j++) {
      vec3 h = hash33(vec3(float(j), 5.0, 3.0));
      float rr = 0.8 * sqrt(h.x), a = 6.2832 * h.y;
      vec3 top = vec3(rr * cos(a), -0.014, rr * sin(a)), bot = top - vec3(0.0, 2.6, 0.0);
      float d0, d1; vec2 s0 = projP(top, ro, fw, fov, d0), s1 = projP(bot, ro, fw, fov, d1);
      if (d0 < 0.1 || d1 < 0.1) continue;
      vec2 ab = s1 - s0; float hh = clamp(dot(p - s0, ab) / max(dot(ab, ab), 1e-3), 0.0, 1.0);
      float r = length(p - s0 - ab * hh);
      vec3 P = mix(top, bot, hh);
      float s = ro.y / max(ro.y - P.y, 1e-3); vec2 xh = ro.xz + s * (P.xz - ro.xz);
      if (ro.y > 0.0 && length(xh) < 1.02) continue;           // hidden behind the sieve
      float grain = ss(0.35, 0.8, vn(vec2(float(j) * 7.0, hh * 60.0 - T * 30.0)));
      col += vec3(0.95, 0.7, 0.42) * 0.45 * exp(-r * r / 1.6) * (1.0 - hh) * grain * flow * (0.5 + 0.5 * h.z) * ss(0.0, 0.02, hh) * (1.0 - 0.6 * ss(-620.0, -380.0, p.y) * ss(220.0, -60.0, p.y));
    }
  }
  // gold flecks left on the wires; in shot B they slide together into one heap at the centre
  float gath = L < c1 ? 0.0 : ease_(ss(0.15, 1.5, lt));
  vec3 gacc = vec3(0.0);
  for (int k = 0; k < 80; k++) {
    vec3 h = hash33(vec3(float(k), 11.0, 2.0));
    float rr = 0.88 * sqrt(h.x), a = 6.2832 * h.y;
    vec2 xz0 = vec2(rr * cos(a), rr * sin(a));
    float gk = ss(0.0, 1.0, (gath - 0.3 * h.z) / 0.7);
    vec2 xz = mix(xz0, 0.05 * (h.xy - 0.5), gk);
    vec3 P = vec3(xz.x, hS(xz) + 0.004 + 0.02 * gk * h.z, xz.y);
    float dp; vec2 sp = projP(P, ro, fw, fov, dp); if (dp < 0.1) continue;
    float r = length(p - sp);
    float glint = 0.25 + 0.75 * pow(0.5 + 0.5 * sin(T * (4.0 + 5.0 * h.z) + h.x * 40.0), 6.0);
    float vis = ss(0.08, 0.02, hS(xz0) - 0.01 * h.z);      // a fleck shows once the sand above it has run off
    gacc += vec3(1.0, 0.8, 0.45) * (ss(3.5, 1.0, r) * 2.2 + 0.6 * exp(-r / 8.0)) * glint * max(vis, gk);
  }
  col += gacc * 0.8;
  if (L >= c1) {
    float dc; vec2 cp = projP(vec3(0.0, 0.03, 0.0), ro, fw, fov, dc);
    col += flareA(p, cp, 1.6 * ss(0.7, 1.7, lt), vec3(1.0, 0.82, 0.5));
  }
  col *= 0.8;
  col += cutPop(L, c1);
  return band(adGrade(col), p);
}` };

// 11 — إن ربهم بهم يومئذ لخبير (أي لعالم بجميع ما كانوا يصنعون … ولا يظلم مثقال ذرة). A dark studio and one shaft
// of warm light. Shot A, «إن ربهم بهم»: extreme macro, motes drifting out of focus in the beam, and one single speck
// held sharp, glowing: the weight of an atom. Shot B, «يومئذ»: close on a golden pan as the speck settles into it. Shot
// C, «لخبير»: the whole golden balance, perfectly level, in the shaft of light.
P.s13 = { note: 'ad 3D dark studio: macro of a single glowing golden mote held sharp in a crisp sunbeam; one smooth pull-back from the mote landing in a pan to the whole massive golden balance settling into perfect stillness', cut: [[2, -0.05]], glsl: AD_HEAD + /* glsl */ `
float TILT = 0.0;
// the balance: base, column, beam, two pans on three chains each
float scaleD(vec3 x, out int m) {
  m = 1;
  float d = sdCap(x, vec3(0.0, 0.0, 0.0), vec3(0.0, 0.025, 0.0), 0.16, 0.13);
  d = min(d, sdCap(x, vec3(0.0, 0.02, 0.0), vec3(0.0, 0.62, 0.0), 0.022, 0.012));
  d = min(d, sdSphere(x - vec3(0.0, 0.66, 0.0), 0.028));
  vec2 bd = rot2(TILT) * vec2(1.0, 0.0);
  vec3 b0 = vec3(0.0, 0.63, 0.0), bl = b0 + vec3(-bd.x, bd.y, 0.0) * 0.42, br = b0 + vec3(bd.x, -bd.y, 0.0) * 0.42;
  d = min(d, sdCap(x, bl, br, 0.008, 0.008));
  d = min(d, min(sdSphere(x - bl, 0.016), sdSphere(x - br, 0.016)));
  for (int s = 0; s < 2; s++) {
    vec3 e = s == 0 ? bl : br;
    vec3 pc = vec3(e.x, 0.24, 0.0);
    for (int k = 0; k < 3; k++) {
      float a = float(k) * 2.0944 + 0.5;
      d = min(d, sdCapsule(x, e, pc + vec3(cos(a) * 0.12, 0.012, sin(a) * 0.12), 0.0022));
    }
    vec3 q = x - pc;
    float pan = max(sdEll(q - vec3(0.0, 0.07, 0.0), vec3(0.135, 0.085, 0.135)), q.y - 0.016);
    pan = max(pan, -sdEll(q - vec3(0.0, 0.075, 0.0), vec3(0.128, 0.079, 0.128)));
    d = min(d, pan);
  }
  float fl = x.y + 0.0005; if (fl < d) { m = 0; d = fl; }
  return d;
}
vec3 envS(vec3 r) {
  vec3 c = vec3(0.004, 0.0035, 0.003);
  c += vec3(1.0, 0.78, 0.5) * 2.0 * ss(0.8, 0.96, dot(r, normalize(SUNL)));
  c += vec3(0.6, 0.65, 0.8) * 0.35 * ss(0.85, 0.98, dot(r, normalize(vec3(-0.7, 0.3, 0.6))));
  return c;
}
// a soft volumetric shaft from upper right down through the scene, in screen space
float shaft(vec2 p) { vec2 dir = normalize(vec2(-0.45, -1.0)); float d = abs(dot(p - vec2(160.0, 300.0), vec2(-dir.y, dir.x))); return exp(-d * d / (2.0 * 230.0 * 230.0)); }
vec3 shade(vec2 p) {
  float c1 = WS[2] - 0.05, c2 = 1e5;
  vec3 col = vec3(0.0);
  SUNL = normalize(vec3(0.35, 1.0, -0.45)); SUNC = vec3(1.0, 0.8, 0.55) * 3.0; SKYC = vec3(0.4, 0.45, 0.6) * 0.04;
  if (L < c1) {
    if (SETUP) { CRO = vec3(0.0); CFW = vec3(0.0, 0.0, 1.0); CFOV = 1.0; NH = 0; return vec3(0.0); }
    float sh = shaft(p);
    col = vec3(0.006, 0.005, 0.004) + vec3(1.0, 0.75, 0.45) * 0.07 * sh;
    // out-of-focus motes: soft discs drifting in the beam
    for (int k = 0; k < 26; k++) {
      vec3 h = hash33(vec3(float(k), 3.0, 1.0));
      vec2 c = (h.xy - 0.5) * vec2(1300.0, 2100.0) + vec2(T * (10.0 + 20.0 * h.z), -T * (14.0 + 10.0 * h.x));
      c = mod(c + vec2(650.0, 1050.0), vec2(1300.0, 2100.0)) - vec2(650.0, 1050.0);
      float R = 18.0 + 70.0 * h.z, r = length(p - c);
      col += vec3(1.0, 0.8, 0.5) * (0.05 + 0.25 * shaft(c)) * ss(R, R - 3.0, r) * (0.7 + 0.3 * ss(R * 0.6, R, r)) * (1.0 - 0.85 * ss(-680.0, -420.0, p.y) * ss(220.0, -20.0, p.y));
    }
    // the one speck held in focus: crisp, glowing, slowly turning in the light
    vec2 sc = vec2(30.0 * sin(T * 0.7), 330.0 + 18.0 * sin(T * 0.9)) * (1.0 + 0.05 * L);
    float r = length(p - sc), on = ss(0.1, WS[1], L);
    col += vec3(1.0, 0.93, 0.8) * (ss(5.0, 3.0, r) * 3.0 + 1.4 * exp(-r / 9.0) + 0.35 * exp(-r / 60.0) * on);
    col *= 1.0 + 0.0 * L;
  } else {
    vec3 ro, fw; float fov; vec3 spk = vec3(0.42, 0.247, 0.0);
    {
      // one continuous pull-back: from the mote dropping into the right pan out to the whole balance, which sways
      // once with the weight and then settles, dead level
      float lt = L - c1;
      spk.y += 0.16 * (1.0 - ease_(ss(0.0, 0.7, lt)));
      float land = ss(0.55, 0.7, lt);
      TILT = land * 0.035 * exp(-(lt - 0.6) * 1.6) * sin((lt - 0.6) * 6.5);
      float k = ease_(ss(0.5, 3.4, lt));
      vec3 r0 = vec3(0.45, 0.45, -0.34), r1 = vec3(-0.45, 0.85, -3.5);   // all the way out: the whole balance in frame
      vec3 t0 = vec3(0.42, 0.27, 0.0), t1 = vec3(0.0, 0.17, 0.0);
      ro = mix(r0, r1, k) + vec3(0.03 * sin(lt * 0.4), 0.0, 0.0); fw = normalize(mix(t0, t1, k) - ro); fov = mix(0.7, 0.78, k);
    }
    if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; NH = 0; return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, fov);
    float t = 0.0, hit = -1.0; int m = 1;
    for (int i = 0; i < 130; i++) { float d = scaleD(ro + rd * t, m); if (d < 0.0002 * (1.0 + t)) { hit = t; break; } t += d * 0.9; if (t > 6.0) break; }
    col = vec3(0.006, 0.005, 0.004) + vec3(1.0, 0.75, 0.45) * 0.05 * shaft(p);
    if (hit > 0.0) {
      vec3 x = ro + rd * hit; int mm; scaleD(x, m);
      vec2 e = vec2(0.0004, 0.0);
      vec3 n = normalize(vec3(scaleD(x + e.xyy, mm) - scaleD(x - e.xyy, mm), scaleD(x + e.yxy, mm) - scaleD(x - e.yxy, mm), scaleD(x + e.yyx, mm) - scaleD(x - e.yyx, mm)));
      float sh = 1.0, st = 0.003;
      for (int k = 0; k < 32; k++) { float d = scaleD(x + n * 0.001 + SUNL * st, mm); sh = min(sh, 16.0 * d / st); st += clamp(d, 0.002, 0.05); if (sh < 0.01 || st > 1.5) break; }
      sh = clamp(sh, 0.0, 1.0);
      vec3 r = reflect(rd, n);
      // the pool of the shaft on the floor
      float pool = exp(-dot(x.xz - vec2(0.05, 0.05), x.xz - vec2(0.05, 0.05)) / 0.35);
      if (m == 1) {
        vec3 F0 = vec3(1.0, 0.74, 0.32);
        vec3 F = F0 + (1.0 - F0) * pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
        vec3 hv = normalize(SUNL - rd); float ndh = max(dot(n, hv), 0.0);
        col = F * (envS(r) + SUNC * (pow(ndh, 300.0) * 25.0 + pow(ndh, 30.0) * 0.8) * sh) + F0 * SUNC * 0.1 * max(dot(n, SUNL), 0.0) * sh;
      } else {
        float fr = 0.04 + 0.96 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
        col = vec3(0.02, 0.017, 0.014) * SUNC * max(dot(n, SUNL), 0.0) * sh * pool + envS(r) * fr * 0.4;
      }
    }
    // the speck, now resting in the right pan, still glowing
    float ds; vec2 sp = projP(spk, ro, fw, fov, ds);
    float rr = length(p - sp);
    col += vec3(1.0, 0.93, 0.8) * (ss(4.0, 2.0, rr) * 2.5 + 1.0 * exp(-rr / 8.0) + 0.25 * exp(-rr / 50.0));
  }
  col *= 0.75;
  col += cutPop(L, c1) + cutPop(L, c2);
  return band(adGrade(col), p);
}` };

// OUTRO — sunset: telephoto, the horses run in silhouette across a huge low sun, the camera tracking with them; the
// brand and the handle sit over it, then everything fades.
P.outro = { note: 'ad 3D: sunset telephoto, horses running in silhouette across a huge low sun, then fade (about 3.7 s)', glsl: AD_HEAD + /* glsl */ `
vec3 shade(vec2 p) {
  setNoon(); HORC = vec3(1.0, 0.45, 0.22) * 1.1; MIDC = vec3(0.55, 0.3, 0.32); ZENC = vec3(0.12, 0.1, 0.22);
  FOGC = vec3(0.6, 0.32, 0.22); FOGS = vec3(1.0, 0.55, 0.28);
  SUNL = normalize(vec3(0.0, 0.021, 1.0)); SUNC = vec3(1.0, 0.5, 0.25) * 1.6; SKYC = vec3(0.4, 0.3, 0.45) * 0.4; SKYS = 4.0;
  float camX = T * 1.9 * HSPD;
  NH = 2;
  for (int i = 0; i < 2; i++) { float fi = float(i);
    HP[i] = vec3(camX + 1.2 - 2.7 * fi, 0.0, 34.0 + 3.0 * fi);
    HSC[i] = 1.6; HPH[i] = fract(T * 1.9 + fi * 0.31); HHD[i] = 0.0; HP[i].y = sandH(HP[i].xz) + 0.72 * HSC[i]; }
  DUSTK = 1.2; DUSTH = 0.7; HAZE = 0.006; SHR = 0.0; DT0 = 20.0; DT1 = 60.0; DUNEK = 0.0;
  vec3 ro = vec3(camX, 0.0, 0.0); ro.y = sandH(ro.xz) + 1.0;
  vec3 fw = normalize(vec3(0.0, 0.1, 1.0));
  if (SETUP) { CRO = ro; CFW = fw; CFOV = 0.3; return vec3(0.0); }
  vec3 rd = camRay(p, fw, 0.0, 0.3);
  vec3 col = world(ro, rd, p) * 0.6;
  // sand kicked up at every footfall: the horses are on the ground
  for (int h = 0; h < 2; h++) for (int i = 0; i < 4; i++) {
    float offs = -hoofOff(i);
    float ph = HPH[h], u = fract(ph + offs);
    vec3 c = meshHoof(h, i, ph - u + 0.004); c.y = sandH(c.xz);
    col += burst(p, c, u / 1.9 * 0.8, floor(ph + offs) * 5.0 + float(i + 4 * h), ro, fw, 0.3, vec3(-0.8, 0.25, 0.0), 3.5, 0.0) * vec3(1.0, 0.7, 0.45) * 0.6;
  }
  // a huge low sun behind the horses (telephoto), cut by the horizon and by the horses
  float dS; vec2 sp = projP(ro + SUNL * 1000.0, ro, fw, 0.3, dS);
  float r = length(p - sp);
  vec3 gA, gN; float gT, gC; bool gb = gbRead(p, gA, gN, gT, gC);
  float vis = (traceSand(ro, rd) < 0.0 ? 1.0 : 0.0) * (gb ? 1.0 - gC : 1.0);
  col += (vec3(1.0, 0.6, 0.3) * 2.2 * ss(265.0, 257.0, r) + vec3(1.0, 0.45, 0.2) * 0.22 * exp(-max(r - 265.0, 0.0) / 220.0)) * vis;
  col *= 1.0 - ss(D - 0.9, D, L);
  return band(adGrade(col), p);
}` };

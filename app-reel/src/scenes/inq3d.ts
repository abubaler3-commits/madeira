// al-Inshiqaq (84): shared GLSL for the "red thread" concept. Every plate is a small 3D world, raymarched,
// seen through a real camera (lens, height, move), with one crimson thread running through all of them: the
// road of «كادح إلى ربك». A small lantern travels on it (the toiler, never a figure). Plates append their own
// `shade(p)` after this. p is in logical px from the screen centre, y up (x ±540, y ±960).
export const INQ_HEAD = /* glsl */ `
// ---------------------------------------------------------------- camera
vec3 RO; vec3 RD; vec3 CF;
// p: logical px, ro: eye, ta: target, lens: focal length in mm on a 9:16 full-frame-height sensor (36 mm tall)
// shots: the reel cuts each verse into up to 3 shots on its words (SHOT = index, SHT = s since the cut).
// 0: the plate's own hero shot with a slow push. 1: a race-car chase: the lens low beside the red thread, a
// wide angle at tyre height, driving fast along it like a road (the thread is laid where the way is clear,
// so the camera never passes through anything). 2: the hero shot again, tighter, about the subject.
uniform int SHOT; uniform float SHT, SHOTON, SHD;
float WCAP = 1e9; // race shots: the thread is never wider than this angle (rad): no red blade across the lens
float RACE = 1.0; // a plate where riding the thread makes no sense sets this to 0 before camera()
#ifdef HAS_THR
vec3 thr(float s);
#endif
// shot plates (plates-inshiqaq-shots) re-shoot the verse's world: they set CAMOVR and call the wide plate's shade
bool CAMOVR = false; vec3 OVR_RO, OVR_TA; float OVR_LENS = 30.0, OVR_ROLL = 0.0; vec2 OVR_F = vec2(0.0, 330.0);
void camera(vec2 p, vec3 ro, vec3 ta, float lens, float roll) {
  if (CAMOVR) { ro = OVR_RO; ta = OVR_TA; lens = OVR_LENS; roll = OVR_ROLL; p -= OVR_F; }
  else if (SHOTON > 0.5) {
    if (SHOT == 1 && RACE > 0.5) {
#ifdef HAS_THR
      // length of the thread and the point of it nearest the hero target
      float len = 0.0, best = 1e9, s0 = 0.0; vec3 a = thr(0.0);
      for (int i = 1; i <= 12; i++) { float si = float(i) / 12.0; vec3 b = thr(si); len += length(b - a); a = b;
        float d = length(b - ta); if (d < best) { best = d; s0 = si; } }
      float h = 0.006 * len;
      float sc = clamp(s0 - 0.16 + 0.03 * SHT, 0.0, 0.97); // start short of it and drive on through
      vec3 c = thr(sc), n = thr(min(sc + 0.03, 1.0));
      vec3 fw = normalize(vec3(n.x - c.x, 0.0, n.z - c.z) + 1e-5), side = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      float sway = 0.12 * sin(SHT * 2.3) + 0.05 * sin(SHT * 7.1);
      ro = c + vec3(0.0, h, 0.0) + side * h * (0.8 + 0.15 * sway);
      ta = thr(min(sc + 0.09, 1.0)) + vec3(0.0, h * 0.3, 0.0) + side * h * 0.3;
      lens = 18.0; WCAP = 0.0035; roll += 0.035 + 0.02 * sway;
#endif
    } else {
      float z = SHOT == 0 ? 1.0 : SHOT == 1 ? 1.6 : 1.35;
      vec2 F = vec2(0.0, 330.0);
      vec3 d = ro - ta;
      ro -= d * min(SHT, 6.0) * (SHOT == 2 ? 0.012 : 0.02); // slow push in, straight along the view
      p = F + (p - F) / z;
    }
  }
  vec3 f = normalize(ta - ro), r = normalize(cross(f, vec3(sin(roll), cos(roll), 0.0))), u = cross(r, f);
  vec2 q = p / 960.0 * 18.0; // mm on the sensor
  RO = ro; CF = f; RD = normalize(f * lens + r * q.x + u * q.y);
}
// ---------------------------------------------------------------- cheap noise
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y); }
float vfbm(vec2 p, int o) { float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { if (i >= o) break; s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; } return s; }
float vn3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x), mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x), mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float vfbm3(vec3 p, int o) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { if (i >= o) break; s += a * vn3(p); p = p * 2.02 + 5.1; a *= 0.5; } return s; }
float wAt(int i) { return i < NW ? WS[i] : 99.0; }
// ---------------------------------------------------------------- sky and air
// sd: sun direction; zen/hor: zenith and horizon colour; sun: sun colour (0 = none)
vec3 skyGrad(vec3 rd, vec3 sd, vec3 zen, vec3 hor, vec3 sun) {
  float y = max(rd.y, 0.0);
  vec3 c = mix(hor, zen, pow(y, 0.55));
  float mu = max(dot(rd, sd), 0.0);
  c += sun * (pow(mu, 4000.0) * 14.0 + pow(mu, 80.0) * 0.3 + pow(mu, 6.0) * 0.07);
  c = mix(c, hor * 0.55, ss(0.0, -0.25, rd.y));
  return c;
}
vec3 fogMix(vec3 c, vec3 fc, float t, float k) { return mix(fc, c, exp(-t * k)); }
// fog that glows towards the sun (cheap in-scattering): backlit haze
vec3 fogSun(vec3 c, float t, float k, vec3 rd, vec3 sd, vec3 base, vec3 sunc) {
  float mu = max(dot(rd, sd), 0.0);
  vec3 fc = base + sunc * (pow(mu, 8.0) * 0.3 + pow(mu, 70.0) * 0.45);
  return mix(fc, c, exp(-t * k));
}
float starsDir(vec3 rd, float amt) {
  vec3 q = rd * 300.0; vec3 c = floor(q); float h = hash13(c);
  if (h > 0.035) return 0.0;
  vec3 o = hash33(c) * 0.8 + 0.1; float d = length(fract(q) - o);
  return exp(-d * d * 60.0) * (0.3 + 2.0 * pow(hash13(c + 7.0), 4.0)) * amt * (0.8 + 0.2 * sin(T * 3.0 + h * 400.0));
}
// a cloud layer on a plane high above, lit from sd (2-tap self-shadowing); returns rgb over the given sky colour
vec3 cloudLayer(vec3 rd, vec3 c, vec3 sd, vec3 lit, vec3 dark, float cover, float sc, vec2 drift) {
  if (rd.y < 0.01) return c;
  vec2 q = rd.xz / rd.y * sc + drift;
  float d = vfbm(q, 5);
  float a = ss(1.0 - cover, 1.0 - cover + 0.28, d);
  float d2 = vfbm(q + sd.xz * 0.18, 5);
  float lt = clamp(0.5 + (d - d2) * 4.0, 0.0, 1.0);
  vec3 cc = mix(dark, lit, lt);
  return mix(c, cc, a * ss(0.01, 0.12, rd.y));
}
// rippled water at height 0: returns the normal at x (amp ~ 0.02 calm .. 0.6 rough)
vec3 waterN(vec2 xz, float amp, float sc) {
  float e = 0.05;
  float w0 = vfbm(xz * sc + vec2(T * 0.21, T * 0.13), 4), w1 = vfbm((xz + vec2(e, 0.0)) * sc + vec2(T * 0.21, T * 0.13), 4), w2 = vfbm((xz + vec2(0.0, e)) * sc + vec2(T * 0.21, T * 0.13), 4);
  return normalize(vec3((w0 - w1) * amp, e, (w0 - w2) * amp));
}
float fresnel(vec3 rd, vec3 n) { return 0.02 + 0.98 * pow(1.0 - max(dot(-rd, n), 0.0), 5.0); }
// pitch that puts the horizon at screen height hy (logical px) for a lens (mm): returns tan(pitch) (look down > 0)
float horizonTan(float hy, float lens) { return hy / 960.0 * 18.0 / lens; }
// ---------------------------------------------------------------- the red thread
const vec3 THREAD = vec3(1.0, 0.075, 0.03);
// closest approach between the eye ray and segment ab: x = distance, y = ray depth
vec2 raySeg(vec3 a, vec3 b) {
  vec3 ba = b - a, oa = RO - a;
  float d1 = dot(RD, ba), d2 = dot(ba, ba), d3 = dot(oa, RD), d4 = dot(oa, ba);
  float den = d2 - d1 * d1;
  float s = clamp((d4 - d1 * d3) / max(den, 1e-6), 0.0, 1.0);
  vec3 q = a + ba * s; float t = max(dot(q - RO, RD), 0.0);
  return vec2(length(RO + RD * t - q), t);
}
vec2 rayPt(vec3 c) { float t = max(dot(c - RO, RD), 0.0); return vec2(length(RO + RD * t - c), t); }
// glow of a thin emissive line of radius w (world units) at screen: the core is antialiased by the pixel
// footprint at depth t, the halo is a soft falloff. occ: depth of the first surface along the ray.
vec3 lineLight(vec2 dt, float w, float occ, vec3 col, float halo) {
  if (dt.y > occ) return vec3(0.0);
  float px = dt.y * 0.0012 + 1e-4; // one logical px at depth t for a ~35 mm lens (approximate)
  w = min(w, dt.y * WCAP);
  float ww = max(w, px * 0.9);
  float core = exp(-dt.x * dt.x / (ww * ww)) * (w / ww);
  float h = halo * exp(-dt.x / (ww * 9.0)) * (w / ww);
  return col * (core * 2.4 + h * 0.6);
}
float lanternGlow(vec3 c, float occ, float r) {
  vec2 dt = rayPt(c); if (dt.y > occ + r) return 0.0;
  float px = dt.y * 0.0012 + 1e-4; float rr = max(r, px);
  return exp(-dt.x * dt.x / (rr * rr)) * 2.5 + exp(-dt.x / (rr * 5.0)) * 0.5;
}
// ---------------------------------------------------------------- heightfield march
float TH = 1e5; // hit distance of the last march (1e5 = sky)
`;

/**
 * A heightfield marcher for a plate's own height function name `fn` (float fn(vec2 xz)).
 * Returns hit distance or 1e5. relax: step factor (0.4..0.7), steps: iterations.
 */
export const marchFn = (fn: string, steps = 90, relax = 0.55, far = 400) => /* glsl */ `
float march_${fn}(vec3 ro, vec3 rd) {
  float t = 0.05, tp = 0.05;
  for (int i = 0; i < ${steps}; i++) {
    vec3 p = ro + rd * t; float h = p.y - ${fn}(p.xz);
    if (h < 0.002 * t) {
      // refine the crossing between the last two samples (no stair-steps on steep or thin features)
      float a = tp, b = t;
      for (int j = 0; j < 7; j++) { float m = 0.5 * (a + b); vec3 q = ro + rd * m; if (q.y - ${fn}(q.xz) < 0.0) b = m; else a = m; }
      TH = 0.5 * (a + b); return TH;
    }
    tp = t;
    t += max(h * ${relax.toFixed(2)}, 0.01 + t * 0.002);
    if (t > ${far.toFixed(1)}) break;
  }
  TH = 1e5; return 1e5;
}
vec3 nrm_${fn}(vec2 xz, float t) {
  float e = 0.004 + t * 0.0015;
  return normalize(vec3(${fn}(xz - vec2(e, 0)) - ${fn}(xz + vec2(e, 0)), 2.0 * e, ${fn}(xz - vec2(0, e)) - ${fn}(xz + vec2(0, e))));
}
float shadow_${fn}(vec3 p, vec3 sd) {
  float s = 1.0, t = 0.08;
  for (int i = 0; i < 18; i++) { vec3 q = p + sd * t; float h = q.y - ${fn}(q.xz); s = min(s, 10.0 * h / t); t += max(h * 0.6, 0.06 + t * 0.08); if (s < 0.0 || t > 60.0) break; }
  return clamp(s, 0.0, 1.0);
}`;

/** An SDF marcher for a plate's own `float fn(vec3 p)` (with `vec2 fn_m(vec3 p)` not needed). */
export const sdfFn = (fn: string, steps = 100, far = 200) => /* glsl */ `
float march_${fn}(vec3 ro, vec3 rd) {
  float t = 0.02;
  for (int i = 0; i < ${steps}; i++) { float d = ${fn}(ro + rd * t); if (abs(d) < 0.0008 * t) return t; t += d * 0.9; if (t > ${far.toFixed(1)}) break; }
  return 1e5;
}
vec3 nrm_${fn}(vec3 p, float t) {
  vec2 e = vec2(1.0, -1.0) * (0.0015 + t * 0.0008);
  return normalize(e.xyy * ${fn}(p + e.xyy) + e.yyx * ${fn}(p + e.yyx) + e.yxy * ${fn}(p + e.yxy) + e.xxx * ${fn}(p + e.xxx));
}
float shadow_${fn}(vec3 p, vec3 sd, float k) {
  float s = 1.0, t = 0.02 + 0.03 * hash12(p.xz * 91.7 + p.y * 13.1); // jittered start: no shadow banding
  for (int i = 0; i < 28; i++) { float h = ${fn}(p + sd * t); s = min(s, k * h / t); t += clamp(h, 0.02, 0.6); if (s < 0.0 || t > 30.0) break; }
  return clamp(s, 0.0, 1.0);
}
float ao_${fn}(vec3 p, vec3 n) { float o = 0.0, w = 1.0; for (int i = 1; i <= 4; i++) { float h = 0.06 * float(i); o += w * (h - ${fn}(p + n * h)); w *= 0.6; } return clamp(1.0 - 2.2 * o, 0.0, 1.0); }`;

/** The thread as a chain of `n` segments along a plate's own `vec3 thr(float s)` (s 0..1), visible from s0 to s1. */
export const threadFn = (n = 44) => /* glsl */ `
vec3 threadLight(float occ, float w, float s0, float s1, vec3 col, float halo) {
  vec3 acc = vec3(0.0); vec3 a = thr(s0);
  for (int i = 1; i <= ${n}; i++) {
    float s = mix(s0, s1, float(i) / ${n}.0); vec3 b = thr(s);
    acc = max(acc, lineLight(raySeg(a, b), w, occ, col, halo));
    a = b;
  }
  return acc;
}
// nearest point of the thread to the eye ray: (distance, depth, s)
vec3 threadNear(float s0, float s1) {
  vec3 best = vec3(1e9, 0.0, 0.0); vec3 a = thr(s0);
  for (int i = 1; i <= ${n}; i++) {
    float s = mix(s0, s1, float(i) / ${n}.0); vec3 b = thr(s);
    vec2 d = raySeg(a, b); if (d.x < best.x) best = vec3(d, s);
    a = b;
  }
  return best;
}`;

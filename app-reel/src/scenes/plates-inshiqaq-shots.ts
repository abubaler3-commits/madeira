// al-Inshiqaq v2 — coverage. Every verse is told in 3-5 shots (wide → detail → consequence → the thread leads on).
// Shot 0 is the verse's plate in plates-inshiqaq.ts. Shot k is "sN.k" here: the SAME world (its shade() is renamed
// shade_wide and re-shot through a new camera with CAMOVR), with the shot's own action and elements laid on top.
// The world keeps running on the verse clock (L, A, word times), so an event carries on across the cuts.
// SHT = time since this shot's cut, SHD = its length. The camera puts its target at screen (0, 330) by default,
// so the eye stays on the thread from cut to cut. No figures; day and night never change within a verse.

export interface Shot { note: string; glsl: string }
export const INQS: Record<string, Shot> = {};
const S = INQS;

export const INS_HEAD = /* glsl */ `
float SA() { return clamp(SHT / max(SHD, 0.05), 0.0, 1.0); }
vec3 shoot(vec2 p, vec3 ro, vec3 ta, float lens, float roll) {
  CAMOVR = true; WCAP = 0.004; OVR_RO = ro; OVR_TA = ta; OVR_LENS = lens; OVR_ROLL = roll;
  return shade_wide(p);
}
#ifdef HAS_THR
// the thread's frame at s: position, level forward, side
void tframe(float s, out vec3 c, out vec3 fw, out vec3 sd) {
  c = thr(s); vec3 n = thr(min(s + 0.004, 1.0)) - thr(max(s - 0.004, 0.0));
  fw = normalize(vec3(n.x, 0.0, n.z) + 1e-5); sd = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
}
#endif
// floating motes lit by a light: a 3D cell grid along the ray (cheap: 10 slabs)
vec3 motes(float occ, float cell, float sz, vec3 col, vec3 drift) {
  vec3 acc = vec3(0.0);
  for (int k = 1; k <= 10; k++) {
    float t = float(k) * cell * 0.9; if (t > occ) break;
    vec3 q = (RO + RD * t + drift) / cell, c = floor(q);
    vec3 o = hash33(c) * 0.8 + 0.1; if (hash13(c + 3.1) > 0.35) continue;
    vec3 w = (c + o) * cell - drift; vec2 d = rayPt(w);
    float r = max(sz, d.y * 0.0012);
    acc += col * exp(-d.x * d.x / (r * r)) * (sz / r) * (0.4 + 0.6 * hash13(c + 9.0));
  }
  return acc;
}
`;

// ---------------------------------------------------------------- 1 — إذا السماء انشقت
S['s1.1'] = { note: 'tyre height on the dust: the thread runs away under the ceiling; a seam of light opens above and races along the ground', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  float z = -6.0 - 2.2 * SHT;
  vec3 ro = vec3(0.15, 0.32, z), ta = vec3(0.0, 1.2, z - 22.0);
  vec3 col = shoot(p, ro, ta, 17.0, -0.03);
  float open = ease_(ss(wAt(2) - 0.4, D, L)) + 0.08 * ss(wAt(0), wAt(2), L);
  if (RD.y < 0.0) {
    float t = -RO.y / RD.y; vec3 x = RO + RD * t;
    // hairline cracks in the dust, lit from the seam: the ground answers the sky
    vec2 g = x.xz * 3.0; vec2 c = floor(g), f = fract(g) - 0.5;
    float e = 1.0; for (int j = 0; j < 4; j++) { vec2 o = vec2(j % 2, j / 2) - 0.5; vec2 h = hash22(c + o + 0.5) - 0.5; e = min(e, length(f - o - h * 0.8)); }
    float cr = exp(-pow(abs(vfbm(x.xz * 1.6, 3) - 0.5) / 0.012, 2.0)) * ss(18.0, 2.0, t);
    float sweep = exp(-abs(x.x - 0.4 * sin(x.z * 0.3)) * 1.5) * open;
    col += vec3(1.1, 0.95, 0.75) * cr * (0.12 + 1.6 * sweep) * 0.4;
    col *= 0.9 + 0.2 * vn(x.xz * 40.0) * ss(6.0, 1.0, t); // grain under the lens
  }
  col += motes(30.0, 1.4, 0.006, vec3(0.9, 0.85, 0.75) * (0.3 + 1.5 * open), vec3(0.0, -T * 0.05, T * 0.2));
  return col;
}` };

S['s1.2'] = { note: 'lying on the ground looking up the seam: the ceiling tears wide, shafts of light fall along the thread', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  float z = -40.0 - 9.0 * SHT;
  vec3 ro = vec3(-1.6, 0.4, z), ta = vec3(0.4, 30.0, z - 46.0);
  vec3 col = shoot(p, ro, ta, 12.0, 0.12 + 0.03 * SHT);
  float open = ease_(ss(wAt(2) - 0.4, D, L)) + 0.08 * ss(wAt(0), wAt(2), L);
  // light shafts: march up to the ceiling, light where the column above is open
  float tc = RD.y > 0.0 ? (60.0 - RO.y) / RD.y : -RO.y / RD.y * 1.0;
  float tm = min(tc, 140.0), acc = 0.0;
  for (int k = 0; k < 14; k++) {
    float t = (float(k) + hash12(p + float(k))) / 14.0 * tm; vec3 x = RO + RD * t;
    float sx = abs(x.x - 6.0 * sin(x.z * 0.006) - 3.0 * vfbm(x.xz * 0.02, 2));
    float w = open * (10.0 + 0.04 * max(-x.z, 0.0));
    acc += ss(w, w * 0.3, sx) * (0.6 + 0.4 * vfbm(x.xz * 0.15 + vec2(0.0, T * 0.4), 2));
  }
  col += vec3(1.0, 0.92, 0.78) * acc / 14.0 * 0.55 * open;
  return col;
}` };

// ---------------------------------------------------------------- 2 — وأذنت لربها وحقت (السماء)
S['s2.1'] = { note: 'inside the gap, flying beside one cloud wall: it draws back, steady, and stops dead on its mark', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  float z = -380.0 - 40.0 * SHT;
  float wx = 10.0 * sin(z * 0.006) + 6.0 * vfbm(vec2(0.0, z) * 0.01, 2);
  vec3 ro = vec3(wx - 30.0, 95.0, z), ta = ro + vec3(0.42, -0.3, -1.0);
  return shoot(p, ro, ta, 24.0, 0.05) * 0.7;
}` };

S['s2.2'] = { note: 'from the floor of the gap: two still walls of cloud, a strip of sky, the thread running on between them', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 c = thr(0.12 + 0.01 * SHT);
  vec3 ro = c + vec3(-1.2, 1.6, 0.0), ta = thr(0.3) + vec3(0.0, 70.0, 0.0);
  vec3 col = shoot(p, ro, ta, 15.0, -0.04);
  col += motes(60.0, 5.0, 0.03, vec3(0.6, 0.45, 0.3) * 0.5, vec3(T * 0.6, 0.0, 0.0));
  return col;
}` };

// ---------------------------------------------------------------- 3 — وإذا الأرض مدت (fast montage)
S['s3.1'] = { note: 'ground level among the hills as they sink away on both sides', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 c, fw, sd; tframe(0.08, c, fw, sd);
  vec3 ro = c + sd * 3.0 + vec3(0.0, 1.4, 0.0) - fw * 4.0 * SHT, ta = thr(0.22) + vec3(0.0, 4.0, 0.0);
  return shoot(p, ro, ta, 18.0, 0.04);
}` };

S['s3.2'] = { note: 'straight down from high above: the levelled plain, the thread a straight line to the horizon', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(-40.0, 260.0 + 60.0 * SHT, 40.0), ta = vec3(-10.0, 0.0, -160.0);
  return shoot(p, ro, ta, 20.0, -0.25);
}` };

// ---------------------------------------------------------------- 4 — وألقت ما فيها وتخلت
S['s4.1'] = { note: 'low beside one mound by the thread: it breaks, and its light streams up past the lens', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  // the mound by the thread whose light leaves during this shot
  float tm = WS[0] + 0.0; vec2 best = vec2(0.0, -10.0); float bd = 1e9;
  for (int i = -6; i <= 6; i++) {
    vec3 q = thr(0.5 + float(i) * 0.012); vec2 cc = floor(q.xz / CS) + vec2(0.0, -1.0);
    if (hash12(cc + 7.0) > 0.45) continue;
    float h = hash12(cc + 3.0); float amid = (0.2 + h * 0.8 + 0.4) / 1.6; // A at which its phase is 0.4
    float d = abs(amid - (A + 0.15)); if (d < bd) { bd = d; best = cc; }
  }
  vec2 o = (hash22(best) - 0.5) * 0.45; vec3 m = vec3((best.x + 0.5 + o.x) * CS, 0.0, (best.y + 0.5 + o.y) * CS);
  vec3 ro = m + vec3(-5.5 + 0.8 * SHT, 1.3, 7.0), ta = m + vec3(0.0, 2.5 + 2.0 * SHT, 0.0);
  return shoot(p, ro, ta, 22.0, 0.02);
}` };

S['s4.2'] = { note: 'low across the emptied hollows, the last lights rising far off; the thread winds on between the pits', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 c, fw, sd; tframe(0.62, c, fw, sd);
  vec3 ro = c - fw * 6.0 + sd * 3.0 + vec3(0.0, 7.0, 0.0) + fw * 2.0 * SHT, ta = thr(0.8) + vec3(0.0, 9.0, 0.0);
  return shoot(p, ro, ta, 24.0, -0.02) * 1.3;
}` };

// ---------------------------------------------------------------- 5 — وأذنت لربها وحقت (الأرض)
S['s5.1'] = { note: 'macro on a ring crest against the sun: sand grains dance on it, then lie still', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 c = thr(0.47);
  vec3 ro = c + vec3(-3.2 + 0.15 * SHT, 0.35, 1.2), ta = c + vec3(0.3, 0.15, -0.6);
  vec3 col = shoot(p, ro, ta, 40.0, 0.0);
  float amp = 1.0 - ss(0.0, 0.85, A);
  vec3 sdir = normalize(vec3(0.05, 0.17, -1.0));
  // grains on the ground ahead: each hops with the passing ring
  for (int i = 0; i < 40; i++) {
    float fi = float(i);
    vec3 g = c + vec3((hash12(vec2(fi, 1.0)) - 0.5) * 2.4, 0.0, 2.5 - hash12(vec2(fi, 2.0)) * 5.0);
    float r0 = length(g.xz - vec2(6.0, -140.0));
    float hop = max(sin(r0 * 0.21 - T * 2.0 + fi), 0.0); hop = hop * hop * amp * 0.12;
    g.y = hgt(g.xz) + 0.006 + hop;
    vec2 d = rayPt(g); float r = max(0.012, d.y * 0.0012 * 0.5);
    col += vec3(1.3, 0.95, 0.6) * exp(-d.x * d.x / (r * r)) * (0.5 + 1.5 * pow(max(dot(normalize(g - RO), sdir), 0.0), 8.0)) * 0.9;
  }
  return col;
}` };

S['s5.2'] = { note: 'high and wide: the whole plain lies glass-still in long light, the thread laid straight across it', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(-20.0, 150.0 - 10.0 * SHT, -40.0), ta = vec3(6.0, 0.0, -130.0);
  return shoot(p, ro, ta, 30.0, 0.2);
}` };

// ---------------------------------------------------------------- 6 — يا أيها الإنسان إنك كادح إلى ربك كدحاً فملاقيه
const PROG = /* glsl */ `float progAt() { return ease_(ss(0.0, wAt(8) + 0.6, L)); }`;
S['s6.1'] = { note: 'close on the lantern labouring up a terrace riser, the taut thread behind it lit, ahead of it dim', glsl: PROG + /* glsl */ `
vec3 shade(vec2 p) {
  float pr = progAt(); vec3 c, fw, sd; tframe(pr, c, fw, sd);
  vec3 lp = c + vec3(0.0, 0.7, 0.0);
  vec3 ro = lp - fw * 13.0 + sd * 6.0 + vec3(0.0, 1.5, 0.0) + fw * 1.5 * SHT, ta = lp;
  return shoot(p, ro, ta, 40.0, 0.05);
}` };

S['s6.2'] = { note: 'straight down on the mountain: ring upon ring of road behind the lantern, the few rings still ahead', glsl: PROG + /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(18.0, 230.0 - 20.0 * SHT, 40.0), ta = vec3(0.0, 0.0, 0.0);
  OVR_F = vec2(0.0, 200.0);
  return shoot(p, ro, ta, 24.0, 0.4 + 0.04 * SHT);
}` };

S['s6.3'] = { note: 'low on the last ring, looking up: the summit, and the first light touching it', glsl: PROG + /* glsl */ `
vec3 shade(vec2 p) {
  vec3 c, fw, sd; tframe(0.86, c, fw, sd);
  vec3 out_ = normalize(vec3(c.x, 0.0, c.z));
  vec3 ro = c + out_ * 16.0 + vec3(0.0, 2.0, 0.0) - fw * 2.0 * SHT, ta = vec3(0.0, mtn(0.0) + 2.0, 0.0);
  return shoot(p, ro, ta, 26.0, -0.03);
}` };

S['s6.4'] = { note: 'from the summit into the dawn: the thread runs on from the lantern out over the lands to come', glsl: PROG + /* glsl */ `
vec3 shade(vec2 p) {
  vec3 top = thr(1.0) + vec3(0.0, 0.7, 0.0);
  vec3 sdir = normalize(vec3(-0.75, 0.0, -0.65));
  vec3 ro = top - sdir * 6.0 + vec3(1.5, 2.2, 0.0) + sdir * 1.2 * SHT, ta = top + sdir * 60.0 - vec3(0.0, 8.0, 0.0);
  vec3 col = shoot(p, ro, ta, 24.0, 0.0);
  // the road on: from the summit down over the lands toward the sunrise (into the next verse)
  vec3 a = top - vec3(0.0, 0.7, 0.0); vec3 acc = vec3(0.0);
  for (int i = 1; i <= 24; i++) {
    float s = float(i) / 24.0; vec3 b = top + sdir * (s * s * 420.0) + vec3(sin(s * 9.0) * 6.0 * s, 0.0, 0.0);
    b.y = hgt(b.xz) + 0.4;
    acc = max(acc, lineLight(raySeg(a, b), 0.16, TH, THREAD, 0.6)); a = b;
  }
  return col + acc * ss(0.0, 0.5, SHT);
}` };

S['s1.3'] = { note: 'racing low along the thread into the open seam: the light pours down the whole length of the road ahead', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  float s = 0.02 + 0.035 * SHT;
  vec3 c, fw, sd; tframe(s, c, fw, sd);
  vec3 ro = c + vec3(0.0, 0.35, 0.0) + sd * 0.3, ta = thr(s + 0.06) + vec3(0.0, 3.5, 0.0);
  vec3 col = shoot(p, ro, ta, 14.0, 0.04 + 0.02 * sin(SHT * 3.0));
  return col;
}` };

// ---------------------------------------------------------------- 7 — فأما من أوتي كتابه بيمينه
S['s7.1'] = { note: 'close on the scroll-case against the sunrise: brass bands, dew; at «بيمينه» the cap lifts and light spills', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = CASE + vec3(0.9 - 0.25 * SHT, 0.22, 2.3), ta = CASE + vec3(0.25, 0.05, 0.0);
  OVR_F = vec2(0.0, 260.0);
  return shoot(p, ro, ta, 38.0, 0.02);
}` };
S['s7.2'] = { note: 'low on the road: the case glows on the RIGHT of the thread, the lantern beside it, the sun ahead', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(-0.5, 0.32, 6.5 - 0.5 * SHT), ta = vec3(0.7, 0.75, -4.0);
  return shoot(p, ro, ta, 22.0, -0.02);
}` };
S['s7.3'] = { note: 'racing on along the thread into the sunrise, the light carried with it', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  float z = -3.0 - 5.0 * SHT;
  vec3 ro = vec3(0.25, 0.16, z), ta = vec3(0.0, 0.8, z - 40.0);
  return shoot(p, ro, ta, 16.0, 0.05);
}` };

// ---------------------------------------------------------------- 8 — فسوف يحاسب حساباً يسيراً
S['s8.1'] = { note: 'beside a door as its leaf swings open before the lantern; sunlight cuts in across the floor', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  float lz = mix(6.0, -80.0, ss(0.0, D, L));
  vec3 ro = vec3(1.1, 0.7, lz + 2.2), ta = vec3(-0.9, 1.6, lz - 7.0);
  return shoot(p, ro, ta, 20.0, 0.03);
}` };
S['s8.2'] = { note: 'reverse, at floor level: the lantern comes on toward us, open doors and light streaming behind it', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  float lz = mix(6.0, -80.0, ss(0.0, D, L));
  vec3 ro = vec3(-0.35, 0.18, lz - 4.5), ta = vec3(0.0, 0.55, lz + 6.0);
  return shoot(p, ro, ta, 24.0, -0.03);
}` };
S['s8.3'] = { note: 'behind the lantern as it passes the last door into full light', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  float lz = mix(6.0, -80.0, ss(0.0, D, L));
  vec3 ro = vec3(0.3, 0.45, lz + 2.6), ta = vec3(0.0, 1.0, lz - 60.0);
  return shoot(p, ro, ta, 18.0, 0.0);
}` };

// ---------------------------------------------------------------- 9 — وينقلب إلى أهله مسروراً
S['s9.1'] = { note: 'long lens at ground level: the ring of lanterns waiting, the lantern arriving among them', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 c = thr(0.88);
  vec3 ro = c + vec3(3.2 - 0.3 * SHT, 0.45, 3.6), ta = c + vec3(0.0, 0.45, 0.0);
  return shoot(p, ro, ta, 48.0, 0.0);
}` };
S['s9.2'] = { note: 'from the road, low: the domes against the golden sun, the thread leading home', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 c = thr(0.3);
  vec3 ro = c + vec3(0.6, 0.25, 1.5 - 0.6 * SHT), ta = vec3(-0.5, 3.5, -20.0);
  return shoot(p, ro, ta, 17.0, 0.03);
}` };
S['s9.3'] = { note: 'looking up as all the lanterns swell and rise together into the gold', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 c = thr(0.88);
  vec3 ro = c + vec3(-2.6, 0.2, 1.4), ta = c + vec3(0.0, 1.4 + 0.6 * SHT, -1.0);
  return shoot(p, ro, ta, 30.0, -0.04) * 0.8;
}` };

// ---------------------------------------------------------------- 10 — وأما من أوتي كتابه وراء ظهره
S['s10.1'] = { note: 'at ground level: the dark case drops behind the lantern on its left and rolls to rest before the lens', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(-2.4, 0.5, 5.6), ta = vec3(-0.35, 0.9, 0.0);
  return shoot(p, ro, ta, 24.0, 0.02);
}` };
S['s10.2'] = { note: 'facing the dim lantern: behind it the thread has gone ash-grey, the case lying on its left', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(0.45, 0.5, -4.2 + 0.3 * SHT), ta = vec3(0.0, 0.35, 0.0);
  return shoot(p, ro, ta, 32.0, 0.0);
}` };
S['s10.3'] = { note: 'high and cold: the greyed thread trails away into the dusk', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(-5.0, 7.5 + 0.6 * SHT, 9.0), ta = vec3(0.0, 0.0, -18.0);
  return shoot(p, ro, ta, 24.0, 0.04);
}` };

// ---------------------------------------------------------------- 11 — فسوف يدعو ثبوراً
S['s11.1'] = { note: 'macro on the fraying thread: fibres whip loose in the wind, ash streaming past', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(0.5 + 0.03 * sin(T * 11.0), 0.2, 1.3), ta = vec3(-0.25, 0.25, -1.2);
  vec3 col = shoot(p, ro, ta, 34.0, 0.04 * sin(T * 4.0));
  col += motes(6.0, 0.25, 0.003, vec3(0.35, 0.22, 0.25), vec3(T * 3.0, -T * 0.2, 0.0));
  return col;
}` };
S['s11.2'] = { note: 'low and wide in the gale: the guttering lantern small on its torn road', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(3.2, 0.45, 5.5), ta = vec3(-0.8, 0.9, -6.0);
  vec3 col = shoot(p, ro, ta, 20.0, -0.05 + 0.03 * sin(T * 3.0));
  col += motes(20.0, 0.8, 0.006, vec3(0.3, 0.2, 0.22), vec3(T * 6.0, 0.0, T * 0.5));
  return col;
}` };

// ---------------------------------------------------------------- 12 — ويصلى سعيراً
S['s12.1'] = { note: 'along the fuse at the rim: the fire runs down the thread toward the edge', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 c, fw, sd; tframe(0.35 + 0.05 * SHT, c, fw, sd);
  vec3 ro = c - fw * 9.0 + sd * 4.0 + vec3(0.0, 3.0, 0.0), ta = thr(0.5);
  return shoot(p, ro, ta, 26.0, 0.03);
}` };
S['s12.2'] = { note: 'over the edge, looking down into the glow', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(-28.0, 30.0 - 4.0 * SHT, 26.0), ta = vec3(0.0, -45.0, -4.0);
  return shoot(p, ro, ta, 24.0, 0.15);
}` };

// ---------------------------------------------------------------- 13 — إنه كان في أهله مسروراً
S['s13.1'] = { note: 'low among the crowded lanterns of the feast under the lit canopy', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(0.9 - 0.2 * SHT, 0.45, 2.8), ta = vec3(0.0, 0.7, 0.6);
  return shoot(p, ro, ta, 28.0, 0.03);
}` };
S['s13.2'] = { note: 'from out over the drop, looking back: the little glow of the feast perched on the very lip of the cliff', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(4.0, -2.5 - 0.4 * SHT, -10.0), ta = vec3(0.0, 0.7, 0.6);
  return shoot(p, ro, ta, 24.0, -0.06);
}` };
S['s13.3'] = { note: 'along the thread as it runs out to the edge and the dark below', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 c = thr(0.55 + 0.08 * SHT);
  vec3 ro = c + vec3(0.35, 0.3, 1.6), ta = thr(1.0) + vec3(0.0, -0.6, -2.5);
  return shoot(p, ro, ta, 20.0, 0.04);
}` };

// ---------------------------------------------------------------- 14 — إنه ظن أن لن يحور
S['s14.1'] = { note: 'macro on the salt crust: the thread lies dead straight over the polygons, leading away', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(0.3, 0.32, 2.2 - 0.4 * SHT), ta = vec3(0.0, -0.05, -0.6);
  OVR_F = vec2(0.0, 150.0);
  return shoot(p, ro, ta, 24.0, 0.0);
}` };
S['s14.2'] = { note: 'far down the flat, looking up: the loose end lifts off the ground and drifts away into the dusk', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(10.0, 3.0, -880.0 - 30.0 * SHT), ta = vec3(0.0, 90.0, -1450.0);
  return shoot(p, ro, ta, 28.0, 0.02);
}` };

// ---------------------------------------------------------------- 15 — بلى إن ربه كان به بصيراً
S['s15.1'] = { note: 'oblique and high: the thread sweeps round in its great arc across the plain', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(-20.0, 95.0 - 6.0 * SHT, 135.0), ta = vec3(0.0, 0.0, -5.0);
  return shoot(p, ro, ta, 26.0, 0.05);
}` };
S['s15.2'] = { note: 'on the ground at the start of the thread as its end comes round to meet it', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(-16.0, 13.0 - SHT, -28.0), ta = vec3(0.0, 0.0, -60.0);
  return shoot(p, ro, ta, 26.0, 0.03);
}` };
S['s15.3'] = { note: 'inside the closed circle: an even light fills it, the ring glowing all round', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(70.0, 115.0 + 5.0 * SHT, 95.0), ta = vec3(0.0, 0.0, 0.0);
  OVR_F = vec2(0.0, 250.0);
  return shoot(p, ro, ta, 22.0, -0.1);
}` };

// ---------------------------------------------------------------- 16 — فلا أقسم بالشفق
S['s16.1'] = { note: 'just over the water by the thread: it runs out to sea toward the red band', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 c = thr(0.004 + 0.002 * SHT);
  vec3 ro = c + vec3(0.5, 0.35, 0.6), ta = thr(0.6) + vec3(0.0, 40.0, 0.0);
  return shoot(p, ro, ta, 24.0, 0.02);
}` };
S['s16.2'] = { note: 'long lens on the horizon: the thread thins into the shafaq and becomes one with it', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(-3.0, 1.6, 6.0), ta = thr(0.92) + vec3(0.0, 8.0, 0.0);
  OVR_F = vec2(0.0, 300.0);
  return shoot(p, ro, ta, 110.0 + 20.0 * SHT, 0.0);
}` };

// ---------------------------------------------------------------- 17 — والليل وما وسق (a drawn plate: re-framed in 2D)
S['s17.1'] = { note: 'close on the crown of the tree as the skeins pour into it', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec2 F = vec2(35.0, 300.0);
  return shade_wide(F + (p - vec2(0.0, 330.0)) / (1.5 + 0.2 * SHT));
}` };
S['s17.2'] = { note: 'on one skein of birds streaming in from the dark edge, the first stars behind', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec2 F = vec2(-330.0 + 60.0 * SHT, 600.0);
  return shade_wide(F + (p - vec2(0.0, 330.0)) / 1.9);
}` };

// ---------------------------------------------------------------- 18 — والقمر إذا اتسق
S['s18.1'] = { note: 'very long lens on the moon itself, full and whole above the dune crest', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  float rise = ease_(ss(0.0, 0.8, A));
  vec3 md = normalize(vec3(0.0, mix(-0.012, 0.11, rise), -1.0));
  vec3 ro = vec3(0.0, 1.0, 10.0);
  OVR_F = vec2(0.0, 300.0);
  vec3 col = shoot(p, ro, ro + md - vec3(0.0, 0.004, 0.0), 420.0, 0.0);
  // the face of the full moon: seas and highlands, a soft limb
  vec3 rr = normalize(cross(md, vec3(0.0, 1.0, 0.0))), uu = cross(rr, md);
  vec2 q = vec2(dot(RD, rr), dot(RD, uu)) / 0.0118; float r = length(q);
  if (r < 1.0) {
    float mar = ss(0.48, 0.62, vfbm(q * 1.7 + 4.0, 4)), cr = vfbm(q * 9.0, 3);
    col *= (1.0 - 0.42 * mar) * (0.88 + 0.16 * cr) * (0.78 + 0.22 * sqrt(1.0 - r * r)) * 0.8;
  }
  return col;
}` };
S['s18.2'] = { note: 'looking down into the pool: the moon in it drawn together, still', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(0.4, 1.4, -6.0 - 0.3 * SHT), ta = vec3(0.0, 0.0, -17.0);
  return shoot(p, ro, ta, 30.0, 0.0);
}` };

// ---------------------------------------------------------------- 19 — لتركبن طبقاً عن طبق
S['s19.1'] = { note: 'close beside the lantern as it climbs from one tier, one state, onto the next', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  float pr = ease_(ss(0.0, D, L)); vec3 lp = thr(pr) + vec3(0.0, 0.35, 0.0);
  vec3 out_ = normalize(vec3(lp.x, 0.0, lp.z));
  vec3 ro = lp + out_ * 30.0 + vec3(0.0, 5.0, 0.0), ta = lp + vec3(0.0, 0.3, 0.0);
  return shoot(p, ro, ta, 70.0, 0.03);
}` };
S['s19.2'] = { note: 'high three-quarter on the tower: tier upon tier, each its own state, the road winding inward and up', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(20.0 - SHT, 24.0, 17.0), ta = vec3(0.0, 5.5, 0.0);
  return shoot(p, ro, ta, 30.0, 0.05) * 0.85;
}` };
S['s19.3'] = { note: 'from the foot of the tower looking up the stacked states to the lantern near the top', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(11.0, 0.6, 7.0), ta = vec3(0.0, 7.0 + SHT, 0.0);
  return shoot(p, ro, ta, 20.0, -0.05);
}` };

// ---------------------------------------------------------------- 20 — فما لهم لا يؤمنون
S['s20.1'] = { note: 'macro on the black stone: rain beads and runs straight off it, nothing soaks in', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(1.3, 1.35, 1.9 - 0.1 * SHT), ta = vec3(-0.8, 0.85, -1.2);
  return shoot(p, ro, ta, 32.0, 0.02);
}` };
S['s20.2'] = { note: 'down at the foot of the stone: the soaked earth, and a green shoot opening in it', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(1.6, 0.28, 1.4), ta = vec3(0.85, 0.3 + 0.1 * SHT, 0.3);
  return shoot(p, ro, ta, 34.0, 0.0);
}` };

// ---------------------------------------------------------------- 21 — وإذا قرئ عليهم القرآن لا يسجدون
S['s21.1'] = { note: 'low in the reeds as the wave passes: they bow, one after another, and stay low', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 c = thr(0.04);
  vec3 ro = c + vec3(1.8, 1.0, 1.0), ta = thr(0.1) + vec3(0.0, 0.8, 0.0);
  return shoot(p, ro, ta, 22.0, 0.03);
}` };
S['s21.2'] = { note: 'up close at the foot of one black pillar: rigid, unbowed, among the bowed reeds', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 c = vec3(-1.0, 0.0, -62.0);
  vec3 ro = c + vec3(7.0, 3.6, 9.0 - 0.6 * SHT), ta = c + vec3(0.0, 5.5, 0.0);
  return shoot(p, ro, ta, 22.0, -0.04);
}` };
S['s21.3'] = { note: 'high over the field: the whole of it bowed under the moon, three pillars standing alone', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(40.0, 55.0 + 4.0 * SHT, 10.0), ta = vec3(-2.0, 0.0, -60.0);
  return shoot(p, ro, ta, 24.0, 0.06);
}` };

// ---------------------------------------------------------------- 22 — بل الذين كفروا يكذبون
S['s22.1'] = { note: 'outside the ring, low, facing a stone: its blank face to us, the glow at the centre behind it', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(9.0, 0.9, 4.0 - 0.4 * SHT), ta = vec3(0.0, 1.3, 0.0);
  return shoot(p, ro, ta, 30.0, 0.0);
}` };
S['s22.2'] = { note: 'straight down: the ring of backs turned on the thread that ends glowing in its middle', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(1.0, 26.0 - 1.5 * SHT, 3.0), ta = vec3(0.0, 0.0, 0.0);
  OVR_F = vec2(0.0, 250.0);
  return shoot(p, ro, ta, 26.0, 0.5);
}` };

// ---------------------------------------------------------------- 23 — والله أعلم بما يوعون
const JAR = /* glsl */ `vec3 jarJ() { return vec3(1.5, -0.25 - 0.3 * hash12(vec2(0.0, -1.0)), -1.5) + vec3((hash22(vec2(0.0, -1.0)) - 0.5).x * 0.9, 0.0, (hash22(vec2(0.0, -1.0)) - 0.5).y * 0.9); }`;
S['s23.1'] = { note: 'low and wide among the sealed jars half buried in the moonlit ground', glsl: JAR + /* glsl */ `
vec3 shade(vec2 p) {
  vec3 J = jarJ();
  vec3 ro = J + vec3(5.5 - 0.4 * SHT, 0.6, 6.0), ta = J + vec3(-3.0, 0.4, -5.0);
  return shoot(p, ro, ta, 24.0, 0.02);
}` };
S['s23.2'] = { note: 'macro on the one jar gone translucent: the dark smoke coiling inside it', glsl: JAR + /* glsl */ `
vec3 shade(vec2 p) {
  vec3 J = jarJ();
  vec3 ro = J + vec3(1.4, 1.25, 2.7 - 0.15 * SHT), ta = J + vec3(0.0, 0.65, 0.0);
  return shoot(p, ro, ta, 44.0, 0.0);
}` };

// ---------------------------------------------------------------- 24 — فبشرهم بعذاب أليم
S['s24.1'] = { note: 'low along the thread to the cliff edge, the storm ahead', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 c = thr(0.45 + 0.06 * SHT);
  vec3 ro = c + vec3(0.6, 0.8, 2.4), ta = thr(1.0) + vec3(0.0, 1.0, -8.0);
  return shoot(p, ro, ta, 20.0, 0.04);
}` };
S['s24.2'] = { note: 'over the edge where the thread stops: straight down to the black sea breaking on the rocks', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 e = thr(1.0);
  vec3 ro = e + vec3(2.5, 3.0, -4.0 - SHT), ta = e + vec3(0.0, -16.0, -20.0);
  return shoot(p, ro, ta, 22.0, 0.08);
}` };
S['s24.3'] = { note: 'low on the cliff, the bruised sky splitting with lightning over the sea', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 ro = vec3(-6.0, 16.0, 8.0), ta = vec3(4.0, 34.0, -90.0);
  return shoot(p, ro, ta, 18.0, -0.03);
}` };

// ---------------------------------------------------------------- 25 — إلا الذين آمنوا وعملوا الصالحات لهم أجر غير ممنون
S['s25.1'] = { note: 'morning on the riverbank: the thread runs beside the water, the lantern-warm light on it', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 c = thr(0.002 + 0.001 * SHT);
  vec3 ro = c + vec3(-4.0, 2.0, 9.0), ta = thr(0.02) + vec3(0.0, 2.0, 0.0);
  return shoot(p, ro, ta, 24.0, 0.02);
}` };
S['s25.2'] = { note: 'skimming the river surface: sky in the water, the thread on the bank running on and on', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  float z = -80.0 - 30.0 * SHT; vec2 xz = vec2(riverX(z), z);
  vec3 ro = vec3(xz.x, hgt(xz) + 1.0, z), ta = vec3(riverX(z - 400.0) + 8.0, 6.0, z - 400.0);
  return shoot(p, ro, ta, 20.0, 0.0);
}` };
S['s25.3'] = { note: 'high above, following the thread: river and thread side by side to the far haze', glsl: /* glsl */ `
vec3 shade(vec2 p) {
  vec3 c = thr(0.08 + 0.01 * SHT);
  vec3 ro = c + vec3(60.0, 160.0, 140.0), ta = thr(0.3);
  return shoot(p, ro, ta, 26.0, 0.04);
}` };
S['s25.4'] = { note: 'the last rise: higher and higher until the earth curves and the thread runs on, unbroken', glsl: /* glsl */ `
vec3 shade(vec2 p) { return shade_wide(p); }` };

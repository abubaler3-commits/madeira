// al-ʿĀdiyāt (100), concept 2 — "the studio commercial". Verses 1–11 (segments s1–s13) are shot like a premium
// product ad: a black infinity studio, a satin floor, one hard key light and a gold rim, one hero subject per shot, a
// hard cut on the recited word. Each shot shows one meaning of the tafsir (اليسير في اختصار تفسير ابن كثير), named
// by the kinetic headline in the overlay (reel-ui.ts TAGS). The basmala, intro and outro keep the concept-1 plates. No people, no depiction of Allah, the Prophet ﷺ or angels; the oath is by the horses.
import type { Plate } from './plates';
import { AD, AD_HEAD } from './plates-adiyat';

export const AD2: Record<string, Plate> = { ...AD };
const P = AD2;

// shared studio helpers
const ST = AD_HEAD + /* glsl */ `
void studio(vec3 key, vec3 keyC, vec3 cycD, vec3 cycC) {
  STUDIO = 1.0; GROUNDM = 5; DUNEK = 0.0; MOONR = 0.0; NIGHT = 0.0; SHR = 0.0; DUSTK = 0.0;
  SUNL = normalize(key); SUNC = keyC; SKYC = vec3(0.018, 0.02, 0.026);
  HAZE = 0.012; FOGC = vec3(0.004, 0.0045, 0.006); FOGS = FOGC + cycC * 0.12;
  CYCD = cycD; CYCC = cycC * 0.4; POOL = vec2(0.0); POOLR = 3.0; POOLC = vec3(0.0);
}
// a camera direction that puts world point tg at screen height py (px, y up)
vec3 aimAt(vec3 ro, vec3 tg, float fov, float py) {
  vec3 d = normalize(tg - ro), r = normalize(cross(vec3(0.0, 1.0, 0.0), d)), u = cross(d, r);
  float a = atan(py / 960.0 * tan(fov * 0.5));
  return normalize(d * cos(a) - u * sin(a));
}
void horseAt(int i, vec3 x, float sc, float ph, float hd) {
  HP[i] = vec3(x.x, 0.0, x.z); HSC[i] = sc; HPH[i] = fract(ph); HHD[i] = hd; HP[i].y = 0.72 * sc;
}
// hoof bursts for horses 0..n-1 (sand grains, or sparks with hot = 1)
vec3 hoofDust(vec2 p, int n, float rate, vec3 ro, vec3 fw, float fov, vec3 bias, float spd, vec3 tint) {
  vec3 acc = vec3(0.0);
  for (int h = 0; h < 5; h++) { if (h >= n) break;
    for (int i = 0; i < 4; i++) {
      float offs = -hoofOff(i), ph = HPH[h], u = fract(ph + offs);
      vec3 c = meshHoof(h, i, ph - u + 0.004); c.y = 0.0;
      acc += burst(p, c, u / rate * 0.8, floor(ph + offs) * 5.0 + float(i + 4 * h), ro, fw, fov, bias, spd, 0.0);
    } }
  return acc * tint;
}
// soft studio powder puff (screen space) at world c, radius r (m), age a (s)
float puff(vec2 p, vec3 c, float r, float a, float seed, vec3 ro, vec3 fw, float fov) {
  float dc; vec2 sc = projP(c, ro, fw, fov, dc); if (dc < 0.1) return 0.0;
  float R = r / dc / tan(fov * 0.5) * 960.0; vec2 v = (p - sc) / R;
  float dens = vfbm(v * 1.6 + vec2(seed * 7.1, a * 1.3), 4);
  return ss(1.0, 0.2, length(v)) * ss(0.28, 0.7, dens);
}
// filmic ad grade for the studio plates: deep blacks, warm gold highlights
vec3 stGrade(vec3 c) { return adGrade(c); }
`;

// 1 — والعاديات ضبحا: «يقسم تعالى بالخيل إذا أجريت في سبيله فمضت وضبّحت، وهو الصوت الذي يسمع من الفرس حين تعدو».
// Shot A: the black studio, one horse at full gallop on the satin floor, the camera running with it, low three-quarter
// front, a gold rim from behind. Cut on «ضبحا»: macro on the head in profile; the breath forced out in a jet of steam
// and the sound of it drawn as gold rings that ripple out from the nostrils, one at each stride.
P.s1 = { note: 'studio ad: one horse at full gallop on a black satin floor, gold rim, camera running with it; cut on ضبحا to the head in profile, breath steam and gold sound rings at every stride', cut: [[1, -0.05]], glsl: ST + /* glsl */ `
vec3 shade(vec2 p) {
  float tc = WS[1] - 0.05;
  vec3 col;
  studio(vec3(-0.55, 0.45, 0.7), vec3(1.0, 0.82, 0.6) * 2.2, vec3(-0.3, 0.12, 1.0), vec3(0.16, 0.1, 0.05));
  float rate = 1.5, camX = T * rate * HSPD;
  NH = 1;
  if (L < tc) {
    horseAt(0, vec3(camX, 0.0, 4.2), 1.6, T * rate, 0.0);
    POOL = vec2(camX, 4.2); POOLR = 3.0; POOLC = vec3(1.0, 0.8, 0.55) * 0.08;
    float fov = 0.62;
    vec3 ro = vec3(camX + 5.2 - 0.35 * L, 0.6, -2.6);
    vec3 fw = aimAt(ro, vec3(camX + 0.1, 1.0, 4.2), fov, 250.0);
    if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, fov);
    col = world(ro, rd, p);
    col += hoofDust(p, 1, rate, ro, fw, fov, vec3(-0.9, 0.2, -0.4), 2.2, vec3(1.0, 0.8, 0.6) * 0.9);
  } else {
    float lt = L - tc, ph = fract(0.3 + lt * 0.8);
    horseAt(0, vec3(lt * 0.8 * HSPD, 0.0, 3.2), 1.6, ph, 0.0);
    SUNL = normalize(vec3(-0.6, 0.25, 0.9)); SUNC = vec3(1.0, 0.8, 0.55) * 2.0;
    vec3 nos = meshNose(0, ph);
    float fov = 0.5;
    vec3 ro = vec3(nos.x - 0.35, nos.y + 0.1, nos.z - 2.8);
    vec3 fw = aimAt(ro, nos + vec3(-0.25, 0.0, 0.0), fov, 200.0);
    if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, fov);
    col = world(ro, rd, p);
    vec3 n0 = meshNose(0, HPH[0]);
    float dn; vec2 sn = projP(n0, ro, fw, fov, dn);
    // the breath: a jet of steam, backlit by the key
    for (int k = 0; k < 3; k++) {
      float age = (fract(ph + 0.15) + float(k)) / 0.8;
      vec3 cen = n0 + vec3(0.5 * age + 0.06, 0.05 * age, -0.15 * age);
      float dc; vec2 sc = projP(cen, ro, fw, fov, dc);
      float R = (0.05 + 0.28 * sqrt(age)) / dc / tan(fov * 0.5) * 960.0;
      vec2 v = (p - sc) / R;
      float dens = vfbm(v * 1.8 + vec2(age * 3.0, float(k) * 7.3 + floor(ph + 0.15) * 3.1), 4);
      float a = ss(1.0, 0.1, length(v)) * ss(0.25, 0.65, dens) * exp(-age * 1.8) * ss(0.0, 0.05, age);
      col += vec3(0.95, 0.9, 0.82) * a * 1.6;
    }
    // the sound of it: thin gold rings rippling out from the nostrils, one per stride
    for (int k = 0; k < 4; k++) {
      float age = fract(ph + 0.2) + float(k);
      float R = 40.0 + 260.0 * age, w = 2.5 + 3.0 * age;
      float d = length((p - sn) * vec2(1.0, 1.25)) - R;
      float side = ss(-0.2, 0.4, normalize(p - sn).x);   // they spread forward, ahead of the muzzle
      col += vec3(1.0, 0.75, 0.38) * 3.0 * exp(-d * d / (w * w)) * exp(-age * 0.8) * side;
    }
  }
  col += cutPop(L, tc);
  return band(stGrade(col), p);
}` };

// 2 — فالموريات قدحا: «يعني اصطكاك نعالها للصخر فتقدح منه النار». Shot A, a product shot: one iron horseshoe turning
// slowly on the black, nail holes and a gold edge catching the key. Cut on «قدحا»: low macro, the shoe slams down on a
// block of flint and a fan of sparks lights the dark studio.
P.s2 = { note: 'studio ad: product shot of an iron horseshoe turning in the black, gold edge light; cut on قدحا to the shoe slamming on a flint block, a fan of sparks lighting the studio', cut: [[1, -0.06]], glsl: ST + /* glsl */ `
float SHA = 0.0; vec3 SHP = vec3(0.0); float SHT = 0.0; float FLB = 0.0;
// horseshoe: an open ring (opening toward +z in its frame), flat in xz, with nail holes
float sdShoe(vec3 q) {
  float r = length(q.xz), a = atan(q.x, -q.z);
  float ring = abs(r - 0.1) - 0.026;
  float d2 = max(ring, (abs(a) - 2.55) * r);
  float d = max(d2, abs(q.y) - 0.011);
  // nail holes on the outer half
  float ah = mod(a + 0.32, 0.64) - 0.32;
  vec2 hp = vec2(r - 0.112, ah * 0.112);
  d = max(d, -(length(hp) - 0.0065));
  return d;
}
float sdFlint(vec3 q) { vec3 b = abs(q - vec3(0.0, -0.09, 0.0)) - vec3(0.32, 0.09, 0.26); float bx = length(max(b, 0.0)) + min(max(b.x, max(b.y, b.z)), 0.0);
  return bx - 0.012 + 0.012 * vn(q.xz * 30.0 + q.y * 17.0); }
vec2 mapS(vec3 x) {
  vec3 q = x - SHP; q.yz = rot2(SHT) * q.yz; q.xz = rot2(SHA) * q.xz;
  float a = sdShoe(q), b = FLB > 0.5 ? sdFlint(x) : 1e3;
  return a < b ? vec2(a, 1.0) : vec2(b, 2.0);
}
vec3 nrmS(vec3 x) { vec2 e = vec2(0.0008, 0.0); return normalize(vec3(mapS(x + e.xyy).x - mapS(x - e.xyy).x, mapS(x + e.yxy).x - mapS(x - e.yxy).x, mapS(x + e.yyx).x - mapS(x - e.yyx).x)); }
vec3 shade(vec2 p) {
  float tc = WS[1] - 0.06;
  studio(vec3(-0.6, 0.7, 0.4), vec3(1.0, 0.85, 0.65) * 2.4, vec3(0.2, 0.15, 1.0), vec3(0.22, 0.15, 0.09));
  NH = 0;
  vec3 ro, fw; float fov, flash = 0.0, tImp = 0.0;
  if (L < tc) {
    SHP = vec3(0.0, 0.16, 0.0); SHA = 0.6 + 0.45 * L; SHT = -0.9; FLB = 0.0;
    fov = 0.55; ro = vec3(0.0, 0.42, -0.95); fw = aimAt(ro, SHP, fov, 250.0);
  } else {
    float lt = L - tc; tImp = 0.32;
    float fall = clamp(1.0 - lt / tImp, 0.0, 1.0);
    SHP = vec3(0.0, 0.011 + 0.5 * fall * fall, 0.0); SHA = 0.4; SHT = 0.0; FLB = 1.0;
    flash = lt > tImp ? exp(-(lt - tImp) * 7.0) : 0.0;
    fov = 0.7; ro = vec3(0.55 - 0.04 * lt, 0.12, -0.7 + 0.03 * lt); fw = aimAt(ro, vec3(0.0, 0.02, 0.0), fov, 60.0);
  }
  if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
  vec3 rd = camRay(p, fw, 0.0, fov);
  vec3 col = world(ro, rd, p);
  float t = 0.05; vec2 h = vec2(1.0, 0.0);
  for (int i = 0; i < 90; i++) { h = mapS(ro + rd * t); if (h.x < 0.0004 || t > 4.0) break; t += h.x * 0.85; }
  vec3 fp = vec3(0.0, 0.03, 0.0);
  if (h.x < 0.0004) {
    vec3 x = ro + rd * t, n = nrmS(x), v = -rd;
    vec3 hv = normalize(SUNL + v);
    float dif = max(dot(n, SUNL), 0.0), sp = pow(max(dot(n, hv), 0.0), 60.0), fr = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    vec3 alb = h.y < 1.5 ? vec3(0.08, 0.075, 0.07) : vec3(0.16, 0.15, 0.14) * (0.7 + 0.5 * vn(x.xz * 60.0));
    col = alb * (SUNC * dif + SKYC * 2.0) + SUNC * sp * (h.y < 1.5 ? 1.2 : 0.25);
    col += (h.y < 1.5 ? vec3(1.0, 0.72, 0.35) * 1.3 : vec3(0.3, 0.25, 0.2)) * fr * pow(max(dot(rd, normalize(vec3(0.2, 0.15, 1.0))), 0.0), 0.5);
    col += vec3(1.0, 0.55, 0.2) * flash * 1.6 * max(dot(n, normalize(fp - x)), 0.0) / (1.0 + 30.0 * dot(fp - x, fp - x)) * (h.y > 1.5 ? 1.0 : 0.6);
  }
  if (L >= tc) {
    float lt = L - tc - tImp;
    // two strikes: the impact and a rebound
    col += burst(p, fp, lt, 3.0, ro, fw, fov, vec3(0.2, 0.15, -0.6), 2.4, 1.0) * 0.8;
    col += burst(p, fp + vec3(0.06, 0.0, 0.03), lt - 0.05, 9.0, ro, fw, fov, vec3(-0.5, 0.1, -0.3), 2.0, 1.0) * 0.7;
    col += burst(p, fp - vec3(0.05, 0.0, 0.02), lt - 0.02, 17.0, ro, fw, fov, vec3(0.6, 0.2, -0.2), 2.6, 1.0) * 0.6;
    float d0; vec2 fs = projP(fp, ro, fw, fov, d0);
    col += vec3(1.0, 0.6, 0.25) * flash * 2.5 * exp(-length(p - fs) / 110.0);
  }
  col += cutPop(L, tc);
  return band(stGrade(col), p);
}` };

// 3 — فالمغيرات صبحا: «يعني الإغارة وقت الصباح». Shot A: the studio's back wall becomes a dawn sky — a great disc of
// light rises behind the floor's horizon while the cyclorama warms from night blue to amber; the horses cross it in
// silhouette. Cut on «صبحا»: frontal, long lens, the charge coming at the lens with the morning disc right behind it.
P.s3 = { note: 'studio ad: the cyclorama turns into dawn, a great disc of light rising behind the horizon line, horses crossing it in silhouette; cut on صبحا to the charge coming at the lens with the disc behind', cut: [[1, -0.06]], glsl: ST + /* glsl */ `
vec3 shade(vec2 p) {
  float tc = WS[1] - 0.06;
  float rise = ss(0.0, D, L);
  vec3 cyc = mix(vec3(0.06, 0.08, 0.16), vec3(0.75, 0.42, 0.18), rise);
  studio(vec3(0.0, 0.08, 1.0), vec3(1.0, 0.7, 0.4) * 1.6, vec3(0.0, 0.05, 1.0), cyc);
  HAZE = 0.006; FOGS = cyc * 0.6;
  vec3 ro, fw; float fov; vec3 sunW;
  if (L < tc) {
    float rate = 2.0, camX = T * rate * HSPD * 0.0;
    NH = 3;
    for (int i = 0; i < 3; i++) { float fi = float(i);
      horseAt(i, vec3(-5.0 + (rate * HSPD) * L - 3.0 * fi + 0.4 * hash11(fi), 0.0, 22.0 + 1.5 * fi), 1.6, T * rate + fi * 0.33, 0.0); }
    fov = 0.32; ro = vec3(0.0, 0.5, 0.0); fw = aimAt(ro, vec3(0.0, 1.0, 22.0), fov, 230.0);
    sunW = vec3(0.0, -40.0 + 95.0 * rise, 1000.0);
  } else {
    float lt = L - tc;
    NH = 4;
    for (int i = 0; i < 4; i++) { float fi = float(i);
      horseAt(i, vec3(-2.4 + 1.6 * fi + 0.3 * hash11(fi + 4.0), 0.0, 30.0 - 2.1 * 2.0 * HSPD * lt * 0.5 - 2.5 * hash11(fi + 1.0)), 1.6, T * 2.0 + fi * 0.27, -1.5708); }
    fov = 0.16; ro = vec3(0.0, 0.8, 0.0); fw = aimAt(ro, vec3(0.0, 1.1, 30.0), fov, 230.0);
    sunW = vec3(0.0, 6.0 + 10.0 * lt, 1000.0);
  }
  SUNL = normalize(sunW);
  if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
  vec3 rd = camRay(p, fw, 0.0, fov);
  vec3 col = world(ro, rd, p);
  // the disc of dawn light on the cyclorama, cut by the floor and by the horses
  float dS; vec2 sp = projP(ro + SUNL * 1000.0, ro, fw, fov, dS);
  float rr = length(p - sp), R = 30.0 / tan(fov * 0.5) * (L < tc ? 0.95 : 0.62);
  vec3 gA, gN; float gT, gC; bool gb = gbRead(p, gA, gN, gT, gC);
  float vis = (traceSand(ro, rd) < 0.0 ? 1.0 : 0.0) * (gb ? 1.0 - gC : 1.0);
  col += (vec3(1.0, 0.72, 0.4) * 2.4 * ss(R + 3.0, R - 3.0, rr) + vec3(1.0, 0.5, 0.2) * 0.35 * exp(-max(rr - R, 0.0) / (R * 1.4))) * vis * (0.4 + 0.6 * rise);
  // a gold line where the floor meets the light
  col += vec3(1.0, 0.65, 0.3) * 0.25 * exp(-abs(rd.y + 0.004) * 400.0) * (0.3 + rise);
  col += cutPop(L, tc);
  return band(stGrade(col), p);
}` };

// 4 — فأثرن به نقعا: «يعني غباراً في مكان معترك الخيول». Shot A: slow motion at floor level, hooves strike the satin
// floor and every strike throws up a burst of fine powder, warm and backlit, like a powder-explosion commercial. Cut on
// «نقعا»: wide, the whole studio is filled with the dust they raised, the key light raking through it in shafts, the
// horses dark shapes inside it.
P.s4 = { note: 'studio ad: slow-motion hooves on the satin floor, each strike a backlit powder explosion; cut on نقعا to the whole studio filled with their dust, shafts of the key light, horses dark inside it', cut: [[2, -0.05]], glsl: ST + /* glsl */ `
vec3 shade(vec2 p) {
  float tc = WS[2] - 0.05;
  vec3 col, ro, fw; float fov;
  studio(vec3(0.5, 0.35, 1.0), vec3(1.0, 0.8, 0.55) * 2.3, vec3(0.3, 0.25, 1.0), vec3(0.32, 0.22, 0.12));
  if (L < tc) {
    float rate = 0.45, camX = T * rate * HSPD;
    NH = 2;
    horseAt(0, vec3(camX, 0.0, 2.6), 1.6, T * rate, 0.0);
    horseAt(1, vec3(camX - 2.6, 0.0, 4.4), 1.6, T * rate + 0.41, 0.0);
    fov = 0.6; ro = vec3(camX + 3.6, 0.35, -5.2); fw = aimAt(ro, vec3(camX - 0.6, 0.55, 3.0), fov, 170.0);
    if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, fov);
    col = world(ro, rd, p);
    // powder puffs from every footfall, slow motion
    for (int h = 0; h < 2; h++) for (int i = 0; i < 4; i++) {
      float offs = -hoofOff(i), ph = HPH[h], u = fract(ph + offs), age = u / rate;
      vec3 c = meshHoof(h, i, ph - u + 0.004); c.y = 0.05 + 0.25 * sqrt(age);
      float bl = 0.6 + 1.2 * pow(max(dot(normalize(c - ro), SUNL), 0.0), 4.0);
      col += vec3(1.0, 0.78, 0.52) * 0.55 * bl * puff(p, c + vec3(-0.15 * age, 0.0, 0.0), 0.12 + 0.35 * sqrt(age), age, floor(ph + offs) * 3.0 + float(i + 4 * h), ro, fw, fov) * exp(-age * 0.9);
    }
    col += hoofDust(p, 2, rate, ro, fw, fov, vec3(-0.5, 0.4, -0.3), 1.2, vec3(1.0, 0.85, 0.6) * 1.2);
  } else {
    float lt = L - tc, rate = 1.9, camX = T * rate * HSPD;
    NH = 4;
    for (int i = 0; i < 4; i++) { float fi = float(i);
      horseAt(i, vec3(camX - 2.2 * fi + 0.5 * hash11(fi), 0.0, 9.0 + 2.6 * fi), 1.6, T * rate + fi * 0.3, 0.0); }
    DUSTK = 3.2; DUSTH = 2.2; DT0 = 1.0; DT1 = 30.0; HAZE = 0.02;
    SUNL = normalize(vec3(0.45, 0.42, 1.0));
    fov = 0.7; ro = vec3(camX - 2.0 + 0.4 * lt, 0.9, -1.0); fw = aimAt(ro, vec3(camX - 1.6, 1.4, 10.0), fov, 220.0);
    if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, fov);
    col = world(ro, rd, p);
    col += hoofDust(p, 4, rate, ro, fw, fov, vec3(-0.8, 0.3, -0.2), 2.5, vec3(1.0, 0.85, 0.6) * 0.5);
  }
  col += cutPop(L, tc);
  return band(stGrade(col), p);
}` };

// 5 — فوسطن به جمعا: «أي توسطن ذلك المكان كلهن جمع». Shot A: straight down on the studio floor; a ring of gold light
// marks the centre and the horses converge on it from every side. Cut on «جمعا»: bullet time — the horses all together
// in the ring, frozen mid-stride, the dust hanging in the air, while the camera sweeps round them.
P.s5 = { note: 'studio ad: top-down, a gold ring of light marks the centre and horses converge on it from every side; cut on جمعا to bullet time, the herd frozen together in the ring, dust hanging, the camera sweeping round', cut: [[2, -0.05]], glsl: ST + /* glsl */ `
vec3 ringFloor(vec3 ro, vec3 rd, vec2 p, float R, float k) {
  if (rd.y >= 0.0) return vec3(0.0);
  float t = -ro.y / rd.y; vec3 x = ro + rd * t;
  vec3 gA, gN; float gT, gC; bool gb = gbRead(p, gA, gN, gT, gC);
  float occ = gb && gT < t ? 1.0 - gC : 1.0;
  float d = length(x.xz) - R;
  return vec3(1.0, 0.72, 0.36) * k * (exp(-d * d / 0.004) * 1.6 + exp(-abs(d) / 0.5) * 0.12) * occ;
}
vec3 shade(vec2 p) {
  float tc = WS[2] - 0.05;
  vec3 col, ro, fw; float fov;
  studio(vec3(0.35, 0.85, 0.3), vec3(1.0, 0.85, 0.65) * 2.0, vec3(0.0, 0.3, 1.0), vec3(0.2, 0.14, 0.08));
  POOL = vec2(0.0); POOLR = 5.0; POOLC = vec3(1.0, 0.82, 0.6) * 0.35;
  NH = 5;
  if (L < tc) {
    float R0 = 4.6, k = clamp(L / (tc + 0.3), 0.0, 1.0), R = mix(R0, 2.2, k);
    float slo = (R0 - 2.2) / ((tc + 0.3) * HSPD);
    for (int i = 0; i < 5; i++) { float fi = float(i), a = fi * 1.2566 + 0.4;
      vec2 dir = vec2(cos(a), sin(a)), xz = dir * (R + 0.4 * hash11(fi));
      horseAt(i, vec3(xz.x, 0.0, xz.y), 1.6, L * slo + fi * 0.29, headTo(-dir)); }
    fov = 0.95; ro = vec3(0.0, 15.0 - 1.0 * L, -4.5); fw = aimAt(ro, vec3(0.0, 0.0, 0.0), fov, 230.0);
    if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, fov);
    col = world(ro, rd, p) + ringFloor(ro, rd, p, 2.2 + 0.6 * (1.0 - k), 0.6 + 0.6 * k);
  } else {
    float lt = L - tc;
    vec2 o[5] = vec2[5](vec2(-1.2, -0.6), vec2(0.9, 0.2), vec2(-0.2, 1.1), vec2(1.5, -1.2), vec2(-1.6, 1.4));
    for (int i = 0; i < 5; i++) { float fi = float(i);
      horseAt(i, vec3(o[i].x, 0.0, o[i].y), 1.6, 0.18 + fi * 0.23, 0.3 * (hash11(fi) - 0.5)); }   // frozen: no time in the phase
    float an = -1.1 + 0.9 * lt;
    fov = 0.7; ro = vec3(sin(an) * 9.0, 1.3, -cos(an) * 9.0); fw = aimAt(ro, vec3(0.0, 0.9, 0.0), fov, 230.0);
    if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
    vec3 rd = camRay(p, fw, 0.0, fov);
    col = world(ro, rd, p) + ringFloor(ro, rd, p, 2.9, 1.0);
    // dust frozen in the air round them: motes that hang and catch the key
    for (int k = 0; k < 60; k++) { float fk = float(k);
      vec3 hh = hash33(vec3(fk, 5.0, 2.0));
      vec3 c = vec3((hh.x - 0.5) * 6.0, 0.05 + 1.4 * hh.y * hh.y, (hh.z - 0.5) * 6.0);
      float dc; vec2 sc = projP(c, ro, fw, fov, dc); if (dc < 0.2) continue;
      float r = (0.006 + 0.02 * hash11(fk + 3.0)) / dc / tan(fov * 0.5) * 960.0;
      col += vec3(1.0, 0.85, 0.65) * 0.5 * exp(-dot(p - sc, p - sc) / (r * r + 1.0));
    }
  }
  col += cutPop(L, tc);
  return band(stGrade(col), p);
}` };

// shared surface lighting for the studio props (key light, soft fill, fresnel rim, gold metal or matte)
const LIT = /* glsl */ `
vec3 litSurf(vec3 x, vec3 n, vec3 rd, vec3 alb, float metal, float rough, float sh) {
  vec3 v = -rd, hv = normalize(SUNL + v);
  float dif = max(dot(n, SUNL), 0.0), fr = pow(1.0 - max(dot(n, v), 0.0), 4.0);
  float sp = pow(max(dot(n, hv), 0.0), mix(160.0, 12.0, rough)) * mix(0.3, 2.2, 1.0 - rough);
  vec3 spc = mix(vec3(0.04), alb, metal);
  vec3 c = alb * (1.0 - metal) * (SUNC * dif * sh + SKYC * (1.5 + n.y));
  c += spc * SUNC * sp * sh + spc * studioBG(reflect(rd, n)) * 2.0;
  c += mix(vec3(0.02), alb, metal) * fr * CYCC * 3.0;
  return c;
}
`;

// 6 — إن الإنسان لربه لكنود: «إنه بنعم ربه لكفور جحود» — «قال الحسن: هو الذي يعد المصائب وينسى نعم ربه». A brass
// counting frame in the black studio. Its beads are of two kinds: gold that glows (the blessings) and dark stone
// (the misfortunes). One by one the dark beads are pushed across and counted, each with a click of light, while the gold
// beads, never moved, slowly lose their glow and are forgotten. Cut on «لكنود»: macro along the rods, the counted stones
// sharp in a hard spot, the gold beyond them gone dull.
P.s6 = { note: 'studio ad: a brass abacus, gold glowing beads (blessings) and dark stone beads (misfortunes); the dark ones are pushed across and counted one by one with a click of light while the gold fade unnoticed; cut on لكنود to a macro of the counted stones, the gold gone dull', cut: [[3, -0.05]], glsl: ST + LIT + /* glsl */ `
float RY(int r) { return 0.42 + 0.27 * float(r); }
int ND(int r) { return r == 0 ? 1 : r == 1 ? 2 : r == 2 ? 1 : r == 3 ? 2 : 1; }      // dark beads per rod (the leftmost ones)
float tCount(int r, int j) { float i = float(r * 2 + j); return 0.55 + 0.42 * i; }     // when each is pushed (s, slot time)
float beadX(int r, int k) {
  float xr = 1.12 - 0.165 * float(k);
  int nd = ND(r); if (k < 10 - nd) return xr;
  int j = 9 - k; float tk = tCount(r, j);
  return mix(xr, -1.12 + 0.165 * float(j), ease_(ss(tk, tk + 0.28, L)));
}
float sdBead(vec3 q) { vec2 d = vec2(length(q.yz) - 0.07, abs(q.x) - 0.045); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - 0.03; }
float sdBox(vec3 q, vec3 b) { vec3 d = abs(q) - b; return length(max(d, 0.0)) + min(max(d.x, max(d.y, d.z)), 0.0); }
vec3 mapA(vec3 x) {   // (distance, material, bead id)
  float d = sdBox(x - vec3(-1.32, 0.95, 0.0), vec3(0.05, 0.95, 0.07)); d = min(d, sdBox(x - vec3(1.32, 0.95, 0.0), vec3(0.05, 0.95, 0.07)));
  d = min(d, sdBox(x - vec3(0.0, 1.86, 0.0), vec3(1.4, 0.05, 0.08))); d = min(d, sdBox(x - vec3(0.0, 0.1, 0.0), vec3(1.4, 0.06, 0.09)));
  vec3 res = vec3(d - 0.008, 1.0, -1.0);
  int r = int(clamp(floor((x.y - 0.42) / 0.27 + 0.5), 0.0, 4.0));
  float y = RY(r);
  float rod = length(x.yz - vec2(y, 0.0)) - 0.011; rod = max(rod, abs(x.x) - 1.3);
  if (rod < res.x) res = vec3(rod, 2.0, -1.0);
  for (int k = 0; k < 10; k++) {
    float db = sdBead(x - vec3(beadX(r, k), y, 0.0));
    if (db < res.x) res = vec3(db, k >= 10 - ND(r) ? 4.0 : 3.0, float(r * 10 + k));
  }
  return res;
}
vec3 nrmA(vec3 x) { vec2 e = vec2(0.001, 0.0); return normalize(vec3(mapA(x + e.xyy).x - mapA(x - e.xyy).x, mapA(x + e.yxy).x - mapA(x - e.yxy).x, mapA(x + e.yyx).x - mapA(x - e.yyx).x)); }
vec3 shade(vec2 p) {
  float tc = WS[3] - 0.05;
  studio(vec3(-0.5, 0.75, -0.45), vec3(1.0, 0.86, 0.68) * 2.0, vec3(0.3, 0.3, 1.0), vec3(0.2, 0.14, 0.08));
  POOL = vec2(0.0, 0.0); POOLR = 1.8; POOLC = vec3(1.0, 0.85, 0.6) * 0.12;
  NH = 0;
  float forget = ss(0.4, D - 0.4, L);           // the gold loses its glow, unnoticed
  vec3 ro, fw; float fov;
  if (L < tc) { fov = 0.66; ro = vec3(5.0 - 0.15 * L, 1.7, -4.4 + 0.1 * L); fw = aimAt(ro, vec3(0.0, 0.98, 0.0), fov, 250.0); }
  else { float lt = L - tc; fov = 0.45; ro = vec3(-0.15 + 0.05 * lt, 0.98, -1.05); fw = aimAt(ro, vec3(-0.85, 0.96, 0.0), fov, 230.0);
    SUNL = normalize(vec3(-0.3, 0.9, -0.3)); }
  if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
  vec3 rd = camRay(p, fw, 0.0, fov);
  vec3 col = world(ro, rd, p);
  float t = 0.1; vec3 h = vec3(1.0);
  for (int i = 0; i < 110; i++) { h = mapA(ro + rd * t); if (h.x < 0.0005 || t > 8.0) break; t += h.x * 0.9; }
  if (h.x < 0.0005) {
    vec3 x = ro + rd * t, n = nrmA(x);
    if (h.y < 1.5) col = litSurf(x, n, rd, vec3(0.55, 0.4, 0.2), 1.0, 0.35, 1.0);
    else if (h.y < 2.5) col = litSurf(x, n, rd, vec3(0.6, 0.6, 0.62), 1.0, 0.25, 1.0);
    else if (h.y < 3.5) {
      float g = mix(1.0, 0.12, forget);
      col = litSurf(x, n, rd, mix(vec3(0.3, 0.29, 0.27), vec3(1.0, 0.62, 0.18), g), 1.0, 0.3, 1.0);
      col += vec3(1.0, 0.6, 0.2) * 1.5 * g * (0.3 + 0.7 * pow(max(dot(n, -rd), 0.0), 2.0));
    } else {
      int r = int(h.z) / 10, k = int(h.z) - r * 10, j = 9 - k;
      float tk = tCount(r, j) + 0.28;
      col = litSurf(x, n, rd, vec3(0.05, 0.048, 0.046) * (0.8 + 0.4 * vn(x.yz * 90.0)), 0.0, 0.6, 1.0);
      col += vec3(1.0, 0.95, 0.85) * 2.5 * exp(-max(L - tk, 0.0) * 9.0) * step(tk, L) * pow(max(dot(n, -rd), 0.0), 1.5);   // the click
      if (L >= tc) col *= 1.0 + 1.5 * ss(-0.9, -0.5, x.x);   // the counted stones in the hard spot
    }
  }
  col += cutPop(L, tc);
  return band(stGrade(col), p);
}` };

// 7 — وإنه على ذلك لشهيد: «قال قتادة وسفيان الثوري: وإن الله على ذلك لشهيد». A dark round hall of stone under a
// dome; the floor is cut with row upon row of tally marks — a whole life's record — unseen in the dark, a single needle
// of light at the centre. Cut on «لشهيد»: from high under the dome, the oculus opens, a broad shaft of light falls and
// the light spreads out across the floor until every mark, to the walls, is lit: nothing of it is hidden.
P.s7 = { note: 'studio ad / architecture: a dark domed hall, the floor carved with rows of tally marks unseen in the dark, a needle of light at the centre; cut on لشهيد to high under the dome: the oculus opens, a shaft falls and the light spreads until every mark to the walls is lit', cut: [[3, -0.05]], glsl: ST + /* glsl */ `
float RS = 0.08; float WV = 0.0;
float marks(vec2 xz) {   // carved tally groups: four strokes and a slash, in a grid of cells
  vec2 c = floor(xz / vec2(0.62, 0.5)), f = fract(xz / vec2(0.62, 0.5)) * vec2(0.62, 0.5) - vec2(0.31, 0.25);
  float n = floor(1.0 + 4.0 * hash12(c));
  float d = 1e3;
  for (int i = 0; i < 4; i++) { if (float(i) >= n) break; float xi = -0.15 + 0.08 * float(i); d = min(d, segDist(f, vec2(xi, -0.12), vec2(xi + 0.01, 0.12))); }
  if (hash12(c + 3.0) > 0.45) d = min(d, segDist(f, vec2(-0.2, -0.1), vec2(0.14, 0.1)));
  return ss(0.012, 0.004, d) * step(length(xz), 6.6);
}
vec3 shade(vec2 p) {
  float tc = WS[3] - 0.05;
  vec3 ro, fw; float fov;
  if (L < tc) { fov = 0.95; ro = vec3(1.2 - 0.2 * L, 1.1, -5.6 + 0.35 * L); fw = aimAt(ro, vec3(0.0, 1.6, 0.0), fov, 230.0); RS = 0.06; WV = 0.0; }
  else { float lt = L - tc; fov = 0.95; ro = vec3(0.9, 7.2 - 0.25 * lt, -2.2); fw = aimAt(ro, vec3(0.0, 0.0, 0.6), fov, 160.0);
    RS = mix(0.06, 1.6, ease_(ss(0.0, 0.5, lt))); WV = 1.6 + 6.0 * ss(0.3, 1.2, lt); }
  if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
  vec3 rd = camRay(p, fw, 0.0, fov);
  vec3 sunC = vec3(1.0, 0.86, 0.62);
  vec3 col = vec3(0.0); float tEnd = 1e3;
  // floor
  float tF = rd.y < 0.0 ? -ro.y / rd.y : 1e9;
  // walls (inside a cylinder R = 7) and the dome above y = 5
  float b = dot(ro.xz, rd.xz), a = dot(rd.xz, rd.xz), cc = dot(ro.xz, ro.xz) - 49.0;
  float tW = (-b + sqrt(max(b * b - a * cc, 0.0))) / max(a, 1e-4);
  vec3 oc = ro - vec3(0.0, 5.0, 0.0); float bb = dot(oc, rd), c2 = dot(oc, oc) - 49.0; float tD = -bb + sqrt(max(bb * bb - c2, 0.0));
  if (tF < tW && tF < 1e8) {
    vec3 x = ro + rd * tF; float r = length(x.xz);
    float inS = ss(RS + 0.03, RS - 0.03, r), wave = ss(WV + 0.6, WV - 0.4, r) * step(0.01, WV);
    float m = marks(x.xz);
    float lit = inS * 1.3 + wave * 0.45 + 0.03;
    vec3 stone = vec3(0.16, 0.14, 0.12) * (0.8 + 0.35 * vn(x.xz * 6.0));
    col = stone * sunC * lit * (1.0 - 0.6 * m) + vec3(1.0, 0.72, 0.35) * m * (inS * 1.2 + wave * 1.0 + 0.012);
    tEnd = tF;
  } else {
    float tw = min(tW, 1e8); vec3 x = ro + rd * tw;
    if (x.y < 5.0) {
      // stone wall with pilasters, lit only by what comes off the floor
      float an = atan(x.z, x.x), pil = ss(0.04, 0.0, abs(fract(an / 6.2832 * 24.0) - 0.5) - 0.42);
      float bounce = 0.02 + 0.05 * ss(0.0, 7.0, WV) + 0.03 * ss(0.06, 1.6, RS);
      col = vec3(0.16, 0.14, 0.12) * (0.75 + 0.3 * vn(vec2(an * 20.0, x.y * 3.0)) + 0.4 * pil) * sunC * bounce * (1.2 - 0.15 * x.y);
      tEnd = tw;
    } else {
      vec3 y = ro + rd * tD; vec3 dn = normalize(y - vec3(0.0, 5.0, 0.0));
      float hole = ss(0.992, 0.996, dn.y) * ss(0.06, 0.5, RS);
      float ring = exp(-pow((dn.y - 0.99) * 300.0, 2.0)) * 0.2;
      col = vec3(0.14, 0.12, 0.1) * (0.004 + 0.03 * ss(0.0, 7.0, WV)) + vec3(1.0, 0.9, 0.7) * (hole * 3.0 + ring * ss(0.06, 1.6, RS));
      tEnd = tD;
    }
  }
  // the shaft: chord through the vertical cylinder of light, between the floor and the dome
  float aa = dot(rd.xz, rd.xz), bq = dot(ro.xz, rd.xz), cq = dot(ro.xz, ro.xz) - RS * RS, dq = bq * bq - aa * cq;
  if (dq > 0.0 && aa > 1e-5) {
    float t0 = max((-bq - sqrt(dq)) / aa, 0.0), t1 = min((-bq + sqrt(dq)) / aa, tEnd);
    if (t1 > t0) {
      float len = t1 - t0; vec3 m = ro + rd * (0.5 * (t0 + t1));
      float dust = 0.7 + 0.6 * vn(m.xz * 4.0 + vec2(0.0, m.y * 2.0 + T * 0.3));
      col += sunC * len * 0.05 * dust * ss(-0.2, 1.0, m.y) * (0.6 + 0.4 * pow(max(-rd.y, 0.0), 0.5));
    }
  }
  // motes in the shaft
  for (int k = 0; k < 50; k++) { float fk = float(k); vec3 hh = hash33(vec3(fk, 2.0, 9.0));
    float rr = sqrt(hh.x) * RS, an = hh.y * 6.2832 + T * 0.05; vec3 c = vec3(cos(an) * rr, 0.3 + 6.0 * fract(hh.z - T * 0.02), sin(an) * rr);
    float dc; vec2 sc = projP(c, ro, fw, fov, dc); if (dc < 0.2) continue;
    float r = 0.006 / dc / tan(fov * 0.5) * 960.0 + 0.8;
    col += sunC * 0.6 * exp(-dot(p - sc, p - sc) / (r * r)); }
  col += cutPop(L, tc);
  return band(stGrade(col), p);
}` };

// 8 — وإنه لحب الخير لشديد: «أي وإنه لحب الخير وهو المال لشديد». Gold coins lie on the black floor. Shot A, macro: they
// begin to tremble. Cut on «الخير»: a great horseshoe magnet comes down into frame and the coins tilt up toward it.
// Cut on «لشديد»: the pull wins — the coins fly up and clamp onto its poles, stacking, ringing.
P.s8 = { note: 'studio ad: gold coins on the black floor begin to tremble; cut on الخير, a great horseshoe magnet descends and the coins tilt up toward it; cut on لشديد, the coins fly up and clamp onto its poles', cut: [[2, -0.05], [3, -0.05]], glsl: ST + LIT + /* glsl */ `
const int NC = 18;
float YM = 3.0; float T2 = 0.0; float T3 = 0.0;
vec3 coinRest(int k) { vec3 h = hash33(vec3(float(k), 3.0, 1.0)); return vec3((h.x - 0.5) * 1.3, 0.006, (h.y - 0.5) * 0.8 + 0.05); }
vec3 pole(int k) { return vec3(k % 2 == 0 ? -0.13 : 0.13, YM - 0.3, 0.0); }
// coin k: centre and normal
void coinK(int k, out vec3 c, out vec3 n) {
  vec3 r = coinRest(k), h = hash33(vec3(float(k), 7.0, 2.0));
  vec3 tg = pole(k) + vec3((h.x - 0.5) * 0.06, -0.03 - 0.016 * float(k / 2), (h.y - 0.5) * 0.06);
  float tk = T3 + 0.035 * float(k), s = ease_(ss(tk, tk + 0.32, L));
  vec3 toM = normalize(vec3(0.0, YM, 0.0) - r);
  float trem = (1.0 - s) * (0.04 + 0.1 * ss(T2, T3, L)) * sin(L * 55.0 + h.z * 30.0) * ss(0.2, 0.8, L);
  float tilt = ss(T2, T3 + 0.1, L) * 0.6 * (1.0 - s);
  c = mix(r + vec3(0.0, 0.035 * tilt, 0.0), tg, s) + vec3(0.0, 0.25, 0.0) * sin(3.14159 * s) * (1.0 - s);
  vec3 n0 = normalize(vec3(0.0, 1.0, 0.0) + toM * tilt + vec3(trem, 0.0, trem * 0.6));
  n = normalize(mix(n0, normalize(vec3(h.x - 0.5, 0.2, -1.0)), s));
}
float sdCoin(vec3 x, vec3 c, vec3 n) {
  vec3 q = x - c; float y = dot(q, n); float r = length(q - n * y);
  vec2 d = vec2(r - 0.07, abs(y) - 0.0055); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - 0.0015;
}
float sdMag(vec3 x) {
  vec3 q = x - vec3(0.0, YM, 0.0);
  float d2 = q.y > 0.0 ? abs(length(q.xy) - 0.13) - 0.05 : max(abs(abs(q.x) - 0.13) - 0.05, -q.y - 0.3);
  return max(d2, abs(q.z) - 0.05) - 0.006;
}
vec3 mapM(vec3 x) {
  vec3 res = vec3(sdMag(x), 1.0, 0.0);
  for (int k = 0; k < NC; k++) { vec3 c, n; coinK(k, c, n); if (length(x - c) > res.x + 0.08) continue; float d = sdCoin(x, c, n); if (d < res.x) res = vec3(d, 2.0, float(k)); }
  return res;
}
vec3 nrmM(vec3 x) { vec2 e = vec2(0.0006, 0.0); return normalize(vec3(mapM(x + e.xyy).x - mapM(x - e.xyy).x, mapM(x + e.yxy).x - mapM(x - e.yxy).x, mapM(x + e.yyx).x - mapM(x - e.yyx).x)); }
vec3 shade(vec2 p) {
  T2 = WS[2] - 0.05; T3 = WS[3] - 0.05;
  studio(vec3(-0.4, 0.85, -0.5), vec3(1.0, 0.88, 0.7) * 2.0, vec3(0.2, 0.4, 1.0), vec3(0.2, 0.15, 0.1));
  POOL = vec2(0.0, 0.05); POOLR = 1.1; POOLC = vec3(1.0, 0.85, 0.6) * 0.2;
  NH = 0;
  YM = mix(3.2, 0.95, ease_(ss(T2, T3, L)));
  vec3 ro, fw; float fov;
  if (L < T2) { fov = 0.5; ro = vec3(0.45 - 0.05 * L, 0.16, -0.95 + 0.04 * L); fw = aimAt(ro, vec3(0.0, 0.02, 0.05), fov, 120.0); }
  else if (L < T3) { float lt = L - T2; fov = 0.62; ro = vec3(0.2, 0.6, -2.4 + 0.1 * lt); fw = aimAt(ro, vec3(0.0, 0.55, 0.0), fov, 200.0); }
  else { float lt = L - T3; fov = 0.6; ro = vec3(1.2 - 0.15 * lt, 0.6, -2.3 + 0.12 * lt); fw = aimAt(ro, vec3(0.0, 0.62, 0.0), fov, 90.0); }
  if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
  vec3 rd = camRay(p, fw, 0.0, fov);
  vec3 col = world(ro, rd, p);
  float t = 0.05; vec3 h = vec3(1.0);
  for (int i = 0; i < 120; i++) { h = mapM(ro + rd * t); if (h.x < 0.0003 || t > 7.0) break; t += h.x * 0.9; }
  if (h.x < 0.0003) {
    vec3 x = ro + rd * t, n = nrmM(x);
    if (h.y < 1.5) {
      float tip = ss(-0.22, -0.26, x.y - YM);
      col = litSurf(x, n, rd, mix(vec3(0.55, 0.05, 0.035), vec3(0.75, 0.75, 0.78), tip), tip, mix(0.45, 0.2, tip), 1.0);
    } else {
      vec3 c, cn; coinK(int(h.z), c, cn);
      float rr = length((x - c) - cn * dot(x - c, cn)) / 0.07;
      float emb = 0.75 + 0.25 * ss(0.78, 0.84, rr) * ss(0.95, 0.88, rr) + 0.15 * vn(vec2(rr * 30.0, h.z));
      col = litSurf(x, n, rd, vec3(1.0, 0.74, 0.32) * emb, 1.0, 0.22, 1.0);
      col += vec3(1.0, 0.8, 0.45) * 0.08;
    }
  }
  col += cutPop(L, T2) + cutPop(L, T3);
  return band(stGrade(col), p);
}` };

// 9 — أفلا يعلم إذا بعثر ما في القبور: «أي أخرج ما فيها من الأموات». A cutaway: a block of earth in a glass case, like a
// museum section, standing in the black studio; on top, low grave mounds with plain upright stones; in the section,
// the layers of soil and the dark hollows of the graves. Cut on «بعثر»: close on the section as the earth heaves, the
// layers break and churn upward, soil bursting out over the top. Cut on «القبور»: wide, the case thrown open from
// within, the hollows emptied and lit, earth hanging in the air above it.
P.s9 = { note: 'studio ad: a museum cutaway — a block of earth in a glass case, grave mounds and plain stones on top, soil layers and the dark hollows of the graves in section; cut on بعثر close on the section heaving, layers churning upward, soil bursting out; cut on القبور wide, the hollows emptied and lit, earth hanging in the air', cut: [[3, -0.05], [6, -0.05]], glsl: ST + LIT + /* glsl */ `
const vec3 BX = vec3(1.2, 0.0, 0.7);   // half size in x, z; the case runs from y 0 to 1.25
float ER = 0.0;
vec2 gpos(int i) { return vec2(-0.75 + 0.5 * float(i), 0.12 * sin(float(i) * 2.1)); }
float topH(vec2 xz) {
  float h = 0.95 + 0.015 * vn(xz * 9.0);
  for (int i = 0; i < 4; i++) { vec2 q = xz - gpos(i); h += 0.06 * exp(-(q.x * q.x / 0.02 + q.y * q.y / 0.09)); }
  h += ER * (0.12 + 0.18 * vfbm(xz * 3.0 + vec2(0.0, L * 0.8), 3));
  return h;
}
vec3 strata(vec3 x) {
  float y = x.y + 0.03 * vn(x.xz * 6.0) + ER * 0.08 * sin(x.x * 7.0 + L * 3.0) * ss(0.2, 0.9, x.y);
  vec3 c = mix(vec3(0.24, 0.17, 0.11), vec3(0.4, 0.29, 0.18), ss(0.6, 0.9, y));
  c = mix(c, vec3(0.16, 0.12, 0.09), ss(0.28, 0.32, y) * ss(0.5, 0.46, y));
  c = mix(c, vec3(0.5, 0.42, 0.32), ss(0.12, 0.1, y) * 0.7);
  c *= 0.8 + 0.35 * vn(x.xz * 40.0 + x.y * 30.0);
  // stones in the deep layer
  c *= 1.0 - 0.4 * ss(0.62, 0.7, vn(vec2(x.x + x.z, y) * 14.0)) * ss(0.5, 0.2, y);
  return c;
}
// the hollow of grave i in the section, a dark rounded niche below its mound; open = emptied and lit
float niche(vec3 x, int i) { vec2 g = gpos(i); vec2 q = vec2(x.x - g.x, x.y - 0.5); return length(max(abs(q) - vec2(0.13, 0.05), 0.0)) - 0.05; }
float sdBoxS(vec3 q, vec3 b) { vec3 d = abs(q) - b; return length(max(d, 0.0)) + min(max(d.x, max(d.y, d.z)), 0.0); }
vec2 boxHit(vec3 ro, vec3 rd, vec3 bmin, vec3 bmax) {
  vec3 i0 = (bmin - ro) / rd, i1 = (bmax - ro) / rd; vec3 lo = min(i0, i1), hi = max(i0, i1);
  return vec2(max(max(lo.x, lo.y), lo.z), min(min(hi.x, hi.y), hi.z));
}
vec3 shade(vec2 p) {
  float tc = WS[3] - 0.05, t2 = WS[6] - 0.05;
  studio(vec3(-0.6, 0.8, -0.35), vec3(1.0, 0.86, 0.66) * 2.0, vec3(0.2, 0.3, 1.0), vec3(0.18, 0.12, 0.07));
  POOL = vec2(0.0); POOLR = 2.0; POOLC = vec3(1.0, 0.85, 0.6) * 0.15;
  NH = 0;
  ER = ss(tc + 0.05, tc + 0.9, L);
  vec3 ro, fw; float fov;
  if (L < tc) { float an = -0.55 + 0.06 * L; fov = 0.55; ro = vec3(sin(an) * 6.0, 2.1, -cos(an) * 6.0); fw = aimAt(ro, vec3(0.0, 0.62, 0.0), fov, 250.0); }
  else if (L < t2) { float lt = L - tc; fov = 0.6; ro = vec3(-0.25 + 0.05 * lt, 0.75, -2.6); fw = aimAt(ro, vec3(-0.25, 0.7, -0.7), fov, 240.0); }
  else { float lt = L - t2; fov = 0.6; ro = vec3(1.6, 2.3 + 0.1 * lt, -3.6); fw = aimAt(ro, vec3(0.0, 0.9, 0.0), fov, 220.0); }
  if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
  vec3 rd = camRay(p, fw, 0.0, fov);
  vec3 col = world(ro, rd, p);
  vec3 gold = vec3(1.0, 0.75, 0.4);
  vec2 bh = boxHit(ro, rd, vec3(-BX.x, 0.0, -BX.z), vec3(BX.x, 1.25, BX.z));
  float tHit = 1e9;
  if (bh.x < bh.y && bh.y > 0.0) {
    float t = max(bh.x, 0.0); vec3 x = ro + rd * t;
    if (x.y < topH(x.xz) - 0.001) {
      // the cut face of the section, behind the glass
      vec3 n = abs(x.x) > BX.x - 0.002 ? vec3(sign(x.x), 0.0, 0.0) : abs(x.z) > BX.z - 0.002 ? vec3(0.0, 0.0, sign(x.z)) : vec3(0.0, -1.0, 0.0);
      vec3 alb = strata(x);
      col = alb * (SUNC * max(dot(n, SUNL), 0.0) * 0.6 + SKYC * 4.0 + 0.04);
      for (int i = 0; i < 4; i++) { float d = niche(x, i);
        float inN = ss(0.004, -0.004, d);
        col = mix(col, vec3(0.012, 0.01, 0.009), inN * (1.0 - ER));
        col += gold * (inN * 1.6 + exp(-max(d, 0.0) / 0.05) * 0.4) * ER * ss(0.6, 0.6, 0.0) * ss(tc, t2 + 0.3, L); }
      tHit = t;
    } else {
      // march down to the soil surface inside the case
      for (int i = 0; i < 70; i++) { x = ro + rd * t; float dh = x.y - topH(x.xz); if (dh < 0.002 || t > bh.y) break; t += max(dh * 0.5, 0.004); }
      if (t < bh.y) {
        vec2 e = vec2(0.01, 0.0);
        vec3 n = normalize(vec3(topH(x.xz - e.xy) - topH(x.xz + e.xy), 2.0 * e.x, topH(x.xz - e.yx) - topH(x.xz + e.yx)));
        col = litSurf(x, n, rd, vec3(0.42, 0.31, 0.2) * (0.8 + 0.3 * vn(x.xz * 50.0)), 0.0, 0.9, 1.0);
        tHit = t;
      }
    }
    // the upright stones at the head of each grave (they tilt as the earth heaves)
    float ts = 0.05;
    for (int j = 0; j < 80; j++) { vec3 y = ro + rd * ts; float d = 1e3;
      for (int i = 0; i < 4; i++) { vec2 g = gpos(i); vec3 q = y - vec3(g.x, 1.0, g.y + 0.2); q.yz = rot2(ER * (0.5 + 0.4 * hash11(float(i)))) * q.yz; d = min(d, sdBoxS(q - vec3(0.0, 0.1, 0.0), vec3(0.07, 0.12, 0.02)) - 0.006); }
      if (d < 0.0005) { if (ts < tHit) { vec2 e = vec2(0.001, 0.0); col = litSurf(y, vec3(0.0, 0.3, -1.0), rd, vec3(0.5, 0.48, 0.44), 0.0, 0.7, 1.0); tHit = ts; } break; }
      ts += d; if (ts > min(tHit, 9.0)) break; }
    // glass: a faint reflection and bright edges
    vec3 xe = ro + rd * max(bh.x, 0.0);
    vec3 ad = abs(xe) - vec3(BX.x, 0.0, BX.z);
    float edge = 0.0;
    edge += ss(0.012, 0.0, abs(abs(xe.x) - BX.x)) * ss(0.012, 0.0, abs(abs(xe.z) - BX.z));
    edge += ss(0.01, 0.0, abs(xe.y - 1.25)) * (ss(0.012, 0.0, abs(abs(xe.x) - BX.x)) + ss(0.012, 0.0, abs(abs(xe.z) - BX.z)));
    col += vec3(1.0, 0.9, 0.75) * edge * 0.8 + studioBG(reflect(rd, vec3(0.0, 0.0, -1.0))) * 0.6 + vec3(0.02, 0.022, 0.026);
  }
  // earth thrown up out of the graves, and the light that rises from the emptied hollows
  if (L > tc) {
    float lt = L - tc;
    for (int i = 0; i < 4; i++) { vec2 g = gpos(i); vec3 c = vec3(g.x, 1.0, g.y);
      col += burst(p, c, lt * 0.55 - 0.05 * float(i), 11.0 + float(i), ro, fw, fov, vec3(0.0, 1.6, 0.0), 1.9, 0.0) * 1.3;
      col += burst(p, c, lt * 0.55 - 0.3 - 0.05 * float(i), 29.0 + float(i), ro, fw, fov, vec3(0.0, 1.9, 0.0), 2.2, 0.0) * 1.3;
      float dc; vec2 sc = projP(c + vec3(0.0, 0.5, 0.0), ro, fw, fov, dc);
      vec2 dv = p - sc; float w = 0.1 / dc / tan(fov * 0.5) * 960.0;
      col += gold * 0.5 * ss(tc + 0.4, t2 + 0.6, L) * exp(-dv.x * dv.x / (w * w)) * ss(-600.0, 0.0, dv.y) * ss(500.0, 0.0, dv.y); }
  }
  col += cutPop(L, tc) + cutPop(L, t2);
  return band(stGrade(col), p);
}` };

// 9 (repeat) — the same verse, a new image: a floor of square earth tiles, like a split-flap board. Shot A: low and
// grazing, the tiles tremble. Cut on «بعثر»: from above, a wave of flips runs out from the centre — every tile turns
// over, and the hollow beneath it is bared and lit. Cut on «القبور»: low and wide, the whole floor turned over, light
// rising out of every cell.
P.s10 = { note: 'studio ad (repeat of v9): a floor of square earth tiles like a split-flap board; low, they tremble; cut on بعثر, from above, a wave of flips runs out from the centre, each tile turning over and the hollow beneath bared and lit; cut on القبور, low wide, all turned, light rising from every cell', cut: [[3, -0.05], [6, -0.05]], glsl: ST + LIT + /* glsl */ `
float TF = 1e3;
float flipA(vec2 c) {   // the flip angle of the tile in cell c (0 .. pi), a wave out from the centre from TF
  float r = length(c), t0 = TF + r * 0.09 + 0.05 * hash12(c);
  return 1.5 * ease_(ss(t0, t0 + 0.35, L));
}
float sdBoxF(vec3 q, vec3 b) { vec3 d = abs(q) - b; return length(max(d, 0.0)) + min(max(d.x, max(d.y, d.z)), 0.0); }
vec3 mapF(vec3 x) {   // (distance, material, side) inside the tile grid, tiles of half size .46 in cells of 1
  vec2 c = floor(x.xz + 0.5); vec3 q = vec3(x.x - c.x, x.y, x.z - c.y);
  if (abs(c.x) > 9.0 || abs(c.y) > 9.0) return vec3(1e3, 0.0, 0.0);
  float a = flipA(c), tr = (L < TF ? 0.03 * ss(0.3, TF, L) * sin(L * 40.0 + hash12(c) * 20.0) : 0.0);
  vec3 qr = q - vec3(0.46, 0.045, 0.0); qr.xy = rot2(-(a + tr)) * qr.xy; qr.x += 0.46;
  float d = sdBoxF(qr, vec3(0.46, 0.045, 0.46)) - 0.006;
  float pit = -(sdBoxF(q - vec3(0.0, -0.25, 0.0), vec3(0.42, 0.35, 0.42)));   // the hollow under each tile
  float fl = max(x.y + 0.0, pit);
  vec3 r = vec3(d, 1.0, qr.y > 0.0 ? 1.0 : -1.0);
  if (fl < r.x) r = vec3(fl, 2.0, 0.0);
  return r;
}
vec3 nrmF(vec3 x) { vec2 e = vec2(0.001, 0.0); return normalize(vec3(mapF(x + e.xyy).x - mapF(x - e.xyy).x, mapF(x + e.yxy).x - mapF(x - e.yxy).x, mapF(x + e.yyx).x - mapF(x - e.yyx).x)); }
vec3 shade(vec2 p) {
  float tc = WS[3] - 0.05, t2 = WS[6] - 0.05;
  TF = tc + 0.15;
  studio(vec3(-0.5, 0.55, 0.6), vec3(1.0, 0.86, 0.66) * 1.8, vec3(0.0, 0.2, 1.0), vec3(0.14, 0.1, 0.06));
  NH = 0;
  vec3 ro, fw; float fov;
  if (L < tc) { fov = 0.55; ro = vec3(-0.2 + 0.25 * L, 0.55, -6.5); fw = aimAt(ro, vec3(0.3, 0.0, 0.0), fov, 220.0); }
  else if (L < t2) { float lt = L - tc; fov = 0.9; ro = vec3(0.3, 9.5 - 0.4 * lt, -3.2); fw = aimAt(ro, vec3(0.0, 0.0, 0.0), fov, 230.0); }
  else { float lt = L - t2; fov = 0.62; ro = vec3(3.0 - 0.2 * lt, 4.2, -6.4); fw = aimAt(ro, vec3(0.0, -0.2, 0.5), fov, 230.0); }
  if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
  vec3 rd = camRay(p, fw, 0.0, fov);
  vec3 col = studioBG(rd);
  float t = 0.05; vec3 h = vec3(1.0);
  for (int i = 0; i < 240; i++) { vec3 x = ro + rd * t; h = mapF(x); if (h.x < 0.0006 || t > 30.0) break;
    vec2 c = floor(x.xz + 0.5), bd = (c + 0.5 * sign(rd.xz) - x.xz) / (sign(rd.xz) * max(abs(rd.xz), vec2(1e-5)) + vec2(rd.x == 0.0 ? 1e-5 : 0.0, rd.z == 0.0 ? 1e-5 : 0.0));
    t += min(h.x * 0.9, max(min(bd.x, bd.y), 0.0) + 0.003); }
  vec3 gold = vec3(1.0, 0.74, 0.38);
  if (h.x < 0.0006) {
    vec3 x = ro + rd * t, n = nrmF(x); vec2 c = floor(x.xz + 0.5);
    float a = flipA(c), open = ss(0.2, 1.4, a);
    if (h.y < 1.5) {
      // the top is dark earth; the underside, now turned up, is a pale stone face, lit from the hollow
      vec3 earth = vec3(0.22, 0.16, 0.11) * (0.75 + 0.4 * vfbm(x.xz * 12.0, 3));
      vec3 under = vec3(0.3, 0.27, 0.23) * (0.85 + 0.2 * vn(x.xz * 30.0));
      vec3 alb = h.z > 0.0 ? earth : under;
      col = litSurf(x, n, rd, alb, 0.0, 0.85, 1.0);
      col += gold * 0.15 * open * ss(0.0, 0.5, -h.z);
    } else {
      // the hollow beneath: dark, filling with gold light once the tile has turned
      float depth = clamp(-x.y / 0.6, 0.0, 1.0);
      col = vec3(0.01, 0.009, 0.008) + vec3(1.0, 0.6, 0.24) * open * (0.15 + 1.0 * depth) * step(x.y, -0.002);
    }
    col = mix(col, FOGC, 1.0 - exp(-t * 0.03));
  }
  // dust lifted by the flips, motes over the opened cells
  if (L > TF) for (int k = 0; k < 70; k++) { float fk = float(k); vec3 hh = hash33(vec3(fk, 4.0, 8.0));
    vec2 cc = floor((hh.xy - 0.5) * 12.0 + 0.5); float a = flipA(cc); if (a < 1.0) continue;
    vec3 c = vec3(cc.x + (hh.z - 0.5) * 0.8, 0.1 + 1.2 * fract(hh.x * 7.0 + (L - TF) * 0.25), cc.y + (hh.y - 0.5) * 0.8);
    float dc; vec2 sc = projP(c, ro, fw, fov, dc); if (dc < 0.2) continue;
    float r = 0.012 / dc / tan(fov * 0.5) * 960.0 + 0.8;
    col += gold * 0.7 * exp(-dot(p - sc, p - sc) / (r * r)); }
  col += cutPop(L, tc) + cutPop(L, t2);
  return band(stGrade(col), p);
}` };

// 10 — وحصل ما في الصدور: «يعني أبرز وأظهر ما كانوا يسرون في نفوسهم». A product reveal: a sealed black lacquered box
// on the studio floor, a thread of light escaping at its seams. Cut on «الصدور»: its four walls fall open and the lid
// lifts away, and what was inside — a sphere of light — stands bared.
P.s11 = { note: 'studio ad: a sealed black lacquered box, light leaking at its seams; cut on الصدور, its walls fall open and the lid lifts away, a sphere of light inside stands bared', cut: [[3, -0.05]], glsl: ST + LIT + /* glsl */ `
float OPN = 0.0; float LID = 0.0;
float sdB(vec3 q, vec3 b) { vec3 d = abs(q) - b; return length(max(d, 0.0)) + min(max(d.x, max(d.y, d.z)), 0.0); }
vec2 mapX(vec3 x) {
  float d = 1e3;
  for (int i = 0; i < 4; i++) {
    vec3 q = x; q.xz = rot2(1.5708 * float(i)) * q.xz;          // this wall faces -z in q
    q -= vec3(0.0, 0.0, -0.3); q.yz = rot2(-OPN) * q.yz;          // hinged at its bottom outer edge
    d = min(d, sdB(q - vec3(0.0, 0.3, 0.012), vec3(0.3, 0.3, 0.012)) - 0.004);
  }
  vec3 ql = x - vec3(0.0, 0.612 + 1.6 * LID * LID, 0.0); ql.xy = rot2(0.8 * LID) * ql.xy;
  d = min(d, sdB(ql, vec3(0.31, 0.012, 0.31)) - 0.004);
  float core = length(x - vec3(0.0, 0.3, 0.0)) - 0.17;
  return core < d ? vec2(core, 2.0) : vec2(d, 1.0);
}
vec3 nrmX(vec3 x) { vec2 e = vec2(0.0008, 0.0); return normalize(vec3(mapX(x + e.xyy).x - mapX(x - e.xyy).x, mapX(x + e.yxy).x - mapX(x - e.yxy).x, mapX(x + e.yyx).x - mapX(x - e.yyx).x)); }
vec3 shade(vec2 p) {
  float tc = WS[3] - 0.05;
  studio(vec3(-0.5, 0.7, -0.5), vec3(1.0, 0.88, 0.7) * 1.6, vec3(0.0, 0.3, 1.0), vec3(0.16, 0.11, 0.06));
  NH = 0;
  OPN = 1.45 * ease_(ss(tc + 0.05, tc + 0.6, L)); LID = ss(tc, tc + 0.7, L);
  float rel = ss(tc + 0.1, tc + 0.8, L);
  POOL = vec2(0.0); POOLR = mix(0.5, 1.8, rel); POOLC = vec3(1.0, 0.75, 0.4) * mix(0.05, 1.2, rel);
  vec3 ro, fw; float fov;
  if (L < tc) { fov = 0.55; ro = vec3(2.0 - 0.1 * L, 1.3, -3.6 + 0.25 * L); fw = aimAt(ro, vec3(0.0, 0.3, 0.0), fov, 250.0); }
  else { float lt = L - tc; fov = 0.6; ro = vec3(-1.8 + 0.1 * lt, 1.6 + 0.1 * lt, -3.2); fw = aimAt(ro, vec3(0.0, 0.25, 0.0), fov, 250.0); }
  if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
  vec3 rd = camRay(p, fw, 0.0, fov);
  vec3 col = world(ro, rd, p);
  vec3 gold = vec3(1.0, 0.72, 0.36);
  float t = 0.05; vec2 h = vec2(1.0);
  for (int i = 0; i < 110; i++) { h = mapX(ro + rd * t); if (h.x < 0.0004 || t > 8.0) break; t += h.x * 0.9; }
  if (h.x < 0.0004) {
    vec3 x = ro + rd * t, n = nrmX(x);
    if (h.y > 1.5) col = gold * (1.3 + 0.9 * pow(max(dot(n, -rd), 0.0), 2.0));
    else {
      col = litSurf(x, n, rd, vec3(0.02), 0.0, 0.08, 1.0);
      // the seams: light escaping along the edges while it is shut; inner faces lit once open
      vec3 a = abs(x - vec3(0.0, 0.3, 0.0));
      float seam = ss(0.012, 0.0, abs(max(a.x, a.z) - 0.3)) * ss(0.012, 0.0, abs(min(a.x, a.z) - 0.3)) + ss(0.008, 0.0, abs(x.y - 0.6)) * step(max(a.x, a.z), 0.31);
      col += gold * 1.4 * seam * (1.0 - rel) * (0.7 + 0.3 * sin(L * 6.0));
      col += gold * 0.5 * rel * max(dot(n, normalize(vec3(0.0, 0.3, 0.0) - x)), 0.0) / (1.0 + 8.0 * dot(x - vec3(0.0, 0.3, 0.0), x - vec3(0.0, 0.3, 0.0)));
    }
  }
  // the glow of the bared core in the air
  float dc; vec2 sc = projP(vec3(0.0, 0.3, 0.0), ro, fw, fov, dc);
  float R = 0.17 / dc / tan(fov * 0.5) * 960.0;
  col += gold * rel * 0.5 * exp(-max(length(p - sc) - R, 0.0) / (R * 1.2));
  col += cutPop(L, tc);
  return band(stGrade(col), p);
}` };

// 10 (repeat) — the same words, a new image: a sphere of black glass, opaque, on the floor. A blade of light sweeps
// through it like a scanner and in that thin slice alone a hidden gold lattice shows inside. Cut on «الصدور»: the
// whole sphere clears and everything within it stands lit, nothing concealed.
P.s12 = { note: 'studio ad (repeat of v10): an opaque black glass sphere; a blade of light sweeps through it like a scanner, showing a hidden gold lattice only in its slice; cut on الصدور the whole sphere clears and all within stands lit', cut: [[3, -0.05]], glsl: ST + LIT + /* glsl */ `
float XS = 0.0; float REV = 0.0;
const vec3 SC = vec3(0.0, 0.42, 0.0);
float gyr(vec3 q) { q *= 14.0; return abs(dot(sin(q), cos(q.zxy))) / 14.0 - 0.012; }
float inner(vec3 x) { vec3 q = x - SC; return max(gyr(q), length(q) - 0.33); }
vec3 shade(vec2 p) {
  float tc = WS[3] - 0.05;
  studio(vec3(0.6, 0.7, -0.3), vec3(1.0, 0.9, 0.75) * 1.5, vec3(0.0, 0.3, 1.0), vec3(0.14, 0.1, 0.06));
  NH = 0;
  REV = ss(tc + 0.05, tc + 0.8, L);
  XS = -0.55 + 1.1 * fract(L / 1.15);
  vec3 ro, fw; float fov;
  if (L < tc) { fov = 0.5; ro = vec3(0.6, 1.0, -4.0 + 0.15 * L); fw = aimAt(ro, SC, fov, 250.0); }
  else { float lt = L - tc; float an = 0.5 + 0.15 * lt; fov = 0.5; ro = SC + vec3(sin(an) * 5.8, 0.9, -cos(an) * 5.8); fw = aimAt(ro, SC, fov, 320.0); }
  if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
  vec3 rd = camRay(p, fw, 0.0, fov);
  vec3 col = world(ro, rd, p);
  vec3 gold = vec3(1.0, 0.72, 0.36);
  vec3 oc = ro - SC; float b = dot(oc, rd), c = dot(oc, oc) - 0.16, dsc = b * b - c;
  if (dsc > 0.0) {
    float t0 = -b - sqrt(dsc), t1 = -b + sqrt(dsc);
    vec3 x = ro + rd * t0, n = normalize(x - SC);
    float fr = 0.04 + 0.96 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
    vec3 surf = vec3(0.004) + studioBG(reflect(rd, n)) * 3.0 * fr + SUNC * 0.8 * pow(max(dot(reflect(rd, n), SUNL), 0.0), 120.0);
    // march the lattice inside
    float t = t0; vec3 acc = vec3(0.0); bool hit = false;
    for (int i = 0; i < 90; i++) { vec3 y = ro + rd * t; float d = inner(y); if (d < 0.0006) { hit = true; break; } t += max(d * 0.8, 0.002); if (t > t1) break; }
    vec3 y = ro + rd * t;
    float slab = ss(0.035, 0.0, abs(y.x - XS)) * (1.0 - step(tc, L));
    float show = max(slab, REV);
    if (hit) { vec2 e = vec2(0.0015, 0.0);
      vec3 gn = normalize(vec3(inner(y + e.xyy) - inner(y - e.xyy), inner(y + e.yxy) - inner(y - e.yxy), inner(y + e.yyx) - inner(y - e.yyx)));
      acc = gold * (0.2 + 0.9 * max(dot(gn, -rd), 0.0)) * (0.6 + 0.6 * ss(0.33, 0.0, length(y - SC))); }
    col = mix(surf, surf * (1.0 - REV * 0.8) + acc, show);
    // the blade of light on the glass
    float line = ss(0.006, 0.0, abs(x.x - XS)) * (1.0 - REV);
    col += vec3(1.0, 0.92, 0.8) * 3.0 * line + vec3(1.0, 0.92, 0.8) * 0.6 * ss(0.03, 0.0, abs(x.x - XS)) * (1.0 - REV);
  }
  // the scanner blade in the air (a thin bright plane at XS) while sweeping
  if (L < tc) { float tp = (XS - ro.x) / rd.x; if (tp > 0.0) { vec3 z = ro + rd * tp; float inB = ss(0.9, 0.6, abs(z.y - 0.42)) * ss(0.9, 0.5, abs(z.z)); col += vec3(1.0, 0.9, 0.75) * 0.05 * inB; } }
  col += cutPop(L, tc);
  return band(stGrade(col), p);
}` };

// 11 — إن ربهم بهم يومئذ لخبير: «أي لعالم بجميع ما كانوا يصنعون ويعملون ومجازيهم عليه أوفر الجزاء ولا يظلم مثقال ذرة».
// A precision balance in a glass case, the instrument of a laboratory. Shot A: macro on its pointer and engraved
// scale, perfectly at rest. Cut on «بهم»: one grain of gold falls in slow motion onto the right pan. Cut on «لخبير»:
// wide on the whole instrument in its case — the pointer has moved, exactly, by the weight of that one grain.
P.s13 = { note: 'studio ad: a laboratory precision balance in a glass case; macro on the pointer at rest on its engraved scale; cut on بهم, a single grain of gold falls onto the right pan; cut on لخبير, wide on the instrument, the pointer moved exactly by that one grain', cut: [[2, -0.05], [4, -0.05]], glsl: ST + LIT + /* glsl */ `
float TLT = 0.0; float TG = 0.0;
float sdB(vec3 q, vec3 b) { vec3 d = abs(q) - b; return length(max(d, 0.0)) + min(max(d.x, max(d.y, d.z)), 0.0); }
float sdCyl(vec3 q, float r, float h) { vec2 d = vec2(length(q.xz) - r, abs(q.y) - h); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)); }
vec3 pan(int s) { float sx = s == 0 ? -0.32 : 0.32; return vec3(sx * cos(TLT), 0.78 + sx * sin(TLT) - 0.42, 0.0); }
vec2 mapB(vec3 x) {
  float d = sdB(x - vec3(0.0, 0.04, 0.0), vec3(0.5, 0.04, 0.22)) - 0.01;             // base
  d = min(d, sdCyl(x - vec3(0.0, 0.42, 0.0), 0.018, 0.36));                            // pillar
  vec3 qb = x - vec3(0.0, 0.78, 0.0); qb.xy = rot2(-TLT) * qb.xy;
  d = min(d, sdB(qb, vec3(0.34, 0.008, 0.008)) - 0.002);                               // beam
  vec3 qn = qb - vec3(0.0, -0.17, -0.03); d = min(d, sdB(qn, vec3(0.003, 0.17, 0.002)));   // pointer
  float m = 1.0;
  for (int s = 0; s < 2; s++) { vec3 c = pan(s);
    float hang = min(sdCyl(x - (c + vec3(0.0, 0.21, 0.0)), 0.003, 0.21), 1e3);
    float pn = sdCyl(x - c, 0.11, 0.004) - 0.002;
    d = min(d, min(hang, pn)); }
  float sc = sdB(x - vec3(0.0, 0.5, -0.04), vec3(0.09, 0.03, 0.003));                  // the scale plate
  if (sc < d) { d = sc; m = 3.0; }
  return vec2(d, m);
}
vec3 nrmB(vec3 x) { vec2 e = vec2(0.0006, 0.0); return normalize(vec3(mapB(x + e.xyy).x - mapB(x - e.xyy).x, mapB(x + e.yxy).x - mapB(x - e.yxy).x, mapB(x + e.yyx).x - mapB(x - e.yyx).x)); }
vec3 shade(vec2 p) {
  float t1 = WS[2] - 0.05, t2 = WS[4] - 0.05;
  studio(vec3(-0.4, 0.8, -0.45), vec3(1.0, 0.9, 0.75) * 1.7, vec3(0.0, 0.3, 1.0), vec3(0.15, 0.11, 0.07));
  POOL = vec2(0.0); POOLR = 0.9; POOLC = vec3(1.0, 0.85, 0.6) * 0.12;
  NH = 0;
  TG = t1 + 0.9;                                  // the grain lands
  TLT = -0.035 * ease_(ss(TG, TG + 0.6, L)) * (1.0 + 0.15 * exp(-(L - TG) * 3.0) * sin((L - TG) * 14.0) * step(TG, L));
  vec3 ro, fw; float fov;
  if (L < t1) { fov = 0.45; ro = vec3(0.1, 0.62, -1.25 + 0.04 * L); fw = aimAt(ro, vec3(0.0, 0.52, -0.04), fov, 330.0); }
  else if (L < t2) { float lt = L - t1; fov = 0.45; ro = pan(1) + vec3(0.45, 0.5, -1.3); fw = aimAt(ro, pan(1) + vec3(0.0, 0.05, 0.0), fov, 300.0); }
  else { float lt = L - t2; fov = 0.55; ro = vec3(0.4 - 0.05 * lt, 1.05, -2.9 + 0.08 * lt); fw = aimAt(ro, vec3(0.0, 0.55, 0.0), fov, 320.0); }
  if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }
  vec3 rd = camRay(p, fw, 0.0, fov);
  vec3 col = world(ro, rd, p);
  vec3 gold = vec3(1.0, 0.74, 0.38);
  float t = 0.03; vec2 h = vec2(1.0);
  for (int i = 0; i < 120; i++) { h = mapB(ro + rd * t); if (h.x < 0.0003 || t > 6.0) break; t += h.x * 0.9; }
  if (h.x < 0.0003) {
    vec3 x = ro + rd * t, n = nrmB(x);
    if (h.y > 2.5) {
      // engraved scale: fine ticks, the centre mark in gold
      float tk = ss(0.0009, 0.0, abs(fract(x.x / 0.009 + 0.5) - 0.5) * 0.009) * ss(0.49, 0.515, x.y);
      float c0 = ss(0.0012, 0.0, abs(x.x)) * ss(0.48, 0.515, x.y);
      col = litSurf(x, n, rd, vec3(0.03), 0.0, 0.35, 1.0) + gold * (0.5 * tk + 1.2 * c0);
    } else col = litSurf(x, n, rd, vec3(0.78, 0.6, 0.3), 1.0, 0.25, 1.0);
  }
  // the glass case: bright edges and a faint sheen
  { vec3 bmin = vec3(-0.6, 0.0, -0.3), bmax = vec3(0.6, 1.15, 0.3);
    vec3 i0 = (bmin - ro) / rd, i1 = (bmax - ro) / rd; vec3 lo = min(i0, i1), hi = max(i0, i1);
    float tn = max(max(lo.x, lo.y), lo.z), tf = min(min(hi.x, hi.y), hi.z);
    if (tn < tf && tn > 0.0) { vec3 e = ro + rd * tn; vec3 q = min(abs(e - bmin), abs(e - bmax));
      float mn = min(q.x, min(q.y, q.z)), mx = max(q.x, max(q.y, q.z)), mid = q.x + q.y + q.z - mn - mx;
      col += vec3(1.0, 0.92, 0.8) * 0.5 * ss(0.006, 0.0, mid); } }
  // the grain: a bright speck falling in slow motion onto the right pan, then resting there
  { vec3 g = pan(1) + vec3(0.02, 0.008 + max(TG - L, 0.0) * 0.45, 0.01);
    float dg; vec2 sg = projP(g, ro, fw, fov, dg);
    float r = max(0.0025 / dg / tan(fov * 0.5) * 960.0, 1.2);
    col += gold * (2.5 * exp(-dot(p - sg, p - sg) / (r * r)) + 0.4 * exp(-length(p - sg) / (r * 6.0))) * step(t1 - 0.4, L); }
  col += cutPop(L, t1) + cutPop(L, t2);
  return band(stGrade(col), p);
}` };

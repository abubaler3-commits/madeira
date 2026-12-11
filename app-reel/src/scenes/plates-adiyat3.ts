// al-ʿĀdiyāt (100), concept 3 — "the desert field film". Verses 1–11 (segments s1–s13) shot like a nature
// documentary in full daylight: a deep blue sky with drifting cumulus whose shadows run over the sand, pale dunes,
// stone plains, telephoto heat and drone aerials. Organic forms only (dunes, stone, dust, cloud), nothing boxy.
// Each shot shows one meaning of the tafsir (اليسير في اختصار تفسير ابن كثير), named by the caption in the overlay
// (reel-ui.ts TAGS). No people, no depiction of Allah, the Prophet ﷺ or angels; the oath is by the horses, and horses
// appear only in verses 1–5. Fire is struck only where hoof meets stone (verse 2 is a flint plain, never sand).
import type { Plate } from './plates';
import { AD, AD_HEAD } from './plates-adiyat';

export const AD3: Record<string, Plate> = { ...AD };
const P = AD3;

const D3 = AD_HEAD + /* glsl */ `
float EXPO = 0.42; float LOOK = 0.0; float SLOMO = 1.0; vec3 KRO = vec3(0.0); vec3 KFW = vec3(0.0, 0.0, 1.0); float KFOV = 1.0;
void doc(vec3 sun, float k) {
  setNoon(); CLD = 0.85; SKYS = 1.0; NIGHT = 0.0; MOONR = 0.0; STUDIO = 0.0;
  HORC = vec3(0.84, 0.87, 0.9) * 1.1; MIDC = vec3(0.48, 0.64, 0.9); ZENC = vec3(0.12, 0.28, 0.64);
  FOGC = vec3(0.7, 0.78, 0.9); FOGS = vec3(1.0, 0.94, 0.84);
  SUNL = normalize(sun); SUNC = vec3(1.0, 0.95, 0.86) * 2.0 * k; SKYC = vec3(0.42, 0.56, 0.82) * 0.55;
  SANDA = vec3(0.8, 0.56, 0.34); HAZE = 0.0008; DUSTAMB = 0.45; SHR = 0.0; DUSTK = 0.0; DT0 = 0.5; DT1 = 60.0;
  if (LOOK > 0.5) { // golden hour: a low warm sun, a deeper sky, long shadows
    SUNL = normalize(vec3(SUNL.x, min(SUNL.y, 0.3), SUNL.z)); SUNC = vec3(1.0, 0.74, 0.46) * 2.4 * k;
    HORC = vec3(1.0, 0.8, 0.58) * 1.1; MIDC = vec3(0.42, 0.52, 0.66); ZENC = vec3(0.07, 0.17, 0.38);
    SKYC = vec3(0.38, 0.46, 0.66) * 0.5; FOGC = vec3(0.75, 0.68, 0.6); FOGS = vec3(1.0, 0.8, 0.56);
    SANDA = vec3(0.86, 0.54, 0.3); CLD = 0.55; DUSTAMB = 0.6;
  }
}
vec3 aimAt(vec3 ro, vec3 tg, float fov, float py) {
  vec3 d = normalize(tg - ro), r = normalize(cross(vec3(0.0, 1.0, 0.0), d)), u = cross(d, r);
  float a = atan(py / 960.0 * tan(fov * 0.5));
  return normalize(d * cos(a) - u * sin(a));
}
void hAt(int i, vec2 xz, float ph, float hd) { HP[i] = vec3(xz.x, 0.0, xz.y); HSC[i] = 1.6; HPH[i] = fract(ph); HHD[i] = hd; HP[i].y = sandH(xz) + 0.72 * 1.6; }
// grains (or, with hot = 1, sparks) thrown at each hoof's footfall, for horses 0..n-1
vec3 hoofKick(vec2 p, int n, float rate, vec3 ro, vec3 fw, float fov, vec3 bias, float spd, float hot) {
  vec3 acc = vec3(0.0);
  for (int h = 0; h < 5; h++) { if (h >= n) break;
    for (int i = 0; i < 4; i++) {
      float offs = -hoofOff(i), ph = HPH[h], u = fract(ph + offs);
      vec3 c = meshHoof(h, i, ph - u + 0.004); c.y = sandH(c.xz);
      acc += burst(p, c, u / rate * 0.8, floor(ph + offs) * 5.0 + float(i + 4 * h), ro, fw, fov, bias, spd, hot);
    } }
  return acc;
}
// documentary grade: natural colour, gentle exposure, a soft roll-off in the highlights
vec3 docGrade(vec2 p, vec3 c) {
  if (LOOK > 0.5) { // concept 4, the high-end commercial: anamorphic sun flare, rich contrast, vignette, grain
    float dsn; vec2 sn = projP(KRO + SUNL * 1e4, KRO, KFW, KFOV, dsn);
    if (dsn > 0.0) c += flareA(p, sn, 0.5, vec3(1.0, 0.72, 0.42));
    c = adGrade(c * EXPO * 1.08);
    float l = dot(c, vec3(0.3, 0.59, 0.11));
    c = mix(vec3(l), c, 1.12) * mix(0.82, 1.06, ss(0.02, 0.5, l));
    c *= 1.0 - 0.38 * ss(0.55, 1.25, length(p / vec2(540.0, 960.0)));
    return c + (h21(p + fract(T * 7.3) * 97.0) - 0.5) * 0.012;
  }
  c *= EXPO;
  float l = dot(c, vec3(0.3, 0.59, 0.11));
  c = mix(vec3(l), c, 1.08);
  return c;
}
`;
const CAM = /* glsl */ `KRO = ro; KFW = fw; KFOV = fov; if (SETUP) { CRO = ro; CFW = fw; CFOV = fov; return vec3(0.0); }`;

// intro — a high drone in morning light over an endless sea of dunes, cloud shadows drifting across them
P.intro = { note: 'doc: high drone over a sea of dunes in the morning, cloud shadows drifting', glsl: D3 + /* glsl */ `
vec3 shade(vec2 p) {
  doc(vec3(0.7, 0.42, 0.55), 1.0); DUNEK = 8.0; HAZE = 0.0025;
  float fov = 0.85; vec3 ro = vec3(9.0 * L, 70.0 - 2.5 * L, 6.0 * L);
  vec3 fw = normalize(vec3(0.15, -0.5, 1.0));
  ${CAM}
  return docGrade(p, world(ro, camRay(p, fw, 0.0, fov), p));
}` };

// basmala — a slow glide low along a dune crest, its knife edge catching the sun, the sky open above
P.basmala = { note: 'doc: slow low glide along a dune crest, sharp edge in sunlight, open blue sky and cumulus', glsl: D3 + /* glsl */ `
vec3 shade(vec2 p) {
  doc(vec3(-0.5, 0.5, 0.7), 1.0); DUNEK = 9.0;
  float fov = 0.7; vec3 ro = vec3(3.0 * L, 0.0, 40.0 + 1.5 * L); ro.y = sandH(ro.xz) + 3.0;
  vec3 fw = normalize(vec3(1.0, 0.02, 0.35));
  ${CAM}
  return docGrade(p, world(ro, camRay(p, fw, 0.0, fov), p));
}` };

// 1 — والعاديات ضبحا: «يقسم تعالى بالخيل إذا أجريت في سبيله فمضت وضبّحت، وهو الصوت الذي يسمع من الفرس حين تعدو».
// Shot A: a long telephoto lens head-on, three horses coming at full gallop out of the heat haze, compressed against
// the pale plain. Cut on «ضبحا»: a drone tracking beside them, their shadows and the cloud shadows racing over the sand.
P.s1 = { note: 'doc: long-lens head-on, three horses galloping out of the heat haze; cut on ضبحا to a drone tracking beside them, shadows racing over the sand', cut: [[1, -0.05]], glsl: D3 + /* glsl */ `
vec3 shade(vec2 p) {
  float tc = WS[1] - 0.05;
  doc(vec3(0.35, 0.8, -0.5), 1.0);
  float rate = 1.6 * SLOMO, v = rate * HSPD, hx = -v * T;
  NH = 3; DUSTK = 1.0; DUSTH = 0.7;
  hAt(0, vec2(hx, 0.0), T * rate, 3.1416); hAt(1, vec2(hx + 3.5, 2.2), T * rate + 0.37, 3.1416); hAt(2, vec2(hx + 5.2, -2.3), T * rate + 0.71, 3.1416);
  vec3 ro, fw; float fov; vec3 col;
  if (L < tc) {
    fov = 0.17; ro = vec3(hx - 72.0 + 5.0 * L, 0.0, 0.8); ro.y = sandH(ro.xz) + 1.3;
    fw = aimAt(ro, vec3(hx + 2.0, HP[0].y, 0.0), fov, 240.0);
    DT0 = 50.0; DT1 = 100.0; HAZE = 0.0012; DUSTK = 0.0;
    ${CAM}
    col = world(ro, camRay(p, fw, 0.0, fov), p);
    col += hoofKick(p, 3, rate, ro, fw, fov, vec3(0.9, 0.2, 0.0), 2.5, 0.0) * 0.6;
  } else {
    float lt = L - tc;
    fov = 0.75; ro = vec3(hx + 4.0 - 1.2 * lt, 0.0, -19.0); ro.y = sandH(ro.xz) + 13.0;
    fw = aimAt(ro, vec3(hx + 1.5, HP[0].y - 0.5, 0.0), fov, 220.0);
    DT0 = 8.0; DT1 = 45.0;
    ${CAM}
    col = world(ro, camRay(p, fw, 0.0, fov), p);
    col += hoofKick(p, 3, rate, ro, fw, fov, vec3(0.9, 0.2, 0.0), 2.5, 0.0) * 0.6;
  }
  col += cutPop(L, tc) * 0.5;
  return docGrade(p, col);
}` };

// 2 — فالموريات قدحا: «يعني اصطكاك نعالها للصخر فتقدح منه النار». A plain of broken flint, no sand. Shot A: the lens on
// the stones, the horses thunder across, a spark wherever a hoof strikes rock. Cut on «قدحا»: a tight long-lens track
// on the legs, the shod hooves striking the flint, fans of sparks thrown even in the full sun.
P.s2 = { note: 'doc: lens down among the flint stones, horses thunder across, sparks only where hooves strike rock; cut on قدحا to a tight long-lens track on the hooves striking fire from the flint', cut: [[1, -0.06]], glsl: D3 + /* glsl */ `
vec3 shade(vec2 p) {
  float tc = WS[1] - 0.06;
  doc(vec3(-0.3, 0.75, 0.55), 1.0);
  GROUNDM = 1; ROCKX = -1e5; RKD = 0.15;
  float rate = 1.5 * SLOMO, v = rate * HSPD, hx = v * T;
  NH = 2;
  hAt(0, vec2(hx, 5.5), T * rate, 0.0); hAt(1, vec2(hx - 4.0, 8.0), T * rate + 0.41, 0.0);
  vec3 ro, fw; float fov; vec3 col;
  if (L < tc) {
    float x0 = v * (T - L) + 3.0;
    fov = 0.85; ro = vec3(x0 + 0.4 * L, 0.0, 0.0); ro.y = sandH(ro.xz) + 0.28;
    fw = aimAt(ro, vec3(x0 + 0.5, 1.0, 5.5), fov, 150.0);
    ${CAM}
    col = world(ro, camRay(p, fw, 0.0, fov), p);
    col += hoofKick(p, 2, rate, ro, fw, fov, vec3(-0.6, 0.1, -0.3), 3.0, 1.0) * 0.8;
  } else {
    fov = 0.3; ro = vec3(hx + 0.6, 0.0, -1.0); ro.y = sandH(ro.xz) + 0.5;
    fw = aimAt(ro, vec3(hx + 0.4, sandH(vec2(hx, 5.5)) + 0.4, 5.5), fov, 120.0);
    ${CAM}
    col = world(ro, camRay(p, fw, 0.0, fov), p);
    col += hoofKick(p, 1, rate, ro, fw, fov, vec3(-0.6, 0.1, -0.5), 3.2, 1.0);
  }
  col += cutPop(L, tc) * 0.5;
  return docGrade(p, col);
}` };

// 3 — فالمغيرات صبحا: «يعني الإغارة وقت الصباح». The morning: a low sun and long shadows. Shot A: a drone sinking over the
// dunes toward a line of horses running a crest, each with a long blue shadow down the slope. Cut on «صبحا»: low on the
// sand ahead of them, a long lens looking up, the horses passing against the clear morning sky.
P.s3 = { note: 'doc morning: drone sinking over the dunes to a line of horses on a crest with long shadows; cut on صبحا to a low long lens looking up, the horses against the clear morning sky', cut: [[1, -0.05]], glsl: D3 + /* glsl */ `
vec3 shade(vec2 p) {
  float tc = WS[1] - 0.05;
  doc(vec3(0.85, 0.22, 0.35), 1.0); SUNC = vec3(1.0, 0.86, 0.68) * 2.2; HORC = vec3(0.95, 0.9, 0.84) * 1.1;
  DUNEK = 7.0;
  float rate = 1.6 * SLOMO, v = rate * HSPD, hx = v * T;
  NH = 4; DUSTK = 0.7; DUSTH = 0.6;
  for (int i = 0; i < 4; i++) { float fi = float(i); hAt(i, vec2(hx - fi * 3.4, 10.0 + 1.1 * sin(fi * 2.3)), T * rate + fi * 0.27, 0.0); }
  vec3 ro, fw; float fov; vec3 col;
  if (L < tc) {
    fov = 0.6; ro = vec3(hx - 16.0, 0.0, -30.0); ro.y = sandH(ro.xz) + 34.0 - 5.0 * L;
    fw = aimAt(ro, HP[1], fov, 180.0);
    DT0 = 15.0; DT1 = 70.0;
  } else {
    float lt = L - tc;
    fov = 0.24; ro = vec3(hx + 30.0 + 0.5 * lt, 0.0, -4.0); ro.y = sandH(ro.xz) + 0.4;
    fw = aimAt(ro, HP[1] + vec3(0.0, 0.3, 0.0), fov, 300.0);
    DT0 = 5.0; DT1 = 50.0;
  }
  ${CAM}
  col = world(ro, camRay(p, fw, 0.0, fov), p);
  col += hoofKick(p, 4, rate, ro, fw, fov, vec3(-0.9, 0.2, 0.0), 2.5, 0.0) * 0.6;
  col += cutPop(L, tc) * 0.5;
  return docGrade(p, col);
}` };

// 4 — فأثرن به نقعا: «هو الغبار، فأثرن بذلك المكان غباراً في مكان معترك الخيول». Shot A: high and wide, a herd crossing
// a pale pan draws a long plume of dust that the wind carries off. Cut on «نقعا»: down at the side, a long lens, the
// dust standing up behind them like a wall, bright in the sun.
P.s4 = { note: 'doc: high and wide, a herd crossing a pale pan trailing a long wind-blown plume of dust; cut on نقعا to a low long lens, the dust a bright wall behind them', cut: [[2, -0.05]], glsl: D3 + /* glsl */ `
vec3 shade(vec2 p) {
  float tc = WS[2] - 0.05;
  doc(vec3(0.5, 0.7, -0.45), 1.0);
  float rate = 1.7 * SLOMO, v = rate * HSPD, hx = v * T;
  NH = 5; DUSTK = 2.4; DUSTH = 1.4;
  for (int i = 0; i < 5; i++) { float fi = float(i);
    vec2 o = i == 0 ? vec2(0.0, 0.0) : i == 1 ? vec2(-2.8, 2.0) : i == 2 ? vec2(-3.5, -1.8) : i == 3 ? vec2(-6.2, 0.6) : vec2(-1.2, -3.6);
    hAt(i, vec2(hx, 0.0) + o, T * rate + fi * 0.23, 0.0); }
  vec3 ro, fw; float fov; vec3 col;
  if (L < tc) {
    fov = 0.8; ro = vec3(hx + 6.0 + 1.0 * L, 0.0, -24.0); ro.y = sandH(ro.xz) + 26.0;
    fw = aimAt(ro, vec3(hx - 6.0, HP[0].y, 0.0), fov, 200.0);
    DT0 = 15.0; DT1 = 75.0;
  } else {
    float lt = L - tc; DUSTH = 2.4; DUSTK = 1.1;
    fov = 0.26; ro = vec3(hx + 10.0, 0.0, -42.0); ro.y = sandH(ro.xz) + 1.0;
    fw = aimAt(ro, vec3(hx - 3.0, HP[0].y + 0.3, 0.0), fov, 200.0);
    DT0 = 25.0; DT1 = 70.0;
  }
  ${CAM}
  col = world(ro, camRay(p, fw, 0.0, fov), p);
  col += hoofKick(p, 5, rate, ro, fw, fov, vec3(-0.9, 0.2, 0.0), 2.5, 0.0) * 0.5;
  col += cutPop(L, tc) * 0.5;
  return docGrade(p, col);
}` };

// 5 — فوسطن به جمعا: «أي توسطن ذلك المكان كلهن جمع». A wide round basin among the dunes. Shot A: a drone orbiting high,
// horses pouring down the slopes from every side toward its middle. Cut on «جمعا»: in the middle of the basin, low, the
// whole herd sweeping round together, the dust rising about them.
P.s5 = { note: 'doc: drone orbiting a round basin in the dunes, horses pouring down the slopes from every side toward the middle; cut on جمعا to low in the middle, the herd sweeping round together in the dust', cut: [[2, -0.05]], glsl: D3 + /* glsl */ `
vec3 shade(vec2 p) {
  float tc = WS[2] - 0.05;
  doc(vec3(0.4, 0.8, 0.35), 1.0);
  BOWLK = 7.0; BOWLC = vec2(0.0);
  float rate = 1.6 * SLOMO, v = rate * HSPD;
  NH = 5; DUSTK = 0.6; DUSTH = 0.7;
  vec3 ro, fw; float fov; vec3 col;
  if (L < tc) {
    float R = max(15.0 - v * L, 5.0);
    for (int i = 0; i < 5; i++) { float fi = float(i), a = fi * 1.2566 + 0.4;
      vec2 dir = vec2(cos(a), sin(a)); hAt(i, dir * (R + 2.0 * hash11(fi)), T * rate + fi * 0.29, headTo(-dir)); }
    float an = 0.3 + 0.12 * L;
    fov = 0.9; ro = vec3(sin(an) * 9.0, 48.0, -cos(an) * 9.0);
    fw = aimAt(ro, vec3(0.0, sandH(vec2(0.0)), 0.0), fov, 300.0);
    DT0 = 20.0; DT1 = 80.0;
  } else {
    float lt = L - tc, Rc = 7.0, w = v / Rc;
    for (int i = 0; i < 5; i++) { float fi = float(i), a = fi * 1.2566 + w * lt + 0.9;
      vec2 pos = vec2(cos(a), sin(a)) * (Rc + 1.2 * sin(fi * 3.1));
      hAt(i, pos, T * rate + fi * 0.21, headTo(vec2(-sin(a), cos(a)))); }
    float an = -0.4 - 0.25 * lt;
    fov = 0.7; ro = vec3(sin(an) * 26.0, 0.0, -cos(an) * 26.0); ro.y = sandH(ro.xz) + 6.0;
    fw = aimAt(ro, vec3(0.0, HP[0].y, 0.0), fov, 380.0);
    DT0 = 4.0; DT1 = 40.0;
  }
  ${CAM}
  col = world(ro, camRay(p, fw, 0.0, fov), p);
  col += hoofKick(p, 5, rate, ro, fw, fov, vec3(0.0, 0.3, 0.0), 2.5, 0.0) * 0.5;
  col += cutPop(L, tc) * 0.5;
  return docGrade(p, col);
}` };

// 6 — إن الإنسان لربه لكنود: «إنه بنعم ربه لكفور جحود» — «قال الحسن: هو الذي يعد المصائب وينسى نعم ربه». Shot A, the
// blessings: after rain the desert floor is in bloom, green tufts and small yellow and white flowers, a slow low glide
// under the moving cloud shadows. Cut on «لكنود»: the wind drives a front of sand over the bloom and buries it, the
// gift forgotten under the drift.
P.s6 = { note: 'doc: after rain the desert floor in bloom, green tufts and small flowers, slow low glide under cloud shadows; cut on لكنود the wind drives a front of sand over the bloom and buries it', cut: [[3, -0.05]], glsl: D3 + /* glsl */ `
vec3 shade(vec2 p) {
  float tc = WS[3] - 0.05;
  doc(vec3(-0.4, 0.75, 0.5), 1.0); GREEN = 1.0;
  vec3 ro, fw; float fov; vec3 col; float drift = 0.0;
  if (L < tc) {
    fov = 0.75; ro = vec3(1.2 * L, 0.0, 0.8 * L); ro.y = sandH(ro.xz) + 2.4;
    fw = normalize(vec3(0.6, -0.42, 1.0));
  } else {
    float lt = L - tc;
    fov = 0.42; ro = vec3(40.0, 0.0, 0.0); ro.y = sandH(ro.xz) + 1.1;
    fw = aimAt(ro, vec3(60.0, 0.0, 0.0), fov, 120.0);
    BURY = 37.0 + 8.5 * lt; drift = ss(0.0, 0.3, lt);
  }
  ${CAM}
  vec3 rd = camRay(p, fw, 0.0, fov);
  col = world(ro, rd, p);
  if (drift > 0.0) { // spindrift: sheets of blown sand streaming low over the ground
    float s = vfbm(vec2(p.x * 0.0035 - T * 2.6, p.y * 0.022), 4);
    float low = ss(260.0, -150.0, p.y);
    col = mix(col, vec3(0.85, 0.66, 0.46) * 1.6, drift * low * ss(0.45, 0.8, s) * 0.7);
  }
  col += cutPop(L, tc) * 0.5;
  return docGrade(p, col);
}` };

// 7 — وإنه على ذلك لشهيد: «وإن الله على ذلك لشهيد». Nothing passes unrecorded: Shot A, a drone looking down follows a
// single trail of hoofprints across the open sand, every print kept sharp, the trail running on to the horizon.
// Cut on «لشهيد»: the lens down at the prints, a long row of them receding in order into the distance.
P.s7 = { note: 'doc: a drone looking down follows one long trail of hoofprints across the open sand to the horizon, every print kept; cut on لشهيد to the lens down at the prints, the row receding in order', cut: [[3, -0.05]], glsl: D3 + /* glsl */ `
vec3 shade(vec2 p) {
  float tc = WS[3] - 0.05;
  doc(vec3(0.55, 0.55, -0.5), 1.0); TRK = 1.0;
  vec3 ro, fw; float fov; vec3 col;
  if (L < tc) {
    float x = 4.0 * L;
    fov = 0.8; ro = vec3(x - 6.0, 0.0, trackZ(x) - 5.0); ro.y = sandH(ro.xz) + 9.0;
    fw = aimAt(ro, vec3(x + 6.0, 0.0, trackZ(x + 6.0)), fov, 150.0);
  } else {
    float lt = L - tc, x = 30.0 + 0.6 * lt;
    fov = 0.4; ro = vec3(x, 0.0, trackZ(x) - 0.35); ro.y = sandH(ro.xz) + 0.3;
    fw = aimAt(ro, vec3(x + 12.0, 0.0, trackZ(x + 12.0)), fov, 60.0);
  }
  ${CAM}
  col = world(ro, camRay(p, fw, 0.0, fov), p);
  col += cutPop(L, tc) * 0.5;
  return docGrade(p, col);
}` };

// 8 — وإنه لحب الخير لشديد: «أي وإنه لحب الخير وهو المال لشديد». Shot A: low over the sand, the wind blows it off
// and gold coins come to light, more and more of them, glittering. Cut on «الخير»: a heap of gold coins in the open
// desert, coins spilling and rolling down its sides. At «لشديد» the heap swells hard and the lens pushes into it, the
// gold pouring out ever faster: the love of wealth, intense.
P.s8 = { note: 'doc: low over the sand, the wind uncovers gold coins, more and more, glittering; cut on الخير to a heap of gold coins in the open desert, coins spilling down its sides; at لشديد it swells hard and the lens pushes in, gold pouring faster', cut: [[2, -0.05]], glsl: D3 + /* glsl */ `
// a coin tumbling down the heap from its top: world position at age a (s) along direction ang
vec3 coinPath(float ang, float a, float spd) {
  vec2 dir = vec2(cos(ang), sin(ang)); float r = min(spd * a * (0.6 + 0.4 * a), MOUNDR * 1.8);
  vec2 xz = MOUNDC + dir * r;
  float hop = abs(sin(a * 9.0 + ang * 3.0)) * 0.12 * exp(-a * 1.2);
  return vec3(xz.x, sandH(xz) + 0.02 + hop, xz.y);
}
vec3 shade(vec2 p) {
  float tc = WS[2] - 0.05, tp = WS[3] - 0.05;
  doc(vec3(-0.45, 0.62, 0.55), 1.05);
  vec3 ro, fw; float fov; vec3 col; float pour = 0.0;
  if (L < tc) {
    COINF = 1.0; COINREV = -0.5 + 3.5 * L;
    fov = 0.6; ro = vec3(-2.6 + 0.3 * L, 0.0, -0.6); ro.y = sandH(ro.xz) + 0.9;
    fw = aimAt(ro, vec3(-0.6 + 0.3 * L, 0.0, 0.6), fov, 330.0);
  } else {
    float lt = L - tc, sw = ease_(ss(tp, tp + 0.9, L));
    MOUNDC = vec2(0.0, 2.0); MOUNDK = 1.1 + 0.25 * lt + 1.3 * sw; MOUNDR = 2.2 + 0.25 * lt + 0.9 * sw; COINF = 0.6; COINREV = 1e5;
    pour = 1.0 + 2.0 * sw;
    float push = ease_(ss(tp, tp + 1.1, L));
    fov = 0.6 - 0.08 * push; ro = vec3(5.4 - 1.0 * push, 0.0, -4.0 + 0.8 * push); ro.y = sandH(ro.xz) + 1.5 + 0.6 * push;
    fw = aimAt(ro, vec3(MOUNDC.x, MOUNDK * 0.55, MOUNDC.y), fov, 300.0);
  }
  ${CAM}
  vec3 rd = camRay(p, fw, 0.0, fov);
  col = world(ro, rd, p);
  if (pour > 0.0) { // coins spilling from the top of the heap and rolling down its sides, catching the sun
    for (int k = 0; k < 48; k++) { float fk = float(k);
      if (fk > 16.0 * pour) break;
      vec3 hh = hash33(vec3(fk, 3.1, 7.7));
      float per = 1.3 / (0.7 + 0.3 * pour), a = fract(T / per + hh.x) * per;
      float cyc = floor(T / per + hh.x);
      vec3 hc = hash33(vec3(fk, cyc, 1.9));
      vec3 c = coinPath(hc.x * 6.2832, a, 1.4 + 1.2 * hc.y);
      float dc; vec2 sc = projP(c, ro, fw, fov, dc); if (dc < 0.1) continue;
      float R = 0.018 / dc / tan(fov * 0.5) * 960.0;
      float spin = a * (10.0 + 8.0 * hc.z) + hc.z * 6.0;
      vec2 q = p - sc; q = rot2(hc.z * 3.0) * q; q.y /= max(abs(cos(spin)), 0.15);
      float disc = ss(R, R * 0.8, length(q));
      float flash = pow(max(cos(spin * 2.0), 0.0), 8.0);
      col = mix(col, vec3(1.0, 0.72, 0.3) * SUNC * (0.6 + 2.5 * flash), disc * ss(per, per * 0.8, a));
    }
  }
  col += cutPop(L, tc) * 0.5;
  return docGrade(p, col);
}` };

// 9 — أفلا يعلم إذا بعثر ما في القبور: «أي أُخرج ما فيها من الأموات». Shot A: a quiet field of low graves on cracked
// earth in plain daylight, a drone drifting sideways. Cut on «بعثر»: the earth heaves, the crust splits and rises,
// dust bursting up from every crack.
P.s9 = { note: 'doc: daylight, a quiet field of low graves on cracked earth, drone drifting sideways; cut on بعثر the earth heaves, the crust splits and rises, dust bursting up from every crack', cut: [[3, -0.05]], glsl: D3 + /* glsl */ `
vec3 shade(vec2 p) {
  float tc = WS[3] - 0.05;
  doc(vec3(-0.75, 0.32, 0.45), 1.0);
  GROUNDM = 2; GRV = 1.0; CRKV = 0.5; SLITK = 0.25;
  vec3 ro, fw; float fov; vec3 col;
  if (L < tc) {
    fov = 0.7; ro = vec3(1.4 * L, 0.0, -7.0); ro.y = 3.6;
    fw = aimAt(ro, vec3(1.4 * L + 1.5, 0.0, 6.0), fov, 230.0);
  } else {
    float lt = L - tc;
    ERUPT = 0.85 * ease_(ss(0.0, 1.4, lt)); CRK = 0.4 * ss(0.0, 0.3, lt); GOPEN = ss(0.2, 1.4, lt);
    DUSTK = 0.7; DUSTH = 1.0; DT0 = 3.0; DT1 = 40.0;
    fov = 0.5; ro = vec3(20.0 - 0.3 * lt, 1.6 + 0.2 * lt, -9.0);
    fw = aimAt(ro, vec3(20.0, 0.3, 4.0), fov, 200.0);
  }
  ${CAM}
  col = world(ro, camRay(p, fw, 0.0, fov), p);
  col += cutPop(L, tc) * 0.5;
  return docGrade(p, col);
}` };

// 10 — the repeat of verse 9, «بعثر ما في القبور»: Shot A: a long lens across a wide grave field, a whirlwind of dust
// coming on across it under the blue sky. Cut on «بعثر»: the whirlwind passes over the graves and they break open
// in its track, the earth thrown out.
P.s10 = { note: 'doc (repeat of v9): long lens across a wide grave field, a dust whirlwind coming on under the blue sky; cut on بعثر it passes over the graves and they break open in its track', cut: [[3, -0.05]], glsl: D3 + /* glsl */ `
vec3 DDP = vec3(0.0);
float devil(vec3 x) {
  vec3 q = x - DDP; float y = max(q.y, 0.0);
  float R = 0.5 + 0.13 * y + 0.15 * sin(y * 0.3 + T * 2.0);
  q.xz += vec2(sin(y * 0.15 + T), cos(y * 0.12 + T * 0.8)) * y * 0.06;
  float r = length(q.xz), a = atan(q.z, q.x);
  float sw = vfbm(vec2(a * 2.0 + y * 0.6 - T * 9.0, y * 0.35 - T * 3.0), 4);
  float shell = exp(-pow((r - R) / (0.3 + 0.05 * y), 2.0)) + 0.6 * ss(R, 0.0, r);
  float base = exp(-r * r / 6.0) * exp(-y / 2.5) * 2.0;
  return (shell * (0.35 + 0.65 * ss(0.4, 0.7, sw)) + base) * ss(16.0, 6.0, y) * step(0.0, q.y);
}
vec3 shade(vec2 p) {
  float tc = WS[3] - 0.05;
  doc(vec3(0.6, 0.4, 0.45), 1.0);
  GROUNDM = 2; GRV = 1.0; CRKV = 0.5; SLITK = 0.25; GOPEN = 1.0; GWR = 0.0;
  vec3 ro, fw; float fov; vec3 col;
  DDP = vec3(-30.0 + 6.0 * L, 0.0, 20.0);
  GW0 = DDP.xz + vec2(-6.0, 0.0); GWR = 0.0;
  if (L < tc) {
    fov = 0.32; ro = vec3(8.0, 1.6, -55.0);
    fw = aimAt(ro, vec3(DDP.x, 5.0, 20.0), fov, 250.0);
  } else {
    float lt = L - tc;
    GW0 = vec2(DDP.x - 3.0, 20.0); GWR = 3.0 + 7.0 * ss(0.0, 1.5, lt);
    fov = 0.62; ro = vec3(DDP.x + 20.0, 2.2, -6.0);
    fw = aimAt(ro, vec3(DDP.x - 0.5, 4.0, 20.0), fov, 250.0);
  }
  ${CAM}
  vec3 rd = camRay(p, fw, 0.0, fov);
  col = world(ro, rd, p);
  // the whirlwind: a short march through its column, lit by the sun
  { vec3 oc = ro - DDP; float tb = dot(DDP - ro, rd); float t0 = max(tb - 14.0, 0.2), t1 = tb + 14.0, dt = (t1 - t0) / 40.0;
    float tr = 1.0; vec3 acc = vec3(0.0); float t = t0 + dt * h21(p + fract(T) * 17.0);
    for (int k = 0; k < 40; k++) { vec3 x = ro + rd * t; float d = devil(x) * 1.1;
      if (d > 0.003) { vec3 li = SUNC * (0.35 + 0.65 * ss(0.0, 8.0, x.y)) + SKYC * 0.6; acc += tr * d * dt * li * vec3(0.8, 0.6, 0.42) * 0.7; tr *= exp(-d * dt * 0.9); }
      t += dt; }
    col = col * tr + acc * (LOOK > 0.5 ? 0.45 : 1.0); }
  col += cutPop(L, tc) * 0.5;
  return docGrade(p, col);
}` };

// 11 — وحصل ما في الصدور: «يعني أبرز وأظهر ما كانوا يسرون في نفوسهم». Shot A: high above, the wind peels the sand back
// in a long front and what lay under it comes to light: sandstone carved in swirling layers. Cut on «الصدور»: low
// along the bared rock, its banded waves in the sun, the last sand streaming off it.
P.s11 = { note: 'doc: from high above the wind peels the sand back in a long front, bringing to light sandstone carved in swirling layers; cut on الصدور low along the bared banded rock, the last sand streaming off', cut: [[3, -0.05]], glsl: D3 + /* glsl */ `
vec3 shade(vec2 p) {
  float tc = WS[3] - 0.05;
  doc(vec3(0.5, 0.6, -0.55), 1.0); STRATA = 1.0;
  vec3 ro, fw; float fov; vec3 col; float drift = 0.0;
  if (L < tc) {
    REVEAL = -6.0 + 9.0 * L;
    fov = 0.8; ro = vec3(-4.0 + 0.8 * L, 30.0, -6.0);
    fw = normalize(vec3(0.15, -1.0, 0.35));
  } else {
    float lt = L - tc; REVEAL = 30.0 + 4.0 * lt;
    fov = 0.5; ro = vec3(2.0 + 0.8 * lt, 0.0, -9.0); ro.y = sandH(ro.xz) + 1.4;
    fw = aimAt(ro, vec3(14.0 + 0.8 * lt, -0.4, 4.0), fov, 200.0);
    drift = 1.0;
  }
  ${CAM}
  col = world(ro, camRay(p, fw, 0.0, fov), p);
  if (drift > 0.0) { float s = vfbm(vec2(p.x * 0.004 - T * 2.2, p.y * 0.025), 4);
    col = mix(col, vec3(0.86, 0.68, 0.48) * 1.5, ss(200.0, -200.0, p.y) * ss(0.5, 0.82, s) * 0.45); }
  col += cutPop(L, tc) * 0.5;
  return docGrade(p, col);
}` };

// 12 — the repeat of verse 10, «ما كانوا يسرون في نفوسهم»: Shot A: a plain rounded desert stone in the sand, lit by the
// sun, nothing to see in it. Cut on «الصدور»: it splits apart and the two halves fall open, a hollow of crystals
// inside, flashing in the light.
P.s12 = { note: 'doc (repeat of v10): a plain rounded desert stone in the sand; cut on الصدور it splits and the halves fall open, a hollow of crystals inside flashing in the sun', cut: [[3, -0.05]], glsl: D3 + /* glsl */ `
float OPN = 0.0;
float geo(vec3 q) {
  float r = length(q);
  float outer = r - 0.24 - 0.012 * vfbm(q.xy * 9.0 + q.z * 5.0, 3) - 0.006 * vn(q.yz * 30.0);
  vec3 v = vorI(normalize(q).xy * 7.0 + normalize(q).z * 3.0);
  float cav = r - 0.165 + 0.03 * v.x;
  return max(outer, -cav);
}
vec2 mapG(vec3 x) {
  vec3 c = vec3(0.0, 0.2, 0.0);
  vec3 qa = x - c - vec3(0.12 * OPN, 0.0, 0.0); qa.xy = rot2(-1.0 * OPN) * qa.xy;
  vec3 qb = x - c + vec3(0.12 * OPN, 0.0, 0.0); qb.xy = rot2(1.0 * OPN) * qb.xy;
  float a = max(geo(qa), -qa.x), b = max(geo(qb), qb.x);
  return a < b ? vec2(a, 1.0) : vec2(b, 2.0);
}
vec3 nrmG(vec3 x) { vec2 e = vec2(0.0007, 0.0); return normalize(vec3(mapG(x + e.xyy).x - mapG(x - e.xyy).x, mapG(x + e.yxy).x - mapG(x - e.yxy).x, mapG(x + e.yyx).x - mapG(x - e.yyx).x)); }
vec3 shade(vec2 p) {
  float tc = WS[3] - 0.05;
  doc(vec3(-0.45, 0.6, -0.5), 1.0);
  vec3 ro, fw; float fov;
  if (L < tc) { fov = 0.5; ro = vec3(1.4 - 0.05 * L, 0.0, -2.5 + 0.08 * L); ro.y = 0.6; fw = aimAt(ro, vec3(0.0, 0.2, 0.0), fov, 330.0); }
  else { float lt = L - tc; OPN = ease_(ss(0.0, 0.9, lt)); fov = 0.5; ro = vec3(0.1 * sin(lt * 0.5), 2.1, -2.7); fw = aimAt(ro, vec3(0.0, 0.1, 0.0), fov, 330.0); }
  ${CAM}
  vec3 rd = camRay(p, fw, 0.0, fov);
  vec3 col = world(ro, rd, p);
  float t = 0.2; vec2 h = vec2(1.0);
  for (int i = 0; i < 110; i++) { h = mapG(ro + rd * t); if (h.x < 0.0004 || t > 5.0) break; t += h.x * 0.8; }
  // a soft contact shadow of the stone on the sand
  { float tg = -ro.y / rd.y; if (tg > 0.0 && (h.x >= 0.0004)) { vec3 g = ro + rd * tg; float d = length(g.xz - vec2(0.0, 0.0) + SUNL.xz / SUNL.y * 0.2);
    col *= 1.0 - 0.55 * ss(0.32 + 0.12 * OPN, 0.12, d); } }
  if (h.x < 0.0004) {
    vec3 x = ro + rd * t, n = nrmG(x);
    vec3 q = x - vec3(0.0, 0.2, 0.0); q.x -= (h.y < 1.5 ? 0.12 : -0.12) * OPN;
    float r = length(q);
    float dif = max(dot(n, SUNL), 0.0), sp = pow(max(dot(reflect(rd, n), SUNL), 0.0), 60.0);
    if (r > 0.2) { // the weathered rind
      vec3 alb = mix(vec3(0.5, 0.4, 0.3), vec3(0.66, 0.55, 0.42), vn(x.xy * 40.0 + x.z * 20.0));
      col = alb * (SUNC * dif + SKYC * (0.4 + 0.3 * n.y)) + SUNC * 0.05 * sp;
    } else if (r > 0.155) { // the banded agate of the wall, seen on the cut face
      float b = 0.5 + 0.5 * sin(r * 260.0);
      vec3 alb = mix(vec3(0.72, 0.62, 0.55), vec3(0.95, 0.92, 0.9), b);
      col = alb * (SUNC * dif + SKYC * (0.5 + 0.3 * n.y)) + SUNC * 0.3 * sp;
    } else { // the crystals: faceted, catching the sun
      vec3 v = vorI(normalize(q).xy * 7.0 + normalize(q).z * 3.0);
      vec3 cr = mix(vec3(0.62, 0.45, 0.85), vec3(0.95, 0.88, 1.0), fract(v.z * 7.1));
      float fl = pow(max(dot(reflect(rd, normalize(n + 0.6 * (hash33(vec3(v.z, 1.0, 2.0)) - 0.5))), SUNL), 0.0), 40.0);
      col = cr * (SUNC * 0.4 * dif + SKYC * 0.6) + SUNC * (0.4 * sp + 2.5 * fl);
    }
  }
  col += cutPop(L, tc) * 0.5;
  return docGrade(p, col);
}` };

// 13 — إن ربهم بهم يومئذ لخبير: «أي لعالم بجميع ما كانوا يصنعون ويعملون، ومجازيهم عليه أوفر الجزاء، ولا يظلم مثقال
// ذرة». Shot A: the lens almost touching the sand, the ripples and the single grains, each one catching the sun.
// Cut on «بهم»: one smooth rise straight up from those grains to a whole sea of dunes below, not one grain left out.
P.s13 = { note: 'doc: lens almost on the sand, ripples and single grains catching the sun; cut on بهم one smooth rise straight up from the grains to a whole sea of dunes below', cut: [[2, -0.05]], glsl: D3 + /* glsl */ `
vec3 shade(vec2 p) {
  float tc = WS[2] - 0.05;
  doc(vec3(0.75, 0.28, 0.55), 1.0); SUNC = vec3(1.0, 0.9, 0.74) * 2.1; DUNEK = 8.0;
  vec3 ro, fw; float fov; vec3 col;
  vec2 c0 = vec2(3.0, 2.0);
  if (L < tc) {
    fov = 0.6; ro = vec3(c0.x - 0.6 + 0.08 * L, 0.0, c0.y - 0.3); ro.y = sandH(ro.xz) + 0.18;
    fw = aimAt(ro, vec3(c0.x + 0.6, sandH(c0 + vec2(0.6, 0.0)), c0.y), fov, 120.0);
  } else {
    float lt = L - tc, hgt = 0.6 * exp(min(lt, 4.6) * 1.25);
    fov = 0.85; ro = vec3(c0.x, sandH(c0) + hgt, c0.y - 0.15 * hgt);
    fw = normalize(vec3(0.05, -1.0, 0.3 + 0.12 * ss(0.0, 4.0, lt)));
  }
  ${CAM}
  vec3 rd = camRay(p, fw, 0.0, fov);
  col = world(ro, rd, p);
  // grains: tiny glints on the sand near the lens
  float tS = traceSand(ro, rd);
  if (tS > 0.0 && tS < 3.0) { vec3 x = ro + rd * tS; vec2 g = floor(x.xz * 900.0);
    col += SUNC * 1.5 * step(0.985, h21(g)) * (0.5 + 0.5 * sin(T * 3.0 + h21(g + 1.0) * 30.0)) * ss(3.0, 0.4, tS); }
  col += cutPop(L, tc) * 0.5;
  return docGrade(p, col);
}` };

// outro — the afternoon: the drone climbs and drifts away over the dunes as the brand comes up
P.outro = { note: 'doc: afternoon, the drone climbs away over the dunes, cloud shadows passing', glsl: D3 + /* glsl */ `
vec3 shade(vec2 p) {
  doc(vec3(-0.7, 0.38, 0.4), 1.0); SUNC = vec3(1.0, 0.9, 0.76) * 2.0; DUNEK = 8.0;
  float fov = 0.8; vec3 ro = vec3(-4.0 * L, 30.0 + 6.0 * L, -3.0 * L);
  vec3 fw = normalize(vec3(-0.6, -0.45, -0.5));
  ${CAM}
  return docGrade(p, world(ro, camRay(p, fw, 0.0, fov), p)) * 0.8;
}` };

// concept 4 — "the high-end commercial": the same shots in the same order as concept 3, given a commercial film look:
// golden-hour light, slow motion on the horses, an anamorphic sun flare, a rich contrast grade, vignette and grain.
export const AD4: Record<string, Plate> = { ...AD };
for (const k of Object.keys(AD3)) {
  const pl = AD3[k]!;
  if (pl.glsl.includes('float LOOK = 0.0;')) AD4[k] = { ...pl, note: 'commercial: ' + pl.note, glsl: pl.glsl.replace('float LOOK = 0.0;', 'float LOOK = 1.0;').replace('float SLOMO = 1.0;', 'float SLOMO = 0.55;') };
}

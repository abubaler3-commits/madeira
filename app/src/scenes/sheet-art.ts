// One plotter illustration per station (intro, basmala, and the 33 recited segments of at-Takwir,
// the two repeated pairs included, each with its own drawing). Each function receives a Pen, the
// action progress `a` (0..1, the motion that follows the drawing) and absolute time T (for idle life).
// Never depicts Allah, the Prophet ﷺ, angels or any human figure: all imagery is cosmic, natural or abstract.
import { Pen, COL, mixC, arc, circle, poly, rect, seg, fn, star, khatam, quad, xf, sub, wob, rnd, TAU, clamp, lerp } from './sheet-geo';
import { ease, smoothstep, noise1 } from '../engine/util';

type Art = (P: Pen, a: number, T: number) => void;
const sm = (x: number) => smoothstep(0, 1, x);
const io = ease.inOutCubic;
const st = (a: number, b: number, x: number) => clamp((x - a) / (b - a));

// ------------------------------------------------------------------ intro & basmala
const intro: Art = (P, a, T) => {
  const r = T * 0.08;
  P.line(circle(0, -40, 300, 120), 2, COL.dim);
  for (const q of khatam(0, -40, 250, r)) P.line(q, 3.2, COL.gold);
  for (const q of khatam(0, -40, 175, -r * 1.5 + Math.PI / 8)) P.line(q, 2, COL.bone, 0.8);
  P.line(circle(0, -40, 118, 96), 2.4, COL.gold);
  for (let i = 0; i < 16; i++) { const an = (i / 16) * TAU + r; P.line(seg(Math.cos(an) * 300, -40 + Math.sin(an) * 300, Math.cos(an) * 340, -40 + Math.sin(an) * 340), 1.6, COL.ash); }
  P.line(circle(0, -40, 340, 160), 1.4, COL.ash, 0.7);
};
const basmala: Art = (P, a, T) => {
  P.line(wob(rect(-450, -170, 900, 340), 0.6, 3), 2.6, COL.gold);
  P.line(rect(-430, -150, 860, 300), 1.3, COL.ash);
  for (const [x, y] of [[-450, -170], [450, -170], [450, 170], [-450, 170]] as const) {
    for (const q of khatam(x, y, 34, T * 0.3)) P.line(q, 2, COL.gold);
    P.line(circle(x, y, 14, 32), 1.4, COL.bone);
  }
  P.line(seg(-300, 120, 300, 120), 1.2, COL.dim);
};

// ------------------------------------------------------------------ 1  sun folded
const v1: Art = (P, a) => {
  const R = 150 * (1 - 0.28 * sm(a)), cy = -40;
  const dimc = mixC(COL.gold, COL.ash, sm(st(0.45, 1, a)));
  P.line(circle(0, cy, R, 120), 4, dimc);
  P.line(circle(0, cy, R * 0.72, 96), 1.6, dimc, 0.8);
  for (let i = 0; i < 28; i++) {
    const th = (i / 28) * TAU, L = i % 2 ? 120 : 200;
    P.line(fn(18, (s) => {
      const r0 = R + 18 + s * L, w = a * s * 2.6;
      const rr = lerp(r0, R + 8 + s * 26, sm(a));
      return [Math.cos(th + w) * rr, cy + Math.sin(th + w) * rr];
    }), i % 2 ? 1.8 : 3, dimc);
  }
  // the wrap: a turban-like spiral closing over the disc
  const wr = st(0.35, 1, a);
  if (wr > 0) P.line(sub(fn(240, (s) => { const an = s * TAU * 5; const rr = R * (1.25 - 0.95 * s); return [Math.cos(an) * rr, cy + Math.sin(an) * rr * 0.92]; }), 0, wr), 2.4, COL.bone, 0.85);
};

// ------------------------------------------------------------------ 2  stars fall
const v2: Art = (P, a) => {
  const S: [number, number][] = [];
  for (let i = 0; i < 15; i++) S.push([lerp(-400, 400, rnd(i, 2)), lerp(-400, -40, rnd(i, 3))]);
  for (let i = 0; i < 14; i++) {
    const [x0, y0] = S[i]!, [x1, y1] = S[(i * 7 + 3) % 15]!;
    P.line(seg(x0, y0, x1, y1), 1.2, COL.ash, 0.7 * (1 - sm(st(0, 0.4, a))));
  }
  for (let i = 0; i < 15; i++) {
    const [x, y] = S[i]!; const f = sm(st(0.05 + rnd(i, 5) * 0.5, 0.95, a));
    const yy = y + f * (420 + rnd(i, 6) * 200), xx = x + f * (rnd(i, 7) - 0.5) * 120;
    P.line(star(xx, yy, 22 * (1 - 0.6 * f), 6, 4, f * 3), 2.4, mixC(COL.gold, COL.ash, f));
    if (f > 0.02) P.line(seg(x + (xx - x) * 0.2, y + (yy - y) * 0.2, xx, yy - 10), 1.4, COL.ember, 0.55 * (1 - f * 0.6));
  }
  P.line(seg(-440, 400, 440, 400), 1.4, COL.dim);
};

// ------------------------------------------------------------------ 3  mountains moved
const v3: Art = (P, a, T) => {
  const ridge = (j: number, x: number) => 120 + j * 70 - (Math.abs(noise1(x * 0.006 + j * 3, 11 + j)) * 230 + 110 * Math.exp(-((x - (j - 1) * 160) ** 2) / 50000));
  for (let j = 0; j < 3; j++) {
    const lift = sm(st(0.1 + j * 0.15, 0.9, a));
    for (let h = 0; h < 5; h++) {
      const pts = fn(80, (s) => { const x = lerp(-440, 440, s); const y = ridge(j, x) + h * 16; return [x + lift * (j - 1) * 110 + lift * noise1(s * 9 + h, j) * 30, lerp(y, y - 70 - j * 25, lift) + lift * h * 26]; });
      P.line(pts, h ? 1.2 : 3, h ? COL.ash : COL.gold, (h ? 0.7 : 1) * (1 - 0.75 * lift));
    }
    if (lift > 0) for (let d = 0; d < 26; d++) {
      const x = lerp(-420, 420, rnd(d, j)), y0 = ridge(j, x);
      P.dot(x + lift * (rnd(d, j, 4) - 0.5) * 260, lerp(y0, y0 - 200 * rnd(d, j, 5), lift), 2.2, COL.bone, lift * 0.9);
    }
  }
  P.line(seg(-440, 330, 440, 330), 2.6, COL.bone, 0.4 + 0.6 * sm(a));
};

// ------------------------------------------------------------------ 4  she-camels left untended
const v4: Art = (P, a, T) => {
  // enclosure of palm-wood posts with an open gate
  for (let i = 0; i < 9; i++) { const x = -380 + i * 70; if (i === 5 || i === 6) continue; P.line(wob(seg(x, 60, x, -90), 1.2, i), 3, COL.bone); }
  P.line(seg(-380, -60, -60, -60), 1.6, COL.ash); P.line(seg(-380, 30, -60, 30), 1.6, COL.ash);
  P.line(seg(110, -60, 180, -60), 1.6, COL.ash); P.line(seg(110, 30, 180, 30), 1.6, COL.ash);
  const g = sm(a) * 1.1; P.line(xf(rect(0, -70, 60, 110), -60, 0, -g), 2, COL.gold); // the gate swinging open
  // stake and the slack rope slipping off
  P.line(seg(300, 90, 300, -40), 4, COL.gold);
  const slip = sm(st(0.2, 0.9, a));
  P.line(fn(40, (s) => [300 + s * 120 * (1 + slip), -20 + Math.sin(s * 9 + T * 2) * 10 * (1 - s) + s * s * 90 + slip * s * 60]), 2, COL.gold);
  P.line(circle(300, -20, 14, 24), 2, COL.gold, 1 - slip);
  // hoof prints wandering away unattended
  for (let i = 0; i < 16; i++) {
    const s = i / 15, show = st(s * 0.9, s * 0.9 + 0.1, a);
    const x = -40 + s * 380 + Math.sin(s * 7) * 70, y = 160 + s * 190 + Math.cos(s * 5) * 30;
    P.line(arc(x - 9, y, 7, 0, TAU, 14, 10), 1.6, COL.ash, show * (1 - s * 0.5));
    P.line(arc(x + 9, y, 7, 0, TAU, 14, 10), 1.6, COL.ash, show * (1 - s * 0.5));
  }
  P.line(seg(-440, 90, 440, 90), 1.2, COL.dim);
};

// ------------------------------------------------------------------ 5  wild beasts gathered
const v5: Art = (P, a, T) => {
  P.line(circle(0, 0, 60, 64), 3, COL.gold);
  for (let r = 0; r < 4; r++) P.line(circle(0, 0, 60 + r * 16 * sm(a), 64), 1.2, COL.gold, sm(a) * (0.8 - r * 0.15));
  for (let i = 0; i < 12; i++) {
    const th0 = (i / 12) * TAU + rnd(i) * 0.3, R0 = 430;
    const path = fn(60, (s) => { const rr = lerp(R0, 70, s); const th = th0 + s * 1.3 * (i % 2 ? 1 : -1); return [Math.cos(th) * rr, Math.sin(th) * rr * 0.95]; });
    P.line(path, 1.1, COL.dim);
    const head = 0.25 + 0.75 * sm(a);
    for (let d = 0; d < 14; d++) { // paired track marks advancing along the path
      const f = (d / 14 + T * 0.12) % 1 * head; const q = sub(path, f, f + 0.012);
      if (q.length >= 4) P.dot(q[0]!, q[1]!, 2.4, i % 3 ? COL.bone : COL.gold, 0.85);
    }
  }
};

// ------------------------------------------------------------------ 6  seas set ablaze
const v6: Art = (P, a, T) => {
  for (let j = 0; j < 9; j++) {
    const y0 = -260 + j * 62, f = sm(st(j * 0.05, 0.6 + j * 0.04, a));
    const pts = fn(140, (s) => {
      const x = lerp(-440, 440, s), ph = s * 22 + j * 1.7 + T * 1.8;
      const wave = Math.sin(ph) * 14;
      const flame = -Math.pow(Math.max(0, Math.sin(ph * 0.5 + j)), 6) * (60 + 40 * noise1(s * 10 + T * 2, j)) ;
      return [x, y0 + lerp(wave, flame, f)];
    });
    P.line(pts, j % 3 ? 1.6 : 2.8, mixC(COL.teal, COL.ember, f), 0.95);
  }
};

// ------------------------------------------------------------------ 7  souls paired
const v7: Art = (P, a, T) => {
  for (let i = 0; i < 9; i++) {
    const cx = lerp(-330, 330, (i % 3) / 2) + (rnd(i, 1) - 0.5) * 40, cy = lerp(-300, 300, Math.floor(i / 3) / 2) + (rnd(i, 2) - 0.5) * 40;
    const ax = cx + (rnd(i, 3) - 0.5) * 260, ay = cy + (rnd(i, 4) - 0.5) * 200, bx = cx + (rnd(i, 5) - 0.5) * 260, by = cy + (rnd(i, 6) - 0.5) * 200;
    const m = sm(st(rnd(i, 7) * 0.35, 0.65 + rnd(i, 7) * 0.3, a));
    const c = i % 2 ? COL.gold : COL.teal;
    const x1 = lerp(ax, cx - 14, m), y1 = lerp(ay, cy, m), x2 = lerp(bx, cx + 14, m), y2 = lerp(by, cy, m);
    P.line(circle(x1, y1, 9, 24), 2.4, c); P.line(circle(x2, y2, 9, 24), 2.4, c);
    if (m > 0.05) P.line(quad(x1, y1, (x1 + x2) / 2, Math.min(y1, y2) - 30 * (1 - m), x2, y2, 16), 1.2, COL.ash, 1 - m * 0.4);
    if (m > 0.85) P.line(arc(cx, cy, 44, 0, TAU, 40, 26), 1.8, c, st(0.85, 1, m));
  }
};

// ------------------------------------------------------------------ 8  the buried one is asked
const v8: Art = (P, a, T) => {
  P.line(fn(90, (s) => [lerp(-440, 440, s), -120 + Math.sin(s * 5) * 16]), 3, COL.bone);
  for (let j = 1; j < 9; j++) P.line(fn(90, (s) => [lerp(-440, 440, s), -120 + j * 46 + Math.sin(s * 5 + j * 0.6) * (16 - j)]), 1.2, COL.ash, 0.8 - j * 0.06);
  const lx = 30, ly = 300;
  P.line(circle(lx, ly, 10, 24), 2.2, COL.gold);
  const rise = sm(st(0.15, 0.85, a));
  if (rise > 0) {
    P.line(seg(lx, ly - 14, lx, lerp(ly - 14, -150, rise)), 2.4, COL.ember);
    for (let r = 0; r < 3; r++) { const rr = 18 + r * 20 + 20 * Math.sin(T * 3 + r); P.line(circle(lx, ly, rr, 40), 1.2, COL.gold, rise * (0.6 - r * 0.15)); }
  }
  const top = st(0.8, 1, a);
  if (top > 0) for (let r = 0; r < 3; r++) P.line(arc(lx, -150, 30 + r * 40 * top, Math.PI, TAU, 40), 1.6, COL.gold, top * (0.9 - r * 0.25));
};

// ------------------------------------------------------------------ 9  for what sin? (the balance)
const v9: Art = (P, a, T) => {
  const tilt = 0.34 * sm(st(0.2, 0.8, a)) + Math.sin(T * 2.4) * 0.015;
  P.line(seg(0, 330, 0, -200), 4, COL.bone);
  P.line(seg(-120, 330, 120, 330), 4, COL.bone);
  P.line(star(0, -225, 26, 10, 4), 2, COL.gold);
  const bx = Math.cos(tilt) * 300, by = Math.sin(tilt) * 300;
  P.line(seg(-bx, -180 - by, bx, -180 + by), 4, COL.gold);
  for (const sgn of [-1, 1]) {
    const px = sgn * bx, py = -180 + sgn * by;
    P.line(seg(px, py, px - 80, py + 190), 1.4, COL.ash); P.line(seg(px, py, px + 80, py + 190), 1.4, COL.ash);
    P.line(arc(px, py + 190, 95, 0, Math.PI, 40, 34), 3, sgn > 0 ? COL.gold : COL.bone);
    P.line(seg(px - 95, py + 190, px + 95, py + 190), 1.6, sgn > 0 ? COL.gold : COL.bone);
  }
};

// ------------------------------------------------------------------ 10  the pages spread
const v10: Art = (P, a, T) => {
  for (let i = 0; i < 9; i++) {
    const f = sm(st(i * 0.06, 0.55 + i * 0.05, a));
    const ang = lerp(0, (i - 4) * 0.32, f), r = lerp(0, 360, f);
    const cx = Math.sin(ang) * r, cy = 120 - Math.cos(ang) * r * 0.9 + 80 * (1 - f);
    const page = rect(-70, -95, 140, 190);
    P.line(xf(page, cx, cy, ang * 0.8 + Math.sin(T + i) * 0.03), 2.2, i === 4 ? COL.gold : COL.bone);
    for (let l = 0; l < 6; l++) P.line(xf(seg(-50, -60 + l * 26, 50 - (l === 5 ? 40 : 0), -60 + l * 26), cx, cy, ang * 0.8 + Math.sin(T + i) * 0.03), 1.1, COL.ash, 0.4 + 0.5 * f);
  }
};

// ------------------------------------------------------------------ 11  the sky stripped away
const v11: Art = (P, a, T) => {
  const peel = sm(st(0.1, 0.95, a));
  P.line(seg(-440, 260, 440, 260), 3, COL.bone);
  for (let m = 0; m < 9; m++) { // meridians of the dome
    const ph = (m / 8) * Math.PI, f = clamp(peel * 1.6 - (1 - m / 8) * 0.6);
    const pts = fn(40, (s) => { const an = Math.PI + s * Math.PI; return [Math.cos(an) * 400 * Math.cos(ph - Math.PI / 2) , 260 + Math.sin(an) * 400]; });
    P.line(xf(pts, f * 220, -f * 380, -f * 0.6), 1.4, COL.teal, (1 - f) * 0.9);
  }
  for (let p = 1; p < 6; p++) { // parallels
    const yy = 260 - Math.sin((p / 6) * Math.PI / 2) * 400, rr = Math.cos((p / 6) * Math.PI / 2) * 400, f = clamp(peel * 1.6 - (p / 6) * 0.5);
    P.line(xf(arc(0, yy, rr, Math.PI, TAU, 50, rr * 0.18), f * 200, -f * 360, -f * 0.5), 1.4, COL.teal, (1 - f) * 0.9);
  }
  P.line(arc(0, 260, 400, Math.PI, TAU, 90), 3, COL.gold, 1 - peel);
  for (let i = 0; i < 20; i++) P.dot(lerp(-400, 400, rnd(i, 11)), lerp(-120, 230, rnd(i, 12)), 1.8, COL.ash, peel * 0.8);
};

// ------------------------------------------------------------------ 12  the blaze kindled
const v12: Art = (P, a, T) => {
  P.line(arc(0, 120, 300, 0, TAU, 90, 70), 3, COL.bone);
  P.line(arc(0, 120, 300, 0, Math.PI, 60, 70).map((v, i) => (i % 2 ? v + 140 : v)), 1.4, COL.ash);
  P.line(seg(-300, 120, -300, 260), 1.4, COL.ash); P.line(seg(300, 120, 300, 260), 1.4, COL.ash);
  const k = sm(a);
  for (let i = 0; i < 34; i++) {
    const x = lerp(-270, 270, i / 33), h = (90 + 240 * k) * (0.5 + 0.5 * Math.abs(noise1(i * 0.7 + T * 1.6, 4))) * (1 - Math.abs(x) / 420);
    P.line(fn(14, (s) => [x + Math.sin(s * 6 + T * 5 + i) * 12 * s, 120 - s * h]), i % 3 ? 1.6 : 2.6, mixC(COL.gold, COL.ember, k), 0.4 + 0.6 * k);
  }
};

// ------------------------------------------------------------------ 13  the garden brought near
const v13: Art = (P, a, T) => {
  const z = lerp(0.35, 1.08, io(st(0.05, 1, a)));
  const X = (x: number, y: number) => [x * z, -40 + (y + 40) * z] as const;
  const tree = (x: number, y: number, s: number, i: number) => {
    const [bx, by] = X(x, y); const S = s * z;
    P.line(seg(bx, by, bx, by - 70 * S), 2.4, COL.bone);
    P.line(fn(60, (q) => { const an = q * TAU * 3; const rr = 46 * S * (0.6 + 0.4 * Math.abs(Math.sin(an * 2.5 + i))); return [bx + Math.cos(an) * rr, by - 110 * S + Math.sin(an) * rr * 0.8 + Math.sin(T * 1.5 + i) * 2]; }), 1.8, COL.gold);
  };
  for (const sgn of [-1, 1]) P.line(fn(40, (s) => { const [x, y] = X(sgn * lerp(30, 380, s) + Math.sin(s * 8) * 20, lerp(-200, 380, s)); return [x, y]; }), 2.4, COL.teal);
  for (let i = 0; i < 7; i++) tree(-380 + i * 30 + (i % 2) * 20 - (i * 40), -180 + i * 80, 0.55 + i * 0.12, i);
  for (let i = 0; i < 7; i++) tree(380 - i * 30 + (i * 40) - (i % 2) * 20, -170 + i * 80, 0.55 + i * 0.12, i + 9);
  P.line(fn(60, (s) => { const [x, y] = X(Math.sin(s * 14 + T) * 26 * s, lerp(-200, 400, s)); return [x, y]; }), 1.4, COL.teal, 0.8);
};

// ------------------------------------------------------------------ 14  every soul will know (the record)
const v14: Art = (P, a, T) => {
  P.line(poly([[-400, -240], [-20, -200], [-20, 300], [-400, 260]], true), 2.8, COL.bone);
  P.line(poly([[400, -240], [20, -200], [20, 300], [400, 260]], true), 2.8, COL.bone);
  P.line(seg(0, -205, 0, 305), 1.6, COL.ash);
  for (let l = 0; l < 22; l++) {
    const side = l < 11 ? -1 : 1, r = l % 11, lit = sm(st(l / 22 * 0.8, l / 22 * 0.8 + 0.12, a));
    const y = -170 + r * 40, x0 = side * 50, x1 = side * (360 - (r === 10 ? 160 : 0));
    P.line(fn(30, (s) => [lerp(x0, x1, s), y + 8 + Math.sin(s * 30 + l) * 3]), 1.4, mixC(COL.ash, COL.gold, lit), 0.6 + 0.4 * lit);
  }
};

// ------------------------------------------------------------------ 15  the planets that retreat
const v15: Art = (P, a, T) => {
  P.line(circle(0, 0, 14, 24), 2.4, COL.bone);
  const sp = (k: number, R: number, r: number, n: number) => (s: number) => { const an = s * TAU; return [Math.cos(an) * R + Math.cos(an * n) * r, Math.sin(an) * R + Math.sin(an * n) * r] as [number, number]; };
  const L: [number, number, number, any][] = [[300, 90, 6, COL.gold], [190, 70, 5, COL.teal], [380, 50, 9, COL.ash]];
  L.forEach(([R, r, n, c], i) => {
    const f = sp(i, R, r, n); P.line(fn(420, f), i === 0 ? 2.4 : 1.4, c, 0.9);
    const ph = (T * 0.05 * (i + 1) + i * 0.3) % 1; const [x, y] = f(ph);
    P.line(circle(x, y, 10, 24), 2.4, COL.ember, sm(a));
  });
};

// ------------------------------------------------------------------ 16  those that run and hide
const v16: Art = (P, a, T) => {
  const hz = 140;
  P.line(seg(-440, hz, 440, hz), 3, COL.bone);
  for (let k = 0; k < 6; k++) {
    const R = 140 + k * 55, cx = -60 + k * 20;
    P.line(arc(cx, hz, R, Math.PI, TAU, 60), 1.1, COL.dim);
    for (let j = 0; j < 2; j++) {
      const ph = ((T * 0.09 + k * 0.17 + j * 0.5) % 1) * (0.25 + 0.75 * sm(a));
      const an = Math.PI + ph * Math.PI * 1.2; const x = cx + Math.cos(an) * R, y = hz + Math.sin(an) * R;
      if (y < hz - 4) { P.line(star(x, y, 16, 5, 4), 2.2, COL.gold); P.line(sub(arc(cx, hz, R, Math.PI, TAU, 60), Math.max(0, ph / 1.2 * 1 - 0.12), ph / 1.2), 2, COL.ember, 0.7); }
    }
  }
  for (let i = 0; i < 9; i++) P.line(seg(-440, hz + 20 + i * 26, 440, hz + 20 + i * 26), 1, COL.dim, 0.7 - i * 0.06);
};

// ------------------------------------------------------------------ 17  the night as it draws on / off
const v17: Art = (P, a, T) => {
  const rec = sm(st(0.1, 1, a));
  for (let i = 0; i < 30; i++) { const y = -380 + i * 26, x1 = lerp(440, -440 + 880 * 0.12, clamp(rec * 1.3 - i * 0.012)); P.line(seg(-440, y, x1, y), 1.3, COL.dim, 0.95); }
  P.line(arc(170, -170, 90, -1.2, 4.0, 60), 3, COL.bone);
  P.line(arc(205, -190, 78, -0.9, 3.7, 60), 1.6, COL.bone, 0.6);
  for (let i = 0; i < 12; i++) P.dot(lerp(-400, 400, rnd(i, 31)), lerp(-380, 300, rnd(i, 32)), 2, COL.gold, 0.5 + 0.5 * Math.sin(T * 2 + i));
};

// ------------------------------------------------------------------ 18  the dawn as it breathes
const v18: Art = (P, a, T) => {
  const hz = 200;
  P.line(seg(-440, hz, 440, hz), 3, COL.bone);
  P.line(arc(0, hz, 90, Math.PI, TAU, 50), 3, COL.gold);
  for (let r = 0; r < 7; r++) {
    const br = ((T * 0.35 + r / 7) % 1); const rr = 110 + br * 360;
    P.line(arc(0, hz, rr, Math.PI + 0.1, TAU - 0.1, 70), 1.6, COL.gold, (1 - br) * (0.3 + 0.7 * sm(a)));
  }
  for (let i = 0; i < 13; i++) { const an = Math.PI + (i + 0.5) / 13 * Math.PI; P.line(seg(Math.cos(an) * 104, hz + Math.sin(an) * 104, Math.cos(an) * (140 + 50 * sm(a)), hz + Math.sin(an) * (140 + 50 * sm(a))), 2, COL.ember, 0.8); }
  for (let i = 0; i < 6; i++) P.line(seg(-440 + i * 30, hz + 30 + i * 24, 440 - i * 30, hz + 30 + i * 24), 1, COL.dim, 0.7);
};

// ------------------------------------------------------------------ 19  (17 repeated) star trails round the pole
const v17b: Art = (P, a, T) => {
  const cx = 60, cy = -60, sweep = 0.4 + 1.6 * sm(a), fade = 1 - 0.6 * sm(st(0.6, 1, a));
  P.dot(cx, cy, 4, COL.bone);
  for (let i = 0; i < 26; i++) {
    const r = 30 + i * 15 + rnd(i, 41) * 8, a0 = rnd(i, 42) * TAU;
    P.line(arc(cx, cy, r, a0, a0 + sweep, 40), i % 4 ? 1.2 : 2.2, i % 5 ? COL.ash : COL.gold, fade);
  }
  P.line(fn(80, (s) => [lerp(-440, 440, s), 330 - Math.abs(noise1(s * 6, 7)) * 60]), 2.6, COL.bone);
};

// ------------------------------------------------------------------ 20  (18 repeated) dawn wind over the dunes
const v18b: Art = (P, a, T) => {
  for (let j = 0; j < 4; j++) P.line(fn(90, (s) => [lerp(-440, 440, s), 150 + j * 60 - Math.sin(s * 3 + j) * 50 - Math.max(0, Math.sin(s * 6 + j * 2)) * 30]), j ? 1.6 : 2.8, j ? COL.ash : COL.bone);
  const lt = sm(a);
  P.line(seg(-440, 40, 440, 40), 2.4, COL.gold, 0.3 + 0.7 * lt);
  for (let w = 0; w < 7; w++) {
    const off = (T * 60 + w * 140) % 1000 - 500;
    P.line(fn(60, (s) => [off - 250 + s * 500, -260 + w * 40 + Math.sin(s * 7 + T * 1.5 + w) * 14 * s]), 1.4, COL.teal, 0.5 + 0.4 * lt);
  }
};

// ------------------------------------------------------------------ 21  (19) the word brought by a noble messenger
const v19: Art = (P, a, T) => {
  P.line(arc(-330, 80, 30, -Math.PI / 2, Math.PI * 1.5, 30, 160), 2.6, COL.bone);
  P.line(arc(330, 80, 30, -Math.PI / 2, Math.PI * 1.5, 30, 160), 2.6, COL.bone);
  P.line(seg(-330, -80, 330, -80), 2.6, COL.bone); P.line(seg(-330, 240, 330, 240), 2.6, COL.bone);
  for (let l = 0; l < 6; l++) P.line(fn(60, (s) => [lerp(270, -270 + (l === 5 ? 200 : 0), s), -40 + l * 50 + Math.sin(s * 40 + l * 3) * 6 + Math.sin(s * 9) * 4]), 1.8, COL.gold, 0.9);
  const d = sm(st(0, 1, a));
  for (let i = 0; i < 18; i++) {
    const x = lerp(-280, 280, i / 17), y1 = lerp(-440, -100, clamp(d * 1.4 - rnd(i, 51) * 0.4));
    P.line(seg(x, -440, x, y1), 1.1, COL.ember, 0.5);
  }
};

// ------------------------------------------------------------------ 22  (20) of great power, firm in standing
const v20: Art = (P, a, T) => {
  const lock = io(st(0, 0.8, a));
  for (let i = 0; i < 4; i++) for (const q of khatam(0, 0, 360 - i * 70, (1 - lock) * (i % 2 ? 0.8 : -0.8))) P.line(q, i === 0 ? 3.4 : 1.8, i % 2 ? COL.bone : COL.gold);
  for (let i = 0; i < 4; i++) P.line(circle(0, 0, 400 - i * 92, 120), 1.2, COL.ash, 0.7);
  for (let i = 0; i < 16; i++) { const an = i / 16 * TAU; P.line(seg(Math.cos(an) * 60, Math.sin(an) * 60, Math.cos(an) * 400, Math.sin(an) * 400), 1, COL.dim, lock); }
};

// ------------------------------------------------------------------ 23  (21) obeyed there, trustworthy
const v21: Art = (P, a, T) => {
  const al = io(st(0, 0.75, a));
  for (let i = 0; i < 40; i++) {
    const an = i / 40 * TAU, R = 330, rot = lerp(rnd(i, 61) * TAU, 0, al);
    const cx = Math.cos(an) * R, cy = Math.sin(an) * R, dx = Math.cos(an + rot) * 26, dy = Math.sin(an + rot) * 26;
    P.line(seg(cx - dx, cy - dy, cx + dx, cy + dy), 2.4, mixC(COL.ash, COL.gold, al));
  }
  const s = st(0.7, 1, a);
  P.line(circle(0, 0, 120, 80), 3, COL.gold);
  P.line(star(0, 0, 90, 36, 8, 0), 2, COL.bone, 0.5 + 0.5 * s);
  P.line(circle(0, 0, 140 + 40 * (1 - s), 80), 1.6, COL.gold, s);
};

// ------------------------------------------------------------------ 24  (22) your companion is not mad
const v22: Art = (P, a, T) => {
  const c = io(st(0.05, 0.85, a));
  for (let j = 0; j < 3; j++) {
    P.line(fn(160, (s) => {
      const x = lerp(-420, 420, s), chaos = (noise1(s * 18 + j * 5, 71 + j) * 150 + Math.sin(s * 60 + j) * 40) * (1 - c);
      return [x, -160 + j * 160 + chaos];
    }), j === 1 ? 3 : 1.6, j === 1 ? COL.gold : COL.ash);
  }
  P.line(circle(0, 0, 60 + 0 * c, 60), 2, COL.bone, c);
};

// ------------------------------------------------------------------ 25  (23) on the clear horizon
const v23: Art = (P, a, T) => {
  const ext = io(st(0, 0.7, a)), hz = 160;
  P.line(seg(-440 * ext - 20, hz, 440 * ext + 20, hz), 3.2, COL.bone);
  P.line(circle(0, hz - 70, 46, 60), 2.4, COL.gold);
  for (let i = 0; i < 10; i++) P.line(seg(-440, hz - 90 - i * 34, 440, hz - 90 - i * 34), 1, COL.dim, 0.6 - i * 0.05);
  const clr = sm(st(0.3, 1, a));
  for (let k = 0; k < 4; k++) { // small clouds dissolving into clarity
    const cx = -300 + k * 200, cy = -260 + (k % 2) * 80;
    P.line(fn(40, (s) => { const an = s * TAU; return [cx + Math.cos(an) * (60 + 14 * Math.sin(an * 4)) * (1 + clr), cy + Math.sin(an) * 20]; }), 1.6, COL.ash, 1 - clr);
  }
  for (let i = 0; i < 18; i++) { const an = Math.PI + (i + 0.5) / 18 * Math.PI; P.line(seg(Math.cos(an) * 60, hz - 70 + Math.sin(an) * 60, Math.cos(an) * (60 + 380 * ext), hz - 70 + Math.sin(an) * (60 + 380 * ext)), 0.9, COL.gold, 0.35 * clr); }
};

// ------------------------------------------------------------------ 26  (24) he does not withhold the unseen
const v24: Art = (P, a, T) => {
  const tilt = 0.9 * io(st(0, 0.5, a));
  const jar = poly([[-50, -120], [-40, -80], [-90, -40], [-100, 40], [-70, 100], [70, 100], [100, 40], [90, -40], [40, -80], [50, -120]]);
  P.line(xf(jar, -180, -130, -tilt), 3, COL.bone);
  P.line(xf(arc(0, -120, 50, 0, TAU, 30, 10), -180, -130, -tilt), 1.6, COL.bone);
  const pour = st(0.4, 1, a);
  const lip = xf([-50, -120], -180, -130, -tilt);
  for (let k = 0; k < 5; k++) {
    const ex = -200 + k * 110, ey = 330;
    P.line(sub(quad(lip[0]!, lip[1]!, lip[0]! - 60 + k * 40, -120, ex, ey - 40, 30), 0, pour), 1.4, COL.teal, 0.9);
    P.line(arc(ex, ey, 34, 0, Math.PI, 20, 18), 2.2, COL.gold);
    P.line(seg(ex - 34, ey, ex + 34, ey), 1.6, COL.gold, st(0.8, 1, a));
  }
};

// ------------------------------------------------------------------ 27  (25) not the word of an accursed devil
const v25: Art = (P, a, T) => {
  const cl = sm(st(0.3, 1, a));
  for (let k = 0; k < 7; k++) {
    P.line(fn(60, (s) => [-260 + k * 80 + Math.sin(s * 8 + T * 1.2 + k) * 40 * s, 360 - s * lerp(500, 140, cl)]), 2.4, COL.ash, (1 - cl) * 0.85 + 0.05);
  }
  for (let m = 0; m < 6; m++) {
    const f = st(m * 0.12, m * 0.12 + 0.25, a); if (f <= 0) continue;
    const x0 = 420 - m * 40, y0 = -430, x1 = -200 + m * 90, y1 = 100 - m * 20;
    const hx = lerp(x0, x1, f), hy = lerp(y0, y1, f);
    P.line(seg(lerp(x0, x1, Math.max(0, f - 0.3)), lerp(y0, y1, Math.max(0, f - 0.3)), hx, hy), 2.6, COL.ember, 1 - st(0.9, 1, f) * 0.6);
    P.line(star(hx, hy, 20, 6, 4, m), 2, COL.gold);
  }
};

// ------------------------------------------------------------------ 28  (26) so where are you going?
const v26: Art = (P, a, T) => {
  const ends: [number, number][] = [[-400, -360], [-180, -420], [60, -430], [300, -380], [420, -150]];
  ends.forEach(([ex, ey], i) => { P.line(wob(quad(0, 380, (ex * 0.3), 40 + i * 20, ex, ey, 40), 2, i), i === 2 ? 3.2 : 1.6, i === 2 ? COL.gold : COL.ash); P.line(circle(ex, ey, 10, 20), 1.6, i === 2 ? COL.gold : COL.ash); });
  const w = (T * 0.6) % ends.length, i = Math.floor(w), f = (w - i) * 0.35 * sm(a);
  const [ex, ey] = ends[i]!; const q = sub(quad(0, 380, ex * 0.3, 40 + i * 20, ex, ey, 40), f, f + 0.01);
  if (q.length >= 2) P.dot(q[0]!, q[1]!, 6, COL.ember);
  P.dot(0, 380, 8, COL.bone);
};

// ------------------------------------------------------------------ 29  (25 repeated) the guarded sky: a barrier of light
const v25b: Art = (P, a, T) => {
  for (let i = 0; i < 7; i++) P.line(seg(-420, -120 + i * 12, 420, -120 + i * 12), i === 3 ? 3 : 1.2, i === 3 ? COL.gold : COL.teal, 0.85);
  for (let k = 0; k < 9; k++) {
    const x = lerp(-360, 360, rnd(k, 81)), ph = ((T * 0.7 + rnd(k, 82)) % 1) * (0.2 + 0.8 * sm(a));
    const y = lerp(380, -100, Math.min(1, ph * 1.6)), bounce = Math.max(0, ph * 1.6 - 1) / 0.6;
    if (ph * 1.6 < 1) P.line(seg(x, y + 40, x, y), 2, COL.ash);
    else { for (let s = 0; s < 5; s++) { const an = Math.PI * 0.15 + s * Math.PI * 0.175; P.line(seg(x, -40, x + Math.cos(an) * 60 * bounce, -40 + Math.sin(an) * 60 * bounce), 1.4, COL.ember, 1 - bounce); } }
  }
};

// ------------------------------------------------------------------ 30  (26 repeated) out of the maze, one straight way
const v26b: Art = (P, a, T) => {
  for (let r = 1; r <= 7; r++) {
    const g0 = rnd(r, 91) * TAU, gw = 0.35;
    P.line(arc(0, 0, r * 58, g0 + gw, g0 + TAU, 90), r === 7 ? 2.6 : 1.6, COL.ash);
  }
  const cut = io(st(0.2, 0.9, a));
  P.line(seg(0, 440, 0, lerp(440, 0, cut)), 3.6, COL.gold);
  P.dot(0, 0, 10, COL.ember, cut);
};

// ------------------------------------------------------------------ 31  (27) a reminder to all the worlds
const v27: Art = (P, a, T) => {
  const R = 300, rot = T * 0.25, tl = 0.35;
  P.line(circle(0, 0, R, 120), 3, COL.gold);
  for (let m = 0; m < 10; m++) {
    const lon = rot + (m / 10) * Math.PI;
    P.line(fn(60, (s) => { const lat = -Math.PI / 2 + s * Math.PI; const x = Math.cos(lat) * Math.sin(lon) * R, y = Math.sin(lat) * R, z = Math.cos(lat) * Math.cos(lon); return [x, y * Math.cos(tl) + z * R * Math.sin(tl) * 0]; }), 1.2, COL.teal, 0.75);
  }
  for (let p = 1; p < 6; p++) { const lat = -Math.PI / 2 + p / 6 * Math.PI; P.line(arc(0, Math.sin(lat) * R, Math.cos(lat) * R, 0, TAU, 70, Math.cos(lat) * R * 0.22), 1.2, COL.teal, 0.75); }
  const ring = sm(a);
  P.line(arc(0, 0, R * 1.35, 0, TAU * ring, 120, R * 0.32), 2.2, COL.bone);
};

// ------------------------------------------------------------------ 32  (28) for whoever wills to go straight
const v28: Art = (P, a, T) => {
  for (let j = 0; j < 10; j++) P.line(fn(90, (s) => [lerp(-440, 440, s), -380 + j * 84 + noise1(s * 7 + j * 3, 101) * 50]), 1.2, COL.ash, 0.8);
  const d = io(st(0.05, 0.75, a));
  P.line(seg(0, 420, 0, lerp(420, -420, d)), 3.6, COL.gold);
  for (let i = 0; i <= 16; i++) { const y = 420 - i * 52.5; if (y < lerp(420, -420, d)) continue; P.line(seg(-12 - (i % 4 ? 0 : 10), y, 12 + (i % 4 ? 0 : 10), y), 1.6, COL.bone); }
  const up = st(0.6, 1, a); if (up > 0) P.dot(0, lerp(420, -400, ease.inOutQuad(up)), 7, COL.ember);
};

// ------------------------------------------------------------------ 33  (29) the compass circle that encloses all
const v29: Art = (P, a, T) => {
  const sweep = io(st(0, 0.45, a));
  P.dot(0, 0, 6, COL.bone);
  P.line(seg(0, 0, Math.cos(sweep * TAU - Math.PI / 2) * 360, Math.sin(sweep * TAU - Math.PI / 2) * 360), 1.4, COL.ash, 1 - st(0.45, 0.6, a));
  P.line(arc(0, 0, 360, -Math.PI / 2, -Math.PI / 2 + sweep * TAU, 160), 3.4, COL.gold);
  for (let r = 1; r < 5; r++) P.line(circle(0, 0, 360 - r * 70, 120), 1.2, COL.gold, st(0.4 + r * 0.06, 0.6 + r * 0.06, a) * 0.7);
};

export const ART: Art[] = [intro, basmala, v1, v2, v3, v4, v5, v6, v7, v8, v9, v10, v11, v12, v13, v14, v15, v16, v17, v18, v17b, v18b, v19, v20, v21, v22, v23, v24, v25, v26, v25b, v26b, v27, v28, v29];

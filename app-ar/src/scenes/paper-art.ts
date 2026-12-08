// Concept 4 illustrations — ink on engineering paper, one per segment 21–32 (verses 19–28 and the repeats).
// Abstract, architectural and instrument imagery only: no figures of angels, prophets or people.
import { Pen, circle, arc, rect, seg, fn, poly, star, khatam, quad, xf, sub, wob, rnd, TAU, clamp, lerp, type RGB } from './geo';
import { ease, noise1, smoothstep } from '../engine/util';
import { hexToLinear } from '../engine/util';

export const INK: RGB = hexToLinear('#1B1A1F'), RED: RGB = hexToLinear('#C2401A'), GREY: RGB = hexToLinear('#8A8478'), BLUE: RGB = hexToLinear('#5C7896');
type Art = (P: Pen, a: number, T: number) => void;
const st = (a: number, b: number, x: number) => clamp((x - a) / (b - a));
const io = ease.inOutCubic, sm = (x: number) => smoothstep(0, 1, x);

// 21 · v19 — the word brought down: a ribbon of written lines descending into an open book
const p19: Art = (P, a) => {
  P.line(poly([[-330, 260], [-10, 300], [-10, 420], [-330, 380]], true), 2.6, INK); P.line(poly([[330, 260], [10, 300], [10, 420], [330, 380]], true), 2.6, INK);
  const d = io(a);
  P.line(fn(80, (s) => [Math.sin(s * 9) * 60 * (1 - s), lerp(-440, lerp(-440, 280, d), s)]), 3, RED);
  for (let i = 0; i < 9; i++) { const y = lerp(-420, 240, i / 8); if (y > lerp(-440, 280, d)) continue; P.line(seg(-50 + Math.sin(i) * 20, y, 50 + Math.sin(i) * 20, y), 1.6, INK); }
  for (let l = 0; l < 4; l++) P.line(seg(-300, 312 + l * 22 + l * 2, -40, 330 + l * 22), 1.2, INK, st(0.7 + l * 0.07, 0.8 + l * 0.07, a));
};
// 22 · v20 — great strength, firm standing: a column on stepped foundations, drawn with ruler and compass
const p20: Art = (P, a) => {
  for (let i = 0; i < 3; i++) P.line(rect(-260 + i * 50, 320 - i * 50, 520 - i * 100, 50), 2.4, INK);
  P.line(rect(-70, -360, 140, 530), 3, INK); P.line(rect(-110, -400, 220, 40), 2.4, INK);
  for (let k = 0; k < 6; k++) P.line(seg(-70, -300 + k * 90, 70, -300 + k * 90), 1, GREY);
  const c = st(0.1, 0.8, a);
  P.line(sub(arc(0, 420, 520, Math.PI * 1.1, Math.PI * 1.9, 80), 0, c), 1.2, BLUE);
  P.line(seg(-360, -400, -360, 420), 1, BLUE, c); P.line(seg(-370, -400, -350, -400), 1, BLUE, c); P.line(seg(-370, 420, -350, 420), 1, BLUE, c);
  P.line(seg(0, -440, 0, 440), 1, RED, st(0.6, 1, a));
};
// 23 · v21 — obeyed and trustworthy: a written charge sealed
const p21: Art = (P, a) => {
  P.line(rect(-260, -380, 520, 640), 2.6, INK);
  for (let l = 0; l < 11; l++) P.line(fn(30, (s) => [lerp(200, -200 + (l === 10 ? 160 : 0), s), -320 + l * 42 + Math.sin(s * 40 + l) * 3]), 1.3, INK);
  const d = io(st(0.1, 0.7, a)), y = lerp(-520, 160, d);
  P.line(rect(-50, y - 170, 100, 120), 2.4, GREY, 1 - st(0.7, 1, a)); P.line(rect(-80, y - 50, 160, 40), 2.4, GREY, 1 - st(0.7, 1, a));
  const s = st(0.65, 0.85, a);
  if (s > 0) { P.line(circle(0, 160, 70, 60), 3.4, RED, s); for (const q of khatam(0, 160, 46, 0)) P.line(q, 2, RED, s); }
};
// 24 · v22 — not mad: a spirit level whose bubble settles dead centre
const p22: Art = (P, a, T) => {
  P.line(rect(-420, -40, 840, 110), 3, INK); P.line(rect(-120, -10, 240, 50), 2, INK);
  for (const x of [-30, 30]) P.line(seg(x, -10, x, 40), 1.4, RED);
  const c = io(st(0.05, 0.85, a)), bx = lerp(Math.sin(T * 5.3) * 80 + noise1(T * 3, 4) * 30, 0, c);
  P.line(arc(bx, 15, 26, 0, TAU, 30, 14), 2.4, c > 0.95 ? RED : INK);
  P.line(fn(120, (s) => [lerp(-420, 420, s), 200 + (noise1(s * 14, 7) * 90 + Math.sin(s * 50) * 20) * (1 - c)]), 1.6, GREY);
};
// 25 · v23 — he saw him on the clear horizon: survey lines to one point on an open horizon
const p23: Art = (P, a) => {
  const e = io(st(0, 0.6, a));
  P.line(seg(-440 * e, 120, 440 * e, 120), 3, INK);
  const vp: [number, number] = [120, 120];
  P.line(poly([[-330, 330], [-300, 230], [-270, 330]]), 2, INK); P.line(rect(-320, 205, 40, 26), 2, INK);
  for (let i = 0; i < 9; i++) P.line(seg(-300, 218, lerp(-440, 440, i / 8), lerp(-440, 400, i % 2 ? 0.2 : 0.05) * 0), 1, BLUE, 0.35 * e);
  P.line(seg(-300, 218, vp[0], vp[1]), 1.6, RED, st(0.4, 0.8, a));
  P.line(circle(vp[0], vp[1], 12, 24), 2, RED, st(0.6, 0.9, a));
  for (let i = 0; i < 7; i++) P.line(seg(-440, 120 - 50 - i * 46, 440, 120 - 50 - i * 46), 1, GREY, (0.5 - i * 0.06) * e);
};
// 26 · v24 — he does not withhold: a well drawing water up and channels carrying it to every field
const p24: Art = (P, a) => {
  P.line(rect(-110, -40, 220, 140), 2.6, INK); P.line(seg(-130, -40, -130, -300), 2.6, INK); P.line(seg(130, -40, 130, -300), 2.6, INK); P.line(seg(-150, -300, 150, -300), 2.6, INK);
  P.line(circle(0, -300, 22, 24), 2, INK);
  const up = io(st(0, 0.45, a)), by = lerp(60, -200, up);
  P.line(seg(0, -278, 0, by - 40), 1.2, INK); P.line(poly([[-30, by - 40], [30, by - 40], [22, by + 10], [-22, by + 10]], true), 2.2, RED);
  const fl = st(0.45, 1, a);
  for (let k = 0; k < 6; k++) { const x = lerp(-380, 380, k / 5); P.line(sub(quad(0, 100, x * 0.5, 180, x, 380, 20), 0, fl), 2, BLUE); P.line(rect(x - 40, 380, 80, 40), 1.6, INK); }
};
// 27 · v25 — not the word of an accursed devil: one straight line passes a barrier that tangles cannot cross
const p25: Art = (P, a, T) => {
  for (let i = 0; i < 15; i++) P.line(seg(-20 + 0, -420 + i * 60, 20, -420 + i * 60), 2, INK);
  P.line(seg(0, -440, 0, 440), 3, INK, 0.25);
  const s = io(st(0, 0.6, a)); P.line(seg(-440, 0, lerp(-440, 440, s), 0), 3.4, RED);
  for (let k = 0; k < 5; k++) { const cy = -330 + k * 160, f = st(0.3 + k * 0.08, 0.9, a); P.line(xf(fn(80, (q) => [-200 + Math.cos(q * 19 + k) * 60 * (1 - q * 0.3) + q * 150, Math.sin(q * 23 + k) * 40]), -40, cy + f * 300), 1.4, GREY, 1 - f); }
};
// 28 · v26 — so where are you going? a compass whose needle swings, then settles
const p26: Art = (P, a, T) => {
  P.line(circle(0, 0, 330, 120), 3, INK); P.line(circle(0, 0, 300, 120), 1.2, INK);
  for (let i = 0; i < 32; i++) { const an = i / 32 * TAU, l = i % 8 ? (i % 4 ? 12 : 24) : 40; P.line(seg(Math.cos(an) * 300, Math.sin(an) * 300, Math.cos(an) * (300 - l), Math.sin(an) * (300 - l)), 1.4, INK); }
  P.line(star(0, 0, 230, 40, 4, 0), 1.4, GREY);
  const c = io(st(0.1, 0.95, a)), ang = lerp(T * 4.2 + Math.sin(T * 2.7) * 2, -Math.PI / 2, c);
  P.line(poly([[Math.cos(ang) * 250, Math.sin(ang) * 250], [Math.cos(ang + 1.57) * 22, Math.sin(ang + 1.57) * 22], [Math.cos(ang + Math.PI) * 180, Math.sin(ang + Math.PI) * 180], [Math.cos(ang - 1.57) * 22, Math.sin(ang - 1.57) * 22]], true), 2.6, RED);
  P.line(circle(0, 0, 10, 16), 2, INK);
};
// 29 · v25 repeated — a lamp whose light drives the scribbled dark back
const p25b: Art = (P, a, T) => {
  P.line(fn(60, (s) => { const an = Math.PI + s * Math.PI; return [Math.cos(an) * 150, 240 - Math.sin(an) * 60]; }), 2.6, INK);
  P.line(quad(-150, 240, 0, 330, 150, 240), 2.6, INK); P.line(quad(150, 240, 230, 220, 260, 180), 2.4, INK); P.line(seg(-60, 300, 60, 300), 2, INK);
  const g = io(st(0, 0.7, a));
  P.line(fn(30, (s) => [-150 - s * 40 + Math.sin(s * 6) * 6, 230 - s * 60 - Math.sin(s * Math.PI) * 40]), 2.6, RED);
  for (let i = 0; i < 14; i++) { const an = -Math.PI + (i + 0.5) / 14 * Math.PI; P.line(seg(-170 + Math.cos(an) * 30, 150 + Math.sin(an) * 30, -170 + Math.cos(an) * (40 + 330 * g), 150 + Math.sin(an) * (40 + 330 * g)), 1.2, RED, 0.6); }
  for (let k = 0; k < 7; k++) { const cx = lerp(-380, 380, rnd(k, 1)), cy = lerp(-420, -80, rnd(k, 2)), f = st(0.2 + k * 0.05, 0.85, a); const dx = cx + 170, dy = cy - 150, L = Math.hypot(dx, dy); P.line(xf(fn(60, (q) => [Math.cos(q * 17 + k) * 40, Math.sin(q * 21 + k) * 30]), cx + dx / L * f * 300, cy + dy / L * f * 300), 1.4, INK, 1 - f); }
};
// 30 · v26 repeated — a signpost of many ways; one arrow lights, pointing straight up
const p26b: Art = (P, a) => {
  P.line(seg(0, 420, 0, -380), 3.4, INK); P.line(seg(-80, 420, 80, 420), 3, INK);
  const ang = [-0.5, 0.35, -2.7, 2.9, 0.9, -1.0];
  ang.forEach((an, i) => { const y = -300 + i * 90; P.line(xf(poly([[0, -18], [170, -18], [200, 0], [170, 18], [0, 18]], true), 0, y, an * 0.5 * (i % 2 ? 1 : -1)), 2, INK); });
  const s = st(0.35, 0.8, a);
  P.line(poly([[0, -380], [0, -440]]), 3.4, RED, s); P.line(poly([[-24, -410], [0, -446], [24, -410]]), 3.4, RED, s);
};
// 31 · v27 — a reminder to all the worlds: ripples spreading over a world graticule
const p27: Art = (P, a) => {
  const R = 400, ry = 230;
  P.line(arc(0, 0, R, 0, TAU, 140, ry), 3, INK);
  for (let m = 1; m < 8; m++) { const x = lerp(-1, 1, m / 8); P.line(arc(0, 0, Math.abs(x) * R, x < 0 ? Math.PI / 2 : -Math.PI / 2, x < 0 ? Math.PI * 1.5 : Math.PI / 2, 60, ry), 1, GREY); }
  for (let p = 1; p < 6; p++) { const y = lerp(-ry, ry, p / 6); const w = R * Math.sqrt(1 - (y / ry) ** 2); P.line(seg(-w, y, w, y), 1, GREY); }
  for (let r = 0; r < 6; r++) { const f = clamp(a * 1.4 - r * 0.12); if (f <= 0) continue; P.line(arc(0, 0, R * f, 0, TAU, 120, ry * f), 1.8, RED, 1 - f * 0.7); }
  P.line(circle(0, 0, 8, 16), 3, RED);
};
// 32 · v28 — whoever wills to go straight: a plumb line swinging, then hanging true
const p28: Art = (P, a, T) => {
  P.line(seg(-200, -420, 200, -420), 3.4, INK); P.line(rect(-20, -440, 40, 20), 2, INK);
  P.line(seg(0, -420, 0, 380), 1.2, RED, st(0.5, 0.9, a));
  const sw = (1 - io(st(0, 0.85, a))) * 0.5 * Math.sin(T * 3.2), L = 640, bx = Math.sin(sw) * L, by = -420 + Math.cos(sw) * L;
  P.line(seg(0, -420, bx, by), 1.6, INK);
  P.line(xf(poly([[0, 0], [-28, 30], [-16, 90], [0, 130], [16, 90], [28, 30]], true), bx, by, -sw), 2.6, INK);
  for (let k = 0; k < 9; k++) P.line(seg(-30, -330 + k * 90, -12, -330 + k * 90), 1.2, BLUE);
};

export const PAPER_ART: Art[] = [p19, p20, p21, p22, p23, p24, p25, p26, p25b, p26b, p27, p28];

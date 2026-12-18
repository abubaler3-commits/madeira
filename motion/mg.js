// al-Inshiqaq as clean motion graphics: flat vector shapes, line draw-ons, eased pops, particles.
// Every frame is a pure function of (scene, local time t in seconds). Art sits in the top ~55%; the verse text below.
'use strict';
const W = 1080, H = 1920, CX = 540, CY = 620, TAU = Math.PI * 2;
const P = { bg0: '#0b1020', bg1: '#141c36', gold: '#f2b84b', goldL: '#ffd98a', cream: '#f4ead6', teal: '#3fc1b0', rose: '#ff7a6b', dim: '#2a3558', ink: '#060914' };
function RNG(s) { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, b) => cl((t - a) / (b - a));
const eOut = x => 1 - Math.pow(1 - x, 3), eIn = x => x * x * x, eIO = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const eBack = x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const lerp = (a, b, x) => a + (b - a) * x;

function bg(g, t, hue = 0) {
  const gr = g.createRadialGradient(CX, CY, 50, CX, CY, 1300); gr.addColorStop(0, P.bg1); gr.addColorStop(1, P.bg0); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // slow drifting dust for depth
  const r = RNG(9); g.fillStyle = 'rgba(244,234,214,0.35)';
  for (let i = 0; i < 70; i++) { const x = (r() * W + t * (6 + 10 * r())) % W, y = (r() * H * 0.6 + 40 - t * (3 + 4 * r()) + H) % (H * 0.62), s = 1 + 2 * r(); g.globalAlpha = 0.15 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2 + i)); g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); }
  g.globalAlpha = 1;
}
function drawPath(g, pts, k, col, lw) { // stroke the first k (0..1) of a polyline
  let L = 0; const d = []; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); d.push(l); L += l; }
  let rem = L * k; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length && rem > 0; i++) { const f = Math.min(1, rem / d[i - 1]); g.lineTo(lerp(pts[i - 1][0], pts[i][0], f), lerp(pts[i - 1][1], pts[i][1], f)); rem -= d[i - 1]; }
  g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
}
function glow(g, col, b, fn) { g.save(); g.shadowColor = col; g.shadowBlur = b; fn(); g.restore(); }
function star(g, x, y, R, rot = 0) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = rot + i * Math.PI / 4, q = i % 2 ? R * 0.42 : R; g.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); } g.closePath(); }
function burst(g, x, y, t, n, seed, col, spd = 420, life = 1.4) {
  if (t < 0 || t > life) return; const r = RNG(seed);
  for (let i = 0; i < n; i++) { const a = r() * TAU, v = spd * (0.4 + 0.6 * r()), k = eOut(t / life); const px = x + Math.cos(a) * v * k, py = y + Math.sin(a) * v * k + 120 * k * k * r();
    g.globalAlpha = 1 - t / life; g.fillStyle = col; g.beginPath(); g.arc(px, py, 2 + 4 * r() * (1 - k), 0, TAU); g.fill(); }
  g.globalAlpha = 1;
}
function rings(g, x, y, t, col, n = 3, R = 260, per = 1.2) {
  for (let i = 0; i < n; i++) { const k = ((t / per + i / n) % 1); g.globalAlpha = (1 - k) * 0.6; g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); g.arc(x, y, R * (0.4 + k), 0, TAU); g.stroke(); }
  g.globalAlpha = 1;
}
function label(g, txt, x, y, t, col = P.cream, size = 34) { // small Danish/English caption chip (optional)
  const k = eOut(seg(t, 0, 0.5)); g.globalAlpha = k; g.font = `600 ${size}px sans-serif`; g.textAlign = 'center'; g.fillStyle = col; g.fillText(txt, x, y + 20 * (1 - k)); g.globalAlpha = 1;
}

// ---------------------------------------------------------------- v1: the sky splits
function v1(g, t) {
  bg(g, t);
  const R = 330, pop = eBack(seg(t, 0, 0.7));
  // the sky: a disc of night with stars
  const crack = []; for (let i = 0; i <= 16; i++) { const y = CY - R + i * (2 * R / 16); crack.push([CX + (i % 2 ? 26 : -26) * Math.sin(i * 0.9 + 0.3) + 10 * Math.sin(i * 2.1), y]); }
  const open = eIO(seg(t, 1.7, 3.0)) * 70;
  const half = (side) => {
    g.save(); g.translate(side * open, 0);
    g.beginPath(); if (side < 0) { g.moveTo(CX, CY - R - 4); g.arc(CX, CY, R, -Math.PI / 2, Math.PI / 2, true); for (let i = crack.length - 1; i >= 0; i--) g.lineTo(crack[i][0], crack[i][1]); }
    else { g.moveTo(CX, CY - R - 4); g.arc(CX, CY, R, -Math.PI / 2, Math.PI / 2, false); for (let i = crack.length - 1; i >= 0; i--) g.lineTo(crack[i][0], crack[i][1]); }
    g.closePath(); g.save(); g.clip();
    const gr = g.createLinearGradient(0, CY - R, 0, CY + R); gr.addColorStop(0, '#22306a'); gr.addColorStop(1, '#0f1636'); g.fillStyle = gr; g.fillRect(CX - R - 10, CY - R - 10, 2 * R + 20, 2 * R + 20);
    const r = RNG(3); for (let i = 0; i < 60; i++) { const x = CX + (r() - 0.5) * 2 * R, y = CY + (r() - 0.5) * 2 * R, s = 2 + 5 * r() ** 3; g.fillStyle = P.cream; g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 + i); star(g, x, y, s * 1.6); g.fill(); }
    g.globalAlpha = 1; g.restore();
    g.lineWidth = 6; g.strokeStyle = P.gold; g.stroke(); g.restore();
  };
  g.save(); g.translate(CX, CY); g.scale(pop, pop); g.translate(-CX, -CY);
  // light behind the split
  if (open > 0) glow(g, P.goldL, 80, () => { g.fillStyle = P.goldL; g.globalAlpha = open / 70; g.beginPath(); g.moveTo(crack[0][0] - open, crack[0][1]); crack.forEach(p => g.lineTo(p[0] + open, p[1])); for (let i = crack.length - 1; i >= 0; i--) g.lineTo(crack[i][0] - open, crack[i][1]); g.fill(); g.globalAlpha = 1; });
  if (open > 0) { g.save(); g.globalAlpha = open / 70 * 0.5; g.strokeStyle = P.goldL; g.lineWidth = 3; for (let i = 0; i < 14; i++) { const a = -Math.PI / 2 + (i - 6.5) * 0.18, L = 520 + 60 * Math.sin(t * 4 + i); g.beginPath(); g.moveTo(CX + 30 * Math.cos(a), CY + 30 * Math.sin(a)); g.lineTo(CX + L * Math.cos(a) * 0.6, CY - L); g.stroke(); } g.restore(); }
  half(-1); half(1);
  // the crack draws itself, gold, before it opens
  if (open < 5) glow(g, P.gold, 30, () => drawPath(g, crack, eOut(seg(t, 0.8, 1.7)), P.goldL, 7));
  g.restore();
  burst(g, CX, CY, t - 1.75, 60, 5, P.goldL, 520);
}
// ---------------------------------------------------------------- v4: the earth throws out what is in it and is emptied
function v4(g, t) {
  bg(g, t);
  const gy = CY + 200, pop = eOut(seg(t, 0, 0.6));
  // ground line draws across
  glow(g, P.teal, 20, () => drawPath(g, [[90, gy], [990, gy]], pop, P.teal, 6));
  const xs = [260, 540, 820];
  xs.forEach((x, i) => {
    const t0 = 0.8 + i * 0.35, k = eBack(seg(t, t0 - 0.5, t0)), open = eOut(seg(t, t0 + 0.6, t0 + 1.1)), flat = eIO(seg(t, 3.2, 4.0));
    const w = 170, h = 150 * k * (1 - flat);
    // mound (arched grave) rising from the line, then opening
    g.save(); g.beginPath(); g.moveTo(x - w / 2, gy); g.lineTo(x - w / 2, gy - h * 0.55); g.quadraticCurveTo(x - w / 2, gy - h, x, gy - h); g.quadraticCurveTo(x + w / 2, gy - h, x + w / 2, gy - h * 0.55); g.lineTo(x + w / 2, gy); g.closePath();
    g.fillStyle = P.dim; g.fill(); g.lineWidth = 5; g.strokeStyle = P.cream; g.stroke();
    // the opening: a dark slot that widens
    g.fillStyle = P.ink; g.beginPath(); g.ellipse(x, gy - h * 0.55, w * 0.32 * open, 18 * open + 0.1, 0, 0, TAU); g.fill(); g.restore();
    // the lid flies up and off
    if (open > 0 && flat < 1) { g.save(); g.translate(x + 120 * open * (i - 1 || 0.6), gy - h - 40 - 220 * open + 300 * open * open); g.rotate((i - 1 || 1) * 1.4 * open); g.fillStyle = P.cream; g.globalAlpha = 1 - flat; g.fillRect(-60, -10, 120, 20); g.restore(); g.globalAlpha = 1; }
    burst(g, x, gy - h * 0.55, t - t0 - 0.6, 34, 10 + i, '#c89a6a', 300, 1.6);
  });
  // what remains: a level, emptied line, a soft pulse along it
  const f = seg(t, 3.6, 4.4); if (f > 0) { g.globalAlpha = 0.6 * (1 - f); g.fillStyle = P.teal; g.fillRect(90 + 900 * f - 40, gy - 3, 80, 6); g.globalAlpha = 1; }
}
// ---------------------------------------------------------------- v18: the moon becomes full
function v18(g, t) {
  bg(g, t);
  const R = 220, k = eIO(seg(t, 0.4, 2.6));
  // stars around, twinkling in
  const r = RNG(18); for (let i = 0; i < 40; i++) { const a = r() * TAU, d = 330 + 240 * r(); g.globalAlpha = seg(t, 0.1 * i % 1.5, 0.1 * i % 1.5 + 0.4) * (0.5 + 0.5 * Math.sin(t * 3 + i)); g.fillStyle = P.cream; star(g, CX + d * Math.cos(a), CY + d * Math.sin(a) * 0.8, 3 + 6 * r() ** 2, t * 0.5); g.fill(); }
  g.globalAlpha = 1;
  // moon: crescent -> full, by sliding the shadow disc away
  glow(g, P.goldL, 60 * k + 10, () => { g.fillStyle = P.goldL; g.beginPath(); g.arc(CX, CY, R, 0, TAU); g.fill(); });
  g.save(); g.beginPath(); g.arc(CX, CY, R + 1, 0, TAU); g.clip(); g.fillStyle = P.bg1; g.beginPath(); g.arc(CX - lerp(70, 2 * R + 30, k), CY - 10, R * 1.02, 0, TAU); g.fill(); g.restore();
  // craters fade in as it fills
  g.globalAlpha = 0.18 * k; g.fillStyle = '#b0884a'; for (const [dx, dy, s] of [[-60, -40, 40], [50, 30, 55], [-20, 90, 30], [80, -80, 25]]) { g.beginPath(); g.arc(CX + dx, CY + dy, s, 0, TAU); g.fill(); } g.globalAlpha = 1;
  g.lineWidth = 5; g.strokeStyle = P.gold; g.beginPath(); g.arc(CX, CY, R, 0, TAU); g.stroke();
  // when full: rings pulse out
  if (k >= 1) rings(g, CX, CY, t - 2.6, P.gold, 3, 330, 1.6);
  // a calm sea line with the moon path
  const sy = CY + 380; drawPath(g, [[120, sy], [960, sy]], eOut(seg(t, 0.2, 1.0)), P.dim, 4);
  for (let i = 0; i < 6; i++) { const w = (60 + i * 26) * k; g.globalAlpha = 0.8 * k; g.fillStyle = P.goldL; g.fillRect(CX - w / 2, sy + 18 + i * 18, w, 5); } g.globalAlpha = 1;
}
const SCENES = { v1, v4, v18 };
if (typeof module !== 'undefined') module.exports = { SCENES, W, H };
else window.MG = { SCENES };

// al-Inshiqaq "Miniaturen": each verse painted as an illuminated Persian/Islamic miniature (no figures).
// Pure 2D canvas, deterministic: every frame is a function of (scene, t).
'use strict';
const W = 1080, H = 1920;
function RNG(s) { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const TAU = Math.PI * 2;
const C = {
  ink: '#2a1a12', gold: '#d9a441', goldL: '#f3d27a', goldD: '#8a5a1c', lapis: '#1d2f6f', lapisD: '#101a44', lapisL: '#3f5bb0',
  vermil: '#c2412d', jade: '#3f8a6b', jadeL: '#8cc3a0', rose: '#e7a7a0', sand: '#e8cf9e', sandD: '#b8935a', bone: '#f4ead2',
  sky: '#cfe0f0', plum: '#7a4a6a', ochre: '#c98a3a', teal: '#2f7f86', silver: '#cfd6dc',
};
// ------------------------------------------------------------------ texture helpers
function paperTex(g, x, y, w, h, base, seed, amt = 0.06) {
  g.fillStyle = base; g.fillRect(x, y, w, h);
  const r = RNG(seed); g.save(); g.globalAlpha = amt;
  for (let i = 0; i < w * h / 900; i++) { g.fillStyle = r() < 0.5 ? '#000' : '#fff'; g.fillRect(x + r() * w, y + r() * h, 1 + r() * 2, 1 + r() * 2); }
  g.restore();
}
function goldLeaf(g, path, seed, base = C.gold) {
  g.save(); g.clip(path); const b = { x: 0, y: 0, w: W, h: H };
  const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, C.goldL); gr.addColorStop(0.45, base); gr.addColorStop(1, C.goldD);
  g.fillStyle = gr; g.fillRect(b.x, b.y, b.w, b.h);
  const r = RNG(seed); g.globalAlpha = 0.18;
  for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? C.goldD : '#fff6cf'; const s = 2 + r() * 9; g.fillRect(r() * W, r() * H, s, s * (0.3 + r())); }
  g.restore();
}
// ------------------------------------------------------------------ ornament
function star8(g, x, y, R, r, rot = 0) { g.beginPath(); for (let i = 0; i < 16; i++) { const a = rot + i * Math.PI / 8, q = i % 2 ? r : R; g.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); } g.closePath(); }
function rosette(g, x, y, R, seed, cols) {
  star8(g, x, y, R, R * 0.62); g.fillStyle = cols[0]; g.fill(); g.lineWidth = 1.6; g.strokeStyle = C.ink; g.stroke();
  star8(g, x, y, R * 0.6, R * 0.38, Math.PI / 8); g.fillStyle = cols[1]; g.fill(); g.stroke();
  g.beginPath(); g.arc(x, y, R * 0.2, 0, TAU); g.fillStyle = cols[2]; g.fill(); g.stroke();
}
function vine(g, x0, y0, x1, y1, amp, n, col, lw, seed) {
  // a scrolling arabesque vine with curling leaves
  const r = RNG(seed); g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round';
  g.beginPath(); for (let i = 0; i <= 200; i++) { const t = i / 200, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + amp * Math.sin(t * n * TAU); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
  for (let k = 0; k < n * 2; k++) {
    const t = (k + 0.5) / (n * 2), x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + amp * Math.sin(t * n * TAU), s = k % 2 ? 1 : -1;
    g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 10 * s, y - 14 * s, x + 26 * s, y - 6 * s, x + 20 * s, y + 6 * s); g.bezierCurveTo(x + 14 * s, y + 10 * s, x + 6 * s, y + 4 * s, x, y);
    g.fillStyle = col; g.fill();
  }
}
function frame(g, x, y, w, h, seed) {
  // illuminated border: ink rule, gold band with lapis cartouches, rosettes at corners, fine vine
  const p = new Path2D(); p.rect(x - 46, y - 46, w + 92, h + 92); p.rect(x, y, w, h); g.save(); g.fillStyle = '#000'; goldLeaf(g, new Path2D(`M${x - 46} ${y - 46}h${w + 92}v${h + 92}h${-(w + 92)}z M${x} ${y}v${h}h${w}v${-h}z`), seed); g.restore();
  g.save(); g.lineWidth = 3; g.strokeStyle = C.ink; g.strokeRect(x - 46, y - 46, w + 92, h + 92); g.strokeRect(x, y, w, h); g.lineWidth = 1.2; g.strokeRect(x - 38, y - 38, w + 76, h + 76); g.strokeRect(x - 8, y - 8, w + 16, h + 16);
  // lapis band with a running vine
  g.fillStyle = C.lapis; g.fillRect(x - 32, y - 32, w + 64, 20); g.fillRect(x - 32, y + h + 12, w + 64, 20); g.fillRect(x - 32, y - 32, 20, h + 64); g.fillRect(x + w + 12, y - 32, 20, h + 64);
  vine(g, x - 20, y - 22, x + w + 20, y - 22, 4, 14, C.goldL, 1.6, seed); vine(g, x - 20, y + h + 22, x + w + 20, y + h + 22, 4, 14, C.goldL, 1.6, seed + 1);
  g.save(); g.translate(x - 22, y - 20); g.rotate(Math.PI / 2); vine(g, 0, 0, h + 40, 0, 4, 22, C.goldL, 1.6, seed + 2); g.restore();
  g.save(); g.translate(x + w + 22, y - 20); g.rotate(Math.PI / 2); vine(g, 0, 0, h + 40, 0, 4, 22, C.goldL, 1.6, seed + 3); g.restore();
  for (const [cx, cy] of [[x - 22, y - 22], [x + w + 22, y - 22], [x - 22, y + h + 22], [x + w + 22, y + h + 22]]) rosette(g, cx, cy, 30, seed, [C.goldL, C.vermil, C.lapis]);
  g.restore();
}
// ------------------------------------------------------------------ landscape motifs of the miniature
function blob(r, cx, cy, rx, ry, n = 9, j = 0.25) { const pts = []; const o = r() * TAU; for (let i = 0; i < n; i++) { const a = o + i * TAU / n, q = 1 + j * (r() - 0.5) * 2; pts.push([cx + rx * q * Math.cos(a), cy + ry * q * Math.sin(a)]); } return pts; }
function smooth(g, pts) { g.beginPath(); const n = pts.length; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (!i) { const z = pts[n - 1]; g.moveTo((z[0] + a[0]) / 2, (z[1] + a[1]) / 2); } g.quadraticCurveTo(a[0], a[1], m[0], m[1]); } g.closePath(); }
function spongeRock(g, x, y, w, h, seed, cols) {
  // the "sponge" rocks of Persian painting: stacked lobes, each lobe shaded inside with contour rings
  const r = RNG(seed), lobes = [];
  for (let i = 0; i < 14; i++) { const t = r(); lobes.push([x + (r() - 0.5) * w * (1 - t * 0.6), y - t * h, w * (0.22 + 0.2 * r()) * (1 - 0.5 * t), h * (0.16 + 0.12 * r())]); }
  lobes.sort((a, b) => a[1] - b[1]);
  for (const [lx, ly, rx, ry] of lobes.reverse()) {
    const pts = blob(r, lx, ly, rx, ry, 10, 0.3); const col = cols[Math.floor(r() * cols.length)];
    smooth(g, pts); g.fillStyle = col; g.fill(); g.lineWidth = 2; g.strokeStyle = C.ink; g.stroke();
    for (let k = 1; k <= 3; k++) { g.save(); g.translate(lx, ly + ry * 0.12 * k); g.scale(1 - 0.22 * k, 1 - 0.22 * k); g.translate(-lx, -ly); smooth(g, pts); g.globalAlpha = 0.28; g.lineWidth = 1.4; g.strokeStyle = C.ink; g.stroke(); g.restore(); }
    g.save(); smooth(g, pts); g.clip(); const gr = g.createLinearGradient(lx, ly - ry, lx, ly + ry); gr.addColorStop(0, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(0,0,0,0.22)'); g.fillStyle = gr; g.fillRect(lx - rx * 2, ly - ry * 2, rx * 4, ry * 4); g.restore();
  }
}
function cypress(g, x, y, h, seed) {
  const w = h * 0.16; g.beginPath(); g.moveTo(x, y - h); g.bezierCurveTo(x + w * 1.2, y - h * 0.6, x + w, y - h * 0.1, x, y); g.bezierCurveTo(x - w, y - h * 0.1, x - w * 1.2, y - h * 0.6, x, y - h); g.fillStyle = '#1f4d3a'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = C.ink; g.stroke();
  const r = RNG(seed); g.strokeStyle = '#3e7a5a'; g.lineWidth = 1.2; for (let i = 0; i < 26; i++) { const t = 0.08 + 0.85 * r(), ww = w * Math.sin(t * Math.PI) * 0.9; const yy = y - h * (1 - t); g.beginPath(); g.moveTo(x - ww * 0.6, yy); g.quadraticCurveTo(x, yy - 6, x + ww * 0.6, yy); g.stroke(); }
}
function blossom(g, x, y, s, seed, flower = '#f6d6dc') {
  const r = RNG(seed); g.strokeStyle = C.ink; g.lineWidth = 3 * s; g.lineCap = 'round';
  const br = (x0, y0, a, L, d) => { if (d > 4 || L < 6) return; const x1 = x0 + L * Math.cos(a), y1 = y0 + L * Math.sin(a); g.strokeStyle = '#4a2f22'; g.lineWidth = Math.max(1, (5 - d) * 1.3 * s); g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + 6 * (r() - 0.5), (y0 + y1) / 2, x1, y1); g.stroke();
    if (d >= 2) for (let k = 0; k < 4; k++) { const fx = x1 + 14 * s * (r() - 0.5), fy = y1 + 14 * s * (r() - 0.5); g.fillStyle = flower; g.beginPath(); for (let p = 0; p < 5; p++) { const pa = p * TAU / 5; g.ellipse(fx + 3 * s * Math.cos(pa), fy + 3 * s * Math.sin(pa), 2.6 * s, 2.6 * s, 0, 0, TAU); } g.fill(); g.fillStyle = C.gold; g.beginPath(); g.arc(fx, fy, 1.3 * s, 0, TAU); g.fill(); }
    br(x1, y1, a - 0.45 - 0.2 * r(), L * 0.72, d + 1); br(x1, y1, a + 0.45 + 0.2 * r(), L * 0.72, d + 1); };
  br(x, y, -Math.PI / 2, 60 * s, 0);
}
function flowers(g, x, y, w, h, n, seed, cols = ['#f6e7b0', '#e7a7a0', '#fff', '#c2412d']) {
  const r = RNG(seed);
  for (let i = 0; i < n; i++) { const fx = x + r() * w, fy = y + r() * h, s = 0.6 + r() * 0.9;
    g.strokeStyle = '#2f5e3e'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(fx, fy); g.quadraticCurveTo(fx + 4, fy + 8, fx + 1, fy + 16 * s); g.stroke();
    g.fillStyle = cols[i % cols.length]; for (let p = 0; p < 5; p++) { const a = p * TAU / 5; g.beginPath(); g.arc(fx + 3.2 * s * Math.cos(a), fy + 3.2 * s * Math.sin(a), 2.4 * s, 0, TAU); g.fill(); }
    g.fillStyle = C.gold; g.beginPath(); g.arc(fx, fy, 1.4 * s, 0, TAU); g.fill(); }
}
function grassTufts(g, x, y, w, h, n, seed, col = '#2f5e3e') { const r = RNG(seed); g.strokeStyle = col; g.lineWidth = 1.3; for (let i = 0; i < n; i++) { const gx = x + r() * w, gy = y + r() * h; for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(gx, gy); g.quadraticCurveTo(gx + k * 2, gy - 6, gx + k * 4, gy - 10 - r() * 6); g.stroke(); } } }
function chiCloud(g, x, y, s, col = C.bone, line = C.ink, seed = 0) {
  // the curling "tchi" cloud ribbon of Persian painting
  const r = RNG(seed); g.save(); g.translate(x, y); g.scale(s, s);
  g.beginPath(); g.moveTo(-90, 0);
  g.bezierCurveTo(-90, -30, -50, -34, -40, -12); g.bezierCurveTo(-36, -40, 10, -44, 12, -14); g.bezierCurveTo(20, -36, 60, -30, 58, -6);
  g.bezierCurveTo(80, -12, 96, 6, 80, 16); g.bezierCurveTo(40, 22, 0, 10, -20, 18); g.bezierCurveTo(-50, 26, -96, 22, -90, 0); g.closePath();
  g.fillStyle = col; g.fill(); g.lineWidth = 2.2 / s; g.strokeStyle = line; g.stroke();
  g.lineWidth = 1.4 / s; for (const [cx, cy, rr] of [[-62, -6, 12], [-14, -16, 14], [36, -10, 11]]) { g.beginPath(); g.arc(cx, cy, rr, Math.PI * 0.9, Math.PI * 2.3); g.stroke(); g.beginPath(); g.arc(cx + 2, cy + 1, rr * 0.5, Math.PI, Math.PI * 2.2); g.stroke(); }
  g.beginPath(); g.moveTo(80, 16); g.bezierCurveTo(110, 30, 140, 10, 150 + 10 * r(), 26); g.stroke();
  g.restore();
}
function waves(g, x, y, w, h, seed, col = C.lapisL, line = '#e6eef7') {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = col; g.fillRect(x, y, w, h);
  g.strokeStyle = line; g.lineWidth = 1.6; const r = RNG(seed);
  for (let row = 0; row * 18 < h + 20; row++) { const yy = y + row * 18, off = (row % 2) * 14;
    for (let xx = x - 30 + off; xx < x + w + 30; xx += 28) { g.beginPath(); g.arc(xx, yy, 12, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); g.beginPath(); g.arc(xx, yy, 6, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); } }
  g.restore();
}
function starField(g, x, y, w, h, n, seed, maxR = 9) { const r = RNG(seed); for (let i = 0; i < n; i++) { const sx = x + r() * w, sy = y + r() * h, R = 2 + maxR * r() ** 3; star8(g, sx, sy, R, R * 0.45, r()); g.fillStyle = C.goldL; g.fill(); if (R > 6) { g.lineWidth = 1; g.strokeStyle = C.goldD; g.stroke(); } } }
function hillBand(g, pts, base, col, seed, lines = true) {
  g.beginPath(); g.moveTo(pts[0][0], base); for (const p of pts) g.lineTo(p[0], p[1]); g.lineTo(pts[pts.length - 1][0], base); g.closePath();
  g.fillStyle = col; g.fill(); g.lineWidth = 2; g.strokeStyle = C.ink; g.stroke();
  if (lines) { g.save(); g.clip(); g.globalAlpha = 0.18; g.strokeStyle = C.ink; g.lineWidth = 1; for (let k = 1; k < 7; k++) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1] + k * 16) : g.moveTo(p[0], p[1] + k * 16)); g.stroke(); } g.restore(); }
}
function curve(fn, x0, x1, n = 120) { const out = []; for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; out.push([x, fn(x)]); } return out; }

if (typeof module !== 'undefined') module.exports = { W, H, C, RNG, TAU, paperTex, goldLeaf, star8, rosette, vine, frame, spongeRock, cypress, blossom, flowers, grassTufts, chiCloud, waves, starField, hillBand, curve, smooth, blob };

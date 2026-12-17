// Verse paintings for al-Inshiqaq, drawn with mini.js. Each scene: (g, t, u) where u is 0..1 through the verse.
'use strict';
const M = (typeof module !== 'undefined') ? require('./mini.js') : window.MINI;
const { W, H, C, RNG, TAU } = M;
const PX = 80, PY = 262, PW = 920, PH = 730;   // the painted panel; text sits below it

function page(g, seed) {
  M.paperTex(g, 0, 0, W, H, '#1b120d', seed, 0.05);
  // faint gold rules down the page and a lower cartouche field for the text
  g.save(); g.strokeStyle = 'rgba(217,164,65,0.35)'; g.lineWidth = 1.2; g.strokeRect(36, 36, W - 72, H - 72); g.strokeRect(46, 46, W - 92, H - 92); g.restore();
}
function panel(g, seed, draw) {
  g.save(); g.beginPath(); g.rect(PX, PY, PW, PH); g.clip(); draw(); g.restore();
  M.frame(g, PX, PY, PW, PH, seed);
}

// ---------------------------------------------------------------- v1  إذا السماء انشقت : the sky is split open
function v1(g, t = 0, u = 1) {
  page(g, 1);
  panel(g, 11, () => {
    const r = RNG(5);
    // lapis night sky
    const sk = g.createLinearGradient(0, PY, 0, PY + 620); sk.addColorStop(0, C.lapisD); sk.addColorStop(1, C.lapis); g.fillStyle = sk; g.fillRect(PX, PY, PW, 640);
    M.starField(g, PX, PY, PW, 560, 120, 7);
    // the split: a jagged seam from the top down to the far hills, opening (u) onto gold
    const cx = PX + PW * 0.52, op = 0.25 + 0.75 * u;
    const seam = []; for (let i = 0; i <= 40; i++) { const y = PY - 10 + i * 15; seam.push([cx + 60 * Math.sin(i * 0.33) + 12 * ((i % 2) ? 1 : -1), y, (10 + 120 * Math.pow(1 - i / 40, 0.8)) * op]); }
    const crack = new Path2D(); seam.forEach(([x, y, w], i) => i ? crack.lineTo(x - w, y) : crack.moveTo(x - w, y)); for (let i = seam.length - 1; i >= 0; i--) crack.lineTo(seam[i][0] + seam[i][2], seam[i][1]); crack.closePath();
    M.goldLeaf(g, crack, 3);
    // light rays and small chi clouds pouring from the seam
    g.save(); g.clip(crack); for (let i = 0; i < 18; i++) { g.strokeStyle = 'rgba(255,248,214,0.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, PY - 40); g.lineTo(cx + (i - 9) * 30, PY + 620); g.stroke(); } g.restore();
    g.lineWidth = 3; g.strokeStyle = C.ink; g.stroke(crack);
    // torn sky edges: curled lips with gold rim
    for (const [x, y, w] of seam) if (r() < 0.6) { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * w, y); g.quadraticCurveTo(x + s * (w + 18), y + 6, x + s * (w + 8), y + 16); g.strokeStyle = C.goldL; g.lineWidth = 2; g.stroke(); } }
    for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1; M.chiCloud(g, cx + s * (120 + 150 * r()), PY + 80 + 60 * i, 0.55 + 0.35 * r(), '#e9e2f2', C.ink, i); }
    // fragments of the sky falling
    for (let i = 0; i < 26; i++) { const x = cx + (r() - 0.5) * 300, y = PY + 60 + r() * 480, s = 5 + 10 * r(); g.save(); g.translate(x, y); g.rotate(r() * TAU); g.beginPath(); g.moveTo(-s, -s * 0.4); g.lineTo(s, -s * 0.7); g.lineTo(s * 0.5, s * 0.6); g.closePath(); g.fillStyle = C.lapis; g.fill(); g.strokeStyle = C.goldL; g.lineWidth = 1.4; g.stroke(); g.restore(); }
    // the land below, painted high and stacked: far hills, sponge rocks, cypress and blossom, a stream
    const hz = PY + 600;
    M.hillBand(g, M.curve(x => hz - 40 - 30 * Math.sin(x * 0.01) - 18 * Math.sin(x * 0.031), PX, PX + PW), PY + PH, '#c9b38a', 3);
    M.hillBand(g, M.curve(x => hz + 30 - 26 * Math.sin(x * 0.013 + 1) - 12 * Math.sin(x * 0.05), PX, PX + PW), PY + PH, '#a9c59a', 4);
    M.spongeRock(g, PX + 110, hz + 150, 260, 230, 21, ['#d7a9b8', '#b98aa8', '#e8c6c0', '#9a7fa3']);
    M.spongeRock(g, PX + PW - 120, hz + 170, 280, 260, 22, ['#b7c9d9', '#8fa7c4', '#d3dde8', '#a39cc4']);
    M.cypress(g, PX + 240, hz + 200, 220, 2); M.cypress(g, PX + PW - 260, hz + 210, 190, 3);
    M.blossom(g, PX + 380, hz + 230, 1.4, 4); M.blossom(g, PX + 600, hz + 240, 1.2, 5, '#fff2d6');
    const st = new Path2D(); st.moveTo(PX + 400, PY + PH); st.bezierCurveTo(PX + 470, hz + 190, PX + 560, hz + 120, PX + 500, hz + 50); st.lineTo(PX + 530, hz + 50); st.bezierCurveTo(PX + 610, hz + 140, PX + 560, hz + 210, PX + 560, PY + PH); st.closePath();
    g.save(); g.clip(st); M.waves(g, PX + 380, hz + 40, 220, 280, 3, '#7fb0c6', '#e6f2f6'); g.restore(); g.lineWidth = 2; g.strokeStyle = C.ink; g.stroke(st);
    M.grassTufts(g, PX, hz + 120, PW, 120, 140, 6); M.flowers(g, PX + 20, hz + 140, PW - 40, 90, 90, 7);
  });
}

// ---------------------------------------------------------------- v4  وألقت ما فيها وتخلت : the earth throws out what is in it, the graves stand empty
function tomb(g, x, y, w, open, seed) {
  // a raised tomb of glazed tiles; its slab pushed aside and the earth thrown up out of it
  const r = RNG(seed), h = w * 0.32;
  g.fillStyle = '#e9dfc6'; g.fillRect(x - w / 2, y - h, w, h); g.lineWidth = 2; g.strokeStyle = C.ink; g.strokeRect(x - w / 2, y - h, w, h);
  for (let i = 0; i < 6; i++) { const tx = x - w / 2 + 8 + i * (w - 16) / 6, ty = y - h + 10; g.fillStyle = i % 2 ? C.teal : C.lapisL; g.fillRect(tx, ty, (w - 16) / 6 - 4, h - 20); M.star8(g, tx + (w - 16) / 12 - 2, ty + (h - 20) / 2, 7, 3.4); g.fillStyle = C.goldL; g.fill(); }
  // dark opening
  g.fillStyle = '#1a0f0a'; g.beginPath(); g.ellipse(x, y - h, w * 0.42, h * 0.32, 0, 0, TAU); g.fill(); g.stroke();
  // slab slid off and tilted
  g.save(); g.translate(x + w * 0.35 * open, y - h - 8 - 30 * open); g.rotate(0.35 * open); g.fillStyle = '#f1e8d2'; g.fillRect(-w * 0.5, -10, w, 20); g.strokeRect(-w * 0.5, -10, w, 20);
  M.vine(g, -w * 0.45, 0, w * 0.45, 0, 3, 5, C.goldD, 1.3, seed); g.restore();
  // earth thrown out
  for (let i = 0; i < 22; i++) { const a = -Math.PI * (0.12 + 0.76 * r()), d = (30 + 120 * r()) * open; const cx = x + Math.cos(a) * d * 1.2, cy = y - h + Math.sin(a) * d; g.fillStyle = r() < 0.5 ? '#7b5638' : '#5c3f2a'; g.beginPath(); g.ellipse(cx, cy, 4 + 6 * r(), 3 + 4 * r(), r() * 3, 0, TAU); g.fill(); }
  g.strokeStyle = 'rgba(80,55,35,0.5)'; g.lineWidth = 1.2; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(x + (i - 2) * 14, y - h - 20, 30 + 12 * i, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
}
function v4(g, t = 0, u = 1) {
  page(g, 4);
  panel(g, 14, () => {
    // gold dawn sky with tchi clouds
    const sky = new Path2D(); sky.rect(PX, PY, PW, 420); M.goldLeaf(g, sky, 41);
    M.chiCloud(g, PX + 220, PY + 120, 1.0, '#fff7e8', C.ink, 1); M.chiCloud(g, PX + 680, PY + 90, 0.8, '#fff7e8', C.ink, 2); M.chiCloud(g, PX + 520, PY + 230, 0.65, '#fff7e8', C.ink, 3);
    // the earth stretched flat: stacked bands of hills that flatten toward the front
    M.hillBand(g, M.curve(x => PY + 400 - 60 * Math.abs(Math.sin(x * 0.012)) - 18 * Math.sin(x * 0.05), PX, PX + PW), PY + PH, '#d9b9c9', 8);
    M.spongeRock(g, PX + 140, PY + 470, 240, 170, 42, ['#c99ab3', '#e2bfc8', '#a882a6']);
    M.spongeRock(g, PX + PW - 150, PY + 480, 260, 190, 43, ['#b5a2c9', '#d5c4de', '#8f86b6']);
    M.hillBand(g, M.curve(x => PY + 470 + 10 * Math.sin(x * 0.02), PX, PX + PW), PY + PH, '#cdb27a', 9);
    // cypresses of the old graveyard
    for (const [x, hh] of [[PX + 90, 260], [PX + 300, 300], [PX + PW - 300, 280], [PX + PW - 80, 250]]) M.cypress(g, x, PY + 560, hh, x);
    // the graves, all broken open and empty, in two rows
    const rows = [[PY + 600, [PX + 200, PX + 460, PX + 720], 170], [PY + 760, [PX + 130, PX + 400, PX + 660, PX + 880], 200]];
    let k = 0; for (const [y, xs, w] of rows) for (const x of xs) tomb(g, x, y, w, Math.min(1, u * 1.6 - k++ * 0.08), 60 + k);
    M.grassTufts(g, PX, PY + 620, PW, 220, 120, 44, '#6b7a3a'); M.flowers(g, PX + 10, PY + 790, PW - 20, 40, 40, 45);
  });
}

// ---------------------------------------------------------------- v18  والقمر إذا اتسق : the moon when it is full
function v18(g, t = 0, u = 1) {
  page(g, 18);
  panel(g, 18, () => {
    const sk = g.createLinearGradient(0, PY, 0, PY + 560); sk.addColorStop(0, '#0b1233'); sk.addColorStop(1, '#22397a'); g.fillStyle = sk; g.fillRect(PX, PY, PW, 600);
    M.starField(g, PX, PY, PW, 520, 140, 81, 8);
    const mx = PX + PW * 0.5, my = PY + 260 - 50 * u, R = 130;
    // halo: rings of small eight-pointed stars, like an illuminated medallion
    for (let ring = 0; ring < 3; ring++) { const rr = R + 34 + ring * 30, n = 24 + ring * 8; for (let i = 0; i < n; i++) { const a = i * TAU / n + ring * 0.13; M.star8(g, mx + rr * Math.cos(a), my + rr * Math.sin(a), 6 - ring, 2.6 - ring * 0.6); g.fillStyle = ring ? 'rgba(243,210,122,0.7)' : C.goldL; g.fill(); } }
    g.strokeStyle = C.goldL; g.lineWidth = 2; g.beginPath(); g.arc(mx, my, R + 16, 0, TAU); g.stroke(); g.beginPath(); g.arc(mx, my, R + 116, 0, TAU); g.globalAlpha = 0.5; g.stroke(); g.globalAlpha = 1;
    // the full moon: silver leaf with soft maria
    const mg = g.createRadialGradient(mx - 30, my - 30, 10, mx, my, R); mg.addColorStop(0, '#ffffff'); mg.addColorStop(1, '#cdd6e2'); g.fillStyle = mg; g.beginPath(); g.arc(mx, my, R, 0, TAU); g.fill(); g.lineWidth = 3; g.strokeStyle = C.ink; g.stroke();
    const r = RNG(3); g.fillStyle = 'rgba(140,155,180,0.35)'; for (let i = 0; i < 9; i++) { g.beginPath(); M.smooth(g, M.blob(r, mx + (r() - 0.5) * R * 1.1, my + (r() - 0.5) * R * 1.1, 14 + 22 * r(), 10 + 16 * r())); g.fill(); }
    // the sea, wave-patterned, with the moon's path of silver
    const hz = PY + 560;
    M.waves(g, PX, hz, PW, 200, 18, '#2c4c93', '#b9c9ea');
    g.save(); for (let i = 0; i < 12; i++) { const y = hz + 8 + i * 16, w = 30 + i * 9 + 10 * Math.sin(i * 2.3); g.fillStyle = 'rgba(240,244,255,0.85)'; g.beginPath(); g.ellipse(mx + 8 * Math.sin(i * 1.7), y, w, 3.5, 0, 0, TAU); g.fill(); } g.restore();
    // shores: sponge rocks, cypress and palms in the night
    M.spongeRock(g, PX + 120, PY + PH - 20, 300, 260, 82, ['#4b4f86', '#646aa3', '#3a3d6d']);
    M.spongeRock(g, PX + PW - 130, PY + PH - 10, 320, 280, 83, ['#5a4b84', '#7464a0', '#43386a']);
    M.cypress(g, PX + 260, PY + PH - 30, 240, 84); M.cypress(g, PX + PW - 280, PY + PH - 40, 210, 85);
    M.hillBand(g, M.curve(x => PY + PH - 50 + 16 * Math.sin(x * 0.02), PX, PX + PW), PY + PH, '#2a2c52', 86);
    M.flowers(g, PX + 30, PY + PH - 46, PW - 60, 30, 50, 87, ['#e8ecf8', '#c9d3f0', '#f3d27a']);
  });
}

const SCENES = { v1, v4, v18 };
if (typeof module !== 'undefined') module.exports = SCENES; else window.SCENES = SCENES;

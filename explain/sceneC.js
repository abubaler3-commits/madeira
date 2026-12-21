// Verses 19-25 and the outro.
import * as THREE from 'three';
import { studio, MAT, shot, cut, seg, eOut, eIO, lerp, RNG, glowSprite, burst, updBurst, fbm, cl } from './app.js';
import { tree, book, house, limb, rockGeo, arch, streamMat, flame } from './props.js';

const STORM = { wall: 0x464c54, top: '#59626b', mid: '#3a4148', bot: '#1f2428', floor: 0x2a3035, fog: 0x3a4148, key: 0.7, keyC: 0xc8d4e6, hemi: 0.3, env: 0.45, beams: 0.15, rim: 0.8 };
const HALL = { wall: 0xeadfca, top: '#e3dccb', mid: '#c4b89c', bot: '#8d7f63', floor: 0x9c8e70, fog: 0xc4b89c, keyC: 0xfff0d6, beams: 1.2, beamC: 0xfff1d0 };

export const C = {
  // ---- v19: stage after stage (tabaqan 'an tabaq = state after state): tiers rise one on another, each carrying the next state of a tree
  19() {
    const s = studio(); const tiers = [], cols = [0xe8dcc4, 0xd9c9a8, 0xc8b48c, 0xb59f78];
    const st = [{ depth: 2, len: 0.22, rad: 0.025, leaf: 0x8fcf6a, leafSize: 0.1 }, { depth: 3, len: 0.3, rad: 0.035, leaf: 0x5fae4a, leafSize: 0.14 }, { depth: 4, len: 0.36, rad: 0.05, leaf: 0x3f8a3a, leafSize: 0.17 }, { depth: 4, len: 0.38, rad: 0.06, leaf: 0xc98a3a, leafSize: 0.12 }];
    for (let i = 0; i < 4; i++) { const R = 1.9 - i * 0.42, g = new THREE.Group(); const d = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.3, 96), MAT.clay(cols[i], 0.6)); d.position.y = 0.15; d.castShadow = d.receiveShadow = true; g.add(d);
      const lip = new THREE.Mesh(new THREE.TorusGeometry(R, 0.012, 8, 200), MAT.gold()); lip.rotation.x = Math.PI / 2; lip.position.y = 0.3; g.add(lip);
      const tr = tree(190 + i, st[i]); const a = i * 1.7 + 0.5, rr = i < 3 ? R - 0.22 : 0; tr.position.set(Math.cos(a) * rr, 0.3, Math.sin(a) * rr); g.add(tr); g.userData.tr = tr; s.add(g); tiers.push(g); }
    return { s, upd(t) { tiers.forEach((g, i) => { const u = eOut(seg(t, 0.1 + i * 0.6, 0.6 + i * 0.6)); g.position.y = i * 0.3 * u - 0.3 * (1 - u) + 0.0; g.scale.set(1, Math.max(1e-3, u), 1); g.userData.tr.userData.grow(eOut(seg(t, 0.4 + i * 0.6, 1.2 + i * 0.6)), t); });
      cut(t, [[0, u => shot([0.5, 2.6, 9.6 - 0.4 * u], [0, 0.9, 0])], [1.9, u => shot([2.4 - 0.4 * u, 1.6, 7.4], [0, 1.0, 0])]]); } };
  },

  // ---- v20: what holds them back from belief? an open gate full of light, a clear path to it, nothing in the way
  20() {
    const s = studio(HALL); const a = arch(1.0, 1.9, 0.4, MAT.clay(0xf1e8d6, 0.55)); a.position.set(0, 0, -0.9); s.add(a);
    const light = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.9), MAT.glow(0xfff2d0, 2.5)); light.position.set(0, 0.95, -1.08); s.add(light);
    const path = []; for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.24), MAT.clay(i % 2 ? 0x2f6b55 : 0xe9dcc0, 0.5)); m.position.set(0, 0.02, 1.4 - i * 0.32); m.receiveShadow = true; s.add(m); path.push(m); }
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.01, 3.0), new THREE.MeshBasicMaterial({ color: 0xfff1cc, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false })); shaft.position.set(0, 0.06, 0.6); s.add(shaft);
    return { s, upd(t) { const o = eOut(seg(t, 0.2, 1.4)); light.material.emissiveIntensity = 2.5 * o + 0.2; shaft.material.opacity = 0.3 * o; path.forEach((m, i) => { const k = eOut(seg(t, 0.2 + i * 0.1, 0.6 + i * 0.1)); m.position.y = 0.02 - 0.1 * (1 - k); m.visible = k > 0; });
      cut(t, [[0, u => shot([0.0, 1.8, 9.8 - 0.6 * u], [0, 0.9, -0.4])], [1.4, u => shot([1.2, 0.8, 7.0 - 0.4 * u], [0, 0.9, -0.6])]]); } };
  },

  // ---- v21: when the Qur'an is recited to them they do not prostrate: a niche of prayer with an open mushaf on its stand, a prayer rug laid, waiting
  21() {
    const s = studio(HALL); const nich = arch(1.3, 2.2, 0.5, MAT.clay(0xe6dcc6, 0.5)); nich.position.set(0, 0, -1.0); s.add(nich);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.2), new THREE.MeshStandardMaterial({ color: 0x2f6b55, roughness: 0.6 })); back.position.set(0, 1.1, -1.2); s.add(back);
    for (let i = 0; i < 9; i++) { const k = new THREE.Mesh(new THREE.TorusGeometry(0.08 + i * 0.07, 0.01, 6, 48, Math.PI), MAT.gold()); k.position.set(0, 1.55 + 0.03 * i, -1.18); s.add(k); }
    const rugT = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#7a2230'; g.fillRect(0, 0, 256, 512); g.strokeStyle = '#d9b26a'; g.lineWidth = 8; g.strokeRect(14, 14, 228, 484); g.lineWidth = 3; g.strokeRect(30, 30, 196, 452);
      g.fillStyle = '#1f4a3a'; g.beginPath(); g.moveTo(60, 470); g.lineTo(60, 160); g.quadraticCurveTo(60, 70, 128, 50); g.quadraticCurveTo(196, 70, 196, 160); g.lineTo(196, 470); g.closePath(); g.fill(); g.strokeStyle = '#d9b26a'; g.stroke();
      for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#d9b26a' : '#b8404e'; g.beginPath(); g.arc(128, 200 + i * 22, 6, 0, 7); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.9, 1, 1), new THREE.MeshStandardMaterial({ map: rugT, roughness: 0.95 })); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.012, 0.4); rug.receiveShadow = true; s.add(rug);
    const wood = MAT.clay(0x7a4e2c, 0.5), rahl = new THREE.Group(); [-1, 1].forEach(sd => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.02, 0.5), wood); p.position.set(0, 0.3, sd * 0.13); p.rotation.x = sd * 0.75; p.castShadow = true; rahl.add(p); }); rahl.position.set(0, 0, -0.45); s.add(rahl);
    const bk = book({ cover: 0x1f5a3c, w: 0.32, h: 0.44 }); bk.userData.open(0.85); bk.rotation.x = -0.75 + Math.PI / 2 * 0; bk.position.set(0, 0.48, -0.5); bk.rotation.set(0.82, 0, 0); s.add(bk);
    const rays = new THREE.Mesh(new THREE.ConeGeometry(0.7, 2.4, 48, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff1cc, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); rays.position.set(0, 1.6, -0.45); s.add(rays);
    const letters = burst(s, 30, 211, MAT.glow(0xffe8b0, 4), 0.012);
    return { s, upd(t) { const o = eOut(seg(t, 0.3, 1.5)); rays.material.opacity = 0.16 * o; letters.children.forEach((m, i) => { const k = (t * 0.25 + i * 0.033) % 1; m.position.set(Math.sin(i * 2.3) * 0.5 * k, 0.6 + 1.6 * k, -0.45 + Math.cos(i * 1.7) * 0.4 * k); m.visible = t > 0.6; });
      cut(t, [[0, u => shot([0.0, 2.2, 9.8 - 0.4 * u], [0, 1.0, -0.4])], [2.2, u => shot([1.6 - 0.3 * u, 1.3, 7.0], [0, 0.6, -0.4])], [4.0, u => shot([0, 5.0, 6.0 - 0.2 * u], [0, 0.4, -0.2])]]); } };
  },

  // ---- v22: their way is denial and obstinacy: beams of light come to a black faceted block that throws every one aside
  22() {
    const s = studio(STORM); const blk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), new THREE.MeshPhysicalMaterial({ color: 0x15171b, roughness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.5, flatShading: true })); blk.position.y = 0.62; blk.castShadow = true; s.add(blk);
    const beams = [], r = RNG(221); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3, from = new THREE.Vector3(Math.cos(a) * 3.2, 1.0 + (r() - 0.5) * 1.0, Math.sin(a) * 3.2), hit = from.clone().sub(blk.position).setLength(0.75).add(blk.position), out = hit.clone().add(new THREE.Vector3(Math.cos(a + 1.4), 0.4 * (r() - 0.3), Math.sin(a + 1.4)).multiplyScalar(2.6));
      const inB = limb(from, hit, 0.018, 0.018, MAT.glow(0xfff0c8, 4), 8), outB = limb(hit, out, 0.012, 0.005, MAT.glow(0xffd8a0, 2.4), 8), spark = glowSprite(0.5, 0); spark.position.copy(hit); s.add(inB, outB, spark); beams.push({ inB, outB, spark, t0: 0.2 + i * 0.3 }); }
    return { s, upd(t) { blk.rotation.set(0.3, t * 0.3, 0.1); beams.forEach(b => { const k = seg(t, b.t0, b.t0 + 0.35), q = seg(t, b.t0 + 0.35, b.t0 + 0.7); b.inB.scale.y = Math.max(1e-3, k); b.outB.scale.y = Math.max(1e-3, q); b.inB.visible = k > 0; b.outB.visible = q > 0; b.spark.material.opacity = q > 0 ? 0.8 : 0; });
      cut(t, [[0, u => shot([0.4, 2.0, 9.6 - 0.4 * u], [0, 1.0, 0])], [1.6, u => shot([-2.2 + 0.4 * u, 1.2, 7.2], [0, 1.0, 0])]]); } };
  },

  // ---- v23: what they hide in their breasts is known: a shut and locked chest, and the light of what is inside shows through every seam
  23() {
    const s = studio(); const wood = new THREE.MeshPhysicalMaterial({ color: 0x5a3820, roughness: 0.55, clearcoat: 0.4 }), brass = MAT.gold(), ch = new THREE.Group(); s.add(ch);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 0.85), wood); body.position.y = 0.35; body.castShadow = body.receiveShadow = true; ch.add(body);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.425, 0.425, 1.4, 48, 1, false, 0, Math.PI), wood); lid.rotation.set(0, 0, Math.PI / 2); lid.rotation.order = 'ZYX'; lid.position.y = 0.7; lid.castShadow = true; ch.add(lid);
    for (const x of [-0.5, 0, 0.5]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 0.87), brass); b.position.set(x, 0.35, 0); ch.add(b); const bl = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.035, 8, 32, Math.PI), brass); bl.rotation.y = Math.PI / 2; bl.position.set(x, 0.7, 0); ch.add(bl); }
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.06), brass); lock.position.set(0, 0.6, 0.45); ch.add(lock); const sh = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 8, 24, Math.PI), brass); sh.position.set(0, 0.74, 0.45); ch.add(sh);
    const seam = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.02, 0.87), MAT.glow(0xffd890, 0)); seam.position.y = 0.705; ch.add(seam);
    const keyh = new THREE.Mesh(new THREE.CircleGeometry(0.025, 16), MAT.glow(0xffd890, 0)); keyh.position.set(0, 0.58, 0.481); ch.add(keyh);
    const rays = []; for (let i = 0; i < 10; i++) { const r = new THREE.Mesh(new THREE.PlaneGeometry(0.04, 2.0), new THREE.MeshBasicMaterial({ color: 0xffe6b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); r.geometry.translate(0, 1.0, 0); r.position.set(-0.6 + i * 0.133, 0.71, 0.3 * Math.sin(i * 2)); r.rotation.z = (i - 4.5) * 0.08; s.add(r); rays.push(r); }
    return { s, upd(t) { const g = eOut(seg(t, 0.6, 2.2)); seam.material.emissiveIntensity = 6 * g; keyh.material.emissiveIntensity = 8 * g; rays.forEach((r, i) => r.material.opacity = 0.22 * g * (0.6 + 0.4 * Math.sin(t * 3 + i))); ch.rotation.y = -0.4 + 0.1 * t;
      cut(t, [[0, u => shot([0.4, 2.0, 9.6 - 0.5 * u], [0, 0.7, 0])], [1.8, u => shot([1.4, 1.0, 6.4 - 0.3 * u], [0, 0.6, 0])]]); } };
  },

  // ---- v24: a painful punishment: a dark storm closes over the plinth, rain and lightning
  24() {
    const s = studio(STORM); const cloud = new THREE.Group(), r = RNG(241), cm = new THREE.MeshStandardMaterial({ color: 0x3a3f47, roughness: 1 }), rg = rockGeo(5, 2);
    for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(rg, cm); m.position.set((r() - 0.5) * 2.4, (r() - 0.5) * 0.4, (r() - 0.5) * 1.4); m.scale.setScalar(0.35 + 0.35 * r()); m.castShadow = true; cloud.add(m); } cloud.position.y = 2.6; s.add(cloud);
    const rain = new THREE.Group(), rm = new THREE.MeshBasicMaterial({ color: 0xaab8cc, transparent: true, opacity: 0.45 }); for (let i = 0; i < 160; i++) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.18, 4), rm); d.userData = { x: (r() - 0.5) * 3.4, z: (r() - 0.5) * 1.8, o: r() }; rain.add(d); } s.add(rain);
    const bolts = [0.9, 2.1, 2.9].map((t0, i) => { const pts = [new THREE.Vector3((i - 1) * 0.8, 2.4, 0)]; for (let k = 1; k <= 8; k++) pts.push(new THREE.Vector3(pts[k - 1].x + (r() - 0.5) * 0.35, 2.4 - k * 0.3, (r() - 0.5) * 0.2)); const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 64, 0.02, 6), MAT.glow(0xdfe8ff, 10)); s.add(m); return { m, t0 }; });
    const flash = new THREE.PointLight(0xdfe8ff, 0, 12, 1.2); flash.position.set(0, 2, 1); s.add(flash);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(2.1, 96), new THREE.MeshPhysicalMaterial({ color: 0x1a1f26, roughness: 0.05, clearcoat: 1 })); pool.rotation.x = -Math.PI / 2; pool.position.y = 0.01; s.add(pool);
    return { s, upd(t) { cloud.position.y = lerp(3.4, 2.6, eOut(seg(t, 0, 1.0))); cloud.rotation.y = t * 0.08; rain.children.forEach(d => { const u = d.userData, k = ((t * 2.4 + u.o * 2.4) % 2.4); d.position.set(u.x, 2.4 - k, u.z); d.visible = t > 0.6; });
      let fl = 0; bolts.forEach(b => { const on = t > b.t0 && t < b.t0 + 0.18; b.m.visible = on; if (on) fl = 1; }); flash.intensity = 40 * fl;
      cut(t, [[0, u => shot([0.4, 2.0, 9.8 - 0.4 * u], [0, 1.4, 0])], [1.8, u => shot([-1.8, 0.8, 7.6], [0, 1.3, 0])]]); } };
  },

  // ---- v25: for those who believed and did righteous deeds, a reward never diminished, never cut off: a tiered fountain whose golden water runs without end, in a garden of light
  25() {
    const s = studio(); const stone = MAT.clay(0xf1eadb, 0.4), sm = streamMat(0xffd27a, 2.0), r = RNG(251);
    const tiers = [[1.5, 0.0, 0.32], [0.95, 0.75, 0.22], [0.5, 1.35, 0.16]], pours = [];
    tiers.forEach(([R, y, h], i) => { const b = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [R, 0], [R + 0.06, h], [R - 0.04, h], [R - 0.04, 0.05], [0, 0.05]].map(([x, yy]) => new THREE.Vector2(x, yy)), 96), stone); b.position.y = y; b.castShadow = b.receiveShadow = true; s.add(b);
      const w = new THREE.Mesh(new THREE.CircleGeometry(R - 0.04, 96), new THREE.MeshPhysicalMaterial({ color: 0xffc860, emissive: 0xffa830, emissiveIntensity: 0.6, roughness: 0.05, clearcoat: 1 })); w.rotation.x = -Math.PI / 2; w.position.y = y + h - 0.03; s.add(w);
      if (i) { const p = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.06, R + 0.12, tiers[i - 1][1] + tiers[i - 1][2] - y - h > 0 ? 0.01 : (y + h) - (tiers[i - 1][1] + tiers[i - 1][2]), 96, 6, true), sm); p.position.y = ((y + h) + (tiers[i - 1][1] + tiers[i - 1][2])) / 2; s.add(p); pours.push(p);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, y - tiers[i - 1][1], 24), stone); col.position.y = (y + tiers[i - 1][1]) / 2; s.add(col); } });
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.6, 16, 6, true), sm); jet.position.y = 1.81; s.add(jet);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.02, 12, 240), MAT.glow(0xffe1a0, 2)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.05; s.add(ring);
    const motes = burst(s, 70, 252, MAT.glow(0xffe8b0, 5), 0.014);
    const trees = [[-1.75, -0.6, 1], [1.75, -0.5, 2], [-1.4, 1.0, 3], [1.5, 0.95, 4]].map(([x, z, k]) => { const tr = tree(250 + k, { depth: 4, len: 0.36, rad: 0.045, leaf: 0x3f9a4a, leafSize: 0.17 }); tr.position.set(x, 0, z); s.add(tr); return tr; });
    return { s, upd(t, u, T) { sm.uniforms.uT.value = t; trees.forEach((tr, i) => tr.userData.grow(eOut(seg(t, 0.4 + 0.3 * i, 2.0 + 0.3 * i)), t)); ring.material.emissiveIntensity = 1.5 + 0.5 * Math.sin(t * 2);
      motes.children.forEach((m, i) => { const k = (t * 0.18 + i * 0.0143) % 1; m.position.set(Math.cos(i * 2.4 + t * 0.3) * (0.4 + 1.6 * (i % 9) / 9), 0.2 + 3 * k, Math.sin(i * 2.4 + t * 0.3) * (0.4 + 1.4 * (i % 7) / 7)); m.visible = true; });
      cut(t, [[0, u => shot([0.4, 2.4, 9.8 - 0.4 * u], [0, 1.0, 0])], [2.4, u => shot([1.6 - 0.4 * u, 1.2, 6.8], [0, 1.1, 0])], [4.8, u => shot([-0.6 + 0.3 * u, 4.4, 8.6], [0, 0.8, 0])]]); } };
  },

  // ---- outro: a gold twelve-point rosette turns slowly over the plinth
  99() {
    const s = studio(); const sh = new THREE.Shape(); for (let k = 0; k < 24; k++) { const rr = k % 2 ? 0.62 : 0.92, a = k / 24 * Math.PI * 2; k ? sh.lineTo(rr * Math.cos(a), rr * Math.sin(a)) : sh.moveTo(rr * Math.cos(a), rr * Math.sin(a)); } sh.closePath(); const hole = new THREE.Path(); hole.absarc(0, 0, 0.34, 0, Math.PI * 2, true); sh.holes.push(hole);
    const ros = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3 }), MAT.gold()); ros.geometry.center(); ros.castShadow = true; s.add(ros); const _st = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.4, 0], [0.38, 0.05], [0.12, 0.12], [0.05, 0.3], [0.04, 0.55]].map(([x, y]) => new THREE.Vector2(x, y)), 48), MAT.gold()); _st.castShadow = true; s.add(_st);
    const core = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 16, 96), MAT.gloss(0x1f5a3c)); ros.add(core);
    return { s, upd(t) { const r = eOut(seg(t, 0, 1.4)); ros.position.y = lerp(0.3, 1.45, r) + 0.04 * Math.sin(t * 1.5); ros.rotation.y = 0.35 * Math.sin(t * 0.6) + 2 * (1 - r); ros.rotation.z = t * 0.12;
      cut(t, [[0, u => shot([0.2, 1.8, 9.8 - 0.3 * u], [0, 1.2, 0])]]); } };
  },
};

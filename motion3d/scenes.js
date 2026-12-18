// al-Inshiqaq, 3D motion graphics (three.js): clean studio objects, glossy gold and matte clay, eased motion,
// two or three camera shots per verse. window.renderAt(name, t) draws one frame (pure function of t).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const W = 1080, H = 1920;
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
R.setSize(W, H, false); R.setPixelRatio(1); document.body.appendChild(R.domElement);
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 0.9; R.outputColorSpace = THREE.SRGBColorSpace;
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
const pmrem = new THREE.PMREMGenerator(R); const ENV = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

// ---------------------------------------------------------------- helpers
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), seg = (t, a, b) => cl((t - a) / (b - a));
const eOut = x => 1 - Math.pow(1 - x, 3), eIO = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const eBack = x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const lerp = (a, b, x) => a + (b - a) * x;
function RNG(s) { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const M = {
  gold: () => new THREE.MeshPhysicalMaterial({ color: 0xf0b24a, metalness: 1, roughness: 0.22, clearcoat: 0.6, envMapIntensity: 1.2 }),
  navy: () => new THREE.MeshPhysicalMaterial({ color: 0x1c2756, roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.2 }),
  cream: () => new THREE.MeshPhysicalMaterial({ color: 0xefe2c6, roughness: 0.55, sheen: 0.4 }),
  teal: () => new THREE.MeshPhysicalMaterial({ color: 0x2fb3a2, roughness: 0.35, clearcoat: 0.8 }),
  soil: () => new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.9 }),
  glow: (c = 0xffd98a, i = 4) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: c, emissiveIntensity: i }),
};
function stage(bg = 0x0b1020, fogC = 0x0e1530) {
  const s = new THREE.Scene(); s.background = new THREE.Color(bg); s.environment = ENV; s.environmentIntensity = 0.3; s.fog = new THREE.Fog(fogC, 14, 40);
  const key = new THREE.DirectionalLight(0xfff1dd, 2.6); key.position.set(4, 8, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.5, far: 30 }); key.shadow.radius = 6; key.shadow.bias = -0.0005; s.add(key);
  const rim = new THREE.DirectionalLight(0x7fa6ff, 2.0); rim.position.set(-6, 4, -6); s.add(rim);
  s.add(new THREE.HemisphereLight(0x8ea3ff, 0x1a1020, 0.35));
  // backdrop: a big soft radial glow card behind everything (motion-graphics studio look)
  const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); const gr = g.createRadialGradient(256, 256, 10, 256, 256, 256); gr.addColorStop(0, '#1d2a5c'); gr.addColorStop(0.5, '#0f1633'); gr.addColorStop(1, '#0b1020'); g.fillStyle = gr; g.fillRect(0, 0, 512, 512); return new THREE.CanvasTexture(c); })();
  tex.colorSpace = THREE.SRGBColorSpace;
  const card = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshBasicMaterial({ map: tex, fog: false })); card.position.set(0, 2, -18); s.add(card); s.userData.card = card;
  // floating dust
  const r = RNG(7), pts = new Float32Array(600 * 3); for (let i = 0; i < 600; i++) { pts[i * 3] = (r() - 0.5) * 30; pts[i * 3 + 1] = (r() - 0.3) * 20; pts[i * 3 + 2] = (r() - 0.7) * 20; }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xf4ead6, size: 0.035, transparent: true, opacity: 0.55 })); s.add(dust); s.userData.dust = dust;
  return s;
}
function glowSprite(col = '#ffd98a', size = 4, op = 1) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, col); gr.addColorStop(0.25, col + 'aa'); gr.addColorStop(1, col + '00'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); sp.scale.setScalar(size); return sp;
}
function pedestal(s, r = 3.2, y = -1.6) {
  const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.04, 0.5, 96), M.navy()); p.position.y = y - 0.25; p.receiveShadow = true; s.add(p);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.02, 0.03, 12, 160), M.gold()); ring.rotation.x = Math.PI / 2; ring.position.y = y; s.add(ring);
  return p;
}
const cam = new THREE.PerspectiveCamera(32, W / H, 0.1, 200);
cam.setViewOffset(W, H, 0, H * 0.17, W, H);   // lift the subject into the upper part; the verse sits below
function shot(pos, tgt) { cam.position.set(...pos); cam.lookAt(new THREE.Vector3(...tgt)); }
function shots(t, list) { // list: [[t0, fn(localT)], ...] hard cuts
  let cur = list[0]; for (const s of list) if (t >= s[0]) cur = s; cur[1](t - cur[0]);
}
function burst(s, n, seed, mat, size = 0.08) {
  const r = RNG(seed), g = new THREE.Group(), geo = new THREE.IcosahedronGeometry(size, 0);
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, mat); m.userData.v = new THREE.Vector3(r() - 0.5, r() * 0.9 + 0.3, r() - 0.5).normalize().multiplyScalar(2 + 3 * r()); m.userData.spin = r() * 6; m.castShadow = true; g.add(m); }
  s.add(g); return g;
}
function updBurst(g, o, t, grav = 3.5) { g.children.forEach(m => { const k = Math.max(t, 0); m.position.set(o.x + m.userData.v.x * k, o.y + m.userData.v.y * k - grav * k * k, o.z + m.userData.v.z * k); m.rotation.set(k * m.userData.spin, k * 2, 0); m.visible = t > 0 && m.position.y > -1.6; }); }

// ---------------------------------------------------------------- v1: the sky splits (a night dome, studded with stars, cracks in gold and opens on light)
function buildV1() {
  const s = stage(); pedestal(s);
  const R1 = 2.2, halves = [];
  for (const side of [0, 1]) {
    const grp = new THREE.Group();
    const g = new THREE.SphereGeometry(R1, 96, 64, Math.PI / 2 + side * Math.PI, Math.PI, 0, Math.PI);
    const mm = M.navy(); mm.side = THREE.DoubleSide; const m = new THREE.Mesh(g, mm); m.castShadow = true;
    const inner = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffc870, emissiveIntensity: 0.6, side: THREE.BackSide })); inner.scale.setScalar(0.985); grp.add(inner);
    grp.add(m);
    const r = RNG(3 + side);
    for (let i = 0; i < 70; i++) { // gold star studs on the shell
      const th = (side ? 0 : Math.PI) + r() * Math.PI, ph = 0.2 + r() * 2.7, v = new THREE.Vector3().setFromSphericalCoords(R1 * 1.005, ph, th);
      const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.03 + 0.05 * r() ** 2, 0), M.gold()); st.position.copy(v); grp.add(st);
    }
    // gold rim along the cut
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R1, 0.035, 10, 128), M.gold()); rim.rotation.y = Math.PI / 2; grp.add(rim);
    grp.position.y = 0.7; s.add(grp); halves.push(grp);
  }
  const core = new THREE.Mesh(new THREE.SphereGeometry(1.2, 64, 32), M.glow(0xffd98a, 6)); core.position.y = 0.7; core.scale.setScalar(0.01); s.add(core);
  const halo = glowSprite('#ffd98a', 9, 0); halo.position.y = 0.7; s.add(halo);
  const pl = new THREE.PointLight(0xffd08a, 0, 20, 1.5); pl.position.set(0, 0.7, 0); s.add(pl);
  // the crack line drawing over the front before it opens: a jagged gold tube
  const pts = []; for (let i = 0; i <= 20; i++) { const ph = 0.15 + 2.84 * i / 20; const th = 0.12 * Math.sin(i * 1.9) + (i % 2 ? 0.07 : -0.07); pts.push(new THREE.Vector3().setFromSphericalCoords(R1 * 1.01, ph, th).add(new THREE.Vector3(0, 0.7, 0))); }
  const crackCurve = new THREE.CatmullRomCurve3(pts); const crack = new THREE.Mesh(new THREE.TubeGeometry(crackCurve, 200, 0.03, 8), M.glow(0xffe2a0, 8)); s.add(crack);
  const shards = burst(s, 40, 11, M.navy(), 0.09), sparks = burst(s, 50, 12, M.glow(0xffd98a, 6), 0.04);
  // rays
  const rays = new THREE.Group(); for (let i = 0; i < 16; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.06, 7, 6), new THREE.MeshBasicMaterial({ color: 0xffe1a0, transparent: true, opacity: 0.5, fog: false })); b.position.y = 3.5; const p = new THREE.Group(); p.add(b); p.rotation.z = (i - 7.5) * 0.12; p.rotation.y = i * 0.4; rays.add(p); } rays.position.y = 0.7; s.add(rays);
  return { s, upd(t) {
    const draw = seg(t, 0.6, 1.8), open = eIO(seg(t, 2.0, 3.4));
    crack.geometry.setDrawRange(0, Math.floor(draw * crack.geometry.index.count / 6) * 6); crack.visible = open < 0.05;
    halves[0].rotation.y = 0.0; halves[0].position.x = -1.6 * open; halves[0].rotation.z = 0.35 * open; halves[1].position.x = 1.6 * open; halves[1].rotation.z = -0.35 * open;
    halves.forEach(h => h.position.y = 0.7 + 0.4 * open);
    core.scale.setScalar(0.01 + 0.9 * open); halo.material.opacity = open; halo.scale.setScalar(6 + 4 * open + 0.4 * Math.sin(t * 6)); pl.intensity = 60 * open; rays.visible = open > 0.05; rays.children.forEach((r, i) => r.children[0].material.opacity = 0.45 * open * (0.6 + 0.4 * Math.sin(t * 5 + i))); rays.rotation.y = t * 0.2;
    updBurst(shards, new THREE.Vector3(0, 1.2, 0), t - 2.05); updBurst(sparks, new THREE.Vector3(0, 1.0, 0), t - 2.0, 1.2);
    s.userData.dust.rotation.y = t * 0.02;
    shots(t, [[0, u => shot([0.6, 1.0 + 0.1 * u, 11.5 - 0.6 * u], [0, 0.6, 0])], [1.9, u => shot([-6.5 + 0.6 * u, -0.4, 13], [0, 1.0, 0])]]);
  } };
}
// ---------------------------------------------------------------- v4: the earth throws out what is in it (tombs open, earth flies, the ground is emptied)
function buildV4() {
  const s = stage(); const ped = pedestal(s, 3.6);
  const tombs = []; const xs = [[-1.9, 0.4], [0, -0.3], [1.9, 0.4], [-0.95, 1.5], [0.95, 1.5]];
  xs.forEach(([x, z], i) => {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.62), M.cream()); base.position.y = 0.275; base.castShadow = base.receiveShadow = true; g.add(base);
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.08, 0.66), M.teal()); band.position.y = 0.42; g.add(band);
    const pit = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.02, 0.44), new THREE.MeshBasicMaterial({ color: 0x05070d })); pit.position.y = 0.552; g.add(pit);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.1, 0.68), M.cream()); lid.position.y = 0.6; lid.castShadow = true; g.add(lid);
    const lidTop = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.1, 32, 1, false, 0, Math.PI), M.gold()); lidTop.rotation.z = Math.PI / 2; lidTop.position.y = 0.05; lidTop.scale.set(1, 1, 0.5); lid.add(lidTop);
    g.position.set(x, -1.6, z); s.add(g);
    tombs.push({ g, lid, clods: burst(s, 26, 40 + i, M.soil(), 0.07), x, z, t0: 1.0 + i * 0.28 });
  });
  return { s, upd(t) {
    const sink = eIO(seg(t, 3.6, 4.4));
    tombs.forEach(o => {
      const k = eBack(seg(t, o.t0 - 0.9, o.t0 - 0.3)); o.g.scale.set(1, Math.max(k * (1 - sink), 0.001), 1);
      const f = seg(t, o.t0, o.t0 + 1.6); o.lid.position.set(1.6 * f * Math.sign(o.x || 1), 0.6 + 2.6 * f - 3.0 * f * f, -0.6 * f); o.lid.rotation.set(0, 0, -2.2 * f * Math.sign(o.x || 1)); o.lid.visible = f < 0.99;
      updBurst(o.clods, new THREE.Vector3(o.x, -1.0, o.z), t - o.t0, 4);
    });
    s.userData.dust.rotation.y = t * 0.02;
    shots(t, [[0, u => shot([6.5 - 0.8 * u, 4.2, 11.5], [0, -1.0, 0.3])], [2.3, u => shot([-3.2 + 0.4 * u, -0.2, 7.2], [0.0, -0.9, 0])], [3.5, u => shot([0, 9.5, 8.5], [0, -1.6, 0.4])]]);
  } };
}
// ---------------------------------------------------------------- v18: the moon becomes full (a real lit sphere; the light swings round from crescent to full)
function buildV18() {
  const s = stage(0x070b18, 0x0a1026); s.children.filter(c => c.isDirectionalLight || c.isHemisphereLight).forEach(l => l.intensity = 0.0); s.environmentIntensity = 0.02;
  const g = mergeVertices(new THREE.IcosahedronGeometry(1.8, 7)); const pos = g.attributes.position, v = new THREE.Vector3(), r = RNG(5);
  const cr = []; for (let i = 0; i < 60; i++) cr.push([new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), 0.06 + 0.3 * r() ** 2]);
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).normalize(); let d = 0; for (const [c, rad] of cr) { const a = v.angleTo(c); if (a < rad) d -= 0.035 * rad * 4 * Math.cos(a / rad * Math.PI / 2) ** 2; else if (a < rad * 1.3) d += 0.012 * rad * 4; } v.multiplyScalar(1.8 + d); pos.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals();
  const moon = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xeadfc4, roughness: 1, envMapIntensity: 0.1 })); moon.position.y = 1.0; s.add(moon);
  const sun = new THREE.DirectionalLight(0xfff3dc, 3.0); s.add(sun); sun.target = moon;
  const halo = glowSprite('#ffe4a8', 8, 0); halo.position.copy(moon.position); halo.position.z -= 0.5; s.add(halo);
  const rings = []; for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.02, 8, 160), M.glow(0xf2b84b, 3)); t.position.copy(moon.position); s.add(t); rings.push(t); }
  // calm sea below: glossy dark plane, the moon's path in gold bars
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x050a1c, roughness: 0.35 })); sea.rotation.x = -Math.PI / 2; sea.position.y = -2.2; s.add(sea);
  const path = []; for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.4 + i * 0.18, 0.01, 0.05), M.glow(0xffe1a0, 3)); b.position.set(0, -2.19, 1 + i * 0.55); s.add(b); path.push(b); }
  const stars = new THREE.Group(); const r2 = RNG(9); for (let i = 0; i < 160; i++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.02 + 0.05 * r2() ** 3), M.glow(0xf4ead6, 3)); m.position.set((r2() - 0.5) * 24, r2() * 12 - 1, -6 - r2() * 8); stars.add(m); } s.add(stars);
  return { s, upd(t) {
    const k = eIO(seg(t, 0.3, 2.8)); const a = lerp(Math.PI * 0.92, 0.05, k);   // light from behind-side -> from the front
    sun.position.set(moon.position.x + 8 * Math.sin(a), 1.5, moon.position.z + 8 * Math.cos(a));
    moon.rotation.y = t * 0.08; halo.material.opacity = 0.7 * k;
    rings.forEach((rg, i) => { const q = ((t - 2.8) / 1.6 + i / 3) % 1; rg.visible = t > 2.8; rg.scale.setScalar(1 + q * 0.9); rg.material.emissiveIntensity = 3 * (1 - q); });
    path.forEach((b, i) => b.scale.x = k * (0.8 + 0.2 * Math.sin(t * 3 + i)));
    stars.children.forEach((m, i) => m.scale.setScalar(0.6 + 0.4 * Math.sin(t * 3 + i)));
    shots(t, [[0, u => shot([1.5, 1.2, 9.5 - 0.4 * u], [0, 1.0, 0])], [2.6, u => shot([0, -1.4, 14 - 0.6 * u], [0, 0.6, 0])]]);
  } };
}
const BUILD = { v1: buildV1, v4: buildV4, v18: buildV18 }, CACHE = {};
window.renderAt = (name, t) => { const o = CACHE[name] || (CACHE[name] = BUILD[name]()); o.upd(t); R.render(o.s, cam); return R.domElement.toDataURL('image/png'); };
window.ready = true;

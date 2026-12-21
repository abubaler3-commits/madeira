// al-Inshiqaq as a bright 3D "explainer" reel: sage studio, light beams, bubbles, a glass pedestal on which each
// verse's meaning is built in 3D, word cards (word -> its meaning from Ibn Kathir), the verse in a frosted pill.
// window.renderAt(t) -> PNG data URL. Every frame is a pure function of t.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import { BUILD, CARDS, TITLES } from './verses.js';

const W = 1080, H = 1920;
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
R.setSize(W, H, false); R.setPixelRatio(1);
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 0.88; R.outputColorSpace = THREE.SRGBColorSpace;
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
const ENV = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.04).texture;
const out = document.createElement('canvas'); out.width = W; out.height = H; const g = out.getContext('2d');

// ---------------------------------------------------------------- data
const [LY, TF] = await Promise.all([fetch('/data/lyrics.json').then(r => r.json()), fetch('/data/tafsir_ar_inshiqaq.json').then(r => r.json())]);
const LINES = LY.lines;
const fonts = [['Q', '/fonts/AmiriQuran.woff2'], ['A', '/fonts/Amiri.woff2'], ['AB', '/fonts/AmiriBold.woff2']];
await Promise.all(fonts.map(async ([n, u]) => { const f = new FontFace(n, `url(${u})`); await f.load(); document.fonts.add(f); }));
const OUT = LINES[LINES.length - 1].end + 0.6, LEAD = 0.15;
function segAt(t) { let k = -1; for (const l of LINES) if (t >= l.start - LEAD) k = l.n; if (t < LINES[0].start - 0.4) k = -1; if (t >= OUT) k = 99; return k; }

// ---------------------------------------------------------------- shared helpers (exported to verses.js through K)
export const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), seg = (t, a, b) => cl((t - a) / (b - a));
export const eOut = x => 1 - Math.pow(1 - x, 3), eIO = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
export const eBack = x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
export const lerp = (a, b, x) => a + (b - a) * x;
export function RNG(s) { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function canvasTex(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const T_BEAM = canvasTex(64, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,250,0.9)'); gr.addColorStop(1, 'rgba(255,255,250,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); const gx = c.createLinearGradient(0, 0, w, 0); gx.addColorStop(0, 'rgba(0,0,0,1)'); gx.addColorStop(0.5, 'rgba(0,0,0,0)'); gx.addColorStop(1, 'rgba(0,0,0,1)'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = gx; c.fillRect(0, 0, w, h); });
const T_BUB = canvasTex(128, 128, (c) => { const gr = c.createRadialGradient(64, 64, 40, 64, 64, 62); gr.addColorStop(0, 'rgba(255,255,255,0.03)'); gr.addColorStop(0.85, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.ellipse(44, 40, 10, 6, -0.7, 0, 7); c.fill(); });
const T_GLOW = canvasTex(256, 256, (c) => { const gr = c.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(0.3, 'rgba(255,230,170,0.5)'); gr.addColorStop(1, 'rgba(255,230,170,0)'); c.fillStyle = gr; c.fillRect(0, 0, 256, 256); });
export const SN = new SimplexNoise({ random: RNG(7) });
export function fbm(x, y, z = 0, o = 4) { let a = 0, f = 1, w = 0.5; for (let i = 0; i < o; i++) { a += w * SN.noise3d(x * f, y * f, z * f); f *= 2.03; w *= 0.5; } return a; }
// marble top with a gold-inlaid eight-point star band: colour map + metalness/roughness map share one layout
function inlay(c, w, gold) {
  const cx = w / 2, R0 = w * 0.47; c.save(); c.translate(cx, cx); c.lineWidth = w * 0.006; c.strokeStyle = c.fillStyle = gold;
  for (const r of [R0, R0 * 0.9, R0 * 0.3]) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, r1 = R0 * 0.905, r2 = R0 * 0.995; c.save(); c.rotate(a); c.beginPath(); // small 8-point stars in the band
    for (let k = 0; k < 16; k++) { const rr = k % 2 ? w * 0.008 : w * 0.018, b = k / 16 * Math.PI * 2; c.lineTo((r1 + r2) / 2 + rr * Math.cos(b), rr * Math.sin(b)); } c.closePath(); c.stroke(); c.restore(); }
  c.beginPath(); for (let k = 0; k < 16; k++) { const rr = k % 2 ? R0 * 0.17 : R0 * 0.3, b = k / 16 * Math.PI * 2 + Math.PI / 8; c.lineTo(rr * Math.cos(b), rr * Math.sin(b)); } c.closePath(); c.stroke(); c.restore();
}
const MARBLE = (() => { const n = 1024, col = document.createElement('canvas'); col.width = col.height = n; const c = col.getContext('2d'), im = c.createImageData(n, n);
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) { const u = x / n * 3, v = y / n * 3, w = fbm(u, v, 0, 5), vein = Math.pow(1 - Math.abs(Math.sin((u + v * 0.6 + 2.2 * w) * 3.1)), 9), cloud = 0.5 + 0.5 * fbm(u * 2, v * 2, 3, 3);
    const k = (y * n + x) * 4, base = 236 + 10 * cloud - 70 * vein; im.data[k] = base - 4; im.data[k + 1] = base + 1; im.data[k + 2] = base - 8; im.data[k + 3] = 255; }
  c.putImageData(im, 0, 0); inlay(c, n, '#c9973e');
  const mr = document.createElement('canvas'); mr.width = mr.height = n; const m = mr.getContext('2d'); m.fillStyle = 'rgb(0,90,0)'; m.fillRect(0, 0, n, n); inlay(m, n, 'rgb(0,60,255)'); // G=roughness B=metalness
  const T1 = new THREE.CanvasTexture(col), T2 = new THREE.CanvasTexture(mr); T1.colorSpace = THREE.SRGBColorSpace; T1.anisotropy = T2.anisotropy = 8; return { col: T1, mr: T2, side: T1 }; })();
export const MAT = {
  glass: () => new THREE.MeshPhysicalMaterial({ color: 0xe9f3ea, roughness: 0.08, transmission: 0.85, thickness: 0.4, ior: 1.4, clearcoat: 1, transparent: true, opacity: 0.95 }),
  clay: (c, r = 0.6) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, clearcoat: 0.2 }),
  gloss: (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 }),
  gold: () => new THREE.MeshPhysicalMaterial({ color: 0xe0a640, metalness: 1, roughness: 0.25 }),
  glow: (c = 0xffe1a0, i = 3) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: c, emissiveIntensity: i }),
};
export function glowSprite(size = 4, op = 1) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T_GLOW, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.setScalar(size); return s; }
export function burst(par, n, seed, mat, size = 0.06) { const r = RNG(seed), grp = new THREE.Group(), geo = new THREE.IcosahedronGeometry(size, 0); for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, mat); m.userData.v = new THREE.Vector3(r() - 0.5, r() * 0.9 + 0.4, r() - 0.5).normalize().multiplyScalar(1.5 + 2.5 * r()); m.userData.s = r() * 6; m.castShadow = true; grp.add(m); } par.add(grp); return grp; }
export function updBurst(grp, o, t, floor = -0.02, grav = 4) { grp.children.forEach(m => { const k = Math.max(t, 0); const x = o.x + m.userData.v.x * k, z = o.z + m.userData.v.z * k; m.position.set(x, Math.max(o.y + m.userData.v.y * k - grav * k * k, Math.hypot(x, z) > 2.2 ? -0.6 : floor), z); m.rotation.set(k * m.userData.s, k * 2, 0); m.visible = t > 0; }); }

// ---------------------------------------------------------------- surroundings: a ring of pointed arches behind the stage, a patterned floor
const ARC = (() => { const bw = 3.4, h = 6.2, sh = new THREE.Shape(); sh.moveTo(-bw / 2, 0); sh.lineTo(bw / 2, 0); sh.lineTo(bw / 2, h); sh.lineTo(-bw / 2, h); sh.closePath();
  const w = 1.15, ah = 4.4, hole = new THREE.Path(); hole.moveTo(-w, 0); hole.lineTo(-w, ah * 0.66); hole.quadraticCurveTo(-w, ah * 0.93, 0, ah); hole.quadraticCurveTo(w, ah * 0.93, w, ah * 0.66); hole.lineTo(w, 0); hole.closePath(); sh.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.35, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 20 }); g.translate(0, 0, -0.175);
  const col = new THREE.CylinderGeometry(0.16, 0.18, 4.3, 24).translate(0, 2.15, 0), cap = new THREE.CylinderGeometry(0.28, 0.17, 0.25, 24).translate(0, 4.4, 0), base = new THREE.CylinderGeometry(0.26, 0.28, 0.25, 24).translate(0, 0.12, 0);
  return { g, col, cap, base, bw }; })();
function arcade(c) { const grp = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }), gm = new THREE.MeshStandardMaterial({ color: 0xc9a25a, roughness: 0.35, metalness: 0.8 }), Rr = 11, n = 11;
  for (let i = 0; i < n; i++) { const a = Math.PI + 0.12 + (Math.PI - 0.24) * (i + 0.5) / n, x = Math.cos(a) * Rr, z = Math.sin(a) * Rr; const bay = new THREE.Mesh(ARC.g, m); bay.position.set(x, -0.62, z); bay.lookAt(0, -0.62, 0); bay.receiveShadow = true; grp.add(bay);
    const a2 = Math.PI + 0.12 + (Math.PI - 0.24) * i / n; for (const [geo, mm] of [[ARC.col, m], [ARC.cap, gm], [ARC.base, m]]) { const k = new THREE.Mesh(geo, mm); k.position.set(Math.cos(a2) * (Rr - 0.5), -0.62, Math.sin(a2) * (Rr - 0.5)); grp.add(k); } }
  return grp; }
function floorTex(c) { const n = 2048, cv = document.createElement('canvas'); cv.width = cv.height = n; const g = cv.getContext('2d'), col = new THREE.Color(c), base = '#' + col.getHexString(), line = '#' + col.clone().multiplyScalar(0.86).getHexString(), gold = 'rgba(201,162,90,0.55)';
  g.fillStyle = base; g.fillRect(0, 0, n, n); g.translate(n / 2, n / 2); const px = n / 2 / 40; // 40 world units = half texture
  g.strokeStyle = line; g.lineWidth = 3; for (let r = 3; r < 40; r += 1.2) { g.beginPath(); g.arc(0, 0, r * px, 0, 7); g.stroke(); }
  for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(a) * 3 * px, Math.sin(a) * 3 * px); g.lineTo(Math.cos(a) * 40 * px, Math.sin(a) * 40 * px); g.stroke(); }
  g.strokeStyle = gold; g.lineWidth = 4; for (const r of [2.7, 3.0, 6.6]) { g.beginPath(); g.arc(0, 0, r * px, 0, 7); g.stroke(); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, R0 = 4.8 * px; g.save(); g.translate(Math.cos(a) * R0, Math.sin(a) * R0); g.rotate(a); g.beginPath(); for (let k = 0; k < 16; k++) { const rr = (k % 2 ? 0.22 : 0.45) * px, b = k / 16 * Math.PI * 2; g.lineTo(rr * Math.cos(b), rr * Math.sin(b)); } g.closePath(); g.stroke(); g.restore(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

// ---------------------------------------------------------------- the studio (same for every verse)
export function studio(opts = {}) {
  const s = new THREE.Scene(); s.environment = ENV;
  s.background = canvasTex(64, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, opts.top || '#d0dccb'); gr.addColorStop(0.55, opts.mid || '#a3b89e'); gr.addColorStop(1, opts.bot || '#738b70'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const key = new THREE.DirectionalLight(opts.keyC || 0xfffaf0, opts.key ?? 2.2); key.position.set(3.5, 9, 4); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 24 }); key.shadow.radius = 6; key.shadow.blurSamples = 16; key.shadow.bias = -0.0004; s.add(key); s.userData.key = key;
  s.environmentIntensity = opts.env ?? 0.9; s.add(new THREE.HemisphereLight(opts.skyC || 0xfffdf6, opts.gndC || 0x7f9a80, opts.hemi ?? 0.6)); const rimL = new THREE.DirectionalLight(opts.rimC || 0xe8f2ff, opts.rim ?? 1.2); rimL.position.set(-4, 4, -6); s.add(rimL);
  // marble plinth (lathe profile, bevelled) with a gold-inlaid star top and a thin gold lip
  const ped = new THREE.Group(), prof = [[0, -0.62], [2.05, -0.62], [2.12, -0.58], [2.12, -0.5], [2.0, -0.46], [2.0, -0.12], [2.18, -0.08], [2.24, -0.03], [2.24, 0]].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 160), new THREE.MeshPhysicalMaterial({ color: 0xeeebe2, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2, map: MARBLE.side })); body.castShadow = body.receiveShadow = true; ped.add(body);
  const topm = new THREE.Mesh(new THREE.CircleGeometry(2.24, 160), new THREE.MeshPhysicalMaterial({ map: MARBLE.col, roughnessMap: MARBLE.mr, metalnessMap: MARBLE.mr, metalness: 1, roughness: 1, clearcoat: 0.5, clearcoatRoughness: 0.15 }));
  topm.rotation.x = -Math.PI / 2; topm.position.y = 0.001; topm.receiveShadow = true; ped.add(topm); s.userData.pedTop = topm;
  for (const [r, y] of [[2.245, -0.015], [2.125, -0.54]]) { const lip = new THREE.Mesh(new THREE.TorusGeometry(r, 0.014, 12, 200), MAT.gold()); lip.rotation.x = Math.PI / 2; lip.position.y = y; ped.add(lip); }
  s.add(ped); s.userData.ped = ped;
  // soft studio floor, fogged into the backdrop
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 64), new THREE.MeshStandardMaterial({ color: opts.floor || 0x93a98e, roughness: 0.95 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.62; floor.receiveShadow = true; s.add(floor);
  floor.material.map = floorTex(opts.floor || 0x93a98e); floor.material.color.set(0xffffff);
  s.add(arcade(opts.wall || 0xdfe6da));
  s.fog = new THREE.Fog(opts.fog || 0xb5c6b1, 22, 70);
  // light beams from above
  const beams = new THREE.Group(); [[0, 0, 1.6, 0.9], [-1.6, 0.3, 0.9, 0.45], [1.7, -0.2, 0.8, 0.4]].forEach(([x, z, r, o]) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.35, r * 1.5, 9, 48, 1, true), new THREE.MeshBasicMaterial({ map: T_BEAM, transparent: true, opacity: o * 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.position.set(x, 4.3, z - 0.6); m.material.opacity *= 0.45 * (opts.beams ?? 1); m.material.color.set(opts.beamC || 0xffffff); beams.add(m); }); s.add(beams);
  // sparkles in the main beam and bubbles drifting
  const r = RNG(3), sp = new Float32Array(400 * 3); for (let i = 0; i < 400; i++) { sp[i * 3] = (r() - 0.5) * 2.6; sp[i * 3 + 1] = r() * 7; sp[i * 3 + 2] = (r() - 0.5) * 1.2 - 0.5; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); const spark = new THREE.Points(sg, new THREE.PointsMaterial({ color: opts.sparkC || 0xffffff, size: 0.025, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); s.add(spark); s.userData.spark = spark;
  const bubs = new THREE.Group(); for (let i = 0; i < 0; i++) { const b = new THREE.Sprite(new THREE.SpriteMaterial({ map: T_BUB, transparent: true, depthWrite: false })); b.userData = { x: (r() - 0.5) * 9, y: r() * 12 - 3, z: -1.5 - r() * 4, s: 0.12 + 0.35 * r(), v: 0.08 + 0.12 * r(), ph: r() * 6 }; bubs.add(b); } s.add(bubs); s.userData.bubs = bubs;
  return s;
}
function studioTick(s, t) {
  s.userData.bubs.children.forEach(b => { const u = b.userData; b.position.set(u.x + 0.15 * Math.sin(t * 0.7 + u.ph), ((u.y + t * u.v + 3) % 12) - 3, u.z); b.scale.setScalar(u.s); });
  s.userData.spark.rotation.y = t * 0.15; s.userData.spark.position.y = -((t * 0.25) % 1);
}
export const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 100);
cam.setViewOffset(W, H, 0, H * 0.13, W, H);
const MIND = 12;
export function shot(pos, tgt, k = 1.75) { // k: pull back from the target so the pedestal sits mid-frame above the verse
  const T = new THREE.Vector3(...tgt), P = new THREE.Vector3(...pos).sub(T).multiplyScalar(k); if (P.length() < MIND) P.setLength(MIND); P.add(T); cam.position.copy(P); cam.lookAt(T); FOCUS.d = P.distanceTo(T); }
// post: AO -> bloom -> depth of field -> output -> grain/vignette
const CMP = new EffectComposer(R); CMP.setPixelRatio(1); CMP.setSize(W, H);
const P_R = new RenderPass(new THREE.Scene(), cam), P_AO = new GTAOPass(new THREE.Scene(), cam, W, H);
P_AO.updateGtaoMaterial({ radius: 0.5, distanceExponent: 1.5, thickness: 1, scale: 1.2, samples: 12 }); P_AO.blendIntensity = 0.85;
const P_BL = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.22, 0.35, 2.2);
const P_DOF = new BokehPass(new THREE.Scene(), cam, { focus: 8, aperture: 0.0012, maxblur: 0.006 });
const P_G = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uT: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform float uT; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))+uT)*43758.5453); } void main(){ vec4 c=texture2D(tDiffuse,vUv); vec2 d=vUv-vec2(.5,.47); c.rgb*=1.-0.28*smoothstep(.25,.85,length(d*vec2(1.,.75))); c.rgb+=(h(vUv*1000.)-.5)*0.025; gl_FragColor=c; }' });
{ const r0 = P_AO.render.bind(P_AO); P_AO.render = (...a) => { const hid = []; P_AO.scene.traverse(o => { if (o.visible && (o.isSprite || o.isPoints || (o.material && o.material.transparent && o.material.depthWrite === false))) { o.visible = false; hid.push(o); } }); r0(...a); hid.forEach(o => o.visible = true); }; }
[P_R, P_AO, P_BL, P_DOF, new OutputPass(), new SMAAPass(W, H), P_G].forEach(p => CMP.addPass(p));
export const FOCUS = { d: 8 };
export function cut(t, list) { let c = list[0]; for (const x of list) if (t >= x[0]) c = x; c[1](t - c[0]); }

// ---------------------------------------------------------------- 2D layer: title, cards, verse pill, tafsir
const GREEN = '#2f6b3d', DARK = '#1f3326';
function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function frost(x, y, w, h, r = 28, a = 1) {
  g.save(); g.globalAlpha = a; g.shadowColor = 'rgba(40,60,40,0.25)'; g.shadowBlur = 30; g.shadowOffsetY = 8;
  rr(x, y, w, h, r); const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(244,249,243,0.82)'); gr.addColorStop(1, 'rgba(214,228,214,0.78)'); g.fillStyle = gr; g.fill();
  g.shadowColor = 'transparent'; g.lineWidth = 2.5; g.strokeStyle = 'rgba(255,255,255,0.95)'; g.stroke(); g.restore();
}
function wrap(txt, font, maxW) { g.font = font; const words = txt.split(' '); const lines = []; let cur = ''; for (const w of words) { const tst = cur ? cur + ' ' + w : w; if (g.measureText(tst).width > maxW && cur) { lines.push(cur); cur = w; } else cur = tst; } if (cur) lines.push(cur); return lines; }
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
function verse(line, t, a) {
  if (!line) return;
  const y = 1270, words = line.words, size = line.text.length > 40 ? 50 : 62;
  g.font = `${size}px Q`; g.direction = 'rtl';
  const sp = 16, ws = words.map(w => g.measureText(w.w).width), tot = ws.reduce((p, q) => p + q, 0) + sp * (words.length - 1);
  const rows = tot > 820 ? 2 : 1; const bw = Math.min(960, (rows === 1 ? tot : tot / 2 + 120) + 170), bh = rows === 1 ? 140 : 230;
  frost(540 - bw / 2, y - bh / 2, bw, bh, 34, a);
  g.save(); g.globalAlpha = a; g.textBaseline = 'middle'; g.textAlign = 'center';
  g.fillStyle = GREEN; g.font = `${size}px Q`; g.fillText('﴿', 540 + bw / 2 - 48, y + 4); g.fillText('﴾', 540 - bw / 2 + 48, y + 4);
  // lay words right to left, row by row
  let rowW = [], cur = [], acc = 0; const lim = rows === 1 ? 1e9 : tot / 2 + 40;
  words.forEach((w, i) => { if (acc + ws[i] > lim && cur.length) { rowW.push(cur); cur = []; acc = 0; } cur.push(i); acc += ws[i] + sp; }); rowW.push(cur);
  rowW.forEach((row, ri) => { const rw = row.reduce((p, i) => p + ws[i] + sp, -sp); let x = 540 + rw / 2; const yy = y + (ri - (rowW.length - 1) / 2) * 92 + 4;
    for (const i of row) { const w = words[i], on = t >= w.start - 0.05; g.textAlign = 'right'; g.fillStyle = on ? DARK : 'rgba(31,51,38,0.32)'; g.font = `${size}px Q`; g.fillText(w.w, x, yy); x -= ws[i] + sp; } });
  if (line.vn) { g.textAlign = 'center'; g.font = '30px A'; g.fillStyle = 'rgba(31,51,38,0.6)'; g.fillText(`[سورة الانشقاق: ${AR(line.vn)}]`, 540, y + bh / 2 + 34); }
  g.restore();
}
function tafsir(vn, a, u = 0) {
  const tf = TF[String(vn)]; if (!tf) return;
  const all = wrap(tf.join(' '), '34px A', 880), np = Math.ceil(all.length / 5), pg = Math.min(np - 1, Math.floor(u * np)), lines = all.slice(pg * 5, pg * 5 + 5);
  const h = 96 + Math.min(5, all.length) * 52, y = 1452, pa = np > 1 ? Math.min(1, Math.min(u * np - pg, pg + 1 - u * np) * np * 4 + (pg === 0 ? 1 : 0) * (u * np < 0.5 ? 1 : 0)) : 1;
  frost(70, y, 940, h, 26, a);
  g.save(); g.globalAlpha = a; g.direction = 'rtl'; g.textAlign = 'center'; g.fillStyle = GREEN; g.font = '32px AB'; g.fillText('تفسير ابن كثير', 540, y + 46);
  if (np > 1) { g.font = '24px A'; g.fillStyle = 'rgba(31,51,38,0.5)'; g.fillText(`${AR(pg + 1)} / ${AR(np)}`, 130, y + 46); }
  g.globalAlpha = a * Math.min(1, Math.max(0, pa)); g.fillStyle = DARK; g.font = '34px A'; lines.forEach((l, i) => g.fillText(l, 540, y + 100 + i * 52));
  g.globalAlpha = a; g.font = '22px A'; g.fillStyle = 'rgba(31,51,38,0.5)'; g.fillText('اليسير في اختصار تفسير ابن كثير', 540, y + h - 14); g.restore();
}
function title(txt, a, sub) {
  if (!txt) return; g.save(); g.globalAlpha = a; g.direction = 'rtl'; g.textAlign = 'center'; g.font = '84px AB';
  g.shadowColor = 'rgba(255,255,255,0.8)'; g.shadowBlur = 18; g.fillStyle = GREEN; g.fillText(txt, 540, 150 + 20 * (1 - a));
  if (sub) { g.font = '34px A'; g.shadowBlur = 0; g.fillStyle = 'rgba(31,51,38,0.7)'; g.fillText(sub, 540, 205); } g.restore();
}
let CARDY = 240;
function card(c, a, idx, n) { // word card: the word big in green, its meaning from the tafsir below
  const w = n > 1 ? 440 : 640, h = 190, x = n > 1 ? (idx ? 80 : 560) : 220, y = CARDY + 30 * (1 - a);
  frost(x, y, w, h, 30, a); g.save(); g.globalAlpha = a; g.direction = 'rtl'; g.textAlign = 'center';
  g.fillStyle = GREEN; g.font = '64px Q'; g.fillText(c.w, x + w / 2, y + (c.m ? 82 : 115)); g.fillStyle = DARK; g.font = '36px A';
  if (c.m) wrap(c.m, '36px A', w - 50).slice(0, 2).forEach((l, i) => g.fillText(l, x + w / 2, y + 140 + i * 40)); g.restore();
}
function brand(a = 0.75) { g.save(); g.globalAlpha = a; g.direction = 'rtl'; g.textAlign = 'center'; g.font = '30px AB'; g.fillStyle = GREEN; g.fillText('نور الهداية', 540, 1840); g.font = '24px A'; g.direction = 'ltr'; g.fillStyle = 'rgba(31,51,38,0.6)'; g.fillText('@nuuralhidayaa', 540, 1872); g.restore(); }

function bigBrand(t, outro) { const a = seg(t, 0.1, 0.7); g.save(); g.direction = 'rtl'; g.textAlign = 'center';
  g.globalAlpha = a; g.shadowColor = 'rgba(255,255,255,0.9)'; g.shadowBlur = 24; g.fillStyle = GREEN; g.font = '120px AB'; g.fillText('نور الهداية', 540, 300 + 30 * (1 - a));
  const b = seg(t, 0.5, 1.1); g.globalAlpha = b; g.shadowBlur = 0; frost(290, 1230, 500, 130, 34, b); g.fillStyle = DARK; g.font = '64px Q'; g.fillText(outro ? 'تابعونا' : 'سورة الانشقاق', 540, 1315);
  g.font = '40px A'; g.direction = 'ltr'; g.fillStyle = 'rgba(31,51,38,0.75)'; g.globalAlpha = seg(t, 0.8, 1.4); g.fillText('@nuuralhidayaa', 540, 1440); g.restore(); }
// ---------------------------------------------------------------- frame
const CACHE = {};
const ORDER = [-1, ...LINES.map(l => l.n), 99], TR = 0.5, PREV = document.createElement('canvas'); PREV.width = W; PREV.height = H; const pg = PREV.getContext('2d');
function span(k) { const line = LINES.find(l => l.n === k); return [line ? line.start - LEAD : (k === 99 ? OUT : 0), line ? (LINES.find(l => l.n === k + 1)?.start ?? OUT) - LEAD : (k === 99 ? 1e9 : LINES[0].start - 0.4)]; }
function draw3D(k, t) { const key = BUILD[k] ? k : 'idle'; const o = CACHE[key] || (CACHE[key] = (BUILD[key] || BUILD.idle)()); const [t0, t1] = span(k);
  studioTick(o.s, t); o.upd(t - t0, (t - t0) / (t1 - t0), t); P_R.scene = P_AO.scene = P_DOF.scene = o.s; P_DOF.uniforms.focus.value = FOCUS.d; P_G.uniforms.uT.value = t % 7; CMP.render(); }
window.renderAt = (t) => {
  const k = segAt(t), line = LINES.find(l => l.n === k); const [t0, t1] = span(k);
  const pk = ORDER[ORDER.indexOf(k) - 1], p = (t - t0) / TR;
  if (pk !== undefined && p < 1) { draw3D(pk, t); pg.drawImage(R.domElement, 0, 0); }
  draw3D(k, t); g.clearRect(0, 0, W, H); g.drawImage(R.domElement, 0, 0);
  if (pk !== undefined && p < 1) { const e = eIO(cl(p)), rad = 40 + e * 1450, cx = 540, cy = 1000;
    g.save(); g.beginPath(); g.rect(0, 0, W, H); g.arc(cx, cy, rad, 0, Math.PI * 2, true); g.clip('evenodd'); g.drawImage(PREV, 0, 0); g.restore();
    g.save(); g.globalAlpha = 1 - 0.6 * e; g.strokeStyle = '#f3d58e'; g.shadowColor = 'rgba(255,225,150,0.95)'; g.shadowBlur = 40; g.lineWidth = 10; g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(cx, cy, rad + 18, 0, Math.PI * 2); g.stroke(); g.restore(); }
  const fin = seg(t - t0, 0.05, 0.45), fout = 1 - seg(t, t1 - 0.25, t1);
  const ti = TITLES[k]; if (ti) title(ti[0], fin * fout, ti[1]); CARDY = ti ? (ti[1] ? 250 : 215) : 120;
  const cs = CARDS[k] || []; cs.forEach((c, i) => { const a = seg(t - t0, c.at, c.at + 0.4) * (c.until ? 1 - seg(t - t0, c.until, c.until + 0.3) : 1) * fout; if (a > 0) card(c, a, i, cs.length); });
  if (line) verse(line, t, cl(fin * 1.5) * fout);
  if (line && line.vn) tafsir(line.vn, fin * fout, (t - t0) / (t1 - t0));
  if (k === -1 || k === 99) bigBrand(t - t0, k === 99);
  if (k !== -1 && k !== 99) brand();
  return out.toDataURL('image/png');
};
window.ready = true;

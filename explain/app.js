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
import { sky } from './world.js';
import { STORY } from './story.js';
import { STORY2 } from './story2.js';
import { STORY3 } from './story3.js';
import { ACTS, CHAP } from './acts.js';

const W = 1080, H = 1920;
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
R.setSize(W, H, false); R.setPixelRatio(1);
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 0.80; R.outputColorSpace = THREE.SRGBColorSpace;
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
  const mr = document.createElement('canvas'); mr.width = mr.height = n; const m = mr.getContext('2d'); m.fillStyle = 'rgb(0,140,0)'; m.fillRect(0, 0, n, n); inlay(m, n, 'rgb(0,60,255)'); // G=roughness B=metalness
  const T1 = new THREE.CanvasTexture(col), T2 = new THREE.CanvasTexture(mr); T1.colorSpace = THREE.SRGBColorSpace; T1.anisotropy = T2.anisotropy = 8; return { col: T1, mr: T2, side: SIDE() }; })();
function SIDE() { // side of the plinth: plain marble with a gold frieze of linked stars in the recess
  const w = 4096, h = 512, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); c.fillStyle = '#ece9df'; c.fillRect(0, 0, w, h); const r = RNG(77); for (let i = 0; i < 46; i++) { c.strokeStyle = `rgba(120,118,112,${0.08 + 0.16 * r()})`; c.lineWidth = 1 + 3 * r(); c.beginPath(); let x = r() * w, y = r() * h; c.moveTo(x, y); for (let k = 0; k < 7; k++) { x += 40 + 90 * r(); y += (r() - 0.5) * 90; c.lineTo(x, y); } c.stroke(); }
  const y0 = h * (1 - 0.625), y1 = h * 0.5, ym = (y0 + y1) / 2, n = 40; c.strokeStyle = c.fillStyle = '#b98a34'; c.lineWidth = 3; for (const y of [y0 + 5, y1 - 5]) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } for (let i = 0; i < n; i++) { c.save(); c.translate((i + 0.5) * w / n, ym); c.scale(1.75, 1); for (const [ra, rb, f] of [[21, 14, 0], [10, 6, 1]]) { c.beginPath(); for (let k = 0; k < 16; k++) { const q = k % 2 ? rb : ra, a = k / 16 * 6.2832; c.lineTo(q * Math.cos(a), q * Math.sin(a)); } c.closePath(); f ? c.fill() : c.stroke(); } c.beginPath(); c.moveTo(21, 0); c.lineTo(w / n / 1.75 - 21, 0); c.stroke(); c.restore(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 16; return t; }
export const MAT = {
  glass: () => new THREE.MeshPhysicalMaterial({ color: 0xe9f3ea, roughness: 0.08, transmission: 0.85, thickness: 0.4, ior: 1.4, clearcoat: 1, transparent: true, opacity: 0.95 }),
  clay: (c, r = 0.6) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, clearcoat: 0.2 }),
  gloss: (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 }),
  gold: () => new THREE.MeshPhysicalMaterial({ color: 0xe0a640, metalness: 1, roughness: 0.25 }),
  goldSoft: () => new THREE.MeshPhysicalMaterial({ color: 0xe2aa48, metalness: 0.75, roughness: 0.42, emissive: 0x7a4c0c, emissiveIntensity: 0.35 }), // for flat faces: never flashes white, never goes black
  glow: (c = 0xffe1a0, i = 3) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: c, emissiveIntensity: i }),
};
export function glowSprite(size = 4, op = 1) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T_GLOW, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.setScalar(size); return s; }
export function burst(par, n, seed, mat, size = 0.06) { const r = RNG(seed), grp = new THREE.Group(), geo = new THREE.IcosahedronGeometry(size, 0); for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, mat); m.userData.v = new THREE.Vector3(r() - 0.5, r() * 0.9 + 0.4, r() - 0.5).normalize().multiplyScalar(1.5 + 2.5 * r()); m.userData.s = r() * 6; m.castShadow = true; grp.add(m); } par.add(grp); return grp; }
// flight of a thrown bit: it lands on the plinth (height `floor`) if it comes down inside the edge, otherwise on the studio floor, and stays there
export function updBurst(grp, o, t, floor = -0.02, grav = 4) { grp.children.forEach(m => { const v = m.userData.v, fall = f => (v.y + Math.sqrt(v.y * v.y + 4 * grav * Math.max(0, o.y - f))) / (2 * grav);
  let end = fall(floor), low = floor; if (floor > -1 && Math.hypot(o.x + v.x * end, o.z + v.z * end) > 2.18) { low = -0.6; end = fall(low); }
  const k = Math.min(Math.max(t, 0), end); m.position.set(o.x + v.x * k, k >= end ? low : o.y + v.y * k - grav * k * k, o.z + v.z * k); m.rotation.set(k * m.userData.s, k * 2, 0); m.visible = t > 0; }); }
// round grid (rings x spokes) for terrains, so the rim is a clean circle
export function disc(RAD, nr = 90, na = 260) { const pos = [0, 0, 0], idx = []; for (let i = 1; i <= nr; i++) for (let k = 0; k < na; k++) { const r = RAD * i / nr, a = k / na * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); }
  const at = (i, k) => i === 0 ? 0 : 1 + (i - 1) * na + (k % na); for (let k = 0; k < na; k++) { idx.push(0, at(1, k + 1), at(1, k)); for (let i = 1; i < nr; i++) idx.push(at(i, k), at(i, k + 1), at(i + 1, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }

// ---------------------------------------------------------------- the stage: a marble (or basalt) plinth and the lights. The world around it is built per verse (world.js)
export function studio(opts = {}) {
  const s = new THREE.Scene(); s.environment = ENV; s.userData.ticks = []; s.userData.dark = !!(opts.dark || opts.lightText); s.background = new THREE.Color(opts.bg || 0xb5c6b1); if (opts.fog) s.fog = new THREE.Fog(opts.fog, opts.fogN ?? 14, opts.fogF ?? 60);
  const key = new THREE.DirectionalLight(opts.keyC || 0xfffaf0, opts.key ?? 2.2); key.position.set(...(opts.keyP || [3.5, 9, 4])); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 26 }); key.shadow.radius = 6; key.shadow.blurSamples = 16; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; s.add(key); s.userData.key = key;
  s.environmentIntensity = opts.env ?? 0.75; const hemi = new THREE.HemisphereLight(opts.skyC || 0xfffdf6, opts.gndC || 0x7f9a80, opts.hemi ?? 0.6); s.add(hemi); s.userData.hemi = hemi;
  const rimL = new THREE.DirectionalLight(opts.rimC || 0xe8f2ff, opts.rim ?? 1.2); rimL.position.set(...(opts.rimP || [-4, 4, -6])); s.add(rimL); s.userData.rim = rimL;
  // plinth (lathe profile, bevelled) with a gold-inlaid star top and a thin gold lip
  if (opts.bare) { if (opts.sky) sky(s, opts.sky); return s; }
  const tint = opts.ped || 0xffffff, ped = new THREE.Group(), prof = [[0, -0.72], [2.05, -0.72], [2.12, -0.58], [2.12, -0.5], [2.0, -0.46], [2.0, -0.12], [2.18, -0.08], [2.24, -0.03], [2.24, 0]].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 160), new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0xeeebe2).multiply(new THREE.Color(tint)), roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.45, map: MARBLE.side })); body.castShadow = body.receiveShadow = true; ped.add(body);
  const topm = new THREE.Mesh(new THREE.CircleGeometry(2.24, 160), new THREE.MeshPhysicalMaterial({ color: tint, map: MARBLE.col, roughnessMap: MARBLE.mr, metalnessMap: MARBLE.mr, metalness: 1, roughness: 1, clearcoat: 0.15, clearcoatRoughness: 0.5 }));
  topm.rotation.x = -Math.PI / 2; topm.position.y = 0.001; topm.receiveShadow = true; ped.add(topm); s.userData.pedTop = topm;
  for (const [r, y] of [[2.245, -0.015], [2.125, -0.54]]) { const lip = new THREE.Mesh(new THREE.TorusGeometry(r, 0.014, 12, 200), MAT.gold()); lip.rotation.x = Math.PI / 2; lip.position.y = y; ped.add(lip); }
  s.add(ped); s.userData.ped = ped;
  if (opts.sky) sky(s, opts.sky);
  return s;
}
function studioTick(s, t, lt) { s.userData.ticks.forEach(f => f(t, lt)); }
export const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 260);
cam.setViewOffset(W, H, 0, H * 0.13, W, H);
const MIND = 12.4; // from here the whole plinth is in frame
const MOVE = { u: 0, dir: 1, T: 0, lt: 9 }; // set by cut(): seconds since the cut, drift direction, global time, seconds since the verse began
export function shot(pos, tgt, k = 1.75, min = MIND) { // the camera is never still: it settles in at the start of a verse, then keeps circling slowly with a faint hand-held sway
  const T = new THREE.Vector3(...tgt), P = new THREE.Vector3(...pos).sub(T).multiplyScalar(k * 0.736); if (P.length() < min || min < MIND) P.setLength(min);
  const inn = Math.exp(-3.2 * MOVE.lt), a = MOVE.dir * (0.030 * MOVE.u - 0.05 + 0.16 * inn); P.multiplyScalar(1 + 0.16 * inn).applyAxisAngle(UPV, a); P.x += 0.035 * Math.sin(MOVE.T * 0.83) + 0.018 * Math.sin(MOVE.T * 1.9 + 1); P.y += 0.030 * Math.sin(MOVE.T * 0.71 + 2) + 0.012 * Math.sin(MOVE.T * 2.3);
  P.add(T); P.y = Math.max(P.y, 0.35); cam.position.copy(P); cam.lookAt(T); FOCUS.d = P.distanceTo(T); }
const UPV = new THREE.Vector3(0, 1, 0);
// post: AO -> bloom -> depth of field -> output -> grain/vignette
const CMP = new EffectComposer(R); CMP.setPixelRatio(1); CMP.setSize(W, H);
const P_R = new RenderPass(new THREE.Scene(), cam), P_AO = new GTAOPass(new THREE.Scene(), cam, W, H);
P_AO.updateGtaoMaterial({ radius: 0.5, distanceExponent: 1.5, thickness: 1, scale: 1.2, samples: 12 }); P_AO.blendIntensity = 0.85;
const P_BL = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.22, 0.35, 2.2);
const P_DOF = new BokehPass(new THREE.Scene(), cam, { focus: 8, aperture: 0.0012, maxblur: 0.006 });
const P_G = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uT: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform float uT; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))+uT)*43758.5453); } void main(){ vec4 c=texture2D(tDiffuse,vUv); vec2 d=vUv-vec2(.5,.47); c.rgb*=1.-0.28*smoothstep(.25,.85,length(d*vec2(1.,.75))); float l=dot(c.rgb,vec3(.299,.587,.114)); c.rgb=clamp(mix(vec3(l),c.rgb,1.30),0.,1.); c.rgb=mix(c.rgb,c.rgb*c.rgb*(3.-2.*c.rgb),.42); c.rgb+=(h(vUv*1000.)-.5)*0.025; gl_FragColor=c; }' });
{ const r0 = P_AO.render.bind(P_AO); P_AO.render = (...a) => { const hid = []; P_AO.scene.traverse(o => { if (o.visible && (o.userData.noAO || o.isSprite || o.isPoints || (o.material && o.material.transparent && o.material.depthWrite === false))) { o.visible = false; hid.push(o); } }); r0(...a); hid.forEach(o => o.visible = true); }; }
[P_R, P_AO, P_BL, P_DOF, new OutputPass(), new SMAAPass(W, H), P_G].forEach(p => CMP.addPass(p));
export const FOCUS = { d: 8 };
export function cut(t, list) { let n = 0; list.forEach((x, i) => { if (t >= x[0]) n = i; }); MOVE.u = t - list[n][0]; MOVE.lt = t; MOVE.dir = (n + MOVE.k) % 2 ? -1 : 1; list[n][1](MOVE.u); }

// ---------------------------------------------------------------- 2D layer: title, cards, verse pill, tafsir
const GREEN = '#2f6b3d', DARK = '#1f3326';
let NIGHTUI = false; // dark studio: text that stands directly on the picture turns light
function onPic(a) { g.shadowColor = NIGHTUI ? 'rgba(0,0,0,0.7)' : 'rgba(255,255,255,0.75)'; g.shadowBlur = 12; g.shadowOffsetY = 0; g.fillStyle = NIGHTUI ? `rgba(250,243,225,${a})` : `rgba(31,51,38,${a})`; }
function plate(cx, cy, w, h) { g.save(); g.shadowColor = 'transparent'; g.fillStyle = NIGHTUI ? 'rgba(14,20,24,0.42)' : 'rgba(255,255,255,0.40)'; rr(cx - w / 2, cy - h / 2, w, h, h / 2); g.fill(); g.restore(); }
function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function frost(x, y, w, h, r = 28, a = 1) {
  g.save(); g.globalAlpha = a; g.shadowColor = 'rgba(40,60,40,0.25)'; g.shadowBlur = 30; g.shadowOffsetY = 8;
  rr(x, y, w, h, r); const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(244,249,243,0.82)'); gr.addColorStop(1, 'rgba(214,228,214,0.78)'); g.fillStyle = gr; g.fill();
  g.shadowColor = 'transparent'; g.lineWidth = 2.5; g.strokeStyle = 'rgba(255,255,255,0.95)'; g.stroke(); g.restore();
}
function balanced(txt, font, maxW) { const n = wrap(txt, font, maxW).length; let lo = maxW * 0.4, hi = maxW; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (wrap(txt, font, m).length > n) lo = m; else hi = m; } return wrap(txt, font, hi); } // same number of lines, no lone last word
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
  if (line.vn) { g.textAlign = 'center'; g.font = '30px A'; plate(540, y + bh / 2 + 34, g.measureText(`[سورة الانشقاق: ${AR(line.vn)}]`).width + 44, 46); onPic(0.95); for (let i = 0; i < 2; i++) g.fillText(`[سورة الانشقاق: ${AR(line.vn)}]`, 540, y + bh / 2 + 34); }
  g.restore();
}
function tafsir(vn, a, u = 0) {
  const tf = TF[String(vn)]; if (!tf) return;
  const all = balanced(tf.join(' '), '34px A', 880), np = Math.ceil(all.length / 5), pg = Math.min(np - 1, Math.floor(u * np)), lines = all.slice(pg * 5, pg * 5 + 5);
  const h = 96 + Math.min(5, all.length) * 52, y = 1452, pa = np > 1 ? Math.min(1, Math.min(u * np - pg, pg + 1 - u * np) * np * 4 + (pg === 0 ? 1 : 0) * (u * np < 0.5 ? 1 : 0)) : 1;
  frost(70, y, 940, h, 26, a);
  g.save(); g.globalAlpha = a; g.direction = 'rtl'; g.textAlign = 'center'; g.fillStyle = GREEN; g.font = '32px AB'; g.fillText('تفسير ابن كثير', 540, y + 46);
  if (np > 1) { g.font = '24px A'; g.fillStyle = 'rgba(31,51,38,0.5)'; g.fillText(`${AR(pg + 1)} / ${AR(np)}`, 130, y + 46); }
  g.globalAlpha = a * Math.min(1, Math.max(0, pa)); g.fillStyle = DARK; g.font = '34px A'; lines.forEach((l, i) => g.fillText(l, 540, y + 100 + i * 52));
  g.globalAlpha = a; g.font = '22px A'; g.fillStyle = 'rgba(31,51,38,0.5)'; g.fillText('اليسير في اختصار تفسير ابن كثير', 540, y + h - 14); g.restore();
}
function title(txt, a, sub) { // on its own frosted plate, so nothing in the architecture runs through the letters
  if (!txt) return; g.save(); g.font = '70px AB'; const w = Math.max(g.measureText(txt).width, 300) + 110, h = sub ? 160 : 116, y = 62 + 20 * (1 - a); frost(540 - w / 2, y, w, h, 34, a);
  g.globalAlpha = a; g.direction = 'rtl'; g.textAlign = 'center'; g.font = '70px AB'; g.fillStyle = GREEN; g.fillText(txt, 540, y + 80);
  if (sub) { g.font = '34px A'; g.fillStyle = 'rgba(31,51,38,0.75)'; g.fillText(sub, 540, y + 132); } g.restore();
}
let CARDY = 240;
function card(c, a, idx, n) { // word card: the word big in green, its meaning from the tafsir below
  const w = n > 1 ? 440 : 640, h = 190, x = n > 1 ? (idx ? 80 : 560) : 220, y = CARDY + 30 * (1 - a);
  frost(x, y, w, h, 30, a); g.save(); g.globalAlpha = a; g.direction = 'rtl'; g.textAlign = 'center';
  g.fillStyle = GREEN; g.font = '64px Q'; g.fillText(c.w, x + w / 2, y + (c.m ? 82 : 115)); g.fillStyle = DARK; g.font = '36px A';
  if (c.m) wrap(c.m, '36px A', w - 50).slice(0, 2).forEach((l, i) => g.fillText(l, x + w / 2, y + 140 + i * 40)); g.restore();
}
// ---- words that point: a word of the verse and its meaning, tied by a gold line to the very thing in the picture
const PV = new THREE.Vector3(); function px(p) { PV.copy(p).project(cam); return [(PV.x * 0.5 + 0.5) * W, (0.5 - PV.y * 0.5) * H]; }
function gline(P, w, a) { g.save(); g.globalAlpha = a; g.lineCap = g.lineJoin = 'round'; for (const [c, lw] of [['rgba(20,26,18,0.42)', w + 7], ['#fff6da', w + 2.5], ['#d79a2b', w]]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); } g.restore(); }
function tag(o, lt, fout) { const a = seg(lt, o.at, o.at + 0.42) * fout * (o.until ? 1 - seg(lt, o.until, o.until + 0.25) : 1); if (a <= 0) return;
  g.save(); g.direction = 'rtl'; g.textAlign = 'center'; const fs = o.fs || 58; g.font = `${fs}px Q`; const w1 = g.measureText(o.w).width; g.font = '35px A'; const ls = o.m ? wrap(o.m, '35px A', o.mw || 460) : [], w2 = Math.max(0, ...ls.map(l => g.measureText(l).width)), w = Math.max(w1, w2) + 64, h = fs * 1.75 + ls.length * 44 + (ls.length ? 6 : 0), x = Math.min(W - 40 - w / 2, Math.max(40 + w / 2, o.x)), y = o.y;
  if (o.p) { const [tx, ty] = px(o.p(lt)), dx = tx - x, dy = ty - y, k = Math.min(Math.abs(w / 2 / (dx || 1e-3)), Math.abs(h / 2 / (dy || 1e-3))), bx = x + dx * k, by = y + dy * k, u = eOut(seg(lt, o.at, o.at + 0.35)); if (k < 1) { gline([[tx, ty], [lerp(tx, bx, u), lerp(ty, by, u)]], 5, a); }
    g.save(); g.globalAlpha = a; const pr = 1 + 0.5 * Math.exp(-4 * Math.max(0, lt - o.at)) + 0.08 * Math.sin(lt * 5); for (const [c, r, f] of [['rgba(20,26,18,0.42)', 21, 1], ['#fff6da', 17, 1], ['#d79a2b', 12, 1]]) { g.fillStyle = c; g.beginPath(); g.arc(tx, ty, r * pr, 0, 7); g.fill(); } g.restore(); }
  frost(x - w / 2, y - h / 2, w, h, 28, a); g.globalAlpha = a; g.fillStyle = GREEN; g.font = `${fs}px Q`; g.textBaseline = 'alphabetic'; g.fillText(o.w, x, y - h / 2 + fs * 1.22); g.fillStyle = DARK; g.font = '35px A'; ls.forEach((l, i) => g.fillText(l, x, y - h / 2 + fs * 1.75 + 30 + i * 44)); g.restore(); }
function arrow(o, lt, fout) { const e = eIO(seg(lt, o.at, o.at + (o.dur || 0.6))), a = Math.min(1, e * 6) * fout * (o.until ? 1 - seg(lt, o.until, o.until + 0.25) : 1); if (a <= 0) return; const c = new THREE.CatmullRomCurve3(o.pts(lt)), n = 60, P = []; for (let i = 0; i <= n; i++) P.push(px(c.getPoint(i / n * e))); if (P.length < 3) return;
  const q = P[n], b = P[Math.max(0, n - 5)], an = Math.atan2(q[1] - b[1], q[0] - b[0]), s = o.s || 34; gline(P.slice(0, n - 1), o.w || 11, a); g.save(); g.globalAlpha = a; g.translate(q[0], q[1]); g.rotate(an); for (const [col, k] of [['rgba(20,26,18,0.42)', 1.24], ['#fff6da', 1.1], ['#d79a2b', 0.86]]) { g.fillStyle = col; g.beginPath(); g.moveTo(s * k, 0); g.lineTo(-s * 0.7 * k, -s * 0.85 * k); g.lineTo(-s * 0.35 * k, 0); g.lineTo(-s * 0.7 * k, s * 0.85 * k); g.closePath(); g.fill(); } g.restore(); }
function brand(a = 0.9) { g.save(); g.globalAlpha = a; g.textAlign = 'center'; plate(558, 1860, 420, 50); onPic(0.95); g.direction = 'rtl'; g.font = '30px AB'; for (let i = 0; i < 2; i++) g.fillText('نور الهداية', 662, 1868); g.direction = 'ltr'; g.font = '26px A'; for (let i = 0; i < 2; i++) g.fillText('@nuuralhidayaa', 452, 1867); g.fillRect(566, 1846, 2, 26); g.restore(); }

function bigBrand(t, outro) { const a = seg(t, 0.1, 0.7); g.save(); g.direction = 'rtl'; g.textAlign = 'center';
  frost(230, 150 + 30 * (1 - a), 620, 200, 44, a); g.globalAlpha = a; g.fillStyle = GREEN; g.font = '112px AB'; g.fillText('نور الهداية', 540, 284 + 30 * (1 - a));
  const b = seg(t, 0.5, 1.1); g.globalAlpha = b; g.shadowBlur = 0; frost(290, 1230, 500, 130, 34, b); g.fillStyle = DARK; g.font = '64px Q'; g.fillText(outro ? 'تابعونا' : 'سورة الانشقاق', 540, 1315);
  { const c = seg(t, 0.8, 1.4); g.globalAlpha = c; frost(350, 1388, 380, 76, 26, c); g.fillStyle = DARK; g.font = '40px A'; g.direction = 'ltr'; g.fillText('@nuuralhidayaa', 540, 1439); } g.restore(); }
// ---------------------------------------------------------------- frame
const CACHE = {}; Object.assign(BUILD, STORY, STORY2, STORY3, ACTS);
const actOf = k => CHAP[k] ?? k; // several verses may share one long scene; it is built once and runs on one clock
const ORDER = [-1, ...LINES.map(l => l.n), 99], TR = 0.62, PREV = document.createElement('canvas'); PREV.width = W; PREV.height = H; const pg = PREV.getContext('2d');
function span(k) { const line = LINES.find(l => l.n === k); return [line ? line.start - LEAD : (k === 99 ? OUT : 0), line ? (LINES.find(l => l.n === k + 1)?.start ?? OUT) - LEAD : (k === 99 ? 1e9 : LINES[0].start - 0.4)]; }
const LAST = k => LINES.map(l => l.n).filter(n => actOf(n) === actOf(k)).at(-1) ?? k, FIRST = k => LINES.map(l => l.n).find(n => actOf(n) === actOf(k)) ?? k;
const aspan = k => [span(FIRST(k))[0], span(LAST(k))[1]];
const DUR = 104.04;
function draw3D(k, t) { const a = actOf(k), key = BUILD[a] ? a : 'idle'; const o = CACHE[key] || (CACHE[key] = (BUILD[key] || BUILD.idle)()); const [t0, t1] = aspan(k);
  MOVE.T = t; MOVE.k = Math.abs(k); MOVE.u = 0; MOVE.dir = 1; MOVE.lt = 9; /* nothing left over from the scene drawn before */ studioTick(o.s, t, t - t0); o.upd(t - t0, (t - t0) / (t1 - t0), t); NIGHTUI = o.s.userData.dark; P_R.scene = P_AO.scene = P_DOF.scene = o.s; P_DOF.uniforms.focus.value = FOCUS.d; P_G.uniforms.uT.value = t % 7; CMP.render(); }
// the gold line that ties verse to verse: it opens each new scene in a shape that belongs to it
const OPEN = { 0: 'star8', 1: 'crack', 2: 'circle', 3: 'horizon', 4: 'crack', 5: 'circle', 6: 'arch', 7: 'star12', 8: 'curtain', 9: 'arch', 10: 'curtain', 11: 'horizon', 12: 'crack', 13: 'star8', 14: 'circle', 15: 'gem', 16: 'horizon', 17: 'star12', 18: 'circle', 19: 'star8', 20: 'arch', 21: 'star12', 22: 'gem', 23: 'horizon', 24: 'crack', 25: 'arch', 99: 'star8' };
function outline(kind, e, k) { const P = [], cx = 540, cy = 960, star = (n, A, B, rot) => { for (let i = 0; i < n * 2; i++) { const a0 = i * Math.PI / n - Math.PI / 2 + rot, a1 = (i + 1) * Math.PI / n - Math.PI / 2 + rot, r0 = i % 2 ? B : A, r1 = i % 2 ? A : B; for (let q = 0; q < 10; q++) { const u = q / 10; P.push([cx + lerp(r0 * Math.cos(a0), r1 * Math.cos(a1), u), cy + lerp(r0 * Math.sin(a0), r1 * Math.sin(a1), u)]); } } }, R = 30 + 1500 * e;
  if (kind === 'star8') star(8, R * 1.16, R * 0.86, 0.5 * e); else if (kind === 'star12') star(12, R * 1.10, R * 0.88, -0.4 * e); else if (kind === 'gem') star(2, R * 1.75, R * 1.05, 0);
  else if (kind === 'circle') for (let i = 0; i < 160; i++) { const a = i / 160 * Math.PI * 2; P.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]); }
  else if (kind === 'arch') { const h = 20 + 760 * e, top = 1560 - 2700 * e, sh = top + h * 1.25; P.push([cx - h, 2040]); for (let i = 0; i <= 40; i++) { const u = i / 40; P.push([(1 - u) * (1 - u) * (cx - h) + 2 * u * (1 - u) * (cx - h) + u * u * cx, (1 - u) * (1 - u) * sh + 2 * u * (1 - u) * (top + h * 0.42) + u * u * top]); } for (let i = 1; i <= 40; i++) { const u = i / 40; P.push([(1 - u) * (1 - u) * cx + 2 * u * (1 - u) * (cx + h) + u * u * (cx + h), (1 - u) * (1 - u) * top + 2 * u * (1 - u) * (top + h * 0.42) + u * u * sh]); } P.push([cx + h, 2040]); }
  else { const hz = kind === 'horizon', n = 90, L = hz ? 1080 : 1920, half = e * (hz ? 1150 : 660), J = i => { const f = Math.sin(i * 127.1 + k * 31.7) * 43758.5; return f - Math.floor(f) - 0.5; }, off = i => kind === 'crack' ? 90 * J(Math.floor(i / 6)) * (1 - i % 6 / 6) + 90 * J(Math.floor(i / 6) + 1) * (i % 6 / 6) + 26 * J(i + 50) : 26 * Math.sin(i * 0.11 + 5 * e) * (1 - e), pt = (i, sd) => { const a = -60 + (L + 120) * i / n, b = (hz ? 930 : cx) + off(i) + sd * half * (hz ? 1 - 0.10 * ((i / n - 0.5) * 2) ** 2 : 1); return hz ? [a, b] : [b, a]; }; for (let i = 0; i <= n; i++) P.push(pt(i, -1)); for (let i = n; i >= 0; i--) P.push(pt(i, 1)); }
  return P; }
function wipe(kind, e, t, k) { const P = outline(kind, e, k), tr = () => { g.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) g.lineTo(P[i][0], P[i][1]); g.closePath(); }, z = 1 + 0.07 * e;
  g.save(); g.beginPath(); g.rect(0, 0, W, H); tr(); g.clip('evenodd'); g.drawImage(PREV, 540 - 540 * z, 960 - 960 * z, W * z, H * z); g.fillStyle = `rgba(20,14,4,${0.35 * e})`; g.fillRect(0, 0, W, H); g.restore();
  g.save(); g.globalAlpha = Math.min(1, 1.25 - e); g.lineJoin = 'round'; g.shadowColor = 'rgba(255,205,110,0.95)'; g.shadowBlur = 46; g.strokeStyle = '#e8b955'; g.lineWidth = 13; g.beginPath(); tr(); g.stroke(); g.shadowBlur = 0; g.strokeStyle = '#fff0c4'; g.lineWidth = 4; g.beginPath(); tr(); g.stroke();
  g.fillStyle = '#ffdf98'; g.shadowColor = 'rgba(255,200,100,0.9)'; g.shadowBlur = 14; for (let i = 0; i < 70; i++) { const q = Math.sin(i * 91.7 + k * 13.3) * 43758.5, h = q - Math.floor(q), q2 = Math.sin(i * 37.1 + k * 7.7) * 24634.6, h2 = q2 - Math.floor(q2), p = P[Math.floor(h * P.length)], d = 20 + 90 * h2 * (0.4 + e); g.globalAlpha = (1 - e) * (0.4 + 0.6 * h2); g.beginPath(); g.arc(p[0] + d * Math.cos(i * 2.4 + t), p[1] + d * Math.sin(i * 2.4 + t) + 60 * e * h, 2 + 5 * h * (1 - e), 0, 7); g.fill(); } g.restore(); }
window.renderAt = (t) => {
  const k = segAt(t), line = LINES.find(l => l.n === k); const [t0, t1] = span(k), [a0, a1] = aspan(k);
  const pk = ORDER[ORDER.indexOf(FIRST(k)) - 1], p = (t - a0) / TR;
  if (pk !== undefined && p < 1) { draw3D(pk, t); pg.drawImage(R.domElement, 0, 0); }
  draw3D(k, t); g.clearRect(0, 0, W, H); g.drawImage(R.domElement, 0, 0);
  if (pk !== undefined && p < 1) wipe(OPEN[k] || 'circle', eIO(cl(p)), t, k);
  const fin = seg(t - t0, 0.05, 0.40), fout = 1 - seg(t, t1 - 0.22, t1), aout = 1 - seg(t, a1 - 0.25, a1);
  const sc = CACHE[actOf(k)]; if (sc && sc.arrows) sc.arrows.forEach(o => arrow(o, t - a0, aout)); if (sc && sc.tags) sc.tags.forEach(o => tag(o, t - a0, aout));
  if (line) verse(line, t, cl(fin * 1.5) * fout);
  if (line && line.vn) tafsir(line.vn, fin * fout, (t - t0) / (t1 - t0));
  if (k === -1 || k === 99) bigBrand(t - t0, k === 99);
  if (k !== -1 && k !== 99) brand();
  const end = seg(t, DUR - 0.9, DUR - 0.1); if (end > 0) { g.save(); g.globalAlpha = eIO(end); g.fillStyle = '#14251b'; g.fillRect(0, 0, W, H); g.restore(); }
  return out.toDataURL('image/png');
};
window.renderAct = (name, lt) => { const o = CACHE[name] || (CACHE[name] = ACTS[name]()); MOVE.T = lt; MOVE.k = 0; studioTick(o.s, lt, lt); o.upd(lt, 0, lt); P_R.scene = P_AO.scene = P_DOF.scene = o.s; P_DOF.uniforms.focus.value = FOCUS.d; CMP.render(); g.drawImage(R.domElement, 0, 0); (o.tags || []).forEach(q => tag(q, lt, 1)); return out.toDataURL('image/png'); }; // one scene on its own clock, for checking
window.ready = true;

// Reusable machinery for the verse builds (never a reused picture: each verse composes these differently).
import * as THREE from 'three';
import { MAT, RNG, SN, fbm, cl, seg, eOut } from './app.js';

const V = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
// a cylinder between two points
export function limb(a, b, r0, r1, mat, seg = 10) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length(), m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, L, seg, 1).translate(0, L / 2, 0), mat);
  m.position.copy(a); m.quaternion.setFromUnitVectors(UP, d.normalize()); m.castShadow = m.receiveShadow = true; return m;
}

// a leafy clump: small leaf cards on a ball, normals pointing outward so it shades like foliage
const LBS = {}; export function LEAFBALL(fine) { if (LBS[+!!fine]) return LBS[+!!fine]; let LB; const NN = fine ? 190 : 120, SZ = fine ? 0.62 : 1; const r = RNG(8), P = [], N = [], I = []; for (let i = 0; i < NN; i++) { const y = 1 - 2 * (i + 0.5) / NN, a = i * 2.39996, q = Math.sqrt(1 - y * y), n = new THREE.Vector3(q * Math.cos(a), y, q * Math.sin(a)), c = n.clone().multiplyScalar(0.62 + 0.42 * r()); const u = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).cross(n).normalize(), v = n.clone().cross(u).addScaledVector(n, 0.7 * (r() - 0.3)).normalize(), L = (0.34 + 0.2 * r()) * SZ, w = L * (fine ? 0.55 : 0.42), k = P.length / 3; for (const [s1, s2] of [[-1, 0], [0, w / L], [1, 0], [0, -w / L]]) { const p = c.clone().addScaledVector(u, s1 * L).addScaledVector(v, s2 * L); P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  LB = new THREE.BufferGeometry(); LB.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); LB.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); LB.setIndex(I); return LBS[+!!fine] = LB; }
// ---- tree: recursive branches + leaf clusters; grow(g 0..1) reveals by depth
export function tree(seed, o = {}) {
  const r = RNG(seed), grp = new THREE.Group(), parts = [], bark = MAT.clay(o.bark || 0x6e4c35, 0.85), depthMax = o.depth || 5;
  const leafM = new THREE.MeshStandardMaterial({ color: o.leaf || 0x5f9a4a, roughness: 0.75, side: THREE.DoubleSide }); leafM.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal); nonPerturbedNormal=normal;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*.12;'); };
  const leafG = LEAFBALL();
  function br(a, dir, len, rad, d) {
    const b = a.clone().addScaledVector(dir, len); const m = limb(a, b, rad, rad * 0.7, bark, 8); m.userData = { d, a, s: m.scale.clone() }; grp.add(m); parts.push(m);
    if (d >= depthMax) { for (let i = 0; i < 2; i++) { const l = new THREE.Mesh(leafG, leafM); l.position.copy(b).add(new THREE.Vector3(r() - 0.5, r() * 0.5, r() - 0.5).multiplyScalar(len * 0.8)); l.userData = { d: d + 1, k: (o.leafSize || 0.16) * (0.7 + 0.6 * r()), leaf: true }; l.userData.x0 = l.position.x; l.rotation.set(r() * 3, r() * 3, 0); l.castShadow = l.receiveShadow = true; l.userData.noAO = true; grp.add(l); parts.push(l); } return; }
    const n = d === 0 ? 3 : 2 + (r() < 0.4 ? 1 : 0);
    for (let i = 0; i < n; i++) { const nd = dir.clone().applyAxisAngle(new THREE.Vector3(r() - 0.5, 0, r() - 0.5).normalize(), 0.35 + 0.45 * r()).applyAxisAngle(UP, r() * 6); nd.y = Math.max(nd.y, 0.25); nd.normalize(); br(b, nd, len * (0.68 + 0.12 * r()), rad * 0.66, d + 1); }
  }
  br(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0), o.len || 0.55, o.rad || 0.07, 0);
  grp.userData.grow = (g, t = 0) => { const D = depthMax + 1; parts.forEach(p => { const x = p.userData.leaf ? cl((g * (D + 1) - (D - 1.4)) / 2.2) : cl(g * (D + 1.6) - p.userData.d); if (p.userData.leaf) { p.scale.setScalar(Math.max(1e-4, p.userData.k * eOut(x))); p.rotation.z = 0.10 * Math.sin(t * 1.3 + p.position.x * 4); p.position.x = p.userData.x0 + 0.018 * Math.sin(t * 1.7 + p.position.y * 3) + 0.010 * Math.sin(t * 3.1 + p.userData.x0 * 9); } else { p.visible = x > 0; p.scale.set(1, Math.max(1e-4, x), 1); } }); };
  grp.userData.leafM = leafM; return grp;
}

// a turned gold stand, height h
export function stand(h, foot = 0.4) { if (h < 0.5) { const m = stand(0.6, foot * 0.6 / h); m.scale.setScalar(h / 0.6); return m; } const m = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [foot, 0], [foot * 0.95, 0.05], [foot * 0.36, 0.11], [0.055, 0.24], [0.045, h * 0.5], [0.075, h * 0.54], [0.045, h * 0.58], [0.04, h - 0.04], [0.07, h]].map(([x, y]) => new THREE.Vector2(x, y)), 48), MAT.goldSoft()); m.castShadow = m.receiveShadow = true; return m; }
// ---- palm: curved segmented trunk + arched fronds
export function palm(seed, h = 1.6) {
  const r = RNG(seed), grp = new THREE.Group(), bark = MAT.clay(0x8a6a48, 0.9), lean = (r() - 0.5) * 0.5;
  const pts = []; for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push(new THREE.Vector3(lean * u * u, h * u, 0)); }
  for (let i = 0; i < 10; i++) { const m = limb(pts[i], pts[i + 1], 0.07 - i * 0.003, 0.064 - i * 0.003, bark, 9); grp.add(m); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.068 - i * 0.003, 0.012, 6, 16), bark); ring.position.copy(pts[i]); ring.rotation.x = Math.PI / 2; grp.add(ring); }
  const top = pts[10], frondM = new THREE.MeshStandardMaterial({ color: 0x4f8a3c, roughness: 0.6, side: THREE.DoubleSide, flatShading: true }), fronds = [];
  for (let i = 0; i < 9; i++) { const sh = new THREE.Shape(); sh.moveTo(0, 0); for (let k = 0; k <= 12; k++) { const u = k / 12; sh.lineTo(u * 0.9, 0.09 * Math.sin(u * Math.PI) * (k % 2 ? 1.3 : 0.6)); } for (let k = 12; k >= 0; k--) { const u = k / 12; sh.lineTo(u * 0.9, -0.09 * Math.sin(u * Math.PI) * (k % 2 ? 1.3 : 0.6)); }
    const g = new THREE.ShapeGeometry(sh, 2); const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k); p.setZ(k, -0.55 * x * x); } g.computeVertexNormals();
    const f = new THREE.Mesh(g, frondM); f.castShadow = true; const piv = new THREE.Group(); piv.position.copy(top); piv.rotation.y = i / 9 * Math.PI * 2 + r(); f.rotation.x = -Math.PI / 2; f.rotation.y = -0.25 - 0.3 * r(); piv.add(f); grp.add(piv); fronds.push(piv); }
  const dates = new THREE.Group(); for (let i = 0; i < 14; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), MAT.gloss(0x9a4b1e)); d.scale.y = 1.4; d.position.set(top.x + (r() - 0.5) * 0.15, top.y - 0.08 - r() * 0.12, (r() - 0.5) * 0.15); dates.add(d); } grp.add(dates);
  grp.userData.grow = (g, t = 0) => { grp.scale.setScalar(Math.max(1e-4, eOut(g))); fronds.forEach((f, i) => { f.rotation.z = 0.10 * Math.sin(t * 1.3 + i * 1.9) + 0.04 * Math.sin(t * 2.9 + i); f.rotation.x = 0.05 * Math.sin(t * 1.1 + i); }); grp.rotation.z = 0.018 * Math.sin(t * 0.9 + lean * 9); dates.visible = g > 0.8; };
  return grp;
}

// ---- book: two covers hinged at the spine, written pages, gold tooling. open(f 0 closed .. 1 flat); pages face local +y, the top of the book is local -z
const strokes = (g, x0, y, w, r, col) => { g.strokeStyle = col; g.lineCap = 'round'; let x = x0 + w; while (x > x0 + 14) { const q = 14 + 40 * r(); const e = Math.max(x0, x - q); g.lineWidth = 5.5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + e) / 2, y + 7 * (r() - 0.3), e, y - 2 * r()); g.stroke(); g.lineWidth = 4; if (r() < 0.55) { g.beginPath(); g.moveTo(x - q * 0.3, y); g.lineTo(x - q * 0.3 + 2, y - 14 - 8 * r()); g.stroke(); } if (r() < 0.6) { g.beginPath(); g.arc(x - q * 0.6, y + (r() < 0.5 ? 13 : -15), 2.6, 0, 7); g.fillStyle = col; g.fill(); } x = e - 12; } }; // pen strokes in the rhythm of a written page, not letters
export function pageTex(seed = 1, o = {}) { const c = document.createElement('canvas'); c.width = 512; c.height = 720; const g = c.getContext('2d'), r = RNG(seed); g.fillStyle = o.paper || '#efe2c2'; g.fillRect(0, 0, 512, 720); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(150,110,50,${0.03 * r()})`; g.beginPath(); g.arc(r() * 512, r() * 720, 6 + 30 * r(), 0, 7); g.fill(); }
  const gd = o.gold || '#b98a32', ac = o.accent || '#2c6b50'; g.strokeStyle = gd; g.lineWidth = 7; g.strokeRect(30, 30, 452, 660); g.lineWidth = 2; g.strokeRect(42, 42, 428, 636); g.strokeStyle = ac; g.lineWidth = 3; g.strokeRect(50, 50, 412, 620);
  if (o.head) { g.fillStyle = ac; g.fillRect(58, 58, 396, 84); g.strokeStyle = gd; g.lineWidth = 3; g.strokeRect(66, 66, 380, 68); for (let k = 0; k < 9; k++) { g.save(); g.translate(92 + k * 41, 100); g.beginPath(); for (let m = 0; m < 16; m++) { const q = m % 2 ? 8 : 17, a = m / 16 * 6.2832; g.lineTo(q * Math.cos(a), q * Math.sin(a)); } g.closePath(); g.stroke(); g.restore(); } }
  for (let y = o.head ? 184 : 104; y < 660; y += 44) strokes(g, 74, y, 364, r, o.ink || '#33261a'); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; }
export function book(o = {}) {
  const grp = new THREE.Group(), cov = MAT.clay(o.cover || 0x1f5a3c, 0.5), w = o.w || 0.9, h = o.h || 1.2, th = 0.035, gold = MAT.goldSoft();
  const paper = new THREE.MeshStandardMaterial({ color: 0xe6d8b4, roughness: 0.85 });
  const halves = [-1, 1].map(sd => { const piv = new THREE.Group(); const c = new THREE.Mesh(new THREE.BoxGeometry(w, th, h), cov); c.position.x = sd * w / 2; c.castShadow = c.receiveShadow = true; piv.add(c);
    const pg = new THREE.Mesh(new THREE.BoxGeometry(w * 0.95, 0.06, h * 0.95), paper); pg.position.set(sd * w * 0.48, 0.045, 0); pg.castShadow = pg.receiveShadow = true; piv.add(pg);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.93, h * 0.93), new THREE.MeshStandardMaterial({ map: pageTex((o.seed || 3) + sd, { head: sd > 0, ...(o.page || {}) }), roughness: 0.85 })); face.rotation.x = -Math.PI / 2; face.position.set(sd * w * 0.48, 0.0765, 0); face.receiveShadow = true; piv.add(face);
    const y0 = -th / 2 - 0.004, fr = (a, b, t) => { for (const [x, z, sx, sz] of [[0, b / 2, a, t], [0, -b / 2, a, t], [a / 2, 0, t, b], [-a / 2, 0, t, b]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.008, sz), gold); m.position.set(sd * w / 2 + x, y0, z); piv.add(m); } }; fr(w * 0.86, h * 0.9, 0.012); fr(w * 0.78, h * 0.84, 0.006);
    for (const q of [0.24, 0.13]) for (const rot of [0, Math.PI / 4]) { const orn = new THREE.Mesh(new THREE.TorusGeometry(w * q, 0.008, 6, 4), gold); orn.rotation.set(Math.PI / 2, 0, rot); orn.position.set(sd * w / 2, y0, 0); piv.add(orn); }
    for (const cz of [-1, 1]) { const cn = new THREE.Mesh(new THREE.BoxGeometry(w * 0.12, th + 0.012, w * 0.12), gold); cn.position.set(sd * (w * 0.945), 0, cz * (h / 2 - w * 0.055)); piv.add(cn); }
    grp.add(piv); return { piv, pg, sd }; });
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, h, 20, 1, false, 0, Math.PI), cov); spine.rotation.set(Math.PI / 2, 0, Math.PI); spine.scale.set(1, 1, 0.5); spine.position.y = 0.0; grp.add(spine);
  grp.userData.open = f => { const a = (1 - f) * Math.PI / 2; halves.forEach(({ piv, sd }) => { piv.rotation.z = sd * a; piv.position.x = sd * 0.082 * Math.sin(a); }); spine.scale.x = Math.max(0.02, Math.sin(a)); };
  grp.userData.open(0); grp.userData.halves = halves; return grp;
}

// ---- flame material: additive noise flame on an open cone, 0..1 along uv.y
export function flameMat(c1 = [1.0, 0.55, 0.12], c2 = [1.0, 0.9, 0.5]) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, uA: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uT, uA; varying vec2 vUv; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){ vec2 p=vec2(vUv.x*6.2832, vUv.y); float f=n(vec2(vUv.x*8., vUv.y*3.-uT*3.))*.6+n(vec2(vUv.x*16., vUv.y*6.-uT*5.))*.4; float m=smoothstep(1.,.1,vUv.y+f*.55)*smoothstep(0.,.12,vUv.y);
      vec3 c=mix(vec3(${c1.join(',')}),vec3(${c2.join(',')}),m); gl_FragColor=vec4(c*m*2.2*uA, m*uA); }` });
}
export function flame(h = 1, r = 0.3, seed = 1, mat) { const m = mat || flameMat(); const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(r * (1 - i * 0.22), h * (1 - i * 0.15), 32, 1, true), m); c.position.y = h * (1 - i * 0.15) / 2; c.rotation.y = i * 2 + seed; g.add(c); } g.userData.mat = m; return g; }

// ---- falling water: seamless strands that run down, foam where they land
export function streamMat(col = 0x9fd8ff, glow = 1.5, strands = 40) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uT; varying vec2 vUv; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p,float P){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=mod(i.x,P),b=mod(i.x+1.,P);return mix(mix(h(vec2(a,i.y)),h(vec2(b,i.y)),f.x),mix(h(vec2(a,i.y+1.)),h(vec2(b,i.y+1.)),f.x),f.y);}
      void main(){ float P=${strands.toFixed(1)}; float s=n(vec2(vUv.x*P,vUv.y*1.6+uT*3.2),P)*.6+n(vec2(vUv.x*P*3.,vUv.y*4.+uT*5.5),P*3.)*.4; s=smoothstep(.25,.85,s); float fo=smoothstep(.22,.0,vUv.y); vec3 c=vec3(${new THREE.Color(col).toArray().map(q => q.toFixed(4)).join(',')}); gl_FragColor=vec4(c*(${glow.toFixed(2)})*(.45+.8*s)+vec3(.55)*fo*s, clamp(.30+.6*s+.3*fo,0.,1.)*smoothstep(1.,.93,vUv.y)); }` });
}

// ---- simple architecture
export function arch(w = 1.2, h = 1.8, d = 0.35, mat) { // pointed arch frame
  const sh = new THREE.Shape(); sh.moveTo(-w / 2 - 0.18, 0); sh.lineTo(w / 2 + 0.18, 0); sh.lineTo(w / 2 + 0.18, h + 0.25); sh.lineTo(-w / 2 - 0.18, h + 0.25); sh.lineTo(-w / 2 - 0.18, 0);
  const hole = new THREE.Path(); hole.moveTo(-w / 2, 0); hole.lineTo(-w / 2, h * 0.62); hole.quadraticCurveTo(-w / 2, h * 0.9, 0, h); hole.quadraticCurveTo(w / 2, h * 0.9, w / 2, h * 0.62); hole.lineTo(w / 2, 0); sh.holes.push(hole);
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 24 }), mat || MAT.clay(0xefe6d6, 0.6)); m.position.z = -d / 2; m.castShadow = m.receiveShadow = true; return m;
}
export function house(w, h, d, wall = 0xe9dcc3, lit = 0) { // block house with parapet, dome on a drum, arched door and windows
  const g = new THREE.Group(), m = MAT.clay(wall, 0.85), trim = MAT.clay(new THREE.Color(wall).multiplyScalar(0.78).getHex(), 0.8); const add = (geo, mat, x, y, z) => { const q = new THREE.Mesh(geo, mat); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
  add(new THREE.BoxGeometry(w, h, d), m, 0, h / 2, 0); add(new THREE.BoxGeometry(w * 1.05, h * 0.05, d * 1.05), trim, 0, h * 0.94, 0); const k = Math.max(4, Math.round(w / 0.09)); for (let i = 0; i <= k; i++) for (const sd of [-1, 1]) add(new THREE.BoxGeometry(w / k * 0.55, h * 0.09, 0.03), m, -w / 2 + w * i / k, h * 1.04, sd * (d / 2 - 0.01));
  const R = Math.min(w, d) * 0.34; add(new THREE.CylinderGeometry(R, R * 1.04, h * 0.16, 28), m, 0, h * 1.06, 0); const dome = new THREE.LatheGeometry([[1, 0], [1.03, 0.25], [0.93, 0.6], [0.66, 0.95], [0.3, 1.2], [0.05, 1.38], [0, 1.42]].map(([x, y]) => new THREE.Vector2(x * R, y * R)), 32); add(dome, trim, 0, h * 1.13, 0); add(new THREE.SphereGeometry(0.018, 10, 8), MAT.gold(), 0, h * 1.13 + R * 1.45, 0);
  const wm = new THREE.MeshStandardMaterial({ color: 0x2a2014, emissive: 0xffa640, emissiveIntensity: lit }), A = (aw, ah) => { const S = new THREE.Shape(); S.moveTo(-aw / 2, 0); S.lineTo(-aw / 2, ah * 0.6); S.quadraticCurveTo(-aw / 2, ah * 0.9, 0, ah); S.quadraticCurveTo(aw / 2, ah * 0.9, aw / 2, ah * 0.6); S.lineTo(aw / 2, 0); return new THREE.ShapeGeometry(S, 10); };
  for (const x of [-0.31, 0.31]) { const q = add(A(w * 0.17, h * 0.3), wm, x * w, h * 0.45, d / 2 + 0.004); q.castShadow = false; add(new THREE.BoxGeometry(w * 0.22, h * 0.03, 0.02), trim, x * w, h * 0.43, d / 2 + 0.005); } const door = add(A(w * 0.22, h * 0.52), new THREE.MeshStandardMaterial({ color: 0x5a3a20, roughness: 0.7 }), 0, 0.002, d / 2 + 0.004); door.castShadow = false; for (const sd of [-1, 1]) { const q = add(A(d * 0.2, h * 0.3), wm, sd * (w / 2 + 0.004), h * 0.45, 0); q.rotation.y = sd * Math.PI / 2; q.castShadow = false; }
  g.userData.win = { material: wm }; return g;
}
// noise-displaced rock
export function rockGeo(seed = 1, det = 2) { const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position; for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); V.multiplyScalar(1 + 0.28 * fbm(V.x * 1.3 + seed, V.y * 1.3, V.z * 1.3, 3)); p.setXYZ(i, V.x, V.y, V.z); } g.computeVertexNormals(); return g; }

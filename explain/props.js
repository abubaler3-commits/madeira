// Reusable machinery for the verse builds (never a reused picture: each verse composes these differently).
import * as THREE from 'three';
import { MAT, RNG, SN, fbm, cl, seg, eOut } from './app.js';

const V = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
// a cylinder between two points
export function limb(a, b, r0, r1, mat, seg = 10) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length(), m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, L, seg, 1).translate(0, L / 2, 0), mat);
  m.position.copy(a); m.quaternion.setFromUnitVectors(UP, d.normalize()); m.castShadow = m.receiveShadow = true; return m;
}

// ---- tree: recursive branches + leaf clusters; grow(g 0..1) reveals by depth
export function tree(seed, o = {}) {
  const r = RNG(seed), grp = new THREE.Group(), parts = [], bark = MAT.clay(o.bark || 0x6e4c35, 0.85), depthMax = o.depth || 5;
  const leafM = new THREE.MeshStandardMaterial({ color: o.leaf || 0x5f9a4a, roughness: 0.7, flatShading: true });
  const leafG = new THREE.IcosahedronGeometry(1, 1);
  function br(a, dir, len, rad, d) {
    const b = a.clone().addScaledVector(dir, len); const m = limb(a, b, rad, rad * 0.7, bark, 8); m.userData = { d, a, s: m.scale.clone() }; grp.add(m); parts.push(m);
    if (d >= depthMax) { for (let i = 0; i < 2; i++) { const l = new THREE.Mesh(leafG, leafM); l.position.copy(b).add(new THREE.Vector3(r() - 0.5, r() * 0.5, r() - 0.5).multiplyScalar(len * 0.8)); l.userData = { d: d + 1, k: (o.leafSize || 0.16) * (0.7 + 0.6 * r()), leaf: true }; l.rotation.set(r() * 3, r() * 3, 0); l.castShadow = true; grp.add(l); parts.push(l); } return; }
    const n = d === 0 ? 3 : 2 + (r() < 0.4 ? 1 : 0);
    for (let i = 0; i < n; i++) { const nd = dir.clone().applyAxisAngle(new THREE.Vector3(r() - 0.5, 0, r() - 0.5).normalize(), 0.35 + 0.45 * r()).applyAxisAngle(UP, r() * 6); nd.y = Math.max(nd.y, 0.25); nd.normalize(); br(b, nd, len * (0.68 + 0.12 * r()), rad * 0.66, d + 1); }
  }
  br(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0), o.len || 0.55, o.rad || 0.07, 0);
  grp.userData.grow = (g, t = 0) => { const D = depthMax + 1; parts.forEach(p => { const x = cl(g * (D + 1) - p.userData.d); if (p.userData.leaf) { p.scale.setScalar(Math.max(1e-4, p.userData.k * eOut(x))); p.rotation.z = 0.05 * Math.sin(t * 1.3 + p.position.x * 4); } else { p.visible = x > 0; p.scale.set(1, Math.max(1e-4, x), 1); } }); };
  grp.userData.leafM = leafM; return grp;
}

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
  grp.userData.grow = (g, t = 0) => { grp.scale.setScalar(Math.max(1e-4, eOut(g))); fronds.forEach((f, i) => f.rotation.z = 0.04 * Math.sin(t * 1.1 + i)); dates.visible = g > 0.8; };
  return grp;
}

// ---- book: two covers hinged at the spine, page block, gold corners. open(f 0..1)
export function book(o = {}) {
  const grp = new THREE.Group(), cov = MAT.clay(o.cover || 0x1f5a3c, 0.5), w = o.w || 0.9, h = o.h || 1.2, th = 0.035, gold = MAT.gold();
  const paper = new THREE.MeshStandardMaterial({ color: 0xf3ead2, roughness: 0.8 });
  const halves = [-1, 1].map(sd => { const piv = new THREE.Group(); const c = new THREE.Mesh(new THREE.BoxGeometry(w, th, h), cov); c.position.x = sd * w / 2; c.castShadow = c.receiveShadow = true; piv.add(c);
    const pg = new THREE.Mesh(new THREE.BoxGeometry(w * 0.95, 0.06, h * 0.95), paper); pg.position.set(sd * w * 0.48, 0.045, 0); pg.castShadow = pg.receiveShadow = true; piv.add(pg);
    const orn = new THREE.Mesh(new THREE.TorusGeometry(w * 0.22, 0.012, 8, 8), gold); orn.rotation.x = Math.PI / 2; orn.position.set(sd * w / 2, -th / 2 - 0.004, 0); piv.add(orn);
    for (const cz of [-1, 1]) { const cn = new THREE.Mesh(new THREE.BoxGeometry(0.12, th + 0.01, 0.12), gold); cn.position.set(sd * (w - 0.06), 0, cz * (h / 2 - 0.06)); piv.add(cn); }
    grp.add(piv); return { piv, pg, sd }; });
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, h, 16, 1, false, 0, Math.PI), cov); spine.rotation.set(Math.PI / 2, 0, Math.PI); spine.position.y = -0.0; grp.add(spine);
  grp.userData.open = f => { const a = (1 - f) * Math.PI / 2 * 0.98; halves.forEach(({ piv, sd }) => { piv.rotation.z = -sd * a; }); };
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

// ---- flowing water/light stream material (scrolling stripes)
export function streamMat(col = 0x9fd8ff, glow = 1.5) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uT; varying vec2 vUv; void main(){ float s=0.55+0.45*sin(vUv.x*40.-uT*9.+sin(vUv.y*12.)*2.); float e=smoothstep(0.,.25,vUv.y)*smoothstep(1.,.75,vUv.y); vec3 c=vec3(${new THREE.Color(col).toArray().join(',')}); gl_FragColor=vec4(c*(${glow.toFixed(2)})*s, (0.55+0.4*s)*e); }` });
}

// ---- simple architecture
export function arch(w = 1.2, h = 1.8, d = 0.35, mat) { // pointed arch frame
  const sh = new THREE.Shape(); sh.moveTo(-w / 2 - 0.18, 0); sh.lineTo(w / 2 + 0.18, 0); sh.lineTo(w / 2 + 0.18, h + 0.25); sh.lineTo(-w / 2 - 0.18, h + 0.25); sh.lineTo(-w / 2 - 0.18, 0);
  const hole = new THREE.Path(); hole.moveTo(-w / 2, 0); hole.lineTo(-w / 2, h * 0.62); hole.quadraticCurveTo(-w / 2, h * 0.9, 0, h); hole.quadraticCurveTo(w / 2, h * 0.9, w / 2, h * 0.62); hole.lineTo(w / 2, 0); sh.holes.push(hole);
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 24 }), mat || MAT.clay(0xefe6d6, 0.6)); m.position.z = -d / 2; m.castShadow = m.receiveShadow = true; return m;
}
export function house(w, h, d, wall = 0xe9dcc3, lit = 0) {
  const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), MAT.clay(wall, 0.8)); b.position.y = h / 2; b.castShadow = b.receiveShadow = true; g.add(b);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(Math.min(w, d) * 0.32, 24, 12, 0, 7, 0, Math.PI / 2), MAT.clay(wall, 0.7)); dome.position.y = h; g.add(dome);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.22, h * 0.3), new THREE.MeshStandardMaterial({ color: 0x221a10, emissive: 0xffb04a, emissiveIntensity: lit })); win.position.set(0, h * 0.55, d / 2 + 0.002); g.add(win); g.userData.win = win; return g;
}
// noise-displaced rock
export function rockGeo(seed = 1, det = 2) { const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position; for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); V.multiplyScalar(1 + 0.28 * fbm(V.x * 1.3 + seed, V.y * 1.3, V.z * 1.3, 3)); p.setXYZ(i, V.x, V.y, V.z); } g.computeVertexNormals(); return g; }

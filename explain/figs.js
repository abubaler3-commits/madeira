// The faceless people of the story (baked by fig/bake.py). person('walk', PAL.sand) -> mesh; mesh.userData.set(f) picks the pose.
import * as THREE from 'three';
import { lin } from './world.js';
const IX = await fetch('/data/fig/index.json').then(r => r.json()), RAW = {};
await Promise.all(Object.keys(IX).map(async k => { RAW[k] = await fetch(`/data/fig/${k}.bin`).then(r => r.arrayBuffer()); }));
const GEO = {};
function geo(name, i) { const key = name + i; if (GEO[key]) return GEO[key]; const q = IX[name], [v0, nv, t0, nt] = q.fr[i], b = RAW[name], g = new THREE.BufferGeometry();
  const P = new Int16Array(b, 0, q.nv * 3), N = new Int8Array(b, q.nv * 6, q.nv * 3), A = new Uint8Array(b, q.nv * 9, q.nv * 2), T = new Uint16Array(b.slice(q.nv * 11, q.nv * 11 + q.nt * 6)), p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), a = new Float32Array(nv * 2), k = q.s / 32767;
  for (let j = 0; j < nv * 3; j++) { p[j] = P[v0 * 3 + j] * k; n[j] = N[v0 * 3 + j] / 127; } for (let j = 0; j < nv; j++) { a[j * 2] = A[(v0 + j) * 2]; a[j * 2 + 1] = A[(v0 + j) * 2 + 1] / 255; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('aK', new THREE.BufferAttribute(a, 2)); g.setIndex(new THREE.BufferAttribute(T.slice(t0 * 3, (t0 + nt) * 3), 1)); g.computeBoundingSphere(); return GEO[key] = g; }
// part colours: robe, cloak, scarf, skin, shoe, sash, beard, wood/sack, trim, swaddle
const pal = (robe, cloak, scarf, o = {}) => ({ robe, cloak, scarf, skin: 0x94664a, shoe: 0x4a2c1a, sash: 0x7c2434, beard: 0x2a1c14, wood: 0x6a4426, trim: 0x2a2018, swad: 0xf2ead8, ...o });
export const PAL = { sand: pal(0xd8cab0, 0x6e553c, 0xe6dcc8), sky: pal(0xc9cdc9, 0x3d5262, 0xe0dccf), olive: pal(0xc4ba98, 0x565c3e, 0xdcd3bc, { sash: 0x3f4a30 }), rust: pal(0x9c6246, 0x583527, 0xdccfb8, { sash: 0x3f271c }), teal: pal(0x447370, 0x284646, 0xddd3bd, { sash: 0xa8834a }), plum: pal(0x6c4a5e, 0x40293a, 0xd0c0b8, { sash: 0xa88650 }), night: pal(0x5c6274, 0x2a2e40, 0x90959f), ash: pal(0x77737a, 0x403d45, 0x98949a), green: pal(0xe2ddcd, 0x3d684c, 0xeae5d6, { trim: 0xa8834a }), gold: pal(0xb48f54, 0x73502c, 0xe2d8c2, { sash: 0x6a2a34 }), rose: pal(0xac7468, 0x70443f, 0xd2ab9e), blue: pal(0x54708c, 0x30435a, 0xc6d0d6), old: pal(0xcac5ba, 0x4e473f, 0xe2ded2, { beard: 0xe2ded2 }), cream: pal(0xded5c0, 0x937754, 0xece7da), dark: pal(0x42363d, 0x272026, 0x5a4d54), wine: pal(0x8a4a48, 0x52282a, 0xdacab8, { sash: 0xa8834a }) };
export function figMat(P, o = {}) { const c = [P.robe, P.cloak, P.scarf, P.skin, P.shoe, P.sash, P.beard, P.wood, P.trim, P.swad].map(h => lin(h)), U = { uC: { value: c }, uX: { value: 0 }, uDk: { value: 0 } };
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.86, sheen: 0.55, sheenRoughness: 0.55, sheenColor: new THREE.Color(o.sheen || 0xffe8c8), ...(o.mat || {}) }); m.userData.U = U;
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U); sh.vertexShader = 'attribute vec2 aK; varying vec2 vK; varying vec3 vO;\n#ifdef USE_INSTANCING_COLOR\nvarying vec3 vIC;\n#endif\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vK=aK; vO=position;\n#ifdef USE_INSTANCING_COLOR\n vIC=instanceColor;\n#endif').replace('#include <color_vertex>', '');
    sh.fragmentShader = 'uniform vec3 uC[10]; uniform float uX,uDk; varying vec2 vK; varying vec3 vO;\n#ifdef USE_INSTANCING_COLOR\nvarying vec3 vIC;\n#endif\n' + sh.fragmentShader.replace('#include <color_fragment>', `if(uX>0.&&vO.z>.03){ vec2 w=vec2(vO.x/.082,(vO.y-1.12)/.235); float e=w.y<.58?1.:1.-pow((w.y-.58)/.42,1.7); if(w.y>0.&&w.y<1.&&abs(w.x)<min(e,uX)) discard; } int id=int(vK.x+.5); vec3 cc=uC[0]; for(int i=0;i<10;i++) if(i==id) cc=uC[i];
      #ifdef USE_INSTANCING_COLOR
      if(id<3||id==5) cc*=vIC;
      #endif
      float wv=sin(vO.y*330.)*sin((vO.x+vO.z)*330.); if(id<3||id==5) cc*=1.+.045*wv; if(id==1) cc*=.92+.16*smoothstep(.2,1.4,vO.y); if(id==0){ float hy=vO.y; cc=mix(cc,uC[5],.85*smoothstep(.150,.156,hy)*smoothstep(.186,.180,hy)); cc=mix(cc,uC[5],.7*smoothstep(.198,.201,hy)*smoothstep(.212,.209,hy)); } if(id==0) cc=mix(cc,cc*vec3(.80,.74,.66),smoothstep(.42,.08,vO.y)*.6);
      diffuseColor.rgb=cc*mix(.34,1.,vK.y)*(1.-uDk);`); }; m.customProgramCacheKey = () => 'fig'; return m; }
export function person(name, P, o = {}) { const q = IX[name]; if (!q) throw Error('no figure ' + name); const m = new THREE.Mesh(geo(name, 0), o.m || figMat(P, o)); m.castShadow = m.receiveShadow = true; if (o.s) m.scale.setScalar(o.s); if (o.p) m.position.set(...o.p); if (o.ry !== undefined) m.rotation.y = o.ry;
  m.userData.n = q.fr.length; m.userData.set = (f, loop = false, nm = name) => { const n = IX[nm].fr.length; let i = Math.round(f); i = loop ? ((i % n) + n) % n : Math.min(n - 1, Math.max(0, i)); m.geometry = geo(nm, i); }; return m; }
// many people of one kind: place(r, i) -> {x, y, z, ry, s, c}
export const swap = (im, name, i) => { im.geometry = geo(name, Math.min(IX[name].fr.length - 1, Math.max(0, Math.round(i)))); };
export function people(s, name, P, L, o = {}) { const im = new THREE.InstancedMesh(geo(name, o.f || 0), figMat(P, o), L.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), C = new THREE.Color(), Y = new THREE.Vector3(0, 1, 0); im.userData.L = L;
  const put = (i, p) => { Q.setFromAxisAngle(Y, p.ry || 0); M.compose(new THREE.Vector3(p.x, p.y || 0, p.z), Q, new THREE.Vector3().setScalar(p.s ?? 1)); im.setMatrixAt(i, M); }; L.forEach((p, i) => { put(i, p); im.setColorAt(i, C.set(p.c ?? 0xffffff)); }); im.userData.put = put; im.castShadow = im.receiveShadow = true; im.frustumCulled = false; s.add(im); return im; }
export const strideOf = 1.08; // metres walked per full cycle of 'walk' at scale 1
export const FIGS = Object.keys(IX);

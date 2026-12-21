// Verses 10-18.
import * as THREE from 'three';
import { studio, MAT, shot, cut, seg, eOut, eIO, lerp, RNG, glowSprite, burst, updBurst, fbm, SN, cl } from './app.js';
import { tree, book, flame, flameMat, house, limb, rockGeo, arch } from './props.js';
import { terrain } from './sceneA.js';

const DUSK = { wall: 0x8f9aa1, top: '#a9b3b8', mid: '#7f8c93', bot: '#56626a', floor: 0x5e6a70, fog: 0x7f8c93, key: 1.4, keyC: 0xd8e2f0, hemi: 0.45, beams: 0.5 };
const EMBER = { wall: 0x3e2c27, top: '#6b4a3c', mid: '#3d2a24', bot: '#1d1412', floor: 0x2a1d18, fog: 0x3d2a24, key: 0.6, keyC: 0xffb070, hemi: 0.25, skyC: 0x996655, gndC: 0x221111, env: 0.35, beams: 0.15, beamC: 0xff9a60, sparkC: 0xffa060, rim: 0.6, rimC: 0xff8040 };
const SUNSET = { wall: 0xb87a6a, top: '#f0b48c', mid: '#cf6f55', bot: '#6c3a3e', floor: 0x6a3d3a, fog: 0xb3604f, key: 1.6, keyC: 0xffb27a, hemi: 0.5, skyC: 0xffc2a0, gndC: 0x553040, beams: 0.35, beamC: 0xffc8a0, rimC: 0xff9a70 };
const NIGHT = { wall: 0x26304a, top: '#1d2a4a', mid: '#121b33', bot: '#0a0f1e', floor: 0x10172a, fog: 0x121b33, key: 0.7, keyC: 0xaac4ff, hemi: 0.25, skyC: 0x4a5f9a, gndC: 0x0a0f1e, env: 0.3, beams: 0.25, beamC: 0x9fb8ff, rim: 0.8, rimC: 0x88aaff };

export const B = {
  // ---- v10: the record given behind the back: a dark book is carried round behind a basalt stela as the light cools
  10() {
    const s = studio(DUSK); const bk = book({ cover: 0x2b2b30 }); s.add(bk);
    const stela = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.4, 0.3), new THREE.MeshPhysicalMaterial({ color: 0x24262b, roughness: 0.35, clearcoat: 0.5 })); stela.position.set(0, 1.2, 0); stela.castShadow = stela.receiveShadow = true; s.add(stela);
    const tt = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.05, 96), MAT.clay(0x3a3d44, 0.5)); tt.position.y = 0.025; tt.receiveShadow = true; s.add(tt);
    const key = s.userData.key;
    return { s, upd(t) { const a = eIO(seg(t, 0.6, 3.4)), ang = lerp(0, Math.PI, a); bk.position.set(Math.sin(ang) * 1.15 * (a > 0 ? 1 : 1) + 0, 0.75, Math.cos(ang) * 1.15); bk.rotation.set(-0.25, ang, 0.1); bk.userData.open(0.05);
      key.intensity = lerp(1.4, 0.7, a);
      cut(t, [[0, u => shot([0.6, 1.8, 9.6], [0, 1.0, 0])], [2.4, u => shot([-2.6 + 0.4 * u, 2.4, 7.4], [0, 1.0, -0.3])]]); } };
  },

  // ---- v11: loss and ruin: a tall built tower of blocks gives way and falls apart
  11() {
    const s = studio(DUSK); const r = RNG(111), blocks = [], stone = [0xb8b1a6, 0xa39b8f, 0xc8c0b2].map(c => MAT.clay(c, 0.8));
    for (let y = 0; y < 9; y++) for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + y * 0.4, m = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.42), stone[(y + i) % 3]); m.castShadow = m.receiveShadow = true;
      const p0 = new THREE.Vector3(Math.cos(a) * 0.32, 0.13 + y * 0.27, Math.sin(a) * 0.32); m.position.copy(p0); m.rotation.y = -a; s.add(m);
      blocks.push({ m, p0, v: new THREE.Vector3(Math.cos(a) * (0.6 + r()), 0.3 + r() * 0.8, Math.sin(a) * (0.6 + r())), w: new THREE.Vector3(r() * 4, r() * 4, r() * 4), t0: 0.6 + (8 - y) * 0.08 + r() * 0.1, ry: -a }); }
    const dust = burst(s, 50, 112, MAT.clay(0x9a9184, 0.9), 0.03);
    return { s, upd(t) { blocks.forEach(b => { const k = Math.max(0, t - b.t0); const fx = b.p0.x + b.v.x * k, fz = b.p0.z + b.v.z * k, y = Math.max(Math.hypot(fx, fz) > 2.15 ? -0.49 : 0.13, b.p0.y + b.v.y * k - 4.9 * k * k); b.m.position.set(b.p0.x + b.v.x * k * (y > 0.14 ? 1 : 0.9), y, b.p0.z + b.v.z * k); b.m.rotation.set(b.w.x * k * (y > 0.14 ? 1 : 0), b.ry + b.w.y * k * 0.3, b.w.z * k * (y > 0.14 ? 1 : 0)); });
      updBurst(dust, new THREE.Vector3(0, 0.3, 0), t - 1.2, 0.03, 2);
      cut(t, [[0, u => shot([1.4, 2.4, 9.8 - 0.4 * u], [0, 1.3, 0])], [1.5, u => shot([-2.4, 1.4, 7.6], [0, 0.8, 0])]]); } };
  },

  // ---- v12: the blaze: a deep stone pit in which a fire rises, embers climbing in the dark
  12() {
    const s = studio(EMBER); const ring = new THREE.Group(); s.add(ring); const rg = rockGeo(3, 2), rm = new THREE.MeshStandardMaterial({ color: 0x3b302b, roughness: 0.9, flatShading: true }), r = RNG(121);
    for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2, m = new THREE.Mesh(rg, rm); m.position.set(Math.cos(a) * 1.15, 0.12, Math.sin(a) * 1.15); m.scale.set(0.22 + 0.06 * r(), 0.16 + 0.08 * r(), 0.2); m.rotation.y = -a; m.castShadow = m.receiveShadow = true; ring.add(m); }
    const bed = new THREE.Mesh(new THREE.CircleGeometry(1.05, 64), new THREE.MeshStandardMaterial({ color: 0x100604, emissive: 0xff4a10, emissiveIntensity: 1.6 })); bed.rotation.x = -Math.PI / 2; bed.position.y = 0.05; s.add(bed);
    const fm = flameMat([1.0, 0.32, 0.06], [1.0, 0.8, 0.35]), fls = []; for (let i = 0; i < 7; i++) { const f = flame(1.4 + 0.8 * r(), 0.32 + 0.12 * r(), i, fm); const a = r() * 7, d = r() * 0.55; f.position.set(Math.cos(a) * d, 0.05, Math.sin(a) * d); s.add(f); fls.push(f); }
    const pl = new THREE.PointLight(0xff7a30, 30, 10, 1.4); pl.position.set(0, 1.2, 0); pl.castShadow = true; s.add(pl);
    const em = burst(s, 80, 122, MAT.glow(0xffa040, 6), 0.012);
    return { s, upd(t) { const up = eOut(seg(t, 0, 0.8)); fm.uniforms.uT.value = t; fm.uniforms.uA.value = up; fls.forEach((f, i) => f.scale.set(1, 0.3 + 0.7 * up + 0.08 * Math.sin(t * 6 + i), 1)); pl.intensity = (12 + 20 * up) * (0.9 + 0.1 * Math.sin(t * 17));
      em.children.forEach((m, i) => { const k = ((t * 0.6 + i * 0.137) % 1.6); m.position.set(Math.sin(i * 2.1 + t) * (0.2 + 0.5 * (i % 7) / 7), 0.2 + k * 2.2, Math.cos(i * 1.7 + t * 0.7) * (0.2 + 0.5 * (i % 5) / 5)); m.visible = true; m.scale.setScalar(1 - k / 1.6); });
      cut(t, [[0, u => shot([0.4, 2.2, 9.6 - 0.6 * u], [0, 1.0, 0])], [1.0, u => shot([-1.8, 0.9, 7.6], [0, 1.2, 0])]]); } };
  },

  // ---- v13: glad among his people, careless of the end: gilded bubbles of delight swell and drift - then burst one by one to grey dust
  13() {
    const s = studio(); const r = RNG(131), bubs = [], dustM = MAT.clay(0x8f8f8f, 0.9);
    for (let i = 0; i < 11; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transmission: 1, thickness: 0.05, iridescence: 1, iridescenceIOR: 1.3, iridescenceThicknessRange: [200, 800], transparent: true, clearcoat: 1 }));
      const b = { m, p: new THREE.Vector3((r() - 0.5) * 2.6, 0.5 + r() * 1.3, (r() - 0.5) * 1.4), s: 0.2 + 0.25 * r(), t0: 0.1 + 0.1 * i, pop: 2.0 + 0.16 * i + 0.1 * r(), ph: r() * 6 }; b.dust = burst(s, 14, 140 + i, dustM, 0.02); s.add(m); bubs.push(b); }
    const gift = new THREE.Group(); s.add(gift); [[0, 0.25, 0, 0.5, 0xd2463a], [0.55, 0.18, 0.3, 0.36, 0x2f8a6a], [-0.5, 0.16, 0.25, 0.32, 0xe0a63c]].forEach(([x, y, z, w, c]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, y * 2, w), MAT.gloss(c)); b.position.set(x, y, z); b.castShadow = true; gift.add(b); const rb = new THREE.Mesh(new THREE.BoxGeometry(w + 0.01, y * 2 + 0.01, 0.06), MAT.gold()); rb.position.copy(b.position); gift.add(rb); });
    return { s, upd(t) { bubs.forEach(b => { const g = eOut(seg(t, b.t0, b.t0 + 0.8)), alive = t < b.pop; b.m.visible = alive; b.m.scale.setScalar(Math.max(1e-3, b.s * g)); b.m.position.set(b.p.x + 0.1 * Math.sin(t + b.ph), b.p.y + 0.07 * t + 0.05 * Math.sin(t * 2 + b.ph), b.p.z);
        updBurst(b.dust, b.m.position, t - b.pop, 0.02, 3); });
      gift.children.forEach(c => c.material.color && (c.material.color.offsetHSL(0, 0, 0)));
      const grey = seg(t, 2.2, 3.6); gift.scale.setScalar(1 - 0.15 * grey); gift.position.y = -0.2 * grey;
      cut(t, [[0, u => shot([0.4, 2.0, 9.6 - 0.4 * u], [0, 1.3, 0])], [2.0, u => shot([1.8 - 0.3 * u, 1.4, 8.0], [0, 1.4, 0])]]); } };
  },

  // ---- v14: he thought he would never return (al-hawr = the return): a great pendulum swings out, and comes back
  14() {
    const s = studio(); const frame = new THREE.Group(); s.add(frame); const g = MAT.gold();
    frame.add(limb(new THREE.Vector3(-1.3, 0, 0), new THREE.Vector3(-1.3, 2.9, 0), 0.05, 0.05, g)); frame.add(limb(new THREE.Vector3(1.3, 0, 0), new THREE.Vector3(1.3, 2.9, 0), 0.05, 0.05, g)); frame.add(limb(new THREE.Vector3(-1.35, 2.9, 0), new THREE.Vector3(1.35, 2.9, 0), 0.05, 0.05, g));
    const piv = new THREE.Group(); piv.position.y = 2.9; s.add(piv); const rod = limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -2.1, 0), 0.012, 0.012, g); piv.add(rod);
    const bob = new THREE.Mesh(new THREE.SphereGeometry(0.28, 64, 48), new THREE.MeshPhysicalMaterial({ color: 0x1f5a3c, roughness: 0.15, clearcoat: 1 })); bob.position.y = -2.3; bob.castShadow = true; piv.add(bob);
    const arcPts = []; for (let i = 0; i <= 60; i++) { const a = -1.0 + 2.0 * i / 60; arcPts.push(new THREE.Vector3(Math.sin(a) * 2.3, 2.9 - Math.cos(a) * 2.3, 0)); }
    const arc = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcPts), 120, 0.012, 6), MAT.glow(0xffe6b0, 2)); s.add(arc);
    const mark = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.015, 12, 64), MAT.glow(0xffe6b0, 3)); mark.position.set(0, 0.6, 0); s.add(mark);
    return { s, upd(t) { const a = 1.0 * Math.cos(Math.PI * 2 * (t - 0.2) / 2.2) * (t < 0.2 ? 1 : 1); piv.rotation.z = t < 0.2 ? 1.0 : a; mark.material.emissiveIntensity = 1 + 4 * Math.exp(-Math.pow((piv.rotation.z) * 6, 2));
      arc.geometry.setDrawRange(0, arc.geometry.index.count);
      cut(t, [[0, u => shot([0, 1.8, 9.8], [0, 1.4, 0])], [1.3, u => shot([2.6, 1.0, 7.2], [0, 1.2, 0])]]); } };
  },

  // ---- v15: "He was ever seeing of him" = knowing, well-informed: one clear beam through a crystal fans out and lights every small thing on the board
  15() {
    const s = studio(); const prism = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.9, 3), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transmission: 1, thickness: 0.8, ior: 1.5, dispersion: 5, clearcoat: 1 })); prism.position.set(-0.75, 1.0, 0.0); { const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.55, 48), MAT.clay(0xe6dcc8, 0.4)); ped.position.set(-0.75, 0.275, 0); ped.castShadow = ped.receiveShadow = true; s.add(ped); } prism.rotation.set(0, 0.3, 0); prism.castShadow = true; s.add(prism);
    const inBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); inBeam.rotation.z = Math.PI / 2; inBeam.position.set(-2.4, 1.0, 0); s.add(inBeam);
    const fan = new THREE.Group(); s.add(fan); const cols = [0xff4040, 0xff9a30, 0xffe040, 0x40d060, 0x40a0ff, 0x6050ff, 0xb050ff];
    cols.forEach((c, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.06), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.geometry.translate(0.5, 0, 0); m.position.set(-0.75, 1.0, 0); m.rotation.z = -0.15 - i * 0.07; m.rotation.x = Math.PI / 2 * 0.0; fan.add(m); });
    const objs = [], r = RNG(151); for (let i = 0; i < 24; i++) { const x = 0.0 + (i % 6) * 0.34, z = -0.75 + Math.floor(i / 6) * 0.42; const geo = [new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.SphereGeometry(0.1, 24, 16), new THREE.ConeGeometry(0.1, 0.22, 24), new THREE.TorusGeometry(0.08, 0.03, 12, 32)][i % 4];
      const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: 0x506055, roughness: 0.4, emissive: cols[i % 7], emissiveIntensity: 0 })); m.position.set(x, 0.14, z); m.rotation.y = r() * 3; m.castShadow = true; s.add(m); objs.push(m); }
    return { s, upd(t) { const f = eOut(seg(t, 0.4, 1.4)); inBeam.scale.y = Math.max(1e-3, f); inBeam.position.x = -2.4 + 1.5 * (1 - f) * 0; const sp = eOut(seg(t, 1.2, 2.6));
      fan.children.forEach((m, i) => { m.scale.x = Math.max(1e-3, 2.8 * sp); m.rotation.y = 0.9 + 0.08 * i - 0.6 * sp * 0.0; m.rotation.z = -0.32 - i * 0.025; });
      objs.forEach((m, i) => { const lit = eOut(seg(t, 1.6 + (i % 6) * 0.15, 2.2 + (i % 6) * 0.15)); m.material.emissiveIntensity = 1.4 * lit; m.position.y = 0.14 + 0.05 * lit; m.rotation.y += 0; });
      cut(t, [[0, u => shot([0.4, 2.4, 9.6 - 0.4 * u], [0, 0.8, 0])], [2.4, u => shot([0.6 + 0.3 * u, 4.8, 6.8], [0.4, 0.3, 0])]]); } };
  },

  // ---- v16: the afterglow (al-shafaq = the redness): a sea to the horizon, the sun gone under, red light left on the water and sky
  16() {
    const s = studio(SUNSET); const sea = new THREE.Mesh(new THREE.CircleGeometry(2.1, 96), new THREE.MeshPhysicalMaterial({ color: 0x3a2a40, roughness: 0.08, clearcoat: 1, metalness: 0.2 })); sea.rotation.x = -Math.PI / 2; sea.position.y = 0.08; s.add(sea);
    const back = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 3.4, 96, 1, true, Math.PI * 0.75, Math.PI * 1.5), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uT: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform float uT; varying vec2 vUv; void main(){ float y=vUv.y; vec3 c=mix(vec3(1.0,0.32,0.12)*1.6, vec3(0.16,0.12,0.32), smoothstep(0.0,0.85,y)); c+=vec3(1.0,0.55,0.25)*0.9*exp(-pow((vUv.x-0.5)*5.,2.))*exp(-y*6.)*(1.-0.5*uT); gl_FragColor=vec4(c,1.); }' }));
    back.position.y = 1.78; s.add(back);
    const sun = new THREE.Mesh(new THREE.SphereGeometry(0.28, 48, 32), MAT.glow(0xffa060, 4)); s.add(sun); const sg = glowSprite(2.4, 0.8); s.add(sg);
    const glit = []; for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.015), new THREE.MeshBasicMaterial({ color: 0xff9a60, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(Math.sin(i * 3.1) * 0.15 * (i / 40), 0.09, -1.85 + i * 0.085); s.add(m); glit.push(m); }
    return { s, upd(t) { const d = eIO(seg(t, 0, 2.0)); sun.position.set(0, lerp(0.45, -0.1, d), -1.95); sg.position.copy(sun.position); sg.material.opacity = 0.8 * (1 - 0.6 * d); back.material.uniforms.uT.value = d;
      glit.forEach((m, i) => m.material.opacity = (0.3 + 0.3 * Math.sin(t * 5 + i * 1.7)) * (1 - 0.5 * d));
      cut(t, [[0, u => shot([0, 1.4, 9.6 - 0.4 * u], [0, 0.8, -0.6])], [1.2, u => shot([1.6, 0.6, 7.2], [0, 0.5, -1.0])]]); } };
  },

  // ---- v17: the night and what it gathers: lamps come on in a domed town, birds come home to the tree, everything goes to its shelter
  17() {
    const s = studio(NIGHT); const tr = terrain(s, 2.1, 70, (x, z) => 0.05 + 0.03 * fbm(x, z, 3, 2), (x, z) => [0.12, 0.16, 0.14]); tr.userData.upd(0);
    const hs = [], r = RNG(171); [[-1.1, -0.6], [-0.4, -1.1], [0.5, -1.0], [1.2, -0.4], [-1.3, 0.4], [1.0, 0.6]].forEach(([x, z], i) => { const h = house(0.45 + 0.2 * r(), 0.35 + 0.25 * r(), 0.45, 0xbfb4a0, 0); h.position.set(x, 0.06, z); h.lookAt(0, 0.06, 0.5); s.add(h); hs.push({ h, t0: 0.2 + i * 0.22 }); });
    const tre = tree(17, { depth: 4, len: 0.42, rad: 0.05, leaf: 0x2c4a33, leafSize: 0.2 }); tre.position.set(0.1, 0.06, 0.4); tre.userData.grow(1, 0); s.add(tre);
    const birds = [], bm = new THREE.MeshStandardMaterial({ color: 0x0b0e16, side: THREE.DoubleSide }); for (let i = 0; i < 16; i++) { const g = new THREE.Group(); [-1, 1].forEach(sd => { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.03), bm); w.geometry.translate(sd * 0.045, 0, 0); w.userData.sd = sd; g.add(w); }); s.add(g); birds.push({ g, a: r() * 7, R: 1.8 + r() * 1.2, y: 1.8 + r() * 1.2, ph: r() * 6 }); }
    const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 900 }, (_, i) => i % 3 === 1 ? 1 + r() * 7 : (i % 3 === 0 ? (r() - 0.5) * 16 : -3 - r() * 6)), 3)), new THREE.PointsMaterial({ color: 0xfff4dd, size: 0.03, transparent: true, opacity: 0.9 })); s.add(stars);
    const moonL = new THREE.PointLight(0x9fb8ff, 6, 10, 1.4); moonL.position.set(-2, 3, 2); s.add(moonL);
    return { s, upd(t) { hs.forEach(o => o.h.userData.win.material.emissiveIntensity = 3 * eOut(seg(t, o.t0, o.t0 + 0.4)));
      const tg = new THREE.Vector3(0.1, 1.0, 0.4); birds.forEach((b, i) => { const k = eIO(seg(t, 0.1 + i * 0.04, 1.9 + i * 0.02)), a = b.a + t * 0.8; const p = new THREE.Vector3(Math.cos(a) * b.R, b.y, Math.sin(a) * b.R).lerp(tg.clone().add(new THREE.Vector3(Math.sin(i) * 0.4, Math.cos(i * 1.3) * 0.25, Math.cos(i) * 0.4)), k);
        b.g.position.copy(p); b.g.lookAt(tg); b.g.children.forEach(w => w.rotation.z = w.userData.sd * (0.6 * Math.sin(t * 14 + b.ph)) * (1 - k * 0.9)); b.g.scale.setScalar(1.4); });
      cut(t, [[0, u => shot([0.6, 2.4, 9.6 - 0.4 * u], [0, 0.8, 0])], [1.2, u => shot([-1.8, 1.4, 7.8], [0, 0.6, 0])]]); } };
  },

  // ---- v18: the moon when it is full (ittasaqa = gathered, levelled, rounded): its light grows from a crescent to the whole disc, mirrored in still water
  18() {
    const s = studio(NIGHT); const moonT = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), im = g.createImageData(1024, 512);
      for (let y = 0; y < 512; y++) for (let x = 0; x < 1024; x++) { const a = x / 1024 * 6.283, b = y / 512 * 3.1416, X = Math.sin(b) * Math.cos(a), Y = Math.cos(b), Z = Math.sin(b) * Math.sin(a); const n = fbm(X * 2, Y * 2, Z * 2, 5), m = 0.5 + 0.5 * fbm(X * 0.8 + 4, Y * 0.8, Z * 0.8, 3), v = 200 + 40 * n - 70 * Math.max(0, m - 0.55) * 2; const k = (y * 1024 + x) * 4; im.data[k] = v; im.data[k + 1] = v - 2; im.data[k + 2] = v - 8; im.data[k + 3] = 255; }
      g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const moon = new THREE.Mesh(new THREE.SphereGeometry(0.95, 128, 96), new THREE.MeshStandardMaterial({ map: moonT, roughness: 1, bumpMap: moonT, bumpScale: 2 })); moon.position.set(0, 1.5, -0.3); s.add(moon);
    const sunL = new THREE.DirectionalLight(0xfff4e0, 3.2); s.add(sunL); s.add(sunL.target); sunL.target.position.copy(moon.position);
    const water = new THREE.Mesh(new THREE.CircleGeometry(2.1, 96), new THREE.MeshPhysicalMaterial({ color: 0x0c1428, roughness: 0.04, metalness: 0.4, clearcoat: 1 })); water.rotation.x = -Math.PI / 2; water.position.y = 0.04; s.add(water);
    const refl = glowSprite(1.3, 0); refl.position.set(0, 0.06, 0.9); refl.scale.set(0.5, 1.6, 1); s.add(refl);
    const rimTorus = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.01, 8, 200), MAT.glow(0xdfe8ff, 0)); rimTorus.position.copy(moon.position); s.add(rimTorus);
    return { s, upd(t) { const f = eIO(seg(t, 0.1, 1.9)), a = lerp(Math.PI * 0.55, 0, f); sunL.position.set(moon.position.x + Math.sin(a) * 6, moon.position.y, moon.position.z + Math.cos(a) * 6); s.userData.key.intensity = 0.2;
      refl.material.opacity = 0.6 * f; rimTorus.material.emissiveIntensity = 2.5 * eOut(seg(t, 1.6, 2.2)); moon.rotation.y = 0.05 * t;
      cut(t, [[0, u => shot([0, 1.6, 9.8 - 0.3 * u], [0, 1.4, 0])], [1.2, u => shot([1.2, 0.5, 8.0], [0, 1.2, 0])]]); } };
  },
};

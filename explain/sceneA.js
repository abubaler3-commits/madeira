// Intro, basmala and verses 2-9.
import * as THREE from 'three';
import { studio, MAT, shot, cut, seg, eOut, eIO, eBack, lerp, RNG, glowSprite, burst, updBurst, fbm, SN, cl } from './app.js';
import { tree, palm, book, flame, flameMat, streamMat, arch, house, limb, rockGeo } from './props.js';

// disc terrain on the plinth: hf(x,z,t) height, cf(x,z,y,t)->[r,g,b]
export function terrain(s, RAD, N, hf, cf) {
  const geo = new THREE.PlaneGeometry(2 * RAD, 2 * RAD, N, N); geo.rotateX(-Math.PI / 2); const P = geo.attributes.position, base = [];
  for (let i = 0; i < P.count; i++) { let x = P.getX(i), z = P.getZ(i); const d = Math.hypot(x, z); if (d > RAD) { x *= RAD / d; z *= RAD / d; } base.push([x, z, Math.min(1, (RAD - Math.hypot(x, z)) / 0.2)]); }
  const col = new Float32Array(P.count * 3); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })); m.receiveShadow = m.castShadow = true; s.add(m);
  let last = null; m.userData.upd = t => { if (last === t) return; last = t; for (let i = 0; i < P.count; i++) { const [x, z, e] = base[i], y = 0.02 + e * hf(x, z, t); P.setXYZ(i, x, y, z); const c = cf(x, z, y, t); col[i * 3] = c[0] ** 2.2; col[i * 3 + 1] = c[1] ** 2.2; col[i * 3 + 2] = c[2] ** 2.2; } P.needsUpdate = true; geo.attributes.color.needsUpdate = true; geo.computeVertexNormals(); };
  return m;
}
function star8(r1, r2, depth, mat) { const sh = new THREE.Shape(); for (let k = 0; k < 16; k++) { const r = k % 2 ? r2 : r1, a = k / 16 * Math.PI * 2 + Math.PI / 8; k ? sh.lineTo(r * Math.cos(a), r * Math.sin(a)) : sh.moveTo(r * Math.cos(a), r * Math.sin(a)); } sh.closePath();
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3 }), mat); m.geometry.center(); m.castShadow = true; return m; }

export const A = {
  // ---- intro: a gold eight-point star rises out of the plinth and turns in the light
  [-1]() {
    const s = studio(); const st = star8(0.9, 0.62, 0.12, MAT.gold()); s.add(st); const inner = star8(0.5, 0.36, 0.16, MAT.gloss(0x1f5a3c)); st.add(inner); inner.position.z = 0.03;
    const halo = glowSprite(4, 0); halo.position.set(0, 1.5, -0.4); s.add(halo); const _st = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.4, 0], [0.38, 0.05], [0.12, 0.12], [0.05, 0.3], [0.04, 0.62]].map(([x, y]) => new THREE.Vector2(x, y)), 48), MAT.gold()); _st.castShadow = true; s.add(_st); _st.scale.y = 1;
    return { s, upd(t) { const r = eOut(seg(t, 0, 1.6)); st.position.y = lerp(0.2, 1.5, r) + 0.04 * Math.sin(t * 2); st.rotation.y = 2.4 * (1 - r) + 0.25 * Math.sin(t * 0.8); st.rotation.x = -0.15; halo.material.opacity = 0.6 * r;
      cut(t, [[0, u => shot([0.3, 1.8, 9.5 - 0.6 * u], [0, 1.2, 0])]]); } };
  },

  // ---- basmala: a brass lantern on the plinth, its light coming on
  0() {
    const s = studio(); const brass = MAT.gold(), lan = new THREE.Group(); s.add(lan);
    const prof = [[0, 0], [0.42, 0], [0.45, 0.05], [0.36, 0.12], [0.36, 0.16], [0.5, 0.22]].map(([x, y]) => new THREE.Vector2(x, y)); const foot = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), brass); foot.castShadow = true; lan.add(foot);
    const glassM = new THREE.MeshStandardMaterial({ color: 0x302010, emissive: 0xffb352, emissiveIntensity: 0, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 1.1, 8, 1, true), glassM); body.position.y = 0.77; lan.add(body);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8, b = limb(new THREE.Vector3(Math.cos(a) * 0.48, 0.22, Math.sin(a) * 0.48), new THREE.Vector3(Math.cos(a) * 0.42, 1.32, Math.sin(a) * 0.42), 0.022, 0.022, brass, 6); lan.add(b); }
    for (const y of [0.22, 0.6, 1.0, 1.32]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.47 - (y - 0.22) * 0.05, 0.02, 8, 8), brass); r.rotation.x = Math.PI / 2; r.rotation.z = Math.PI / 8; r.position.y = y; lan.add(r); }
    const capP = [[0.5, 0], [0.46, 0.06], [0.3, 0.25], [0.12, 0.45], [0.05, 0.7], [0.0, 0.85]].map(([x, y]) => new THREE.Vector2(x, y)); const cap = new THREE.Mesh(new THREE.LatheGeometry(capP, 8), brass); cap.position.y = 1.32; cap.rotation.y = Math.PI / 8; cap.castShadow = true; lan.add(cap);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 8, 24), brass); ring.position.y = 2.22; lan.add(ring);
    const fl = flame(0.32, 0.07, 2); fl.position.y = 0.55; lan.add(fl); const pl = new THREE.PointLight(0xffb56a, 0, 8, 1.5); pl.position.y = 0.8; pl.castShadow = true; lan.add(pl);
    const halo = glowSprite(3, 0); halo.position.y = 0.8; lan.add(halo);
    return { s, upd(t) { const on = eOut(seg(t, 0.3, 1.6)), fk = 0.92 + 0.08 * Math.sin(t * 13) * Math.sin(t * 7.3); glassM.emissiveIntensity = 1.6 * on * fk; pl.intensity = 9 * on * fk; halo.material.opacity = 0.55 * on; fl.userData.mat.uniforms.uT.value = t; fl.userData.mat.uniforms.uA.value = on; lan.rotation.y = 0.15 * t;
      cut(t, [[0, u => shot([1.4, 2.0, 8.4 - 0.5 * u], [0, 1.05, 0])]]); } };
  },

  // ---- v2: the heaven obeys: scattered gold orbits turn, align and come to rest, one concentric order under a growing beam
  2() {
    const s = studio(); const r = RNG(21), rings = [];
    for (let i = 0; i < 7; i++) { const R = 0.45 + i * 0.22, m = new THREE.Mesh(new THREE.TorusGeometry(R, 0.016 + 0.004 * (i % 2), 12, 200), i % 2 ? MAT.gold() : MAT.gloss(0x22336e)); m.castShadow = true;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.05 + 0.02 * r(), 24, 16), i % 3 ? MAT.gold() : MAT.glow(0xfff0c0, 3)); b.position.x = R; m.add(b);
      m.userData = { ax: (r() - 0.5) * 2.4, az: (r() - 0.5) * 2.4, ph: r() * 6, sp: 0.4 + r() }; s.add(m); rings.push(m); }
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.22, 48, 32), MAT.glow(0xfff1cc, 3)); core.position.y = 1.4; s.add(core); const _st = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.4, 0], [0.38, 0.05], [0.12, 0.12], [0.05, 0.3], [0.04, 1.2]].map(([x, y]) => new THREE.Vector2(x, y)), 48), MAT.gold()); _st.castShadow = true; s.add(_st); const halo = glowSprite(2.5, 0.5); halo.position.y = 1.4; s.add(halo);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 1.9, 5, 48, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff6dd, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); beam.position.y = 3.6; s.add(beam);
    return { s, upd(t) { const al = eIO(seg(t, 0.4, 2.2));
      rings.forEach((m, i) => { const d = m.userData; m.position.y = 1.4; m.rotation.set(Math.PI / 2 + d.ax * (1 - al), 0, d.az * (1 - al)); m.children[0].position.set(Math.cos(d.ph + t * d.sp * (1 - 0.7 * al)) * (0.45 + i * 0.22), Math.sin(d.ph + t * d.sp * (1 - 0.7 * al)) * (0.45 + i * 0.22), 0); });
      beam.material.opacity = 0.12 * al; core.scale.setScalar(0.6 + 0.6 * al);
      cut(t, [[0, u => shot([0.8, 2.4, 9.6 - 0.5 * u], [0, 1.3, 0])], [1.5, u => shot([0.4 + 0.4 * u, 4.2, 8.8], [0, 1.2, 0])]]); } };
  },

  // ---- v3: the earth is spread out and widened: folded hills flatten and the land extends far past the plinth
  3() {
    const s = studio(); let W = 0, F = 1;
    const tr = terrain(s, 2.1, 170, (x, z, t) => F * (0.35 * Math.max(0, fbm(x * 0.7 + 3, z * 0.7, 0, 4)) + 0.05) + 0.03,
      (x, z, y) => { const k = Math.min(1, y * 2.5), f = 0.5 + 0.5 * fbm(x * 2.2, z * 2.2, 9, 2), fld = 0.5 + 0.5 * fbm(x * 0.9, z * 0.9, 5, 2); return [lerp(0.36 + 0.3 * fld, 0.62, k) * (0.8 + 0.3 * f), lerp(0.58 - 0.16 * fld, 0.5, k) * (0.8 + 0.3 * f), lerp(0.26, 0.34, k)]; });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.012, 8, 200), MAT.glow(0xffe7b0, 2)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.04; s.add(rim);
    const waves = [0, 1, 2, 3].map(i => { const m = new THREE.Mesh(new THREE.RingGeometry(1, 1.18, 160), new THREE.MeshStandardMaterial({ color: 0x8aa35e, roughness: 0.95, transparent: true, opacity: 0 })); m.rotation.x = -Math.PI / 2; m.position.y = -0.6; m.receiveShadow = true; s.add(m); return m; });
    const field = new THREE.Mesh(new THREE.CircleGeometry(1, 160), new THREE.MeshStandardMaterial({ color: 0x7f9a58, roughness: 0.95 })); field.rotation.x = -Math.PI / 2; field.position.y = -0.605; field.receiveShadow = true; s.add(field);
    return { s, upd(t) { W = eIO(seg(t, 0.15, 1.3)); F = 1 - W; tr.scale.set(1 + 0.08 * W, 1, 1 + 0.08 * W); rim.scale.setScalar(1 + 0.08 * W); field.scale.setScalar(2.3 + 9 * eOut(seg(t, 0.2, 1.4)));
      waves.forEach((m, i) => { const k = seg(t, 0.15 + i * 0.22, 1.2 + i * 0.22); m.scale.setScalar(2.3 + 10 * eOut(k)); m.material.opacity = k > 0 ? 0.9 * (1 - k) : 0; m.material.color.setHSL(0.22 - 0.02 * i, 0.35, 0.36); }); rim.material.emissiveIntensity = 2 * (1 - W) + 0.3; tr.userData.upd(t);
      cut(t, [[0, u => shot([1.4, 5.4, 8.8 + 0.8 * u], [0, 0.2, 0])]]); } };
  },

  // ---- v5: the earth (a globe of land and sea) also obeys: its spin slows, it settles upright and a ring of light rests over it
  5() {
    const s = studio(); const R1 = 1.0, geo = new THREE.SphereGeometry(R1, 200, 140), P = geo.attributes.position, col = new Float32Array(P.count * 3), v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).normalize(); const n = fbm(v.x * 1.4 + 7, v.y * 1.4, v.z * 1.4, 5), land = n > 0.05, hgt = land ? (n - 0.05) * 0.12 : 0; P.setXYZ(i, v.x * (R1 + hgt), v.y * (R1 + hgt), v.z * (R1 + hgt));
      const ice = Math.abs(v.y) > 0.86; const c = ice ? [0.9, 0.93, 0.95] : land ? (n > 0.32 ? [0.62, 0.5, 0.36] : [0.3 + 0.3 * n, 0.52, 0.25]) : [0.05, 0.22 + 0.12 * n, 0.45]; col.set(c.map(q => q ** 2.2), i * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
    const globe = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, clearcoat: 0.6, clearcoatRoughness: 0.3 })); globe.castShadow = true; s.add(globe);
    const atm = new THREE.Mesh(new THREE.SphereGeometry(R1 * 1.06, 64, 48), new THREE.MeshBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.12, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false })); globe.add(atm);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R1 * 1.35, 0.02, 12, 200), MAT.glow(0xfff0c8, 3)); ring.rotation.x = Math.PI / 2; s.add(ring);
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 12), MAT.gold()); sp.position.y = 0.25; s.add(sp); const cup = new THREE.Mesh(new THREE.SphereGeometry(0.16, 32, 16, 0, 7, Math.PI / 2, Math.PI / 2), MAT.gold()); cup.position.y = 0.58; s.add(cup);
    return { s, upd(t) { const st = eOut(seg(t, 0.4, 2.2)); globe.position.y = 1.55; globe.rotation.y = 2.2 * t * (1 - st) + 3.0 * st; globe.rotation.z = 0.41 * (1 - st);
      ring.position.y = lerp(3.6, 1.55, eOut(seg(t, 1.0, 2.4))); ring.material.opacity = 1; ring.scale.setScalar(lerp(1.4, 1, eOut(seg(t, 1.0, 2.4))));
      cut(t, [[0, u => shot([-0.8 + 0.6 * u, 1.9, 7.8], [0, 1.4, 0])], [1.6, u => shot([2.0, 3.6 + 0.3 * u, 5.0], [0, 1.4, 0])]]); } };
  },

  // ---- v6: the toil toward the Lord: a gold sphere climbs a spiral road, its trail is its deeds, gathered at the top to be met
  6() {
    const s = studio(); const pts = [], N = 400; for (let i = 0; i <= N; i++) { const u = i / N, a = u * Math.PI * 2 * 2.6, r = 1.7 - 1.1 * u; pts.push(new THREE.Vector3(Math.cos(a) * r, 0.12 + 2.0 * u, Math.sin(a) * r)); }
    const curve = new THREE.CatmullRomCurve3(pts); const road = new THREE.Mesh(new THREE.TubeGeometry(curve, 600, 0.11, 6), MAT.clay(0xc99a6b, 0.7)); road.scale.y = 1; road.castShadow = road.receiveShadow = true; s.add(road);
    const edgeG = new THREE.TubeGeometry(curve, 600, 0.03, 6); const trail = new THREE.Mesh(edgeG, MAT.glow(0xffd98a, 4)); trail.position.y = 0.1; s.add(trail);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 2.0, 32), MAT.clay(0x2f6b55, 0.4)); col.position.y = 1.0; col.castShadow = true; s.add(col);
    for (let i = 0; i < 26; i++) { const u = i / 26, p = curve.getPointAt(u); const post = limb(p, p.clone().add(new THREE.Vector3(0, -p.y + 0.02, 0)), 0.03, 0.03, MAT.gold(), 8); s.add(post); }
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.13, 48, 32), MAT.gold()); ball.castShadow = true; s.add(ball);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 48, 32), MAT.glow(0xfff0c8, 3)); orb.position.y = 2.28; s.add(orb); const halo = glowSprite(2.4, 0); halo.position.y = 2.28; s.add(halo);
    const total = trail.geometry.index.count;
    return { s, upd(t, u) { const p = eIO(seg(t, 0.3, 6.6)), q = curve.getPointAt(p); ball.position.copy(q).add(new THREE.Vector3(0, 0.2, 0)); ball.rotation.z = -t * 3;
      trail.geometry.setDrawRange(0, Math.floor(p * total / 3) * 3); const g = eOut(seg(t, 6.6, 7.6)); orb.scale.setScalar(Math.max(1e-3, g)); halo.material.opacity = 0.7 * g;
      cut(t, [[0, u => shot([0.6, 2.2, 9.6 - 0.6 * u], [0, 1.1, 0], 1.95)], [2.6, u => { const b = ball.position; shot([b.x * 2.2 + 0.8, b.y + 0.9, b.z * 2.2 + 2.2], [b.x * 0.6, b.y, b.z * 0.6], 1.15); }], [5.2, u => shot([0.8 - 0.6 * u, 4.6, 6.2], [0, 1.4, 0], 1.95)]]); } };
  },

  // ---- v7: the record given in the right hand: a green-and-gold book glides in from the right into warm light and opens
  7() {
    const s = studio(); const bk = book({ cover: 0x1f5a3c, w: 1.2, h: 1.6 }); s.add(bk); const halo = glowSprite(2.6, 0); halo.position.set(0, 1.1, -0.6); s.add(halo);
    const pl = new THREE.PointLight(0xffd08a, 0, 6, 1.5); pl.position.set(0, 1.3, 0.3); s.add(pl);
    const motes = burst(s, 40, 71, MAT.glow(0xffe6a8, 4), 0.014);
    const rest = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.65, 0.5, 64), MAT.clay(0x7a5a3e, 0.45)); rest.position.y = 0.25; rest.visible = false; const _st = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.4, 0], [0.38, 0.05], [0.12, 0.12], [0.05, 0.3], [0.04, 0.95]].map(([x, y]) => new THREE.Vector2(x, y)), 48), MAT.gold()); _st.castShadow = true; s.add(_st); _st.scale.setScalar(1); rest.castShadow = rest.receiveShadow = true; s.add(rest);
    return { s, upd(t) { const a = eIO(seg(t, 0.1, 1.6)), o = eOut(seg(t, 1.6, 2.6));
      bk.position.set(lerp(3.4, 0, a), lerp(2.4, 1.05, a) + 0.04 * Math.sin(t * 1.6), lerp(-0.2, 0, a)); bk.rotation.set(0.6 * o, lerp(-0.9, 0, a), lerp(-0.4, 0, a)); bk.userData.open(o * 0.92);
      halo.material.opacity = 0.35 * o; pl.intensity = 3 * o; updBurst(motes, new THREE.Vector3(0, 0.9, 0), (t - 1.9) * 0.4, -5, 0.05);
      cut(t, [[0, u => shot([1.2, 1.8, 8.6], [0.8, 1.0, 0])], [1.8, u => shot([-0.6, 1.9, 8.4 - 0.3 * u], [0, 0.8, 0])]]); } };
  },

  // ---- v8: the "presentation" (al-'ard): the deeds pass by on a ring of light tiles, shown and moved on, none held back for scrutiny
  8() {
    const s = studio(); const tiles = [], r = RNG(81); const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.01, 8, 200), MAT.glow(0xfff1d0, 1.6)); ring.rotation.x = Math.PI / 2; ring.position.y = 1.0; s.add(ring);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.2; s.add(limb(new THREE.Vector3(Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5), new THREE.Vector3(Math.cos(a) * 1.5, 0.99, Math.sin(a) * 1.5), 0.02, 0.016, MAT.gold(), 8)); }
    for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.46, 0.03), new THREE.MeshPhysicalMaterial({ color: 0xe8d9b5, roughness: 0.3, clearcoat: 1, emissive: 0xffe2a0, emissiveIntensity: 0 })); m.castShadow = true;
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.02), new THREE.MeshBasicMaterial({ color: 0xbfa36a })); for (let k = 0; k < 5; k++) { const l = line.clone(); l.position.set(0, 0.14 - k * 0.07, 0.017); l.scale.x = 0.5 + 0.5 * r(); m.add(l); } s.add(m); tiles.push(m); }
    const lamp = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.0, 48, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff3d6, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); lamp.position.set(0, 1.5, 1.5); s.add(lamp);
    return { s, upd(t) { tiles.forEach((m, i) => { const a = i / 18 * Math.PI * 2 - t * 0.9, x = Math.sin(a) * 1.5, z = Math.cos(a) * 1.5; m.position.set(x, 1.0 + 0.06 * Math.sin(t * 2 + i), z); m.lookAt(0, 1.0, 0); m.rotateY(Math.PI);
        const front = Math.max(0, Math.cos(a)); m.material.emissiveIntensity = 0.9 * Math.pow(front, 8); m.scale.setScalar(Math.max(1e-3, eOut(seg(t, 0.1 + i * 0.05, 0.6 + i * 0.05))) * (1 + 0.25 * Math.pow(front, 8))); });
      cut(t, [[0, u => shot([0, 2.2, 9.4 - 0.5 * u], [0, 1.0, 0], 1.95)], [2.0, u => shot([2.2 - 0.6 * u, 1.6, 5.4], [0, 1.0, 0.6], 1.3)]]); } };
  },

  // ---- v9: he returns to his people in the Garden, glad: palms, fruit trees, a running fountain, a lit domed house
  9() {
    const s = studio(); const tr = terrain(s, 2.1, 90, (x, z) => 0.06 + 0.04 * fbm(x, z, 2, 3), (x, z) => { const n = 0.5 + 0.5 * fbm(x * 3, z * 3, 4, 2); return [0.22 + 0.08 * n, 0.42 + 0.1 * n, 0.16]; }); tr.userData.upd(0);
    const items = []; [[-1.2, -0.5, 7], [1.25, -0.3, 8], [-0.9, 0.9, 9]].forEach(([x, z, sd], i) => { const p = palm(sd, 1.5 + 0.3 * i); p.position.set(x, 0.07, z); s.add(p); items.push([p, 0.2 + i * 0.25]); });
    [[0.95, 0.85, 3], [-1.55, 0.35, 4]].forEach(([x, z, sd], i) => { const tr2 = tree(sd, { depth: 4, len: 0.42, rad: 0.05, leaf: 0x4f9a46, leafSize: 0.2 }); tr2.position.set(x, 0.07, z); s.add(tr2); items.push([tr2, 0.5 + i * 0.3]);
      const fr = new THREE.Group(); const r = RNG(sd); for (let k = 0; k < 10; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), MAT.gloss(k % 2 ? 0xd9532b : 0xe8b23a)); f.position.set((r() - 0.5) * 0.7, 0.7 + r() * 0.5, (r() - 0.5) * 0.7); fr.add(f); } tr2.add(fr); tr2.userData.fr = fr; });
    const h = house(0.8, 0.6, 0.6, 0xf1e6d0, 1.5); h.position.set(0.1, 0.07, -1.1); s.add(h);
    const basin = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.42, 0], [0.45, 0.12], [0.4, 0.14], [0.36, 0.05], [0, 0.05]].map(([x, y]) => new THREE.Vector2(x, y)), 64), MAT.clay(0xf3ece0, 0.4)); basin.position.set(0.05, 0.07, 0.15); basin.castShadow = true; s.add(basin);
    const water = new THREE.Mesh(new THREE.CircleGeometry(0.37, 48), new THREE.MeshPhysicalMaterial({ color: 0x5fb6d8, roughness: 0.05, clearcoat: 1 })); water.rotation.x = -Math.PI / 2; water.position.set(0.05, 0.19, 0.15); s.add(water);
    const sm = streamMat(0xbfe8ff, 1.3), jet = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.05, 0.6, 16, 8, true), sm); jet.position.set(0.05, 0.48, 0.15); s.add(jet);
    const spl = burst(s, 30, 91, new THREE.MeshPhysicalMaterial({ color: 0xd8f2ff, roughness: 0.05, transmission: 0.5, transparent: true }), 0.018);
    return { s, upd(t) { items.forEach(([o, d]) => { o.userData.grow(eOut(seg(t, d, d + 1.4)), t); if (o.userData.fr) o.userData.fr.visible = t > d + 1.3; }); sm.uniforms.uT.value = t; updBurst(spl, new THREE.Vector3(0.05, 0.75, 0.15), (t % 0.9) * 0.6, 0.18, 6);
      cut(t, [[0, u => shot([0.4, 2.6, 9.0 - 0.4 * u], [0, 1.0, 0], 2.0)], [2.0, u => shot([-2.0 + 0.5 * u, 1.3, 4.6], [0, 0.7, 0], 1.3)]]); } };
  },
};

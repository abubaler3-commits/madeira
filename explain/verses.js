// One builder per segment: returns { s, upd(localT, u, globalT) }. Built on the shared studio and pedestal.
import * as THREE from 'three';
import { studio, MAT, cam, shot, cut, seg, eOut, eIO, eBack, lerp, RNG, glowSprite, burst, updBurst } from './app.js';

// Titles and word cards. Every meaning is quoted from «اليسير في اختصار تفسير ابن كثير» (verbatim; … for omissions).
export const TITLES = {
  1: ['يوم القيامة', 'إذا السماء انشقت'],
};
export const CARDS = {
  4: [{ w: 'أَلْقَتْ مَا فِيهَا', m: 'ألقت ما في بطنها من الأموات', at: 0.2 }, { w: 'وَتَخَلَّتْ', m: 'وتخلت منهم', at: 1.2 }],
};

export const BUILD = {
  idle() { const s = studio(); return { s, upd(t) { shot([0, 1.6, 10], [0, 1.0, 0]); } }; },

  // ---- v1: the sky (a night globe studded with gold stars) cracks and splits open on light
  1() {
    const s = studio(); const R1 = 1.25, Y = 1.45, halves = [];
    for (const side of [0, 1]) {
      const grp = new THREE.Group();
      const m = new THREE.Mesh(new THREE.SphereGeometry(R1, 96, 64, Math.PI / 2 + side * Math.PI, Math.PI), Object.assign(MAT.gloss(0x1d2b62), { side: THREE.DoubleSide })); m.castShadow = true; grp.add(m);
      const inner = new THREE.Mesh(m.geometry, new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffd27a, emissiveIntensity: 1.2, side: THREE.BackSide })); inner.scale.setScalar(0.985); grp.add(inner);
      const r = RNG(3 + side); for (let i = 0; i < 60; i++) { const th = (side ? 0 : Math.PI) + r() * Math.PI, ph = 0.25 + r() * 2.6; const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.02 + 0.035 * r() ** 2, 0), MAT.gold()); st.position.setFromSphericalCoords(R1 * 1.005, ph, th); grp.add(st); }
      const rim = new THREE.Mesh(new THREE.TorusGeometry(R1, 0.02, 10, 128), MAT.gold()); rim.rotation.y = Math.PI / 2; grp.add(rim);
      grp.position.y = Y; s.add(grp); halves.push(grp);
    }
    const pts = []; for (let i = 0; i <= 20; i++) pts.push(new THREE.Vector3().setFromSphericalCoords(R1 * 1.012, 0.15 + 2.84 * i / 20, 0.12 * Math.sin(i * 1.9) + (i % 2 ? 0.07 : -0.07)).add(new THREE.Vector3(0, Y, 0)));
    const crack = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, 0.018, 8), MAT.glow(0xffe2a0, 6)); s.add(crack);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.8, 48, 32), MAT.glow(0xfff0c8, 5)); core.position.y = Y; s.add(core);
    const halo = glowSprite(5, 0); halo.position.set(0, Y, 0.3); s.add(halo);
    const pl = new THREE.PointLight(0xffd690, 0, 12, 1.4); pl.position.set(0, Y, 0.4); s.add(pl);
    const shards = burst(s, 30, 11, MAT.gloss(0x1d2b62), 0.05), sparks = burst(s, 40, 12, MAT.glow(0xffe2a0, 5), 0.025);
    return { s, upd(t) {
      const draw = seg(t, 0.5, 1.6), open = eIO(seg(t, 1.7, 2.8));
      crack.geometry.setDrawRange(0, Math.floor(draw * crack.geometry.index.count / 6) * 6); crack.visible = open < 0.04;
      halves[0].position.x = -0.95 * open; halves[0].rotation.z = 0.3 * open; halves[1].position.x = 0.95 * open; halves[1].rotation.z = -0.3 * open;
      halves.forEach(h => { h.position.y = Y + 0.15 * open + 0.04 * Math.sin(t * 1.5); h.rotation.y = 0.1 * Math.sin(t * 0.6); });
      core.scale.setScalar(0.01 + open); halo.material.opacity = open; halo.scale.setScalar(4 + 1.5 * open + 0.2 * Math.sin(t * 5)); pl.intensity = 25 * open;
      updBurst(shards, new THREE.Vector3(0, Y + 0.3, 0), t - 1.75); updBurst(sparks, new THREE.Vector3(0, Y, 0), t - 1.7, -0.02, 1.2);
      cut(t, [[0, u => shot([0.4, 1.9, 8.6 - 0.5 * u], [0, 1.25, 0])], [1.65, u => shot([-2.2 + 0.4 * u, 0.7, 7.4], [0, 1.45, 0])]]);
    } };
  },

  // ---- v4: the earth casts out what is inside it: tombs on a mound of earth break open, earth flies, all left empty
  4() {
    const s = studio();
    const mound = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 2.1, 0.3, 96), MAT.clay(0x9b7656, 0.9)); mound.position.y = 0.15; mound.receiveShadow = true; s.add(mound);
    const grass = new THREE.Mesh(new THREE.CylinderGeometry(1.96, 1.96, 0.02, 96), MAT.clay(0x7fa069, 0.8)); grass.position.y = 0.31; grass.receiveShadow = true; s.add(grass);
    const tombs = []; [[-1.05, 0.35], [0, -0.25], [1.05, 0.35], [-0.5, 1.05], [0.55, 1.05]].forEach(([x, z], i) => {
      const grp = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.3, 0.36), MAT.clay(0xefe6d2, 0.5)); base.position.y = 0.15; base.castShadow = base.receiveShadow = true; grp.add(base);
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.05, 0.38), MAT.gloss(0x2f9d8a)); band.position.y = 0.24; grp.add(band);
      const pit = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.01, 0.24), new THREE.MeshBasicMaterial({ color: 0x1a120c })); pit.position.y = 0.302; grp.add(pit);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.06, 0.4), MAT.clay(0xf6efe0, 0.45)); lid.position.y = 0.33; lid.castShadow = true; grp.add(lid);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.28, 16), MAT.clay(0xefe6d2, 0.5)); head.position.set(-0.27, 0.45, 0); grp.add(head);
      grp.position.set(x, 0.32, z); grp.rotation.y = 0.1 * (i - 2); s.add(grp);
      tombs.push({ grp, lid, clods: burst(s, 22, 30 + i, MAT.clay(0x8a5f3e, 0.9), 0.045), x, z, t0: 0.5 + i * 0.22 });
    });
    return { s, upd(t) {
      tombs.forEach(o => {
        const f = seg(t, o.t0, o.t0 + 1.3), sd = Math.sign(o.x || 0.5);
        o.lid.position.set(0.9 * f * sd, 0.33 + 1.5 * f - 1.8 * f * f, -0.3 * f); o.lid.rotation.set(0.3 * f, 0, -2.0 * f * sd); o.lid.visible = f < 0.98;
        updBurst(o.clods, new THREE.Vector3(o.x, 0.65, o.z), t - o.t0, 0.32, 4);
      });
      cut(t, [[0, u => shot([2.6 - 0.4 * u, 3.4, 7.6], [0, 0.5, 0.2])], [1.3, u => shot([-2.0 + 0.3 * u, 1.8, 5.4], [0, 0.55, 0.2])], [2.0, u => shot([0, 6.6, 4.2], [0, 0.3, 0.35])]]);
    } };
  },
};

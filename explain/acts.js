// al-Inshiqaq in nine long scenes. Verses that belong together happen in one place, one after the other, and people without faces do what the verse says.
import * as THREE from 'three';
import { studio, MAT, cut, seg, eOut, eIO, eBack, lerp, RNG, glowSprite, burst, updBurst, fbm, SN, cl } from './app.js';
import { person, people, PAL, FIGS } from './figs.js';
import { ground, at, V3 } from './trail.js';
import { ACT1 } from './act1.js';
export const CHAP = { 6: 'c', 7: 'd', 8: 'd', 9: 'd', 10: 'e', 11: 'e', 12: 'e' };
export const ACTS = { ...ACT1,
  figs() { const s = studio({ bare: true, key: 2.4, keyC: 0xfff0d8, keyP: [4, 7, 6], hemi: 0.5, env: 0.5, rim: 1.6, rimC: 0xffe0b0, sky: { top: 0x3f7cb4, mid: 0x9cc4dc, hor: 0xf4e2c4, sun: [0.2, 0.25, -1], cov: 0.4, fogN: 14, fogF: 70 } });
    ground(s, { hf: () => 0, cf: () => new THREE.Color(0xc9ae82), bump: 0.4, scale: 2 }); const L = FIGS.filter(n => !n.startsWith('c_')), K = Object.values(PAL), M = L.map((n, i) => { const m = person(n, K[i % K.length]); m.position.set((i % 6 - 2.5) * 1.0, 0, 2 - Math.floor(i / 6) * 0.01); s.add(m); return m; });
    return { s, upd(t) { const row = Math.floor(t); M.forEach((m, i) => { m.visible = Math.floor(i / 6) === row; m.rotation.y = (t % 1) * 6.283; m.userData.set((t % 1) * 0 + m.userData.n * 0.6); }); at([0, 1.5, 11], [0, 0.95, 2]); } }; },
};

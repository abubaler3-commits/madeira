// One builder per segment: returns { s, upd(localT, u, globalT) }. Built on the shared studio and pedestal.
import * as THREE from 'three';
import { A } from './sceneA.js';
import { B } from './sceneB.js';
import { C } from './sceneC.js';
import { studio, MAT, cam, shot, cut, seg, eOut, eIO, eBack, lerp, RNG, glowSprite, burst, updBurst, fbm, SN } from './app.js';

// a material cut along a jagged seam x = jag(y): side +1 keeps x>seam, -1 keeps x<seam; a glowing crack runs down the seam
function seamMat(m, side, U) {
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, { uSide: { value: side }, uDraw: U.draw, uCrack: U.crack });
    sh.vertexShader = 'varying vec3 vL;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position;');
    sh.fragmentShader = 'varying vec3 vL; uniform float uSide, uDraw, uCrack;\nfloat jag(float y){ return 0.10*sin(y*6.3)+0.05*sin(y*15.0+1.3)+0.025*sin(y*37.0+0.4); }\n' + sh.fragmentShader
      .replace('void main() {', 'void main() {\n float sd = vL.x - jag(vL.y) * (1.0 - 0.0*vL.z); if (uSide * sd < 0.0) discard;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float run = smoothstep(0.0, 0.08, (1.3 - uDraw*2.7) < vL.y ? 1.0 : 0.0);\n totalEmissiveRadiance += vec3(1.0,0.78,0.42) * 14.0 * uCrack * run * smoothstep(0.045, 0.0, abs(sd));'); };
  return m;
}
function skyTex(seed) { // equirect night sky: deep blue, nebula, stars of many sizes
  const w = 2048, h = 1024, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const sm = document.createElement('canvas'); sm.width = 512; sm.height = 256; const s2 = sm.getContext('2d'), im = s2.createImageData(512, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 512; x++) { const a = x / 512 * Math.PI * 2, b = y / 256 * Math.PI, X = Math.sin(b) * Math.cos(a) * 1.6, Y = Math.cos(b) * 1.6, Z = Math.sin(b) * Math.sin(a) * 1.6;
    const n = 0.5 + 0.5 * fbm(X, Y, Z + seed, 5), band = Math.exp(-Math.pow((Y + 0.4 * X) * 1.1, 2)), k = (y * 512 + x) * 4, v = Math.pow(n, 2.2) * band;
    im.data[k] = 10 + 90 * v; im.data[k + 1] = 16 + 60 * v + 20 * n * band; im.data[k + 2] = 46 + 120 * v; im.data[k + 3] = 255; }
  s2.putImageData(im, 0, 0); g.drawImage(sm, 0, 0, w, h);
  const r = RNG(seed); for (let i = 0; i < 2600; i++) { const x = r() * w, y = r() * h, z = r() ** 6; g.fillStyle = `rgba(255,${235 + 20 * r()},${200 + 55 * r()},${0.5 + 0.5 * r()})`; g.beginPath(); g.arc(x, y, 0.6 + 3.2 * z, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}


// Titles and word cards. Every meaning is quoted from «اليسير في اختصار تفسير ابن كثير» (verbatim; … for omissions).
export const TITLES = {
  1: ['يوم القيامة', 'إذا السماء انشقت'],
  7: ['كتابه بيمينه'],
  9: ['إلى أهله في الجنة'],
};
export const CARDS = {
  2: [{ w: 'وَأَذِنَتْ لِرَبِّهَا', m: 'استمعت لربها وأطاعت أمره', at: 0.3 }, { w: 'وَحُقَّتْ', m: 'وحق لها أن تطيع أمره', at: 1.5 }],
  3: [{ w: 'مُدَّتْ', m: 'بُسطت ووُسِّعت', at: 0.3 }],
  5: [{ w: 'وَأَذِنَتْ لِرَبِّهَا', m: 'استمعت لربها وأطاعت أمره', at: 0.4 }],
  6: [{ w: 'كَادِحٌ', m: 'ساع إلى ربك سعياً، وعامل عملاً', at: 1.2, until: 5.0 }, { w: 'فَمُلَاقِيهِ', m: 'ستلقى ما عملت من خير أو شر', at: 5.6 }],
  8: [{ w: 'حِسَابًا يَسِيرًا', m: 'سهلاً بلا تعسير', at: 0.4 }],
  10: [{ w: 'وَرَاءَ ظَهْرِهِ', m: 'بشماله من وراء ظهره', at: 0.5 }],
  11: [{ w: 'ثُبُورًا', m: 'خساراً وهلاكاً', at: 0.5 }],
  13: [{ w: 'مَسْرُورًا', m: 'فرحاً لا يفكر في العواقب', at: 0.4 }],
  14: [{ w: 'يَحُورَ', m: 'الحَوْرُ: هو الرجوع', at: 0.4 }],
  15: [{ w: 'بَصِيرًا', m: 'عليماً خبيراً', at: 0.6 }],
  16: [{ w: 'الشَّفَقِ', m: 'الشفق: الحمرة', at: 0.3 }],
  17: [{ w: 'وَسَقَ', m: 'جمع', at: 0.3 }, { w: 'مَأْوَاه', m: 'ذهب كل شيء إلى مأواه', at: 0.9 }],
  18: [{ w: 'اتَّسَقَ', m: 'اجتمع واستوى', at: 0.3 }, { w: 'اسْتَدَارَ', m: 'إذا استدار', at: 1.0 }],
  19: [{ w: 'طَبَقًا عَن طَبَقٍ', m: 'حالاً بعد حال', at: 0.3 }],
  20: [{ w: 'لَا يُؤْمِنُونَ', m: 'فماذا يمنعهم من الإيمان', at: 0.3 }],
  21: [{ w: 'لَا يَسْجُدُونَ', m: 'لا يسجدون إعظاماً وإكراماً واحتراماً', at: 0.6 }],
  22: [{ w: 'يُكَذِّبُونَ', m: 'التكذيب والعناد والمخالفة للحق', at: 0.4 }],
  23: [{ w: 'يُوعُونَ', m: 'يكتمون في صدورهم', at: 0.5 }],
  24: [{ w: 'عَذَابٍ أَلِيمٍ', m: 'عذاباً أليماً', at: 0.6 }],
  25: [{ w: 'لَهُمْ أَجْرٌ', m: 'في الدار الآخرة', at: 2.2, until: 4.4 }, { w: 'غَيْرُ مَمْنُونٍ', m: 'غير منقوص … غير مقطوع', at: 4.8 }],
  9: [{ w: 'إِلَىٰ أَهْلِهِ', m: 'يرجع إلى أهله في الجنة', at: 0.3 }, { w: 'مَسْرُورًا', m: 'فرحاً مغتبطاً', at: 1.6 }],
  4: [{ w: 'أَلْقَتْ مَا فِيهَا', m: 'ألقت ما في بطنها من الأموات', at: 0.2 }, { w: 'وَتَخَلَّتْ', m: 'وتخلت منهم', at: 1.2 }],
};

export const BUILD = {
  idle() { const s = studio(); return { s, upd(t) { shot([0, 1.6, 10], [0, 1.0, 0]); } }; },

  // ---- v1: the heaven as a night globe inside gold armillary rings; a seam of light runs down it and it splits open
  1() {
    const s = studio(); const R1 = 1.2, Y = 1.55, U = { draw: { value: 0 }, crack: { value: 0 } }, sky = skyTex(4), halves = [];
    for (const side of [1, -1]) {
      const grp = new THREE.Group();
      const shell = new THREE.Mesh(new THREE.SphereGeometry(R1, 160, 100), seamMat(new THREE.MeshPhysicalMaterial({ color: 0x223066, emissive: 0xffffff, emissiveMap: sky, emissiveIntensity: 1.0, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05 }), side, U)); shell.castShadow = true; grp.add(shell);
      const inner = new THREE.Mesh(shell.geometry, seamMat(new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffcf86, emissiveIntensity: 2.2, side: THREE.BackSide }), side, U)); inner.scale.setScalar(0.97); grp.add(inner);
      grp.position.y = Y; s.add(grp); halves.push(grp);
    }
    const arm = new THREE.Group(); arm.position.y = Y; s.add(arm); // armillary: meridian, equator, ecliptic with ticks
    [[R1 * 1.22, 0, 0, 0.022], [R1 * 1.18, Math.PI / 2, 0, 0.016], [R1 * 1.2, Math.PI / 2, 0.41, 0.014]].forEach(([r, rx, rz, th]) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, th, 16, 220), MAT.gold()); t.rotation.set(rx, 0, rz); t.castShadow = true; arm.add(t);
      for (let i = 0; i < 72; i++) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, i % 6 ? 0.03 : 0.06), MAT.gold()); const ang = i / 72 * Math.PI * 2; k.position.set(Math.cos(ang) * (r + 0.03), Math.sin(ang) * (r + 0.03), 0); k.lookAt(0, 0, 0); t.add(k); } });
    const stand = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.55, 0], [0.5, 0.06], [0.14, 0.12], [0.07, 0.3], [0.05, Y - R1 * 1.22]].map(([x, y]) => new THREE.Vector2(x, y)), 64), MAT.gold()); stand.castShadow = true; s.add(stand);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.75, 48, 32), MAT.glow(0xfff0c8, 4)); core.position.y = Y; s.add(core);
    const halo = glowSprite(5, 0); halo.position.set(0, Y, 0.3); s.add(halo);
    const pl = new THREE.PointLight(0xffd690, 0, 12, 1.4); pl.position.set(0, Y, 0.5); pl.castShadow = true; s.add(pl);
    const shards = burst(s, 36, 11, new THREE.MeshPhysicalMaterial({ color: 0x1b2656, roughness: 0.2, clearcoat: 1 }), 0.045), sparks = burst(s, 60, 12, MAT.glow(0xffe2a0, 6), 0.018);
    return { s, upd(t) {
      const open = eIO(seg(t, 1.75, 2.9)); U.draw.value = seg(t, 0.45, 1.6); U.crack.value = 1 - seg(t, 1.9, 2.4);
      halves[0].position.x = 0.9 * open; halves[0].rotation.z = -0.28 * open; halves[1].position.x = -0.9 * open; halves[1].rotation.z = 0.28 * open;
      halves.forEach((h, i) => { h.position.y = Y + 0.12 * open; h.rotation.y = 0.25 * Math.sin(t * 0.4) * (1 - open); });
      arm.rotation.y = t * 0.12; arm.scale.setScalar(1 + 0.25 * open);
      core.scale.setScalar(0.01 + open); halo.material.opacity = 0.9 * open; halo.scale.setScalar(4 + 1.5 * open + 0.2 * Math.sin(t * 5)); pl.intensity = 22 * open;
      updBurst(shards, new THREE.Vector3(0, Y + 0.3, 0), t - 1.8, -0.01); updBurst(sparks, new THREE.Vector3(0, Y, 0), t - 1.75, 0.0, 1.0);
      cut(t, [[0, u => shot([0.6, 2.0, 8.8 - 0.6 * u], [0, 1.3, 0])], [1.0, u => shot([1.1 - 0.3 * u, 1.75, 3.4 - 0.2 * u], [0, 1.55, 0], 1.3)], [1.7, u => shot([-2.4 + 0.5 * u, 0.9, 7.6], [0, 1.45, 0])]]);
    } };
  },

  // ---- v4: living ground on the plinth (soil, thousands of grass blades); it heaves, bursts open and casts out what is in it, left hollow
  4() {
    const s = studio(); const N = 220, RAD = 2.05, spots = [[-0.9, 0.2], [0.15, -0.55], [1.0, 0.35], [-0.35, 0.95], [0.65, 1.15], [-1.25, -0.6]].map(([x, z], i) => ({ x, z, t0: 0.45 + i * 0.2, r: RNG(40 + i) }));
    const geo = new THREE.PlaneGeometry(2 * RAD, 2 * RAD, N, N); geo.rotateX(-Math.PI / 2); const P = geo.attributes.position, base = [];
    for (let i = 0; i < P.count; i++) { let x = P.getX(i), z = P.getZ(i); const d = Math.hypot(x, z); if (d > RAD) { x *= RAD / d; z *= RAD / d; } const edge = Math.min(1, (RAD - Math.hypot(x, z)) / 0.25); base.push([x, z, edge * (0.18 + 0.08 * fbm(x * 0.8, z * 0.8, 1, 4) + 0.015 * fbm(x * 6, z * 6, 2, 2))]); }
    const col = new Float32Array(P.count * 3); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); ground.receiveShadow = ground.castShadow = true; s.add(ground);
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(RAD, RAD, 0.02, 160, 1, true), new THREE.MeshStandardMaterial({ color: 0x6b4a33, roughness: 1 })); skirt.position.y = 0.01; s.add(skirt);
    const h = (x, z, t) => { let y = 0; for (const o of spots) { const d2 = ((x - o.x) ** 2 + (z - o.z) ** 2) / 0.09, rise = seg(t, o.t0 - 0.35, o.t0), pop = eOut(seg(t, o.t0, o.t0 + 0.5)); y += Math.exp(-d2) * (0.14 * rise * (1 - pop) - 0.2 * pop) + Math.exp(-d2 / 3) * 0.04 * pop * (d2 > 1.2 ? 1 : 0); } return y; };
    const blade = new THREE.BufferGeometry(); blade.setAttribute('position', new THREE.Float32BufferAttribute([-0.008, 0, 0, 0.008, 0, 0, -0.005, 0.05, 0.004, 0.005, 0.05, 0.004, 0, 0.1, 0.014], 3)); blade.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]); blade.computeVertexNormals();
    const NG = 9000, grass = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide }), NG), gs = [], rg = RNG(9), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), Sc = new THREE.Vector3(), C = new THREE.Color();
    for (let i = 0; i < NG; i++) { const a = rg() * 7, d = Math.sqrt(rg()) * (RAD - 0.08), x = Math.cos(a) * d, z = Math.sin(a) * d; gs.push({ x, z, ry: rg() * 7, tl: 0.03 * (rg() - 0.5), s: 0.6 + 0.9 * rg() }); C.setHSL(0.23 + 0.06 * rg(), 0.45 + 0.2 * rg(), 0.28 + 0.16 * rg()); grass.setColorAt(i, C); }
    grass.castShadow = true; grass.receiveShadow = true; s.add(grass);
    const bi = (x, z) => { let k = 0; for (const o of spots) k = Math.max(k, Math.exp(-((x - o.x) ** 2 + (z - o.z) ** 2) / 0.05)); return k; };
    const rock = new THREE.IcosahedronGeometry(1, 1); { const p = rock.attributes.position; for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); V.multiplyScalar(1 + 0.3 * SN.noise3d(V.x * 1.5, V.y * 1.5, V.z * 1.5)); p.setXYZ(i, V.x, V.y, V.z); } rock.computeVertexNormals(); }
    const soilM = new THREE.MeshStandardMaterial({ color: 0x5d3f2a, roughness: 0.95, flatShading: true });
    spots.forEach((o, i) => { o.cl = burst(s, 26, 60 + i, soilM, 1); o.cl.children.forEach(m => { m.geometry = rock; m.scale.setScalar(0.015 + 0.035 * o.r() ** 2); }); o.dust = []; for (let k = 0; k < 7; k++) { const d = glowSprite(1, 0); d.material.blending = THREE.NormalBlending; d.material.color.set(0x8a6a4c); o.dust.push(d); s.add(d); } });
    let last = -1;
    return { s, upd(t) {
      if (Math.abs(t - last) > 1e-4) { last = t;
        for (let i = 0; i < P.count; i++) { const [x, z, y0] = base[i], y = Math.max(0.03, y0 + h(x, z, t) * Math.min(1, y0 * 6)); P.setXYZ(i, x, y, z);
          const gN = 0.5 + 0.5 * fbm(x * 3, z * 3, 5, 2), dark = Math.min(1, Math.max(0, -h(x, z, t)) * 6), soil = Math.min(1, Math.max(0, 1 - y0 * 12) + dark + 0.6 * bi(x, z) * seg(t, 0.3, 3));
          col[i * 3] = lerp(0.2 + 0.1 * gN, 0.30 - 0.18 * dark, soil); col[i * 3 + 1] = lerp(0.33 + 0.12 * gN, 0.2 - 0.12 * dark, soil); col[i * 3 + 2] = lerp(0.12, 0.12 - 0.07 * dark, soil); }
        P.needsUpdate = true; geo.attributes.color.needsUpdate = true; geo.computeVertexNormals();
        gs.forEach((b, i) => { const k = bi(b.x, b.z), gone = k > 0.25 ? spots.some(o => t > o.t0 && ((b.x - o.x) ** 2 + (b.z - o.z) ** 2) < 0.07) : false, y = Math.max(0, base[0] && 0) ;
          const d = Math.hypot(b.x, b.z), y0 = Math.min(1, (RAD - d) / 0.25) * (0.18 + 0.08 * fbm(b.x * 0.8, b.z * 0.8, 1, 4) + 0.015 * fbm(b.x * 6, b.z * 6, 2, 2)), yy = y0 + h(b.x, b.z, t) * Math.min(1, y0 * 6);
          E.set(b.tl + 0.06 * Math.sin(t * 2 + b.x * 3), b.ry, b.tl + 0.06 * Math.sin(t * 1.7 + b.z * 3)); Q.setFromEuler(E); Sc.setScalar(gone ? 0.0001 : b.s); V.set(b.x, yy, b.z); M.compose(V, Q, Sc); grass.setMatrixAt(i, M); });
        grass.instanceMatrix.needsUpdate = true; }
      spots.forEach(o => { const lt = t - o.t0; updBurst(o.cl, new THREE.Vector3(o.x, 0.25, o.z), lt, 0.2, 4); o.dust.forEach((d, k) => { const q = Math.max(0, lt - k * 0.05), a = k * 0.9; d.position.set(o.x + Math.cos(a) * q * 0.25, 0.25 + q * (0.35 + 0.05 * k), o.z + Math.sin(a) * q * 0.25); d.scale.setScalar(0.2 + q * 0.9); d.material.opacity = lt > 0 ? 0.55 * Math.exp(-q * 1.3) * Math.min(1, q * 8) : 0; }); });
      cut(t, [[0, u => shot([2.4 - 0.5 * u, 3.0, 7.4], [0, 0.4, 0.1])], [1.25, u => shot([-1.6 + 0.3 * u, 0.85, 2.9], [-0.4, 0.3, 0.4], 1.2)], [2.0, u => shot([0.3, 6.4 - 0.4 * u, 4.0], [0, 0.2, 0.3])]]);
    } };
  },
};
Object.assign(BUILD, A, B, C);

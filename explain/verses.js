// One builder per segment: returns { s, upd(localT, u, globalT) }. Built on the shared studio and pedestal.
import * as THREE from 'three';
import { A } from './sceneA.js';
import { B } from './sceneB.js';
import { C } from './sceneC.js';
import { studio, MAT, cam, shot, cut, seg, eOut, eIO, eBack, lerp, RNG, glowSprite, burst, updBurst, fbm, SN, cl, disc } from './app.js';
import { land, ridge, grass as meadow, flowers, motes, mist, flock, puffMat, heightAt, forest } from './world.js';
import { stand } from './props.js';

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
  17: [{ w: 'وَمَا وَسَقَ', m: 'جمع … ذهب كل شيء إلى مأواه', at: 0.3 }],
  18: [{ w: 'اتَّسَقَ', m: 'إذا اجتمع واستوى … إذا استدار', at: 0.3 }],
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
    const s = studio({ dark: true, key: 1.3, keyC: 0xffe0c0, hemi: 0.35, skyC: 0x9a90c8, gndC: 0x3a2a30, env: 0.4, rim: 2.2, rimC: 0xffb070, rimP: [0, 5, -7], ped: 0xcfc4c0, sky: { top: 0x141c3e, mid: 0x3a3560, hor: 0xb0685a, k: 1, sun: [0, 0.05, -1], sunC: 0xff9a60, sunK: 0.5, cov: 0.58, cs: 1.0, cl: 0xd89a88, clK: 0.9, clD: 0x2a2848, wind: [0.10, 0.03], stars: 0.6 } });
    const L = { hf: (x, z, r) => 5.2 * cl((r - 8) / 22) * ridge(x * 0.07, z * 0.07, 6, 12) ** 1.8 + 0.25 * fbm(x * 0.5, z * 0.5, 2, 3), cf: (x, y, z, n) => n < 0.7 ? 0x3d3340 : 0x54444a, bump: 0.8 }; land(s, L); mist(s, { n: 14, y: -0.3, dy: 0.9, z: -6, dz: 20, a: 0.30, c: 0xb07a78, v: 0.7 }); motes(s, { n: 200, c: 0xffb878, box: [4, 6, 4], size: 0.045 }); const S = s.userData.sky, gl = new THREE.PointLight(0xffb060, 0, 40, 1.2); gl.position.set(0, 7, -12); s.add(gl);
    const R1 = 0.98, Y = 1.42, U = { draw: { value: 0 }, crack: { value: 0 } }, sky = skyTex(4), halves = [];
    for (const side of [1, -1]) {
      const grp = new THREE.Group();
      const shell = new THREE.Mesh(new THREE.SphereGeometry(R1, 160, 100), seamMat(new THREE.MeshPhysicalMaterial({ color: 0x223066, emissive: 0xffffff, emissiveMap: sky, emissiveIntensity: 1.0, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05 }), side, U)); shell.castShadow = true; grp.add(shell);
      const inner = new THREE.Mesh(shell.geometry, seamMat(new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffa850, emissiveIntensity: 1.5, side: THREE.BackSide }), side, U)); inner.scale.setScalar(0.97); grp.add(inner);
      grp.position.y = Y; s.add(grp); halves.push(grp);
    }
    const arm = new THREE.Group(); arm.position.y = Y; s.add(arm); // armillary: meridian, equator, ecliptic with ticks
    [[R1 * 1.22, 0, 0, 0.022], [R1 * 1.18, Math.PI / 2, 0, 0.016], [R1 * 1.2, Math.PI / 2, 0.41, 0.014]].forEach(([r, rx, rz, th]) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, th, 16, 220), MAT.gold()); t.rotation.set(rx, 0, rz); t.castShadow = true; arm.add(t);
      for (let i = 0; i < 72; i++) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, i % 6 ? 0.03 : 0.06), MAT.gold()); const ang = i / 72 * Math.PI * 2; k.position.set(Math.cos(ang) * (r + 0.03), Math.sin(ang) * (r + 0.03), 0); k.lookAt(0, 0, 0); t.add(k); } });
    s.add(stand(Y - R1 * 1.22 + 0.02, 0.5));
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.5, 48, 32), MAT.glow(0xffb050, 1.9)); core.position.y = Y; s.add(core);
    const halo = glowSprite(5, 0); halo.position.set(0, Y, 0.3); s.add(halo);
    const pl = new THREE.PointLight(0xffd690, 0, 12, 1.4); pl.position.set(0, Y, 0.5); pl.castShadow = true; s.add(pl);
    const shards = burst(s, 36, 11, new THREE.MeshPhysicalMaterial({ color: 0x1b2656, roughness: 0.2, clearcoat: 1 }), 0.045), sparks = burst(s, 60, 12, MAT.glow(0xffe2a0, 6), 0.018);
    return { s, upd(t) {
      const open = eIO(seg(t, 1.7, 2.8)), sh = t > 1.55 && t < 2.6 ? Math.exp(-2.4 * (t - 1.55)) : 0; U.draw.value = seg(t, 0.35, 1.5); U.crack.value = 1 - seg(t, 1.9, 2.4); S.uCrack.value = eIO(seg(t, 1.45, 3.1)) * (1 + 0.03 * Math.sin(t * 9)); gl.intensity = 260 * open;
      halves[0].position.x = 0.62 * open + 0.02 * sh * Math.sin(t * 70); halves[0].rotation.z = -0.30 * open; halves[1].position.x = -0.62 * open - 0.02 * sh * Math.sin(t * 63); halves[1].rotation.z = 0.30 * open;
      halves.forEach((h, i) => { h.position.y = Y + 0.05 * open; h.rotation.y = 0.35 * Math.sin(t * 0.6) * (1 - open); });
      arm.children.forEach((c, i) => { c.rotation.y = [0.0, 0.25, -0.35][i] * open * 1.6; c.position.y = [0, 0.10, -0.14][i] * open; }); arm.rotation.y = t * 0.16; arm.scale.setScalar(1 + 0.10 * open);
      core.scale.setScalar(0.01 + open * (1 + 0.04 * Math.sin(t * 8))); halo.material.opacity = 0.55 * open; halo.scale.setScalar(3 + 1.0 * open + 0.15 * Math.sin(t * 5)); pl.intensity = 3.6 * open;
      updBurst(shards, new THREE.Vector3(0, Y + 0.3, 0), t - 1.72, 0.03); updBurst(sparks, new THREE.Vector3(0, Y, 0), t - 1.68, 0.02, 1.6);
      cut(t, [[0, u => shot([0.6, 1.7, 8.8 - 0.6 * u], [0, 1.2, 0])], [0.95, u => shot([1.0 - 0.3 * u, 1.75, 5.0 - 0.3 * u], [0, 1.62, 0], 1.75, 8.4)], [1.65, u => shot([-1.3 + 0.4 * u, 0.95, 8.4], [0, 1.45, 0])]]);
    } };
  },

  // ---- v4: living ground on the plinth (soil, thousands of grass blades); it heaves, bursts open and casts out what is in it, left hollow
  4() {
    const s = studio({ key: 2.4, keyC: 0xffe8c4, hemi: 0.6, skyC: 0xd8e8f4, gndC: 0x7a7040, rim: 1.5, rimC: 0xffe0b0, sky: { top: 0x5a86b0, mid: 0xbcc8c4, hor: 0xeedcb0, sun: [0.5, 0.22, -1], sunC: 0xffe0a0, sunK: 0.7, cov: 0.60, cs: 1.0, clD: 0x8f9298, wind: [0.20, 0.06] } });
    const L = { hf: (x, z, r) => 3.0 * cl((r - 4) / 20) * (0.5 + 0.5 * fbm(x * 0.07, z * 0.07, 14, 4)) + 0.3 * fbm(x * 0.4, z * 0.4, 5, 3), cf: (x, y, z) => new THREE.Color(0x4c6a2c).lerp(new THREE.Color(0x7d9444), 0.5 + 0.5 * fbm(x * 0.6, z * 0.6, 3, 2)), flat: 4 }; land(s, L); meadow(s, L, { n: 11000, h: 0.42, wind: 0.22, colors: [0x6f8f3a, 0x88a04a, 0x587f34, 0xa8a858] }); forest(s, L, { n: 14, r0: 12, r1: 40, h: 2.2, colors: [0x5f7a38, 0x6f8a40] });
    const far = Array.from({ length: 9 }, (_, i) => { const x = [-3.4, 3.2, -6, 5.5, 0.9, -1.8, 8, -9, 2.4][i], z = [-5, -6, -9, -11, -14, -10, -15, -16, -20][i], P2 = Array.from({ length: 5 }, () => { const m = new THREE.Sprite(puffMat(0x9a7a56, 0)); s.add(m); return m; }), cl2 = burst(s, 16, 300 + i, new THREE.MeshStandardMaterial({ color: 0x5d3f2a, roughness: 1 }), 0.09); return { x, z, y: heightAt(L, x, z), t0: 0.35 + i * 0.17, P2, cl2 }; }); motes(s, { n: 120, c: 0xe0c890, add: false, box: [4, 5, 4], size: 0.05, v: [0.5, 0.05, 0], a: 0.6 });
    const RAD = 2.05, spots = [[-0.9, 0.2], [0.15, -0.55], [1.0, 0.35], [-0.35, 0.95], [0.65, 1.15], [-1.25, -0.6]].map(([x, z], i) => ({ x, z, t0: 0.45 + i * 0.2, r: RNG(40 + i) }));
    const geo = disc(RAD, 110, 330), P = geo.attributes.position, base = [];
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
    spots.forEach((o, i) => { o.cl = burst(s, 44, 60 + i, soilM, 1); o.cl.children.forEach(m => { m.geometry = rock; m.scale.setScalar(0.018 + 0.070 * o.r() ** 2.4); m.userData.v.x *= 0.62; m.userData.v.z *= 0.62; m.userData.v.y *= 1.25; }); o.dust = []; for (let k = 0; k < 11; k++) { const d = new THREE.Sprite(puffMat(k % 3 ? 0x7a5a3e : 0xa08058, 0)); o.dust.push(d); s.add(d); } });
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
      far.forEach(o => { const lt = t - o.t0; updBurst(o.cl2, new THREE.Vector3(o.x, o.y, o.z), lt, -5, 3.4); o.cl2.children.forEach(m => { if (m.position.y < o.y - 0.1) m.visible = false; }); o.P2.forEach((m, k) => { const q = Math.max(0, lt - k * 0.06); m.position.set(o.x + 0.3 * q + 0.1 * Math.sin(k * 2), o.y + 0.3 + q * (0.9 + 0.35 * k), o.z); const w = 0.7 + 1.9 * q; m.scale.set(w, w, 1); m.material.opacity = lt > 0 ? 0.62 * Math.exp(-q * 0.8) * Math.min(1, q * 6) : 0; }); });
      spots.forEach(o => { const lt = t - o.t0; updBurst(o.cl, new THREE.Vector3(o.x, 0.25, o.z), lt, 0.2, 4); o.dust.forEach((d, k) => { const q = Math.max(0, lt - k * 0.05), a = k * 0.9; const up = (0.35 + 0.13 * k) * (1 - Math.exp(-3.2 * q)) * 1.25; d.position.set(o.x + Math.cos(a) * q * 0.22, 0.20 + up, o.z + Math.sin(a) * q * 0.22); d.scale.setScalar(0.32 + 0.05 * k + q * 0.75); d.material.opacity = lt > 0 ? 0.85 * Math.exp(-q * 1.25) * Math.min(1, q * 10) : 0; }); });
      cut(t, [[0, u => shot([1.9 - 0.4 * u, 2.4, 8.4], [0, 0.9, 0.1])], [1.2, u => shot([-2.2 + 0.4 * u, 1.35, 8.0], [0, 0.95, 0])]]);
    } };
  },
};
Object.assign(BUILD, A, B, C);

// al-Inshiqaq (84) as one valley, built on the Teardown kit (three.js, frame capture).
// Every frame is a pure function of t. The verse text is composited later (app-reel ui-frames), so the subject
// sits in the upper ~55% of the 9:16 frame.
import {runSim} from 'teardown-kit/runtime.js';
import {createStage} from 'teardown-kit/stage3d.js';
import {rng, clamp01, lerp} from 'teardown-kit/util.js';
import {Sky} from 'three/addons/objects/Sky.js';

// first word of each segment (data/lyrics.json); 0 = basmala
const W0 = [3.63, 6.18, 9.8, 12.6, 13.98, 16.45, 19.61, 27.89, 31.6, 35.63, 39.37, 44.18, 47.14, 49.17, 53.19, 55.8, 60.69, 62.99, 65.16, 67.4, 70.83, 73.32, 78.71, 81.71, 84.72, 88.13];
const LEAD = 0.22, OUT = 96.4;
const segAt = (t) => {
  let k = t >= W0[0] - 0.45 ? 0 : -1;
  for (let s = 1; s < W0.length; s++) if (t >= W0[s] - LEAD) k = s;
  return t >= OUT ? 99 : k;
};
const T0 = (k) => W0[k] - LEAD;
const T1 = (k) => (k + 1 < W0.length ? W0[k + 1] - LEAD : OUT);
const U = (k, t) => clamp01((t - T0(k)) / (T1(k) - T0(k)));
const ss = (a, b, x) => {
  const k = clamp01((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

// ---- noise (deterministic)
const h2 = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const vnoise = (x, y) => {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
};
const fbm = (x, y, o = 5) => {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < o; i++) {
    s += a * vnoise(x * f, y * f);
    f *= 2.03;
    a *= 0.5;
  }
  return s;
};

// ---- the valley: x right, z toward the camera's start, y up. Graves at GR, dawn in -z.
const GR = [-18, -60];
const floorH = (x, z) => {
  const d = 6 * (fbm(x * 0.006, z * 0.006) - 0.5) + 1.2 * (fbm(x * 0.03 + 7, z * 0.03) - 0.5);
  const g = Math.hypot(x - GR[0], z - GR[1]);
  return d + 1.6 * Math.exp(-(g * g) / (2 * 26 * 26)); // the graveyard sits on a low rise
};
const mtnH = (x, z) => {
  const r = Math.hypot(x, z + 40);
  const ring = ss(150, 260, r) * (1 - ss(520, 700, r));
  return -40 + ring * (95 + 70 * fbm(x * 0.004 + 3, z * 0.004 - 2, 6)) * (0.6 + 0.8 * fbm(x * 0.011, z * 0.011, 4));
};

function rippleMaps(THREE) {
  // sand ripples: a tiling height field -> normal map, plus a faint albedo variation
  const N = 512, hgt = new Float32Array(N * N);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const u = i / N, v = j / N;
      const w = 0.06 * Math.sin(2 * Math.PI * (2 * u + 3 * v)) + 0.04 * Math.sin(2 * Math.PI * (5 * u - 2 * v));
      const ph = 2 * Math.PI * (17 * v + 2 * u) + 6 * w * 10;
      const r = Math.pow(0.5 + 0.5 * Math.sin(ph), 1.6);
      hgt[j * N + i] = r + 0.15 * Math.sin(2 * Math.PI * (40 * u + 9 * v));
    }
  const nd = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const L = hgt[j * N + ((i + N - 1) % N)], R = hgt[j * N + ((i + 1) % N)];
      const D = hgt[((j + N - 1) % N) * N + i], Uu = hgt[((j + 1) % N) * N + i];
      let nx = (L - R) * 1.4, ny = (D - Uu) * 1.4, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      const o = (j * N + i) * 4;
      nd[o] = (nx / l * 0.5 + 0.5) * 255;
      nd[o + 1] = (ny / l * 0.5 + 0.5) * 255;
      nd[o + 2] = (nz / l * 0.5 + 0.5) * 255;
      nd[o + 3] = 255;
    }
  const nm = new THREE.DataTexture(nd, N, N);
  nm.wrapS = nm.wrapT = THREE.RepeatWrapping;
  nm.magFilter = THREE.LinearFilter;
  nm.minFilter = THREE.LinearMipmapLinearFilter;
  nm.generateMipmaps = true;
  nm.anisotropy = 8;
  nm.needsUpdate = true;
  return nm;
}

const DEFAULTS = {duration: OUT, fps: 30, theme: 'dark', hud: {enabled: false}, director: {enabled: false}};

runSim(DEFAULTS, async ({canvas, hud, capture}) => {
  const st = createStage(canvas, hud, {bg: '#05070c', fov: 40, capture, exposure: 0.9, bloom: {strength: 0.55, radius: 0.6, threshold: 0.85}});
  const {THREE, scene, camera, renderer} = st;
  camera.near = 0.6;
  camera.far = 4000;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const R = rng(84);

  // ---- sky (dawn) and night dome
  const sky = new Sky();
  sky.scale.setScalar(3500);
  scene.add(sky);
  const su = sky.material.uniforms;
  su.turbidity.value = 6;
  su.rayleigh.value = 1.2;
  su.mieCoefficient.value = 0.006;
  su.mieDirectionalG.value = 0.86;
  const night = new THREE.Mesh(
    new THREE.SphereGeometry(3400, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {k: {value: 1}},
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float k; varying vec3 vD;
        float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
        void main(){
          float e = clamp(vD.y, 0., 1.);
          vec3 c = mix(vec3(0.075,0.07,0.075), vec3(0.006,0.008,0.016), pow(e, .35));
          vec3 q = floor(vD*900.); float s = h(q); c += vec3(0.9,0.92,1.0)*step(0.9985, s)*e*1.2;
          gl_FragColor = vec4(c, 1.);
        }`,
      depthTest: false,
    }),
  );
  night.renderOrder = -10;
  scene.add(night);

  // ---- ground
  const nm = rippleMaps(THREE);
  const sandMat = new THREE.MeshStandardMaterial({color: 0xc8a676, roughness: 0.96, metalness: 0, normalMap: nm, normalScale: new THREE.Vector2(0.9, 0.9)});
  nm.repeat.set(160, 160);
  const ground = new THREE.PlaneGeometry(2400, 2400, 360, 360);
  ground.rotateX(-Math.PI / 2);
  {
    const p = ground.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, floorH(p.getX(i), p.getZ(i)));
    ground.computeVertexNormals();
  }
  const floor = new THREE.Mesh(ground, sandMat);
  floor.receiveShadow = true;
  scene.add(floor);

  // ---- the mountains around the valley (sink in verse 3)
  const mg = new THREE.PlaneGeometry(1600, 1600, 260, 260);
  mg.rotateX(-Math.PI / 2);
  {
    const p = mg.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, mtnH(p.getX(i), p.getZ(i)));
    mg.computeVertexNormals();
  }
  const rockMat = new THREE.MeshStandardMaterial({color: 0x8a6a4c, roughness: 1, normalMap: nm, normalScale: new THREE.Vector2(0.35, 0.35)});
  const mtn = new THREE.Mesh(mg, rockMat);
  mtn.position.z = 0;
  mtn.receiveShadow = true;
  scene.add(mtn);

  // ---- graves: a sand mound that becomes an open pit, and a rough headstone
  const graves = [];
  const graveMat = sandMat.clone();
  graveMat.vertexColors = true;
  const stoneMat = new THREE.MeshStandardMaterial({color: 0xd6c6a8, roughness: 0.9, emissive: 0x3a352c});
  for (let i = 0; i < 18; i++) {
    const row = Math.floor(i / 6), col = i % 6;
    const gx = GR[0] + (col - 2.5) * 5.2 + (R() - 0.5) * 1.4;
    const gz = GR[1] + (row - 1) * 7.5 + (R() - 0.5) * 1.6;
    const yaw = (R() - 0.5) * 0.25;
    const geo = new THREE.PlaneGeometry(4.6, 2.6, 28, 16);
    geo.rotateX(-Math.PI / 2);
    const base = geo.attributes.position.array.slice();
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3));
    const m = new THREE.Mesh(geo, graveMat);
    m.position.set(gx, 0, gz);
    m.rotation.y = yaw + Math.PI / 2;
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    const sg = new THREE.BoxGeometry(0.55, 1.1, 0.16, 2, 3, 1);
    {
      const p = sg.attributes.position;
      for (let v = 0; v < p.count; v++) {
        const y = p.getY(v);
        p.setX(v, p.getX(v) * (1 - 0.25 * Math.max(0, y)) + (h2(v, i) - 0.5) * 0.06);
        p.setZ(v, p.getZ(v) + (h2(i, v) - 0.5) * 0.05);
      }
      sg.computeVertexNormals();
    }
    const s = new THREE.Mesh(sg, stoneMat);
    s.castShadow = true;
    scene.add(s);
    graves.push({m, s, base, gx, gz, yaw, d: R(), lean: (R() - 0.5) * 0.3});
  }
  const graveShape = (g, open) => {
    const p = g.m.geometry.attributes.position, col = g.m.geometry.attributes.color;
    const y0 = floorH(g.gx, g.gz);
    for (let v = 0; v < p.count; v++) {
      const x = g.base[v * 3], z = g.base[v * 3 + 2];
      const ex = x / 2.3, ez = z / 1.3, r = Math.min(1, Math.hypot(ex, ez));
      const mound = 0.55 * Math.pow(Math.max(0, 1 - r * r), 0.8) * (1 - 0.15 * Math.abs(ex));
      const pitR = Math.max(Math.abs(ex) / 0.82, Math.abs(ez) / 0.7);
      const pit = -1.1 * (1 - ss(0.75, 1.0, pitR)) + 0.6 * ss(0.85, 1.0, pitR) * (1 - ss(1.0, 1.0001, r)) * (1 - r);
      const n = 0.05 * (h2(x * 9 + g.d, z * 9) - 0.5);
      const yy = lerp(mound, pit, open);
      p.setY(v, y0 - 0.05 + yy + n * (1 - r));
      const dk = 1 - 0.85 * clamp01(-yy / 0.9);
      col.setXYZ(v, dk, dk * 0.97, dk * 0.93);
    }
    col.needsUpdate = true;
    p.needsUpdate = true;
    g.m.geometry.computeVertexNormals();
    g.m.position.y = 0;
    const c = Math.cos(g.yaw), s = Math.sin(g.yaw);
    g.s.position.set(g.gx + 2.5 * c, y0 + 0.45 - 0.2 * open, g.gz - 2.5 * s);
    g.s.rotation.set(0, g.yaw + Math.PI / 2, g.lean + 0.35 * open * (g.d > 0.5 ? 1 : -1));
  };

  // ---- dust from the opened graves: particles, a closed-form function of t
  const DN = 1800;
  const dpos = new Float32Array(DN * 3), dseed = new Float32Array(DN * 4);
  for (let i = 0; i < DN; i++) dseed.set([R(), R(), R(), R()], i * 4);
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dcv = document.createElement('canvas');
  dcv.width = dcv.height = 64;
  {
    const x = dcv.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0.35)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 64);
  }
  const dtex = new THREE.CanvasTexture(dcv);
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({map: dtex, color: 0xcbb293, size: 0.45, transparent: true, opacity: 0.5, depthWrite: false, sizeAttenuation: true}));
  scene.add(dust);

  // ---- footprints toward the dawn (verse 6): small hollows as dark decals
  const fpGeo = new THREE.CircleGeometry(0.11, 14);
  fpGeo.scale(1, 1.8, 1);
  fpGeo.rotateX(-Math.PI / 2);
  const fpMat = new THREE.MeshStandardMaterial({color: 0x6e5236, roughness: 1, transparent: true, polygonOffset: true, polygonOffsetFactor: -2});
  const FP = 120;
  const foot = new THREE.InstancedMesh(fpGeo, fpMat, FP);
  const fpAt = (i) => {
    const z = 22 - i * 0.82;
    const x = 2.2 * Math.sin(z * 0.03) + (i % 2 ? 0.22 : -0.22);
    return [x, floorH(x, z) + 0.02, z];
  };
  scene.add(foot);

  // ---- clouds: a deck seen from below, a seam that tears open; light beyond it
  const cloudMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {open: {value: 0}, t: {value: 0}, lit: {value: 0.06}},
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float open, t, lit; varying vec2 vP;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<6;i++){ s+=a*n(p); p*=2.03; a*=.5; } return s; }
      void main(){
        vec2 p = vP*0.004 + vec2(0.0, t*0.004);
        float d = fbm(p) ; float d2 = fbm(p*2.7+3.1);
        float dens = smoothstep(0.28, 0.75, d*0.8 + d2*0.35);
        // the seam: a wandering line along the deck's long axis
        float sx = vP.x - 60.*sin(vP.y*0.0045) - 90.*(fbm(vec2(vP.y*0.003, 1.7))-0.5);
        float w = open*55.*(0.6+0.8*fbm(vec2(vP.y*0.006, 5.)));
        float gap = 1. - smoothstep(w*0.55, w*1.05+0.01, abs(sx) + 25.*(d2-0.5));
        float rim = exp(-pow((abs(sx)-w)/(14.+w*0.25), 2.)) * step(0.001, open);
        vec3 under = mix(vec3(0.05,0.06,0.08), vec3(0.16,0.17,0.2), d2) * (0.4+lit*10.);
        vec3 col = under + vec3(1.0,0.93,0.8)*rim*(0.9+2.*d2)*open*2.2;
        float a = dens*(1.-gap);
        vec3 light = vec3(1.1,1.02,0.9)*gap;
        gl_FragColor = vec4(col*(1.-gap)+light, max(a, gap*0.98));
      }`,
  });
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3600, 1, 1), cloudMat);
  clouds.rotation.x = Math.PI / 2;
  clouds.position.y = 170;
  scene.add(clouds);

  // ---- lights
  const hemi = new THREE.HemisphereLight(0x8fa3c4, 0x3a2c1e, 0.25);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  const sc = sun.shadow.camera;
  sc.left = sc.bottom = -90;
  sc.right = sc.top = 90;
  sc.near = 1;
  sc.far = 900;
  scene.add(sun, sun.target);
  const seam = new THREE.DirectionalLight(0xfff1dc, 0); // light falling through the open sky
  seam.position.set(10, 400, -40);
  scene.add(seam, seam.target);

  // ---- camera: position, target, vertical fov; the target sits py px (of 960) above the frame centre
  const look = (pos, tgt, fov, py = 230) => {
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.position.set(...pos);
    const d = new THREE.Vector3(...tgt).sub(camera.position).normalize();
    const a = Math.atan((py / 960) * Math.tan((fov * Math.PI) / 360));
    const right = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, d);
    const d2 = d.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, -Math.sin(a));
    camera.up.set(0, 1, 0);
    camera.lookAt(camera.position.clone().add(d2));
  };
  const G = (x, z, dy) => [x, floorH(x, z) + dy, z];
  const mixv = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
  const setLight = (mode, k = 0) => {
    // mode 'night' (moon) or 'dawn' (k: 0 before sunrise .. 1 sun up)
    if (mode === 'night') {
      night.material.uniforms.k.value = 1;
      night.visible = true;
      sky.visible = false;
      sun.color.set(0xaab8d8);
      sun.intensity = 0.55;
      sun.position.set(-160, 220, 120);
      hemi.intensity = 0.22;
      scene.fog = new THREE.FogExp2(0x0a0d14, 0.0024);
      renderer.toneMappingExposure = 0.95;
    } else {
      night.visible = false;
      sky.visible = true;
      const el = lerp(-2.5, -1.4, k), az = 180;
      const phi = THREE.MathUtils.degToRad(90 - el), th = THREE.MathUtils.degToRad(az);
      const v = new THREE.Vector3().setFromSphericalCoords(1, phi, th);
      su.sunPosition.value.copy(v);
      sun.color.setHSL(0.07, 0.8, 0.62);
      sun.intensity = 2.5 + 3 * ss(-1, 1, el);
      sun.position.copy(v).multiplyScalar(400);
      hemi.color.set(0xb8c4dc);
      hemi.intensity = 2.2;
      scene.fog = new THREE.FogExp2(0x6f5f58, 0.0012);
      renderer.toneMappingExposure = 0.16;
    }
  };

  const render = (t) => {
    const k = segAt(t);
    cloudMat.uniforms.t.value = t;
    // ---- sky splits (1), holds (2..5)
    let open = 0;
    if (k >= 1 && k <= 5) open = k === 1 ? 0.55 * ss(W0[1] - 0.1, T1(1) + 0.6, t) : 0.55;
    if (k === 2) open = lerp(0.55 * ss(W0[1] - 0.1, T1(1) + 0.6, T1(1)), 0.62, ss(T0(2), T1(2), t));
    if (k >= 3 && k <= 5) open = 0.62;
    cloudMat.uniforms.open.value = open;
    clouds.visible = k <= 5;
    seam.intensity = 0.7 * clamp01(open * 3);
    // ---- mountains sink (3), stay flat
    const f = k === 3 ? ss(0, 1, U(3, t)) : k > 3 ? 1 : 0;
    mtn.scale.y = Math.max(1 - f, 0.01);
    mtn.visible = f < 0.995;
    // ---- graves open (4) one after another, and stay empty
    for (const g of graves) graveShape(g, k >= 4 ? ss(T0(4) + 0.2 + g.d * 1.6, T0(4) + 0.8 + g.d * 1.6, t) : 0);
    // ---- dust: bursts from each grave as it opens, drifts and settles through 5
    let dv = 0;
    if (k === 4 || k === 5) {
      for (let i = 0; i < DN; i++) {
        const g = graves[i % graves.length];
        const s0 = T0(4) + 0.3 + g.d * 1.6;
        const a = t - s0;
        const sd = dseed.subarray(i * 4, i * 4 + 4);
        if (a < 0) {
          dpos[i * 3 + 1] = -100;
          continue;
        }
        const ang = sd[0] * 6.283, sp = 0.6 + 2.2 * sd[1], up = 1.0 + 3.5 * sd[2];
        const r = sp * (1 - Math.exp(-a * 1.2)) / 1.2 * 2.0;
        const y = up * (1 - Math.exp(-a * 1.5)) / 1.5 * 2 - 0.12 * a * a * (0.3 + sd[3]);
        dpos[i * 3] = g.gx + Math.cos(ang) * r + 0.5 * a;
        dpos[i * 3 + 1] = floorH(g.gx, g.gz) + Math.max(0.05, y);
        dpos[i * 3 + 2] = g.gz + Math.sin(ang) * r * 0.6;
        dv = 1;
      }
      dg.attributes.position.needsUpdate = true;
      dust.material.opacity = 0.32 * (k === 4 ? 1 : 1 - ss(T0(5), T0(5) + 1.2, t));
    }
    dust.visible = dv > 0;
    // ---- footprints appear one by one toward the dawn (6)
    foot.visible = k === 6;
    if (k === 6) {
      const n = Math.floor(FP * ss(T0(6), T1(6) - 0.8, t));
      const M = new THREE.Matrix4();
      for (let i = 0; i < FP; i++) {
        const [x, y, z] = fpAt(i);
        M.makeTranslation(x, i < n ? y : -50, z);
        foot.setMatrixAt(i, M);
      }
      foot.instanceMatrix.needsUpdate = true;
    }
    // ---- light
    if (k <= 5) setLight('night');
    else setLight('dawn', U(6, t));
    if (k >= 1 && k <= 5) {
      hemi.intensity = 0.22 + 0.25 * clamp01(open * 3);
    }

    // ---- shots
    const c = [GR[0], 0, GR[1]];
    if (k <= 0) {
      const u = clamp01((t - (W0[0] - 0.45)) / (T0(1) - W0[0] + 0.45));
      look(G(lerp(30, 22, u), 70, 6), G(-10, -60, 8), 46, 330);
    } else if (k === 1) {
      const u = U(1, t);
      // worm's eye: the deck and its tear, then tilt down to the valley
      if (u < 0.55) look(G(4, 30, 1.6), [lerp(-20, -10, u), 170, lerp(-40, -90, u)], 60, 120);
      else look(G(10, 40, 3), [-12, lerp(120, 95, (u - 0.55) / 0.45), -160], 58, 200);
    } else if (k === 2) {
      const u = U(2, t);
      look(G(lerp(70, 64, u), 110, 26), G(-20, -120, 30), 52, 300);
    } else if (k === 3) {
      const u = U(3, t);
      look(G(lerp(30, 28, u), lerp(160, 140, u), 18), G(-10, -150, 10), lerp(40, 54, u), 260);
    } else if (k === 4) {
      const u = U(4, t);
      if (u < 0.5) look(G(c[0] + 9, c[2] + 14, 3.2), G(c[0] - 2, c[2] - 2, 0), 40, 220);
      else look(G(c[0] + 24, c[2] + 26, 12), G(c[0], c[2] - 4, 0), 38, 240);
    } else if (k === 5) {
      const u = U(5, t);
      look(G(c[0] + lerp(-14, -10, u), c[2] + 18, 1.1), G(c[0] + 4, c[2] - 30, 1.5), 42, 150);
    } else if (k === 6) {
      const u = U(6, t);
      if (u < 0.45) look(G(0.8, 32, 1.5), G(0, -40, 1.5), 44, 150);
      else look(G(lerp(14, 10, (u - 0.45) / 0.55), 44, lerp(9, 12, (u - 0.45) / 0.55)), G(0, -20, 1), 46, 180);
    } else {
      look(G(30, 80, 15), G(0, -100, 5), 48, 240);
    }
    st.render();
    return {};
  };
  return {render, resize: st.resize};
});

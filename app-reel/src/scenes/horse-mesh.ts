// A real horse for the al-ʿĀdiyāt plates: a scanned, textured mesh (data/horse, not in the repo), skinned on the GPU
// with a 23-bone gallop cycle (32 frames). The plate's own code places the horses and the camera: the vertex shader
// runs the plate's shade() in SETUP mode (it returns as soon as the camera is known), so the mesh, its shadow and the
// ray-marched world always agree. Two passes per plate draw:
//   - a sun shadow map (depth along SUNL, orthographic, around the horses), read by the ground and the horses;
//   - a G-buffer (albedo + hit distance, normal + coverage), MSAA, which the plate's world() shades with its own light,
//     haze and dust, so the horse sits in the picture like the sand does.
import * as THREE from 'three';
import { GLSL_COMMON } from '../engine/glsl/common';
import { W, H } from '../engine/gl';
import { PLATE_HEAD } from './plates';

export interface HorseData { geo: THREE.InstancedBufferGeometry; anim: THREE.DataTexture; h0: THREE.Vector4[]; alb: THREE.Texture; nrm: THREE.Texture; nb: number; nf: number }

let loading: Promise<HorseData> | null = null;
export function loadHorse(): Promise<HorseData> {
  return (loading ??= (async () => {
    const meta = await (await fetch('/data/horse/horse.json')).json();
    const bin = await (await fetch('/data/horse/horse.bin')).arrayBuffer();
    const part = (n: string) => meta.parts[n] as [number, number];
    const f32 = (n: string) => new Float32Array(bin, part(n)[0], part(n)[1] / 4);
    const u8 = (n: string) => new Uint8Array(bin, part(n)[0], part(n)[1]);
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(f32('pos'), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(f32('nrm'), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(f32('uv'), 2));
    geo.setAttribute('bi', new THREE.BufferAttribute(u8('bi'), 4));
    geo.setAttribute('bw', new THREE.BufferAttribute(u8('bw'), 4, true));
    geo.setIndex(new THREE.BufferAttribute(new Uint32Array(bin, part('idx')[0], part('idx')[1] / 4), 1));
    geo.instanceCount = 5;
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const anim = new THREE.DataTexture(f32('anim'), meta.nb, meta.nf, THREE.RGBAFormat, THREE.FloatType);
    anim.minFilter = anim.magFilter = THREE.NearestFilter; anim.needsUpdate = true;
    const h0a = f32('h0'), h0: THREE.Vector4[] = [];
    for (let i = 0; i < meta.nb; i++) h0.push(new THREE.Vector4(h0a[i * 4], h0a[i * 4 + 1], h0a[i * 4 + 2], 0));
    const tl = new THREE.TextureLoader();
    const [alb, nrm] = await Promise.all([tl.loadAsync('/data/horse/albedo.jpg'), tl.loadAsync('/data/horse/normal.jpg')]);
    alb.colorSpace = THREE.NoColorSpace; nrm.colorSpace = THREE.NoColorSpace;
    for (const t of [alb, nrm]) { t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true; }
    return { geo, anim, h0, alb, nrm, nb: meta.nb, nf: meta.nf };
  })());
}

// skinning + placement, shared by both passes. The plate's shade() is compiled in the vertex shader too; derivatives
// do not exist there, so they read as 0.
const VS_HEAD = (plate: string, nb: number) => /* glsl */ `precision highp float;
precision highp int;
#define fwidth(x) (0.0 * (x))
#define dFdx(x) (0.0 * (x))
#define dFdy(x) (0.0 * (x))
${GLSL_COMMON}
${PLATE_HEAD}
${plate}
in vec3 position; in vec3 normal; in vec2 uv; in vec4 bi; in vec4 bw;
void skin(int h, out vec3 wp, out vec3 wn) {
  float ph = 0.0, hd = 0.0, sc = 1.6; vec3 hp = vec3(0.0);
  for (int i = 0; i < 5; i++) if (i == h) { ph = HPH[i]; hd = HHD[i]; sc = HSC[i]; hp = HP[i]; }
  float f = fract(ph) * NF, a = fract(f); int f0 = int(floor(f)) % int(NF), f1 = (f0 + 1) % int(NF);
  vec3 p = vec3(0.0), n = vec3(0.0);
  for (int k = 0; k < 4; k++) {
    int j = int(bi[k] + 0.5); float w = bw[k];
    if (w <= 0.0) continue;
    vec4 a0 = texelFetch(ANIM, ivec2(j, f0), 0), a1 = texelFetch(ANIM, ivec2(j, f1), 0);
    float th = mix(a0.x, a1.x, a); vec3 hh = mix(a0.yzw, a1.yzw, a);
    float c = cos(th), s = sin(th);
    vec3 v = position - H0[j].xyz;
    p += w * (vec3(c * v.x - s * v.y, s * v.x + c * v.y, v.z) + hh);
    n += w * vec3(c * normal.x - s * normal.y, s * normal.x + c * normal.y, normal.z);
  }
  p *= sc / 1.6;
  p.xz = rot2(-hd) * p.xz; n.xz = rot2(-hd) * n.xz;
  wp = hp + p; wn = normalize(n);
}
void setupPlate() { SETUP = true; shade(vec2(0.0)); SETUP = false; }
`;

// light space for the shadow map: centred on the horses, looking along -SUNL
const LIGHT_GLSL = /* glsl */ `
void lightBasis(out vec3 c, out vec3 lr, out vec3 lu, out float ext) {
  vec3 s = vec3(0.0); float n = 0.0;
  for (int i = 0; i < 5; i++) if (i < NH) { s += HP[i]; n += 1.0; }
  c = s / max(n, 1.0); ext = 3.0;
  for (int i = 0; i < 5; i++) if (i < NH) ext = max(ext, length(HP[i] - c) + 2.6 * HSC[i]);
  lr = normalize(cross(vec3(0.0, 1.0, 0.0), SUNL)); if (abs(SUNL.y) > 0.98) lr = vec3(1.0, 0.0, 0.0);
  lu = cross(SUNL, lr);
}`;

export function horseVS(plate: string, nb: number) {
  return VS_HEAD(plate, nb) + /* glsl */ `
out vec3 vW; out vec3 vN; out vec2 vUv2; flat out vec3 vRO;
void main() {
  setupPlate();
  int h = gl_InstanceID;
  if (h >= NH) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 wp, wn; skin(h, wp, wn);
  vW = wp; vN = wn; vUv2 = uv; vRO = CRO;
  vec3 f = normalize(CFW), r = normalize(cross(vec3(0.0, 1.0, 0.0), f)), u = cross(f, r);
  vec3 v = wp - CRO; float dep = dot(v, f);
  vec2 px = vec2(dot(v, r), dot(v, u)) / tan(CFOV * 0.5) * 960.0; // * dep cancels the perspective divide
  float far = 3000.0;
  gl_Position = vec4(px.x / ${W / 2}.0, px.y / ${H / 2}.0, dep * 2.0 * dep / far - dep, dep);
}`;
}

export const HORSE_FS = /* glsl */ `precision highp float;
uniform sampler2D ALB, NRM;
in vec3 vW; in vec3 vN; in vec2 vUv2; flat in vec3 vRO;
layout(location = 0) out vec4 g0;
layout(location = 1) out vec4 g1;
// normal map without tangents: cotangent frame from screen derivatives
vec3 perturb(vec3 n, vec3 p, vec2 uv, vec3 m) {
  vec3 dp1 = dFdx(p), dp2 = dFdy(p); vec2 du1 = dFdx(uv), du2 = dFdy(uv);
  vec3 dp2p = cross(dp2, n), dp1p = cross(n, dp1);
  vec3 t = dp2p * du1.x + dp1p * du2.x, b = dp2p * du1.y + dp1p * du2.y;
  float im = inversesqrt(max(dot(t, t), dot(b, b)) + 1e-20);
  return normalize(mat3(t * im, b * im, n) * m);
}
void main() {
  vec3 n = normalize(vN);
  vec3 vd = normalize(vW - vRO);
  if (dot(n, vd) > 0.0) n = -n; // thin hair cards seen from behind
  vec3 m = texture(NRM, vUv2).xyz * 2.0 - 1.0; m.xy *= 0.9;
  n = perturb(n, vW, vUv2, normalize(m));
  vec3 alb = texture(ALB, vUv2).rgb;
  g0 = vec4(alb, length(vW - vRO));
  g1 = vec4(n, 1.0);
}`;

export function shadowVS(plate: string, nb: number) {
  return VS_HEAD(plate, nb) + /* glsl */ `
out float vD;
void main() {
  setupPlate();
  int h = gl_InstanceID;
  if (h >= NH) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 wp, wn; skin(h, wp, wn);
  vec3 c, lr, lu; float ext; lightBasis(c, lr, lu, ext);
  vec3 v = wp - c;
  vD = dot(v, SUNL);
  gl_Position = vec4(dot(v, lr) / ext, dot(v, lu) / ext, clamp(-vD / 40.0, -1.0, 1.0), 1.0);
}`;
}
export const SHADOW_FS = /* glsl */ `precision highp float;
in float vD;
layout(location = 0) out vec4 o;
void main() { o = vec4(vD + 1000.0, 0.0, 0.0, 1.0); }`;

/** GLSL for the plate: reading the G-buffer and the shadow map. */
export const MESH_PLATE_GLSL = /* glsl */ `
uniform sampler2D GB0, GB1, SHM; uniform float GBON;
uniform sampler2D ANIM; uniform vec4 H0[23]; uniform float NF;
// a point of the skinned horse h, given in the rest pose of one bone (engine space), at gallop phase ph
vec3 meshPt(int h, int j, vec3 rest, float ph) {
  float hd = 0.0, sc = 1.6; vec3 hp = vec3(0.0);
  for (int i = 0; i < 5; i++) if (i == h) { hd = HHD[i]; sc = HSC[i]; hp = HP[i]; }
  float f = fract(ph) * NF, a = fract(f); int f0 = int(floor(f)) % int(NF), f1 = (f0 + 1) % int(NF);
  vec4 a0 = texelFetch(ANIM, ivec2(j, f0), 0), a1 = texelFetch(ANIM, ivec2(j, f1), 0);
  float th = mix(a0.x, a1.x, a); vec3 hh = mix(a0.yzw, a1.yzw, a);
  float c = cos(th), s = sin(th); vec3 v = rest - H0[j].xyz;
  vec3 p = (vec3(c * v.x - s * v.y, s * v.x + c * v.y, v.z) + hh) * sc / 1.6;
  p.xz = rot2(-hd) * p.xz;
  return hp + p;
}
// legs 0..3 = FL, FR, HL, HR: bone of the hoof, its sole at rest, and the phase the hoof lands
int hoofBone(int i) { return i == 0 ? 10 : (i == 1 ? 14 : (i == 2 ? 18 : 22)); }
vec3 hoofRest(int i) { return i == 0 ? vec3(0.53, -1.112, -0.07) : (i == 1 ? vec3(0.46, -1.102, 0.1) : (i == 2 ? vec3(-0.68, -1.112, -0.12) : vec3(-0.46, -1.112, 0.095))); }
float hoofOff(int i) { return i == 0 ? 0.383 : (i == 1 ? 0.195 : (i == 2 ? 0.0 : 0.883)); }   // footfalls of the reference gallop (left lead)
vec3 meshHoof(int h, int i, float ph) { return meshPt(h, hoofBone(i), hoofRest(i), ph); }
// the muzzle (nostrils) of horse h
vec3 meshNose(int h, float ph) { return meshPt(h, 3, vec3(1.22, 0.33, 0.0), ph); }
bool gbRead(vec2 p, out vec3 alb, out vec3 n, out float t, out float cov) {
  vec2 uv = p / vec2(${W}.0, ${H}.0) + 0.5;
  vec4 a = texture(GB0, uv), b = texture(GB1, uv);
  cov = b.a;
  if (GBON < 0.5 || cov < 0.02) return false;
  alb = a.rgb / cov; t = a.a / cov; n = normalize(b.rgb);
  return true;
}
float meshShadow(vec3 x) {
  if (GBON < 0.5) return 1.0;
  vec3 c, lr, lu; float ext; lightBasis(c, lr, lu, ext);
  vec3 v = x - c;
  vec2 uv = vec2(dot(v, lr), dot(v, lu)) / ext * 0.5 + 0.5;
  if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return 1.0;
  float d = dot(v, SUNL), s = 0.0;
  // 6x6 PCF with a rotated grid: soft edges, no texel blocks on long grazing shadows
  float ang = fract(sin(dot(x.xz, vec2(12.9898, 78.233))) * 43758.5) * 6.2832;
  mat2 R = mat2(cos(ang), sin(ang), -sin(ang), cos(ang));
  for (int i = 0; i < 6; i++) for (int j = 0; j < 6; j++) {
    vec2 o2 = R * (vec2(float(i), float(j)) - 2.5) * 1.6 / 2048.0;
    float o = texture(SHM, uv + o2).r;
    s += (o > 1.0 && o - 1000.0 > d + 0.04) ? 0.0 : 1.0;
  }
  s /= 36.0;
  // the map ends at a square: fade the shadow out before its border so it never ends in a straight edge
  vec2 e = min(uv, 1.0 - uv);
  return mix(1.0, s, smoothstep(0.0, 0.12, min(e.x, e.y)));
}`;
export { LIGHT_GLSL };

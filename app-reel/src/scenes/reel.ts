// The whole reel as one scene: a shader plate per recited segment (repeats get their own plate),
// rendered at a reduced resolution (?q=, default 0.6), crossfaded at segment boundaries, then the
// typography overlay at full resolution on top. Every plate is a pure function of (T, A, L).
import * as THREE from 'three';
import { Scene, type Frame } from '../engine/scene';
import { FSPass, Layer2D, makeRT, W, H, SS_TAP } from '../engine/gl';
import { SCALE } from '../engine/scale';
import { clamp, ease } from '../engine/util';
import { segs, drawUI, outroStart, META, type Seg } from './reel-ui';
import { PLATES, PLATE_HEAD, type Plate } from './plates';
import { PI } from './plates-infitar';
import { CINE } from './plates-cine';
import { AD } from './plates-adiyat';
import { AD2 } from './plates-adiyat2';
import { AD3, AD4 } from './plates-adiyat3';
import { INQ } from './plates-inshiqaq';
const CONCEPT = new URLSearchParams(location.search).get('concept') ?? '1';
import { loadHorse, horseVS, HORSE_FS, shadowVS, SHADOW_FS, type HorseData } from './horse-mesh';

const Q = +(new URLSearchParams(location.search).get('q') ?? '0.6');
const DIP = 0.07; // plates change on a hard cut through a short dip to black (s, each side of the boundary)
const LEAD = 0.22; // a plate starts this long before its words

interface Slot { id: string; t0: number; t1: number }
// al-Inshiqaq: every verse plate is cut into 2-3 shots on its words (the plates' camera() re-frames per shot)
function inqCuts(seg: Seg | undefined, dur: number): [number, number][] {
  const n = seg?.words.length ?? 0;
  if (n < 2) return [];
  if (n === 2) return dur > 2.2 ? [[1, -0.04]] : [];
  const c: [number, number][] = [[Math.max(1, Math.round(n * 0.4)), -0.04]];
  if (n >= 5 || dur > 4.5) c.push([Math.min(n - 1, Math.max(c[0]![0] + 1, Math.round(n * 0.72))), -0.04]);
  // no shot shorter than 0.8 s (from the plate's start, between cuts, to the last word's end)
  const w = seg!.words, t0 = w[0]!.start - 0.22, t1 = w[n - 1]!.end;
  let last = t0;
  return c.filter(([k, o]) => { const t = w[k]!.start + o; if (t - last < 0.8 || t1 - t < 0.8) return false; last = t; return true; });
}

export default class Reel extends Scene {
  S: Seg[] = [];
  slots: Slot[] = [];
  rtA = makeRT(W, H, { pxScale: SCALE * Q, depthBuffer: false });
  rtB = makeRT(W, H, { pxScale: SCALE * Q, depthBuffer: false });
  passes = new Map<string, FSPass>();
  text = new Layer2D();
  // the scanned horse (al-ʿĀdiyāt): G-buffer and sun shadow map, re-rendered for every plate draw that uses it
  horse: HorseData | null = null;
  rtG = new THREE.WebGLRenderTarget(Math.round(W * SCALE * Q), Math.round(H * SCALE * Q), { count: 2, type: THREE.HalfFloatType, samples: 4, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  rtS = new THREE.WebGLRenderTarget(2048, 2048, { type: THREE.FloatType, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  meshPasses = new Map<string, { g: THREE.Scene; s: THREE.Scene }>();
  cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  override async init() {
    this.S = await segs(this.ctx.lyrics);
    const S = this.S, end = this.ctx.end, out = outroStart();
    const b: { id: string; t: number }[] = [{ id: 'intro', t: 0 }, { id: 'basmala', t: S[0]!.T - 0.45 }];
    for (let k = 1; k < S.length; k++) b.push({ id: `s${k}`, t: S[k]!.T - LEAD });
    b.push({ id: 'outro', t: out + 0.05 });
    this.slots = b.map((x, i) => ({ id: x.id, t0: x.t, t1: i + 1 < b.length ? b[i + 1]!.t : end }));
    if (META.id === 'adiyat') this.horse = await loadHorse();
    // every cut, for the QA frame dump (scripts/render.ts qa): plate boundaries and in-plate shot cuts
    const set = this.plates();
    const cuts: { t: number; id: string }[] = [];
    this.slots.forEach((sl, i) => {
      if (i > 0) cuts.push({ t: sl.t0, id: sl.id });
      const pl = set[sl.id], seg = sl.id === 'basmala' ? S[0] : sl.id.startsWith('s') ? S[+sl.id.slice(1)] : undefined;
      for (const [k, o] of this.cutsOf(sl, pl, seg)) { const w = seg?.words[k]; if (w) cuts.push({ t: w.start + o, id: `${sl.id}.${k}${o >= 0 ? '+' : ''}${o}` }); }
    });
    (window as any).__reelCuts = cuts.sort((a, b) => a.t - b.t);
  }

  cutsOf(sl: Slot, pl: Plate | undefined, seg: Seg | undefined): [number, number][] {
    if (pl?.cut) return pl.cut as [number, number][];
    return META.id === 'inshiqaq' && (sl.id === 'basmala' || sl.id.startsWith('s')) ? inqCuts(seg, sl.t1 - sl.t0) : [];
  }

  meshPass(id: string, p: FSPass, glsl: string) {
    let m = this.meshPasses.get(id);
    if (m || !this.horse) return m;
    const hd = this.horse, u = p.u;
    const shared = { T: u.T!, A: u.A!, L: u.L!, D: u.D!, WS: u.WS!, WE: u.WE!, NW: u.NW!, ANIM: { value: hd.anim }, H0: { value: hd.h0 }, NF: { value: hd.nf },
      GB0: { value: null }, GB1: { value: null }, SHM: { value: null }, GBON: { value: 0 } };
    const mk = (vs: string, fs: string, extra: Record<string, THREE.IUniform>) => {
      const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...shared, ...extra }, side: THREE.DoubleSide, depthTest: true, depthWrite: true });
      const mesh = new THREE.Mesh(hd.geo, mat); mesh.frustumCulled = false;
      const sc = new THREE.Scene(); sc.add(mesh); return sc;
    };
    m = { g: mk(horseVS(glsl, hd.nb), HORSE_FS, { ALB: { value: hd.alb }, NRM: { value: hd.nrm } }), s: mk(shadowVS(glsl, hd.nb), SHADOW_FS, {}) };
    this.meshPasses.set(id, m);
    return m;
  }

  plates(): Record<string, Plate> { return META.id === 'inshiqaq' ? INQ : META.id === 'adiyat' ? (CONCEPT === '2' ? AD2 : CONCEPT === '3' ? AD3 : CONCEPT === '4' ? AD4 : AD) : META.id === 'infitar' ? { ...PI, ...CINE } : PLATES; }

  pass(id: string): FSPass {
    let p = this.passes.get(id);
    if (p) return p;
    const set = this.plates();
    const pl: Plate = set[id] ?? PLATES.todo!;
    const frag = `${/vec3 thr\(float s\)\s*\{/.test(pl.glsl) ? '#define HAS_THR\n' : ''}${PLATE_HEAD}\n${pl.glsl}\nuniform int ssTap;
void main(){ vec2 p = vUv * vec2(${W}.0, ${H}.0) - vec2(${W / 2}.0, ${H / 2}.0); if (ssTap >= 0) p += rgss(ssTap) * ${(1 / (SCALE * Q)).toFixed(5)}; vec3 c = shade(p); fragColor = vec4(max(c, 0.0), 1.0); }`;
    // word timings of this slot, relative to its start, so a plate can act on a given word
    const si = this.slots.findIndex((x) => x.id === id), sl = this.slots[si]!;
    const seg = id === 'basmala' ? this.S[0] : id.startsWith('s') ? this.S[+id.slice(1)] : undefined;
    const ws = new Array(12).fill(99), we = new Array(12).fill(99);
    (seg?.words ?? []).slice(0, 12).forEach((w, k) => { ws[k] = w.start - sl.t0; we[k] = w.end - sl.t0; });
    p = new FSPass(frag, { T: { value: 0 }, A: { value: 0 }, L: { value: 0 }, D: { value: 1 }, WS: { value: ws }, WE: { value: we }, NW: { value: Math.min(seg?.words.length ?? 0, 12) },
      GB0: { value: null }, GB1: { value: null }, SHM: { value: null }, GBON: { value: 0 }, ANIM: { value: null }, H0: { value: null }, NF: { value: 32 }, ssTap: SS_TAP,
      SHOT: { value: 0 }, SHT: { value: 0 }, SHOTON: { value: 0 } });
    (p as FSPass & { glsl?: string }).glsl = pl.glsl;
    this.passes.set(id, p);
    return p;
  }

  draw(i: number, t: number, rt: THREE.WebGLRenderTarget) {
    const s = this.slots[i]!, p = this.pass(s.id);
    const d = s.t1 - s.t0;
    // shot within the plate: index and time since its cut
    const seg = s.id === 'basmala' ? this.S[0] : s.id.startsWith('s') ? this.S[+s.id.slice(1)] : undefined;
    const cuts = this.cutsOf(s, this.plates()[s.id], seg).map(([k, o]) => (seg?.words[k]?.start ?? 1e9) + o).sort((a, b) => a - b);
    let shot = 0, since = s.t0; for (const c of cuts) if (t >= c) { shot++; since = c; }
    p.u.SHOT!.value = shot; p.u.SHT!.value = t - since; p.u.SHOTON!.value = META.id === 'inshiqaq' && seg ? 1 : 0;
    p.u.T!.value = t; p.u.L!.value = t - s.t0; p.u.D!.value = d; p.u.A!.value = clamp((t - s.t0) / d);
    const glsl = (p as FSPass & { glsl?: string }).glsl ?? '';
    const m = glsl.includes('if (SETUP)') ? this.meshPass(s.id, p, glsl) : undefined;
    if (m && this.horse) {
      const r = this.ctx.renderer, cc = new THREE.Color(), ca = r.getClearAlpha(); r.getClearColor(cc);
      r.setRenderTarget(this.rtS); r.setClearColor(new THREE.Color(0, 0, 0), 0); r.clear(); r.render(m.s, this.cam);
      r.setRenderTarget(this.rtG); r.setClearColor(new THREE.Color(0, 0, 0), 0); r.clear(); r.render(m.g, this.cam);
      r.setClearColor(cc, ca);
      p.u.GB0!.value = this.rtG.textures[0]; p.u.GB1!.value = this.rtG.textures[1]; p.u.SHM!.value = this.rtS.texture; p.u.GBON!.value = 1;
      p.u.ANIM!.value = this.horse.anim; p.u.H0!.value = this.horse.h0;
    }
    p.render(this.ctx.renderer, rt);
  }

  blackT: THREE.Texture | null = null;
  black() { if (!this.blackT) { this.blackT = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.blackT.needsUpdate = true; } return this.blackT; }

  render(f: Frame, out: THREE.WebGLRenderTarget) {
    const { renderer, comp } = this.ctx, t = f.t;
    let i = 0; for (let k = 0; k < this.slots.length; k++) if (t >= this.slots[k]!.t0) i = k;
    this.draw(i, t, this.rtA);
    comp.draw(renderer, this.rtA.texture, out, { mode: 'replace' });
    // hard cut: a quick dip to black either side of the boundary, never two plates on screen at once
    let dip = 0;
    if (i > 0) dip = Math.max(dip, 1 - clamp((t - this.slots[i]!.t0) / DIP));
    if (i + 1 < this.slots.length) dip = Math.max(dip, 1 - clamp((this.slots[i + 1]!.t0 - t) / DIP));
    if (dip > 0) comp.draw(renderer, this.black(), out, { opacity: ease.inOutCubic(dip) * 0.92 });
    this.text.clear();
    drawUI(this.text.ctx as unknown as CanvasRenderingContext2D, this.S, t, this.ctx.end);
    comp.draw(renderer, this.text.upload(), out);
    const fadeIn = 1 - clamp(t / 0.6), fadeOut = clamp((t - (this.ctx.end - 0.8)) / 0.8);
    return { hud: 0, bloom: 0.55, bloomThreshold: 0.75, bloomRadius: 0.8, halation: 0.12, ca: 0.25, grain: 0.035, vignette: 0.38, fade: Math.max(fadeIn, fadeOut) };
  }
}

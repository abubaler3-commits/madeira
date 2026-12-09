// The whole reel as one scene: a shader plate per recited segment (repeats get their own plate),
// rendered at a reduced resolution (?q=, default 0.6), crossfaded at segment boundaries, then the
// typography overlay at full resolution on top. Every plate is a pure function of (T, A, L).
import * as THREE from 'three';
import { Scene, type Frame } from '../engine/scene';
import { FSPass, Layer2D, makeRT, W, H } from '../engine/gl';
import { SCALE } from '../engine/scale';
import { clamp, ease } from '../engine/util';
import { segs, drawUI, outroStart, META, type Seg } from './reel-ui';
import { PLATES, PLATE_HEAD, type Plate } from './plates';
import { PI } from './plates-infitar';
import { CINE } from './plates-cine';
import { AD } from './plates-adiyat';

const Q = +(new URLSearchParams(location.search).get('q') ?? '0.6');
const XF = 0.55; // crossfade length (s), centred on the boundary
const LEAD = 0.22; // a plate starts this long before its words

interface Slot { id: string; t0: number; t1: number }

export default class Reel extends Scene {
  S: Seg[] = [];
  slots: Slot[] = [];
  rtA = makeRT(W, H, { pxScale: SCALE * Q, depthBuffer: false });
  rtB = makeRT(W, H, { pxScale: SCALE * Q, depthBuffer: false });
  passes = new Map<string, FSPass>();
  text = new Layer2D();

  override async init() {
    this.S = await segs(this.ctx.lyrics);
    const S = this.S, end = this.ctx.end, out = outroStart();
    const b: { id: string; t: number }[] = [{ id: 'intro', t: 0 }, { id: 'basmala', t: S[0]!.T - 0.45 }];
    for (let k = 1; k < S.length; k++) b.push({ id: `s${k}`, t: S[k]!.T - LEAD });
    b.push({ id: 'outro', t: out + 0.05 });
    this.slots = b.map((x, i) => ({ id: x.id, t0: x.t, t1: i + 1 < b.length ? b[i + 1]!.t : end }));
  }

  pass(id: string): FSPass {
    let p = this.passes.get(id);
    if (p) return p;
    const set: Record<string, Plate> = META.id === 'adiyat' ? AD : META.id === 'infitar' ? { ...PI, ...CINE } : PLATES;
    const pl: Plate = set[id] ?? PLATES.todo!;
    const frag = `${PLATE_HEAD}\n${pl.glsl}\nvoid main(){ vec2 p = vUv * vec2(${W}.0, ${H}.0) - vec2(${W / 2}.0, ${H / 2}.0); vec3 c = shade(p); fragColor = vec4(max(c, 0.0), 1.0); }`;
    // word timings of this slot, relative to its start, so a plate can act on a given word
    const si = this.slots.findIndex((x) => x.id === id), sl = this.slots[si]!;
    const seg = id === 'basmala' ? this.S[0] : id.startsWith('s') ? this.S[+id.slice(1)] : undefined;
    const ws = new Array(12).fill(99), we = new Array(12).fill(99);
    (seg?.words ?? []).slice(0, 12).forEach((w, k) => { ws[k] = w.start - sl.t0; we[k] = w.end - sl.t0; });
    p = new FSPass(frag, { T: { value: 0 }, A: { value: 0 }, L: { value: 0 }, D: { value: 1 }, WS: { value: ws }, WE: { value: we }, NW: { value: Math.min(seg?.words.length ?? 0, 12) } });
    this.passes.set(id, p);
    return p;
  }

  draw(i: number, t: number, rt: THREE.WebGLRenderTarget) {
    const s = this.slots[i]!, p = this.pass(s.id);
    const d = s.t1 - s.t0;
    p.u.T!.value = t; p.u.L!.value = t - s.t0; p.u.D!.value = d; p.u.A!.value = clamp((t - s.t0) / d);
    p.render(this.ctx.renderer, rt);
  }

  render(f: Frame, out: THREE.WebGLRenderTarget) {
    const { renderer, comp } = this.ctx, t = f.t;
    let i = 0; for (let k = 0; k < this.slots.length; k++) if (t >= this.slots[k]!.t0) i = k;
    this.draw(i, t, this.rtA);
    comp.draw(renderer, this.rtA.texture, out, { mode: 'replace' });
    // crossfade from the previous plate during the first XF seconds (previous plate keeps moving)
    const s = this.slots[i]!;
    if (i > 0 && t < s.t0 + XF) {
      this.draw(i - 1, t, this.rtB);
      comp.draw(renderer, this.rtB.texture, out, { opacity: 1 - ease.inOutCubic(clamp((t - s.t0) / XF)) });
    }
    this.text.clear();
    drawUI(this.text.ctx as unknown as CanvasRenderingContext2D, this.S, t, this.ctx.end);
    comp.draw(renderer, this.text.upload(), out);
    const fadeIn = 1 - clamp(t / 0.6), fadeOut = clamp((t - (this.ctx.end - 0.8)) / 0.8);
    return { hud: 0, bloom: 0.55, bloomThreshold: 0.75, bloomRadius: 0.8, halation: 0.12, ca: 0.25, grain: 0.035, vignette: 0.38, fade: Math.max(fadeIn, fadeOut) };
  }
}

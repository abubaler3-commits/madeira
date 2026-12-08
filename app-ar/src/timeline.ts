// The Arabic edit: one concept per movement of the surah, crossfading into each other.
//   atoms (intro + basmala) → gravure (1–6) → atoms (7–14) → orrery (15–18 + repeats) → paper (19–28 + repeats) → atoms (29 + outro)
import type { TimelineEntry } from './engine/engine';
import type { SceneClass } from './engine/scene';
import type { Lyrics } from './engine/lyrics';
import type { AudioData } from './engine/audio';

const modules = import.meta.glob<{ default: SceneClass }>('./scenes/*.ts');
const scene = (name: string) => () => {
  const m = modules[`./scenes/${name}.ts`];
  return m ? m() : Promise.reject(new Error(`scene module not found: scenes/${name}.ts`));
};

export function makeTimeline(ly: Lyrics, au: AudioData): TimelineEntry[] {
  const L = ly.lines;
  const at = (i: number) => L[i]!.start; // start of recited segment i (0 = basmala)
  const X = 0.45; // crossfade overlap
  const b = [0, at(1) - 0.4, at(7) - 0.4, at(15) - 0.4, at(21) - 0.4, at(33) - 0.4, au.duration];
  const E = (id: string, file: string, i: number, params: Record<string, any> = {}): TimelineEntry =>
    ({ id, load: scene(file), start: b[i]!, end: Math.min(au.duration, b[i + 1]! + (i < 5 ? X : 0)), params });
  return [
    E('intro', 'atoms', 0, { part: 'intro' }),
    E('gravure', 'gravure', 1),
    E('atoms', 'atoms', 2, { part: 'mid' }),
    E('orrery', 'orrery', 3),
    E('paper', 'paper', 4),
    E('final', 'atoms', 5, { part: 'final' }),
  ];
}

// The reel is one continuous scene: src/scenes/reel.ts switches plates per recited segment itself
// (crossfades, one new plate per segment, repeats included).
import type { TimelineEntry } from './engine/engine';
import type { Lyrics } from './engine/lyrics';
import type { AudioData } from './engine/audio';

export function makeTimeline(_ly: Lyrics, au: AudioData): TimelineEntry[] {
  return [{ id: 'reel', load: () => import('./scenes/reel'), start: 0, end: au.duration, params: {} }];
}

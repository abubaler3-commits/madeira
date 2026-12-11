// The typography layer alone (header, verse, tafsir, brand), drawn on a transparent canvas, for laying over
// frames rendered elsewhere (the Blender film, concept 5). Open ui.html?concept=5 and call __ui(t) -> PNG data URL.
import { AudioData } from './engine/audio';
import { Lyrics } from './engine/lyrics';
import { loadFonts } from './engine/type';
import { Layer2D } from './engine/gl';
import { segs, drawUI } from './scenes/reel-ui';

declare global { interface Window { __ui: (t: number) => string; __uiReady: boolean; __uiEnd: number } }

(async () => {
  const [au, ly] = await Promise.all([AudioData.load(), Lyrics.load(), loadFonts()]) as [AudioData, Lyrics, void];
  const S = await segs(ly);
  const L = new Layer2D();
  window.__uiEnd = au.duration;
  window.__ui = (t: number) => {
    L.clear();
    drawUI(L.ctx as unknown as CanvasRenderingContext2D, S, t, au.duration);
    return L.canvas.toDataURL('image/png');
  };
  window.__uiReady = true;
})();

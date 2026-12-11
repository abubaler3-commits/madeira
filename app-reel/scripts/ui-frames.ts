// Dump the typography layer as transparent PNGs, one per frame, for compositing over the Blender film.
//   bun scripts/ui-frames.ts --fps 30 [--t 12.5,20] [--scale 0.5] --out ../out/ui5
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'fs';
const arg = (k: string, d = '') => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1]! : d; };
const FPS = +arg('fps', '30'), OUT = arg('out', '../out/ui5'), SC = +arg('scale', '1'), ONLY = arg('t');
mkdirSync(OUT, { recursive: true });
const port = 5191;
const vite = Bun.spawn(['bunx', 'vite', '--port', String(port), '--strictPort'], { cwd: import.meta.dir + '/..', stdout: 'ignore', stderr: 'ignore', env: { ...process.env, PDOOM_NO_HMR: '1' } });
for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://localhost:${port}/ui.html`)).ok) break; } catch {} await Bun.sleep(200); }
const br = await chromium.launch();
const pg = await br.newPage();
pg.on('pageerror', (e) => console.error('page:', e.message));
await pg.goto(`http://localhost:${port}/ui.html?concept=5&lang=ar${SC !== 1 ? `&scale=${SC}` : ''}`);
await pg.waitForFunction(() => (window as any).__uiReady === true, null, { timeout: 60000 });
const end: number = await pg.evaluate(() => (window as any).__uiEnd);
const ts = ONLY ? ONLY.split(',').map(Number) : Array.from({ length: Math.ceil(end * FPS) }, (_, i) => i / FPS);
for (const [k, t] of ts.entries()) {
  const url: string = await pg.evaluate((t) => (window as any).__ui(t), t);
  const name = ONLY ? `u_${t.toFixed(2).padStart(6, '0')}.png` : `u_${String(k).padStart(5, '0')}.png`;
  writeFileSync(`${OUT}/${name}`, Buffer.from(url.split(',')[1]!, 'base64'));
  if (k % 100 === 0) console.log(k, '/', ts.length);
}
await br.close(); vite.kill(); process.exit(0);

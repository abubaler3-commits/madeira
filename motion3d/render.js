// node render.js OUTDIR scene:dur[,scene:dur] [fps] [stillsOnly t1;t2]  -> OUTDIR/<scene>/%05d.png
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const ROOT = path.join(__dirname, '..'), THREE = path.join(ROOT, 'app-reel/node_modules/three');
const types = { '.js': 'text/javascript', '.html': 'text/html' };
(async () => {
  const out = process.argv[2], jobs = process.argv[3].split(','), fps = +(process.argv[4] || 30), only = process.argv[5];
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 540, height: 960 } });
  p.on('console', m => { if (m.type() === 'error') console.log('PAGE', m.text()); }); p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.route('http://m/**', r => { const u = new URL(r.request().url()).pathname; let f;
    if (u === '/' ) f = path.join(__dirname, 'index.html'); else if (u.startsWith('/m3d/')) f = path.join(__dirname, u.slice(5)); else if (u.startsWith('/three/')) f = path.join(THREE, u.slice(7));
    if (!f || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ body: fs.readFileSync(f), contentType: types[path.extname(f)] || 'application/octet-stream' }); });
  await p.goto('http://m/'); await p.waitForFunction('window.ready === true', null, { timeout: 60000 });
  for (const j of jobs) {
    const [name, dur] = j.split(':'); const dir = path.join(out, name); fs.mkdirSync(dir, { recursive: true });
    const ts = only ? only.split(';').map(Number) : [...Array(Math.round(+dur * fps)).keys()].map(i => i / fps);
    const t0 = Date.now();
    for (let i = 0; i < ts.length; i++) {
      const d = await p.evaluate(([n, t]) => window.renderAt(n, t), [name, ts[i]]);
      fs.writeFileSync(path.join(dir, (only ? 't' + ts[i].toFixed(2) : String(i).padStart(5, '0')) + '.png'), Buffer.from(d.split(',')[1], 'base64'));
    }
    console.log('ok', name, ts.length, ((Date.now() - t0) / ts.length / 1000).toFixed(2) + 's/frame');
  }
  await b.close();
})();

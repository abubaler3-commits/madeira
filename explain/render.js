// node render.js OUTDIR FROM TO [fps] [every nth frame] | node render.js OUTDIR --t 7.2,15.1
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const ROOT = path.join(__dirname, '..'), THREE = path.join(ROOT, 'app-reel/node_modules/three');
const types = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.woff2': 'font/woff2' };
(async () => {
  const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
  let ts, named = false;
  if (process.argv[3] === '--t') { ts = process.argv[4].split(',').map(Number); named = true; }
  else { const a = +process.argv[3], b = +process.argv[4], fps = +(process.argv[5] || 30), step = +(process.argv[6] || 1); ts = []; for (let n = Math.round(a * fps); n < Math.round(b * fps); n++) if (n % step === 0) ts.push([n, n / fps]); }
  const br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await br.newPage({ viewport: { width: 540, height: 960 } });
  p.on('pageerror', e => console.log('PAGEERR', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('PAGE', m.text()); });
  await p.route('http://m/**', r => { const u = decodeURIComponent(new URL(r.request().url()).pathname); let f;
    if (u === '/') f = path.join(__dirname, 'index.html'); else if (u.startsWith('/x/')) f = path.join(__dirname, u.slice(3));
    else if (u.startsWith('/three/')) f = path.join(THREE, u.slice(7)); else if (u.startsWith('/data/')) f = path.join(ROOT, u.slice(1)); else if (u.startsWith('/fonts/')) f = path.join(ROOT, 'app-reel/public', u.slice(1));
    if (!f || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ body: fs.readFileSync(f), contentType: types[path.extname(f)] || 'application/octet-stream' }); });
  await p.goto('http://m/'); await p.waitForFunction('window.ready === true', null, { timeout: 120000 });
  const t0 = Date.now(); let done = 0;
  for (const x of ts) {
    const [n, t] = named ? [null, x] : x; const f = path.join(out, named ? `t${t.toFixed(2)}.png` : String(n).padStart(5, '0') + '.png');
    if (!named && fs.existsSync(f)) continue;
    const d = await p.evaluate(t => window.renderAt(t), t); fs.writeFileSync(f, Buffer.from(d.split(',')[1], 'base64')); done++;
  }
  console.log('ok', done, ((Date.now() - t0) / Math.max(done, 1) / 1000).toFixed(2) + 's/frame');
  await br.close();
})();

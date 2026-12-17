// node render.js OUTDIR scene:u,scene:u ...  -> PNG stills (1080x1920) via headless Chromium
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const out = process.argv[2]; const jobs = process.argv[3].split(','); fs.mkdirSync(out, { recursive: true });
  const mini = fs.readFileSync(path.join(__dirname, 'mini.js'), 'utf8'), sc = fs.readFileSync(path.join(__dirname, 'scenes.js'), 'utf8');
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent(`<canvas id=c width=1080 height=1920></canvas><script>window.MINI=(function(){var module={exports:{}};${mini};return module.exports;})();</script><script>(function(){${sc}})();</script>`);
  for (const j of jobs) {
    const [name, u] = j.split(':');
    const data = await p.evaluate(([n, u]) => { const c = document.getElementById('c'), g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 1080, 1920); SCENES[n](g, 0, +u); return c.toDataURL('image/png'); }, [name, u || '1']);
    fs.writeFileSync(path.join(out, `${name}.png`), Buffer.from(data.split(',')[1], 'base64')); console.log('ok', name);
  }
  await b.close();
})();

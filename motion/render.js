// node render.js OUTDIR scene:dur[,scene:dur] [fps]  -> OUTDIR/<scene>/%05d.png
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const out = process.argv[2], jobs = process.argv[3].split(','), fps = +(process.argv[4] || 30);
  const src = fs.readFileSync(path.join(__dirname, 'mg.js'), 'utf8');
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent(`<canvas id=c width=1080 height=1920></canvas><script>(function(){var module;${src}})();</script>`);
  for (const j of jobs) {
    const [name, dur] = j.split(':'); const dir = path.join(out, name); fs.mkdirSync(dir, { recursive: true });
    const n = Math.round(+dur * fps);
    for (let i = 0; i < n; i++) {
      const d = await p.evaluate(([nm, t]) => { const c = document.getElementById('c'), g = c.getContext('2d'); g.setTransform(1,0,0,1,0,0); g.globalAlpha = 1; MG.SCENES[nm](g, t); return c.toDataURL('image/png'); }, [name, i / fps]);
      fs.writeFileSync(path.join(dir, String(i).padStart(5, '0') + '.png'), Buffer.from(d.split(',')[1], 'base64'));
    }
    console.log('ok', name, n);
  }
  await b.close();
})();

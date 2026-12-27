// What only shows from picture to picture: eight in a row, each a 60th of a second after the last, cut out and enlarged. Ghosts, crawling edges and streaks are looked for here, not in a still.
//   npx vite build && node bench/overtime.mjs OUT.png [--what walk|stand|jump|swing] [--q "scene=arena&seed=3"] [--dist dist] [--tier high] [--w 1920 --h 1080] [--at 0.5,0.5] [--cut 200x150] [--lead 20] [--n 8] [--dt 1] [--zoom 3] [--blur 0] [--scale 0.6] [--truth] [--js code]
// walk: she walks to the right among the dead. stand: nothing of hers moves. jump: after the third picture she is somewhere else. swing: a blow every time. --at: the middle of what is cut out, as shares of the picture. --dt: steps between two pictures. Needs ImageMagick. WebGL 2.
import { launch, open, serve } from './browser.mjs';
import path from 'node:path'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const out = path.resolve(a[0]), what = opt('what', 'walk'), w = +opt('w', 1920), h = +opt('h', 1080), n = +opt('n', 8), [cw, ch] = opt('cut', '200x150').split('x').map(Number), spots = opt('at', '0.5,0.5').split(';').map((s) => s.split(',').map(Number));
fs.mkdirSync(path.dirname(out), { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(true);
try {
  const { page, log } = await open(browser, `${site.url}?still&webgl&turns=2&tier=${opt('tier', 'high')}${opt('scale') ? `&scale=${opt('scale')}` : ''}&${opt('q', 'scene=arena&seed=3')}`, w, h);
  await page.evaluate(async ([what, lead, blur, before]) => {
    const cm = window.__cm, g = cm.g, T = cm.T, e = g.player; g.ps.godMode = true; if (cm.pipeline.streaks !== undefined) cm.pipeline.streaks = blur;
    for (let i = 0; i < before * 60; i++) await cm.tick(false, false);
    window.go = async (steps, i) => {
      for (let k = 0; k < steps; k++) {
        g.input.held = what === 'walk' ? 1 : what === 'swing' ? 1 | 256 : 0; g.input.aimX = T.x[e] + 4; g.input.aimZ = T.z[e] - (what === 'swing' ? 0 : 4);
        if (what === 'jump' && i === 3) { T.x[e] = T.px[e] = T.x[e] + 7; T.z[e] = T.pz[e] = T.z[e] - 7; cm.rig.snap(T.x[e], T.z[e]); }
        await cm.tick(false, k === steps - 1);
      }
    };
    for (let i = 0; i < lead; i++) await window.go(1, -1);
  }, [what, +opt('lead', 20), opt('blur') !== '0', +opt('before', 2)]);
  if (opt('js')) await page.evaluate((code) => { const cm = window.__cm; (0, eval)(`((cm) => { ${code} })`)(cm); }, opt('js')); // looked at from the next picture on
  const files = [];
  for (let i = 0; i < n; i++) {
    await page.evaluate(([dt, i]) => window.go(dt, i), [+opt('dt', 1), i]);
    const f = `${out}.${i}.png`; await page.screenshot({ path: f, timeout: 120000, style: '#loading,#ui{display:none!important}' }); files.push(f);
  }
  // And the last of them once more, gathered while it stands still: what it ought to look like.
  if (a.includes('--truth')) { await page.evaluate(() => window.__cm.advance(0, 16)); const f = `${out}.${n}.png`; await page.screenshot({ path: f, timeout: 120000, style: '#loading,#ui{display:none!important}' }); files.push(f); }
  spots.forEach(([x, y], k) => {
    const cuts = files.map((f, i) => { const c = `${out}.${i}.cut.png`; execFileSync('convert', [f, '-crop', `${cw}x${ch}+${Math.round(w * x - cw / 2)}+${Math.round(h * y - ch / 2)}`, '+repage', '-filter', 'point', '-resize', `${+opt('zoom', 3) * 100}%`, c]); return c; });
    execFileSync('montage', [...cuts, '-tile', opt('tile', '4x'), '-geometry', '+3+3', '-background', '#222', spots.length > 1 ? out.replace(/\.png$/, `-${k}.png`) : out]); cuts.forEach((c) => fs.unlinkSync(c));
  });
  fs.renameSync(files[files.length - 1], out.replace(/\.png$/, '-whole.png')); files.slice(0, -1).forEach((f) => fs.unlinkSync(f));
  if (log.length) console.log([...new Set(log)].filter((l) => !/preload/.test(l)).slice(0, 8).join('\n'));
} finally { await browser.close(); site.close(); }

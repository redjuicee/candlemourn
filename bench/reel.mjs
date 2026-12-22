// A row of pictures of one thing happening, all from one loading of the game: for looking at effects.
//   npx vite build && node bench/reel.mjs out.png --q "area=weir&seed=3" --js setup.js --at 0.1,0.3,0.6 [--w 720 --h 405] [--cols 3] [--tier high] [--webgl] [--dist dist] [--each file-prefix]
// setup.js is the body of an async function with `cm` (window.__cm), `C` (components), `go(x, z)`, `wait(s)`, `near(dx, dz)`; what it returns is printed.
// `reel.every = (cm, g, C) => ...` runs before each step. Seconds in --at count from its end. Needs ImageMagick's montage for more than one picture.
import { launch, open, serve } from './browser.mjs';
import path from 'node:path'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, has = (k) => a.includes(`--${k}`);
const out = path.resolve(a[0]), ats = opt('at', '0.1').split(',').map(Number), js = opt('js') ? fs.readFileSync(opt('js'), 'utf8') : '', dir = path.dirname(out);
fs.mkdirSync(dir, { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(has('webgl')), t0 = Date.now();
try {
  const { page, log } = await open(browser, `${site.url}?still&tier=${opt('tier', 'high')}${has('webgl') ? '&webgl' : ''}&${opt('q', '')}`, +opt('w', 720), +opt('h', 405));
  const said = await page.evaluate(async (code) => {
    const cm = window.__cm, g = cm.g, C = window.candlemourn.components, T = C.Transform, me = g.player;
    const reel = (window.reel = { every: null, async run(s) { const n = Math.max(0, Math.round(s * 60)); for (let i = 0; i < n; i++) { reel.every?.(cm, g, C); await cm.tick(false, false); } } });
    const go = (x, z) => { T.x[me] = T.px[me] = x; T.z[me] = T.pz[me] = z; g.input.held = g.input.pressed = 0; cm.rig.snap(x, z); }, wait = (s) => reel.run(s), near = (dx, dz) => ({ x: T.x[me] + dx, z: T.z[me] + dz });
    const F = Object.getPrototypeOf(async () => {}).constructor;
    return await new F('cm', 'g', 'C', 'T', 'me', 'go', 'wait', 'near', 'reel', code)(cm, g, C, T, me, go, wait, near, reel);
  }, js);
  if (said !== undefined) console.log(JSON.stringify(said));
  let now = 0; const pics = [];
  for (const at of ats) {
    const s = await page.evaluate(async (s) => { const cm = window.__cm, r = cm.view.renderer.info; await window.reel.run(s - 1 / 60); window.reel.every?.(cm, cm.g, window.candlemourn.components); r.autoReset = false; r.reset(); await cm.tick(false, true); const n = [r.render.drawCalls, r.render.triangles]; r.autoReset = true; await cm.advance(0); return n; }, at - now); now = at;
    const f = opt('each') ? `${opt('each')}${at.toFixed(2)}.png` : ats.length > 1 ? `${out}.${pics.length}.png` : out;
    await page.screenshot({ path: f, timeout: 120000, style: '#loading,#ui{display:none!important}' });
    pics.push('-label', `${at.toFixed(2)} s   ${s[0]} draws, ${(s[1] / 1e6).toFixed(2)}M`, f);
  }
  if (ats.length > 1) execFileSync('montage', [...pics, '-tile', `${opt('cols', 3)}x`, '-geometry', '+2+2', '-background', '#222', '-fill', '#ddd', '-pointsize', '13', out]);
  if (ats.length > 1 && !opt('each')) for (let i = 2; i < pics.length; i += 3) fs.rmSync(pics[i]);
  else console.log(pics[1]);
  console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s`); if (log.length) console.log([...new Set(log)].slice(0, 8).join('\n'));
} finally { await browser.close(); site.close(); }

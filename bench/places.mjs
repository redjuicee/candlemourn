// The five places at high and full size in the heavy fight, one page each, with what the frame costs:
//   npx vite build && node bench/places.mjs /tmp/out [--on abbey,weir,field,school,snow] [--w 1920 --h 1080] [--tier high] [--t 6] [--q "seed=1&crowd=40"] [--js "code run in the page before the picture"] [--calm: nobody but her, where one comes in]
// The page is opened small, so that all that is drawn while loading costs little without a graphics card, and grows before the picture.
import { launch, open, serve } from './browser.mjs';
import fs from 'node:fs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0];
fs.mkdirSync(out, { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(a.includes('--webgl')), rows = {};
try {
  for (const at of opt('on', 'abbey,weir,field,school,snow').split(',')) {
    const t0 = Date.now(), { page, log } = await open(browser, `${site.url}?still${a.includes('--calm') ? '' : '&bench'}&ui&tier=${opt('tier', 'high')}${a.includes('--webgl') ? '&webgl' : ''}&area=${at}&${opt('q', 'seed=1')}`, 480, 270);
    await page.evaluate((s) => window.__cm.advance(s), +opt('t', 6));
    await page.setViewportSize({ width: +opt('w', 1920), height: +opt('h', 1080) }); await page.waitForTimeout(300);
    await page.evaluate(async (code) => { const cm = window.__cm; cm.resize(); if (code) await (0, eval)(`(async () => { const cm = window.__cm; ${code} })()`); await cm.advance(0.1); }, opt('js', ''));
    await page.waitForTimeout(600); await page.screenshot({ path: `${out}/${at}.png`, timeout: 120000, style: '#loading{display:none!important}' });
    rows[at] = await page.evaluate(async () => { const { view, pipeline } = window.__cm, { info } = view.renderer; await new Promise((ok) => requestAnimationFrame(ok)); info.reset(); pipeline.render(view.scene, view.fxScene, view.camera); return { draws: info.render.drawCalls, tris: info.render.triangles, MB: Math.round(info.memory.total / 1048576), seen: window.__cm.inPicture() }; });
    console.log(at, `${((Date.now() - t0) / 1000).toFixed(0)} s`, JSON.stringify(rows[at])); if (log.length) console.log([...new Set(log)].slice(0, 6).join('\n'));
    await page.close();
  }
} finally { await browser.close(); site.close(); }

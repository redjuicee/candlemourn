// Pictures of the built game in a known state. Build first: npx vite build
//   node bench/shot.mjs out.png [--w 960] [--h 540] [--t 2] [--tier high] [--webgl] [--q "scene=arena&seed=3"] [--js "code run in the page before the last frame"] [--dist dist] [--ui]
import { launch, open, serve } from './browser.mjs';
import path from 'node:path'; import fs from 'node:fs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, has = (k) => a.includes(`--${k}`);
const out = a[0] && !a[0].startsWith('--') ? a[0] : 'bench/out/shot.png', w = +opt('w', 960), h = +opt('h', 540);
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(has('webgl'));
try {
  const q = `still&tier=${opt('tier', 'high')}${has('webgl') ? '&webgl' : ''}${opt('q') ? `&${opt('q')}` : ''}`, t0 = Date.now();
  const { page, log } = await open(browser, `${site.url}?${q}`, w, h);
  await page.evaluate((s) => window.__cm.advance(s), +opt('t', 2));
  if (opt('js')) { const r = await page.evaluate(async (code) => { const r = await (0, eval)(`(async () => { const cm = window.__cm; ${code} })()`); await window.__cm.advance(0); return r; }, opt('js')); if (r !== undefined && r !== null) console.log(JSON.stringify(r)); }
  await page.screenshot({ path: out, timeout: 120000, ...(has('ui') ? {} : { style: '#loading{display:none!important}' }) });
  const s = await page.evaluate(() => ({ ...window.__cm.info, tier: window.__cm.tier, calls: window.__cm.view.renderer.info.render.drawCalls, tris: window.__cm.view.renderer.info.render.triangles, mb: Math.round(window.__cm.view.renderer.info.memory.total / 1048576) }));
  console.log(out, `${((Date.now() - t0) / 1000).toFixed(0)} s`, JSON.stringify(s));
  if (log.length) console.log([...new Set(log)].slice(0, 12).join('\n'));
} finally { await browser.close(); site.close(); }

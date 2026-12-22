// A strip of pictures from one run, for looking at motion: hits, deaths, the ending.
//   node bench/strip.mjs /tmp/out/name --n 12 --every 0.03 [--t 2] [--q "scene=arena"] [--clip x,y,w,h] [--w 960 --h 540] [--js "set the scene"] [--each "before every picture"] [--ui]
import { launch, open, serve } from './browser.mjs';
import path from 'node:path'; import fs from 'node:fs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, has = (k) => a.includes(`--${k}`);
const out = a[0]; fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(has('webgl'));
try {
  const { page, log } = await open(browser, `${site.url}?still&tier=${opt('tier', 'high')}${has('webgl') ? '&webgl' : ''}&${opt('q', 'scene=arena')}`, +opt('w', 960), +opt('h', 540));
  await page.evaluate((s) => window.__cm.advance(s), +opt('t', 1));
  // `await play(s)` in the code runs s seconds without drawing.
  const run = (code) => page.evaluate(async (c) => { const cm = window.__cm, g = cm.g, C = window.candlemourn.components, T = C.Transform; const play = async (s) => { for (let i = 0; i < s * 60; i++) await cm.tick(false, false); }; return await (0, eval)(`(async (cm, g, C, T, play) => { ${c} })`)(cm, g, C, T, play); }, code);
  if (opt('js')) console.log(JSON.stringify(await run(opt('js')))); // the code sees cm, g, C (components) and T (Transform)
  const [x, y, w, h] = opt('clip', '').split(',').map(Number), clip = w ? { x, y, width: w, height: h } : undefined;
  for (let i = 0; i < +opt('n', 8); i++) {
    if (opt('each')) await run(opt('each'));
    await page.evaluate((s) => window.__cm.advance(s), +opt('every', 0.03));
    await page.screenshot({ path: `${out}-${String(i).padStart(2, '0')}.png`, timeout: 120000, clip, ...(has('ui') ? {} : { style: '#loading,#ui{display:none!important}' }) });
  }
  if (log.length) console.log([...new Set(log)].slice(0, 12).join('\n'));
} finally { await browser.close(); site.close(); }

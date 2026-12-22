// Many pictures from one page, for looking at what docs/NIGHTS.md adds without loading the game for each.
//   node bench/look.mjs cases.mjs /tmp/out/prefix [--q "scene=arena&crowd=0"] [--dist dist] [--w 960 --h 540]
// cases.mjs exports default [[name, "code run in the page (cm, g, C, T, K, X, run)", [seconds to go on, clip x, y, w, h]?], ...]; K: Kind by id, X: Trait by id, run(s): plays without drawing.
import { launch, open, serve } from './browser.mjs';
import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { Kind, Trait } from '../src/game/data/nights.ts';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const { default: cases } = await import(pathToFileURL(path.resolve(a[0])).href), site = await serve(opt('dist', 'dist')), browser = await launch(false);
try {
  const { page, log } = await open(browser, `${site.url}?still&tier=high&${opt('q', 'scene=arena&crowd=0')}`, +opt('w', 960), +opt('h', 540));
  for (const [name, code, [s, x, y, w, h] = [0]] of cases) {
    const r = await page.evaluate(async ([c, s, K, X]) => { const cm = window.__cm, g = cm.g, C = window.candlemourn.components, run = async (t) => { for (let i = 0; i < t * 60; i++) await cm.tick(false, false); }; const r = await (0, eval)(`(async (cm, g, C, T, K, X, run) => { ${c} })`)(cm, g, C, C.Transform, K, X, run); await cm.advance(s); const R = cm.view.renderer.info; R.reset(); cm.view.pipeline.render(cm.view.scene, cm.view.fxScene, cm.view.camera); const i = R.render; return `${i.drawCalls} calls, ${(i.triangles / 1e6).toFixed(2)} M triangles ${r === undefined ? '' : JSON.stringify(r)}`; }, [code, s, Kind, Trait]);
    await page.screenshot({ path: `${a[1]}-${name}.png`, timeout: 120000, clip: w ? { x, y, width: w, height: h } : undefined, style: '#loading,#ui{display:none!important}' });
    console.log(name, r);
  }
  if (log.length) console.log([...new Set(log)].slice(0, 12).join('\n'));
} finally { await browser.close(); site.close(); }

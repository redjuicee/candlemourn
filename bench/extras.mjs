// Pictures of the rooms that are only there on some nights (data/extras.ts), before and while something is done in them: node bench/extras.mjs /tmp/out [--on 0,1,2,3,4] [--kinds 0,1] [--tier high] [--after]   (npx vite build first)
import fs from 'node:fs'; import { launch, open, serve } from './browser.mjs'; import { generate } from '../src/world/gen.ts'; import { EVERY, ROOMY } from '../src/game/data/extras.ts';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0] ?? '/tmp/extras', PLACES = ['abbey', 'weir', 'field', 'school', 'snow'];
/** By room: seconds after it was done. */
const AFTER = [[0.3], [0.45, 1.2], [0.7], [0.55], [1.4], [0.7], [0.1], [1.2], [0.6], [0.7]], kinds = opt('kinds', '0,1,2,3,4,5,6,7,8,9').split(',').map(Number);
fs.mkdirSync(out, { recursive: true });
const seedOf = (p) => { let seed = 1; while ((generate(EVERY + ROOMY + seed, p).extras?.length ?? 0) < 2) seed++; return seed; }, site = await serve(opt('dist', 'dist')), browser = await launch(false), t0 = Date.now();
try {
  for (const p of opt('on', '0,1,2,3,4').split(',').map(Number)) {
    const seed = seedOf(p);
    const { page, log } = await open(browser, `${site.url}?still&ui&rooms&tier=${opt('tier', 'high')}&seed=${seed}&area=${PLACES[p]}`, 1280, 720);
    for (let i = 0; i < 2; i++) {
      const kind = await page.evaluate((i) => window.__cm.g.dungeon.extras[i].kind, i); if (!kinds.includes(kind)) continue;
      await page.evaluate(async (i) => {
        const cm = window.__cm, { g, T, H } = cm, e = g.dungeon.extras[i], q = g.player, ux = e.t, uz = 1 - e.t; g.home.inside = false; g.ps.godMode = true;
        window.put = (x, z) => { T.x[q] = T.px[q] = e.x + (1 - e.t) * x + ux * z; T.z[q] = T.pz[q] = e.z + e.t * x + uz * z; };
        window.put(0, 6); for (let k = 0; k < 50; k++) { cm.stepOnly(); if (k % 20 === 0) await new Promise((f) => setTimeout(f, 0)); }
        window.put(0.4, 3.2); for (let k = 0; k < 8; k++) { cm.stepOnly(); window.put(0.4, 3.2); } await cm.advance(0.7);
      }, i);
      if (!a.includes('--after')) { await page.waitForTimeout(700); await page.evaluate(() => window.__cm.advance(0.1)); await page.screenshot({ path: `${out}/${kind}_0.png` }); }
      await page.evaluate(async (i) => { const cm = window.__cm, e = cm.g.dungeon.extras[i], q = cm.g.player; cm.g.ps.flame = cm.g.ps.flameMax; cm.T.x[q] = cm.T.px[q] = e.at.x; cm.T.z[q] = cm.T.pz[q] = e.at.z; cm.stepOnly(); cm.g.commands.doExtra(); cm.stepOnly();
        if (e.kind === 6) for (const m of [[-2.3, 1.7], [0.9, 1.9], [2.4, -0.3], [-2.1, -1.5], [0.2, -1]]) { window.put(...m); for (let k = 0; k < 10; k++) cm.stepOnly(); } }, i);
      let at = 0; for (const [n, to] of AFTER[kind].entries()) { await page.evaluate((s) => window.__cm.advance(s), to - at); at = to; await page.waitForTimeout(500); await page.screenshot({ path: `${out}/${kind}_${n + 1}.png` }); }
      console.log(PLACES[p], 'seed', seed, 'room', kind, ((Date.now() - t0) / 1000).toFixed(0), 's', await page.evaluate(() => { const i = window.__cm.view.renderer.info.render; return `draws ${i.drawCalls} tris ${i.triangles}`; }));
    }
    const said = [...new Set(log)].filter((l) => !l.includes('preload')); if (said.length) console.log(said.slice(0, 6).join('\n')); await page.close();
  }
} finally { await browser.close(); site.close(); }

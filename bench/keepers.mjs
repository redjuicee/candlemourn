// Pictures of what the five who keep a light do for somebody who comes often (data/more.ts): one page for each place, both of theirs.
//   npx vite build && node bench/keepers.mjs /tmp/out [--on 0,1,2,3,4] [--seed 3] [--tier high] [--w 1100 --h 620] [--dist dist] [--kinds 2,3]   (three of each: begun, in the middle, landing)
import fs from 'node:fs'; import { launch, open, serve } from './browser.mjs'; import { habits } from './habits.page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0], PLACES = ['abbey', 'weir', 'field', 'school', 'snow'];
/** By place: which, and how long after it has begun. */
const SHOTS = [[[0, [0.9, 2.6, 4.4]], [1, [0.9, 2.6, 4.6]]], [[2, [0.9, 1.75, 3.1]], [3, [0.9, 2.15, 3.1]]], [[4, [0.9, 2.4, 5]], [5, [0.9, 1.9, 3]]], [[6, [0.9, 2.4, 5.4]], [7, [0.9, 2.2, 4.9]]], [[8, [0.9, 2, 4.4]], [9, [0.9, 1.6, 2.6]]]];
const KINDS = opt('kinds', '0,1,2,3,4,5,6,7,8,9').split(',').map(Number);
fs.mkdirSync(out, { recursive: true });
const t0 = Date.now(), sec = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`;
const site = await serve(opt('dist', 'dist')), browser = await launch(false);
try {
  for (const p of opt('on', '0,1,2,3,4').split(',').map(Number)) {
    const { page, log } = await open(browser, `${site.url}?still&ui&tier=${opt('tier', 'high')}&seed=${opt('seed', '3')}&area=${PLACES[p]}`, +opt('w', 1100), +opt('h', 620));
    console.log(PLACES[p], 'stands', sec());
    await page.evaluate((p) => {
      const cm = window.__cm, { g, T } = cm; g.ps.godMode = true; g.home.register.counts[`candles.${['abbey', 'weir', 'field', 'school', 'snow'][p]}`] = 2; g.run.heavy = 3;
      window.put = (x, z) => { const q = g.player; T.x[q] = T.px[q] = x; T.z[q] = T.pz[q] = z; };
      window.who = () => g.world.deref(g.level.boss);
      const l = g.dungeon.arenaLamps; window.mid = l.length ? { x: l.reduce((s, v) => s + v.x, 0) / l.length, z: l.reduce((s, v) => s + v.z, 0) / l.length } : g.dungeon.boss; window.put(window.mid.x + 2, window.mid.z + 3);
    }, p);
    for (const [kind, times] of SHOTS[p]) {
      if (!KINDS.includes(kind)) continue;
      const got = await page.evaluate(async (kind) => {
        const cm = window.__cm, { g, T } = cm; let t = 0; cm.more.ask = kind;
        for (let i = 0; i < 60 * 40; i++) {
          cm.stepOnly(); if (i % 30 === 0) await new Promise((f) => setTimeout(f, 0));
          const e = window.who(); if (e < 0) continue;
          if (g.level.bossPhase === 0) { window.put(T.x[e] + 1, T.z[e] + 4); continue; }
          // She goes to and fro, or there would be no tracks.
          const a = i / 90, r = 4.4 + Math.sin(i / 130) * 1.6; window.put(window.mid.x + Math.sin(a) * r, window.mid.z + Math.cos(a) * r);
          if (cm.more.kind === kind) { if ((t += 1 / 60) > 0.04) break; } else if (cm.more.ask < 0) cm.more.ask = kind;
        }
        return `${cm.more.kind} n ${cm.more.n} part ${g.level.bossPhase}`;
      }, kind);
      let at = 0.05;
      for (const [i, to] of times.entries()) {
        // Signs come up by the clock on the wall, so somebody has to wait for them.
        await page.evaluate(() => window.__cm.advance(0.05)); await page.waitForTimeout(700); at += 0.05;
        // She takes a step now and then, as whoever plays does.
        await page.evaluate(async (s) => { const cm = window.__cm; for (let k = 0; k < Math.round((s - 0.1) * 60); k++) { cm.stepOnly(); const t = cm.g.time, a = t * 0.67, r = 4.4 + Math.sin(t * 0.46) * 1.6, dx = window.mid.x + Math.sin(a) * r, dz = window.mid.z + Math.cos(a) * r, q = cm.g.player, ox = dx - cm.T.x[q], oz = dz - cm.T.z[q], d = Math.hypot(ox, oz) || 1, v = Math.min(d, 0.07); window.put(cm.T.x[q] + ox / d * v, cm.T.z[q] + oz / d * v); } await cm.advance(0.1); }, Math.max(0.1, to - at)); at = Math.max(at, to);
        await page.screenshot({ path: `${out}/${PLACES[p]}_${kind}_${i}.png`, timeout: 120000 });
        console.log(sec(), PLACES[p], kind, to, got, await page.evaluate(() => { const i = window.__cm.view.renderer.info.render; return `draws ${i.drawCalls} tris ${i.triangles}`; }));
      }
    }
    const said = [...new Set(log)].filter((l) => !l.includes('preload')); if (said.length) console.log(said.slice(0, 5).join('\n')); await page.close();
  }
  if (opt('on', '').split(',').includes('1')) for (const area of ['weir', 'abbey']) { const { page } = await open(browser, `${site.url}?still&ui&tier=medium&seed=3&area=${area}`, +opt('w', 1100), +opt('h', 620)); console.log(sec(), area, 'habit', await habits(page, area, out)); await page.close(); }
} finally { await browser.close(); site.close(); }

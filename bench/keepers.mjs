// Pictures of what the five who keep a light do for somebody who comes often (data/more.ts): one page for each place, both of theirs.
//   npx vite build && node bench/keepers.mjs /tmp/out [--on 0,1,2,3,4] [--seed 3] [--tier high] [--w 1100 --h 620] [--dist dist]
import fs from 'node:fs'; import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0], PLACES = ['abbey', 'weir', 'field', 'school', 'snow'];
/** By place: which, and how long after it has begun. */
const SHOTS = [[[0, 2.9], [1, 1.6]], [[2, 1.75], [3, 1.2]], [[4, 2.4], [5, 1]], [[6, 2], [7, 1]], [[8, 1.1], [9, 1.5]]];
fs.mkdirSync(out, { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(false);
try {
  for (const p of opt('on', '0,1,2,3,4').split(',').map(Number)) {
    const { page, log } = await open(browser, `${site.url}?still&ui&tier=${opt('tier', 'high')}&seed=${opt('seed', '3')}&area=${PLACES[p]}`, +opt('w', 1100), +opt('h', 620));
    await page.evaluate((p) => {
      const cm = window.__cm, { g, T } = cm; g.ps.godMode = true; g.home.register.counts[`candles.${['abbey', 'weir', 'field', 'school', 'snow'][p]}`] = 2; g.run.heavy = 3;
      window.put = (x, z) => { const q = g.player; T.x[q] = T.px[q] = x; T.z[q] = T.pz[q] = z; };
      window.who = () => g.world.deref(g.level.boss);
      const l = g.dungeon.arenaLamps; window.mid = l.length ? { x: l.reduce((s, v) => s + v.x, 0) / l.length, z: l.reduce((s, v) => s + v.z, 0) / l.length } : g.dungeon.boss; window.put(window.mid.x + 2, window.mid.z + 3);
    }, p);
    for (const [kind, after] of SHOTS[p]) {
      const got = await page.evaluate(async ([kind, after]) => {
        const cm = window.__cm, { g, T } = cm; let t = 0; cm.more.ask = kind;
        for (let i = 0; i < 60 * 40; i++) {
          cm.stepOnly(); if (i % 30 === 0) await new Promise((f) => setTimeout(f, 0));
          const e = window.who(); if (e < 0) continue;
          if (g.level.bossPhase === 0) { window.put(T.x[e] + 1, T.z[e] + 4); continue; }
          // She goes to and fro, or there would be no tracks.
          const a = i / 90, r = 4.4 + Math.sin(i / 130) * 1.6; window.put(window.mid.x + Math.sin(a) * r, window.mid.z + Math.cos(a) * r);
          if (cm.more.kind === kind) { if ((t += 1 / 60) > after - 0.9) break; } else if (cm.more.ask < 0) cm.more.ask = kind;
        }
        return `${cm.more.kind} n ${cm.more.n} part ${g.level.bossPhase}`;
      }, [kind, after]);
      await page.evaluate(() => window.__cm.advance(0.05)); await page.waitForTimeout(900); await page.evaluate(() => window.__cm.advance(0.85));
      await page.screenshot({ path: `${out}/${PLACES[p]}_${kind}.png`, timeout: 120000 });
      console.log(PLACES[p], kind, got, await page.evaluate(() => { const i = window.__cm.view.renderer.info.render; return `draws ${i.drawCalls} tris ${i.triangles}`; }));
    }
    if (log.length) console.log([...new Set(log)].slice(0, 5).join('\n')); await page.close();
  }
} finally { await browser.close(); site.close(); }

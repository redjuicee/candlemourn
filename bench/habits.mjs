// Pictures of the two habits of the later nights (data/habits.ts): the yoke in the abbey, the coat at the Weir; each half way through its sign, and as it lands.
//   npx vite build && node bench/habits.mjs /tmp/out [--dist dist] [--on abbey,weir]
import fs from 'node:fs'; import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0];
fs.mkdirSync(out, { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(false);
try {
  for (const area of opt('on', 'abbey,weir').split(',')) {
    const { page, log } = await open(browser, `${site.url}?still&ui&tier=medium&seed=3&night=10&area=${area}`, 1100, 620);
    const got = await page.evaluate(async (area) => {
      const cm = window.__cm, { g, T } = cm, q = g.player; g.ps.godMode = true;
      // The middle of a wide hall.
      const r = g.dungeon.rooms.find((r) => ['pouring', 'nets', 'towpath', 'well'].includes(r.place)), at = new Float32Array(2); g.nav.nearestFree(r.x + r.w / 2, r.z + r.d / 2, 0.6, at); T.x[q] = T.px[q] = at[0]; T.z[q] = T.pz[q] = at[1];
      for (let i = 0; i < 9; i++) { const m = area === 'abbey' ? (i % 2 ? 2 : 1) : 21, e = cm.spawnEnemy(g, m, at[0] + Math.cos(i * 0.7) * 4, at[1] + Math.sin(i * 0.7) * 4, 0, -1, 'idle', 3); if (e >= 0) cm.wake(g, e, 0); }
      const news = g.events.reader(); let t = 0;
      for (let i = 0; i < 60 * 40; i++) { cm.stepOnly(); if (i % 30 === 0) await new Promise((f) => setTimeout(f, 0)); let hit = false; while (news.next()) { const ev = g.events, k = news.i; if ((ev.b[k] === 17 && ev.c[k] === 3 && ev.w[k] > 1) || (ev.b[k] === 25 && ev.c[k] === 2 && ev.w[k] > 1)) hit = true; } t = i / 60; if (hit && i > 60) break; }
      return t;
    }, area);
    await page.evaluate(() => window.__cm.advance(0.05)); await page.waitForTimeout(700);
    for (const [name, s] of [['mid', 0.5], ['late', 0.42], ['lands', 0.12]]) { await page.evaluate((s) => window.__cm.advance(s), s); await page.screenshot({ path: `${out}/${area}_${name}.png`, timeout: 120000 }); }
    console.log(area, got, [...new Set(log)].slice(0, 5).join('\n')); await page.close();
  }
} finally { await browser.close(); site.close(); }

// The two habits of the later nights (data/habits.ts) in a page that is open already: the yoke in the abbey, the coat at the Weir; half way through the sign, late in it, and as it lands. For bench/habits.mjs and bench/keepers.mjs.
export async function habits(page, area, out) {
    const got = await page.evaluate(async (area) => {
      const cm = window.__cm, { g, T } = cm, q = g.player; g.ps.godMode = true; g.home.night = 10;
      // The middle of a wide hall.
      const r = g.dungeon.rooms.find((r) => ['pouring', 'nets', 'towpath', 'well'].includes(r.place)), at = new Float32Array(2); g.nav.nearestFree(r.x + r.w / 2, r.z + r.d / 2, 0.6, at); T.x[q] = T.px[q] = at[0]; T.z[q] = T.pz[q] = at[1];
      for (let i = 0; i < 9; i++) { const m = area === 'abbey' ? (i % 2 ? 2 : 1) : 21, e = cm.spawnEnemy(g, m, at[0] + Math.cos(i * 0.7) * 4, at[1] + Math.sin(i * 0.7) * 4, 0, -1, 'idle', 1); if (e >= 0) cm.wake(g, e, 0); }
      const news = g.events.reader(); let t = 0;
      for (let i = 0; i < 60 * 40; i++) { const w = i / 60; T.x[q] = T.px[q] = at[0] + Math.sin(w * 0.8) * 2; T.z[q] = T.pz[q] = at[1] + Math.cos(w * 0.6) * 1.5; cm.stepOnly(); if (i % 120 === 0) await new Promise((f) => setTimeout(f, 0)); let hit = false; while (news.next()) { const ev = g.events, k = news.i; if ((ev.b[k] === 17 && ev.c[k] === 3 && ev.w[k] > 1) || (ev.b[k] === 25 && ev.c[k] === 2 && ev.w[k] > 1)) hit = true; } t = i / 60; if (hit && i > 60) break; }
      return t;
    }, area);
    await page.evaluate(() => window.__cm.advance(0.05)); await page.waitForTimeout(700);
    for (const [name, s] of [['mid', 0.5], ['late', 0.42], ['lands', 0.12]]) { await page.evaluate((s) => window.__cm.advance(s), s); await page.screenshot({ path: `${out}/${area}_${name}.png`, timeout: 120000 }); }
    return got;
}

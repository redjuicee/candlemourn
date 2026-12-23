// The habits of the later nights (data/habits.ts) in a page that is open already, one for each place: the yoke in the abbey, the coat at the Weir, the apron in the Field, the rope in the School, the row that makes way in the
// Round; begun, half way through the sign, late in it, and as it lands. For bench/habits.mjs and bench/keepers.mjs.
/** By place: who stands round her, how many, how far off, the skill and the shape on the floor, how long it is announced, and which halls. */
const WHO = {
  abbey: [[1, 2], 9, 4, 17, 3, 1.05, ['pouring']], weir: [[21], 9, 4, 25, 2, 1.1, ['nets', 'towpath', 'well']], field: [[25], 4, 5.5, 10, 3, 1.15, []], school: [[30], 6, 3.5, 82, 2, 1.15, []], snow: [[35], 3, 5, 135, 2, 1.25, []],
};
export async function habits(page, area, out) {
  const got = await page.evaluate(async ([area, who]) => {
    const cm = window.__cm, { g, T } = cm, q = g.player, [models, n, far, skill, shape, warn, halls] = who; g.ps.godMode = true; g.home.night = 10;
    // The middle of a wide hall, or of the widest there is.
    const wide = g.dungeon.rooms.filter((r) => r.place && r.place !== g.dungeon.rooms.at(-1).place).sort((a, b) => Math.min(b.w, b.d) - Math.min(a.w, a.d));
    const r = g.dungeon.rooms.find((r) => halls.includes(r.place)) ?? wide[0], at = new Float32Array(2); g.nav.nearestFree(r.x + r.w / 2, r.z + r.d / 2, 0.6, at); T.x[q] = T.px[q] = at[0]; T.z[q] = T.pz[q] = at[1];
    // In a row to begin with where they walk in one.
    for (let i = 0; i < n; i++) { const m = models[i % models.length], x = area === 'snow' ? (i - 1) * 0.8 : Math.cos(i * 6.28 / n + 0.3) * far, z = area === 'snow' ? -far : Math.sin(i * 6.28 / n + 0.3) * far, e = cm.spawnEnemy(g, m, at[0] + x, at[1] + z, 0, -1, 'idle', 1); if (e >= 0) cm.wake(g, e, 0); }
    const news = g.events.reader(), still = area === 'school' || area === 'snow' || area === 'field'; let t = 0;
    for (let i = 0; i < 60 * 60; i++) { const w = still ? 0 : i / 60; T.x[q] = T.px[q] = at[0] + Math.sin(w * 0.8) * 2; T.z[q] = T.pz[q] = at[1] + (still ? 0 : Math.cos(w * 0.6) * 1.5); cm.stepOnly(); if (i % 120 === 0) await new Promise((f) => setTimeout(f, 0)); let hit = false; while (news.next()) { const ev = g.events, k = news.i; if (ev.type[k] !== undefined && ev.b[k] === skill && ev.c[k] === shape && Math.abs(ev.w[k] - warn) < 0.01) hit = true; } t = i / 60; if (hit && i > 60) break; }
    return `${t.toFixed(1)} s`;
  }, [area, WHO[area]]);
  let s0 = 0; const warn = WHO[area][5];
  for (const [name, s] of [['begun', warn * 0.3], ['mid', warn * 0.65], ['late', warn - 0.08], ['lands', warn + 0.1]]) { await page.evaluate((s) => window.__cm.advance(s), s - s0); s0 = s; await page.screenshot({ path: `${out}/${area}_${name}.png`, timeout: 120000 }); }
  return got;
}

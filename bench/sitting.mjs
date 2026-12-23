// A long evening, as a player has it: the real page with a real save, one stair after another through the open places (each is the page
// loaded anew), in every one a crowd, everything picked up, the boss, the end. After each it says how big the save is and how much the page
// holds. Then one place is stayed in for a long time. Fails when a save cannot be read again, passes its limit, or memory keeps growing.
//   npx vite build && node bench/sitting.mjs [--stairs 9] [--minutes 20] [--dist dist]
import { launch, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const stairs = +opt('stairs', 9), minutes = +opt('minutes', 20), LIMIT = +opt('limit', 200) * 1024, KEY = 'candlemourn.save.1';
const site = await serve(opt('dist', 'dist')), browser = await launch(false, [], false), page = await browser.newPage({ viewport: { width: 128, height: 72 } }), errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack ?? e))); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errors.push(m.text().slice(0, 300)); });
await page.addInitScript(() => { localStorage.setItem('candlemourn.asked', '1'); if (!sessionStorage.getItem('here')) { sessionStorage.setItem('here', '1'); sessionStorage.setItem('candlemourn.skip', '1'); } });
const cdp = await page.context().newCDPSession(page), rows = [];
const ready = async () => { await page.waitForFunction(() => window.__cmError || (window.__cm?.ready && document.getElementById('loading')?.classList.contains('gone') !== false && window.__cm.g.tick > 5), null, { timeout: 240000, polling: 200 }); const e = await page.evaluate(() => window.__cmError); if (e) throw new Error(e); };
const holds = async () => { await cdp.send('HeapProfiler.collectGarbage'); const h = await cdp.send('Runtime.getHeapUsage'), d = await cdp.send('Memory.getDOMCounters'); return { heap: +(h.usedSize / 1048576).toFixed(1), nodes: d.nodes, listeners: d.jsEventListeners }; };
await page.goto(`${site.url}?tier=low&seed=5`);
for (let n = 0; n < stairs; n++) {
  await ready();
  const r = await page.evaluate(async () => {
    const cm = window.__cm, { g } = cm, C = window.candlemourn.components, T = cm.T, H = C.Health;
    const run = async (s, scripted, each) => { for (let i = 0; i < s * 60; i++) { each?.(i); await cm.tick(scripted, i % 240 === 0); } };
    const go = (p, off = 0) => { T.x[g.player] = T.px[g.player] = p.x + off; T.z[g.player] = T.pz[g.player] = p.z + off; };
    g.ps.godMode = true;
    for (const c of g.dungeon.chests) { go(c, 0.8); await run(1, false); }
    for (const l of g.dungeon.lamps) { go(l, 1.1); await run(4, false); await run(4, true); g.commands.takeKindness?.(0); }
    const A = g.dungeon.arenaLamps, mid = { x: A.reduce((s, l) => s + l.x, 0) / A.length, z: A.reduce((s, l) => s + l.z, 0) / A.length };
    go(mid, 3); await run(3, false);
    if (g.level.boss === 0 && g.level.bossPhase === 0) cm.keeper().spawn(g, mid.x, mid.z);
    const q = g.world.query(C.Fighter, C.Model), boss = () => { for (let i = 0; i < q.count; i++) if (C.Model.id[q.ids[i]] === cm.keeper().model) return q.ids[i]; return -1; };
    for (const share of [0.6, 0.3, 0]) { const e = boss(); if (e >= 0) H.hp[e] = Math.max(1, H.max[e] * share); await run(8, true); }
    // Some keepers do not come to her: she goes to them.
    for (let k = 0; k < 4; k++) { const e = boss(); if (e < 0 || H.hp[e] <= 0) break; await run(8, true, (i) => { const b = i % 90 ? -1 : boss(); if (b >= 0 && H.hp[b] > 0) { H.hp[b] = 1; go({ x: T.x[b], z: T.z[b] }, 1); } }); }
    g.commands.finishCandle(); for (let k = 0; k < 30 && g.level.state !== 'ended'; k++) await run(1, false);
    await run(3, false);
    return { area: g.run.area, night: g.home.night, state: g.level.state, done: g.home.nightsDone, depth: g.run.depth, failed: g.home.saveFailed, bag: g.ps.bag.length, entities: g.world.live, sent: performance.getEntriesByType('resource').reduce((s, e) => s + e.transferSize, 0) >> 10 };
  });
  const kept = await page.evaluate((k) => ({ save: localStorage.getItem(k)?.length ?? 0, all: Object.keys(localStorage).reduce((s, x) => s + x.length + localStorage[x].length, 0) }), KEY);
  rows.push({ ...r, ...kept, ...(await holds()) }); console.log(JSON.stringify(rows.at(-1)));
  if (n < stairs - 1) { const old = await page.evaluate(() => (window.__old = 1)); void old; await page.evaluate(() => setTimeout(() => window.__cm.g.commands.goDown(), 50)); await page.waitForFunction(() => !window.__old, null, { timeout: 60000 }).catch(() => { errors.push('the next stair did not come'); }); }
}
console.table(rows);
// Staying: the same place for a long time, everything shown, with a crowd that never runs out.
const stay = [];
if (minutes > 0) {
  await page.goto(`${site.url}?still&bench&area=${opt('area', 'weir')}&seed=1&tier=low`); await page.waitForFunction(() => window.__cm?.ready, null, { timeout: 240000 });
  for (let m = 0; m <= minutes; m += 4) { if (m) await page.evaluate(async () => { for (let k = 0; k < 144; k++) { window.__cm.playOnly(100); await new Promise((r) => requestAnimationFrame(r)); } }); stay.push({ minutes: m, ...(await holds()), entities: await page.evaluate(() => window.__cm.g.world.live) }); console.log(JSON.stringify(stay.at(-1))); }
  console.table(stay);
}
await browser.close(); site.close();
const late = stay.slice(2), grown = late.length > 1 ? late.at(-1).heap - late[0].heap : 0, wrong = [];
if (rows.some((r) => r.failed)) wrong.push('a save was not written'); if (rows.some((r) => r.all > LIMIT)) wrong.push('the saves are over their limit');
if (rows.some((r, i) => i && r.night <= rows[i - 1].night)) wrong.push('a night did not follow'); if (rows.some((r) => r.state !== 'ended')) wrong.push('a night did not end');
if (grown > 3) wrong.push(`${grown.toFixed(1)} MB more after a long stay`); if (errors.length) wrong.push(...new Set(errors.slice(0, 5)));
console.log(wrong.length ? `FAILED: ${wrong.join('; ')}` : 'PASSED'); process.exit(wrong.length ? 1 : 0);

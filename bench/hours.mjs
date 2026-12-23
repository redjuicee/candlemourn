// One evening after another in one tab with one save, as somebody plays who never closes it: ten nights through the five places with whatever weather and rooms
// they get, the door home and out again several times in each, small jobs, the Long Way Home and the Night of the Notice in between (each is the page loaded anew,
// as in play). What a page holds after each: heap, parts of the page, listeners, and three.js's own counts before and after going in and out. Nothing may grow.
//   npx vite build && node bench/hours.mjs [--nights 10] [--homes 6] [--from 4: begin with the fifth stop] [--tier low] [--dist dist]
import { launch, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, homes = +opt('homes', 6), PL = ['abbey', 'weir', 'field', 'school', 'snow'];
const site = await serve(opt('dist', 'dist')), browser = await launch(false, [], false), page = await browser.newPage({ viewport: { width: 128, height: 72 } }), errors = [], rows = [], wrong = [];
page.on('pageerror', (e) => errors.push(String(e.stack ?? e)));
await page.addInitScript(() => { localStorage.setItem('candlemourn.asked', '1'); sessionStorage.setItem('candlemourn.skip', '1'); /* A job that is not over is gone on with, whatever the address says. */ const k = 'candlemourn.save.1', s = localStorage.getItem(k); if (s && /[?&]area=/.test(location.search)) localStorage.setItem(k, JSON.stringify({ ...JSON.parse(s), job: null })); });
const cdp = await page.context().newCDPSession(page);
const holds = async () => { await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage'); const h = await cdp.send('Runtime.getHeapUsage'), d = await cdp.send('Memory.getDOMCounters'), m = await page.evaluate(() => { const o = {}, i = window.__cm.view.renderer.info.memory; for (const k in i) if (typeof i[k] === 'number') o[k] = i[k]; return o; }); return { heap: h.usedSize / 1048576, nodes: d.nodes, listeners: d.jsEventListeners, ...m }; };
const stops = []; for (let n = 0; n < +opt('nights', 10); n++) { stops.push(`area=${PL[n % 5]}&weather=${n % 3}`); if (n % 3 === 2) stops.push(`job=${['toll', 'wake', 'home'][(n - 2) / 3 % 3]}`); if (n === 5) stops.push('notice'); }
for (const where of stops.slice(+opt('from', 0))) {
  await page.goto(`${site.url}?tier=${opt('tier', 'low')}&seed=${16777216 + 7 + rows.length}&${where}`);
  await page.waitForFunction(() => window.__cmError || (window.__cm?.ready && window.__cm.g.tick > 5), null, { timeout: 240000, polling: 200 }); const e = await page.evaluate(() => window.__cmError); if (e) { errors.push(`${where}: ${e}`); break; }
  // The rest comes behind the open door: the finest stone, the other five, the pictures of the pages.
  await page.waitForLoadState('networkidle').catch(() => {}); await page.waitForTimeout(4000);
  const inOut = (n) => page.evaluate(async (n) => {
    const cm = window.__cm, { g, T, H } = cm, run = async (s, scripted) => { for (let i = 0; i < s * 60; i++) { await cm.tick(scripted, i % 90 === 0); if (i % 60 === 0) await new Promise((f) => setTimeout(f, 0)); } }, go = (p) => { T.x[g.player] = T.px[g.player] = p.x; T.z[g.player] = T.pz[g.player] = p.z; };
    g.ps.godMode = true; let times = 0; const house = g.dungeon.home;
    if (house) for (let k = 0; k < n; k++) {
      g.home.passing = 0.01; await run(2, false); if (g.home.inside) times++; const who = 1 + k % 4; go(house.stand[who]); g.home.talking = who; await run(1, false); g.home.talking = 0; await run(0.5, false);
      g.home.passing = 0.01; await run(2, false); go(g.dungeon.start); for (let i = 0; i < 12; i++) cm.spawnEnemy(g, cm.dead[i % cm.dead.length], T.x[g.player] + 2 + i % 4, T.z[g.player] + 1 + (i >> 2), 0, -1, 'idle', 1); await run(6, true);
    } else await run(n * 9, true);
    return times;
  }, n);
  await inOut(2); const was = await holds(), times = await inOut(homes), is = await holds();
  // Everything goes with the page, so what one holds must not depend on how many came before it.
  const row = { where, homes: times, heap: +is.heap.toFixed(1), 'heap grown': +(is.heap - was.heap).toFixed(1), nodes: is.nodes, 'nodes grown': is.nodes - was.nodes, 'listeners grown': is.listeners - was.listeners }; for (const k of ['geometries', 'textures', 'attributes', 'renderTargets', 'programs', 'uniformBuffers']) if (k in is) { row[k] = is[k]; if (is[k] !== was[k]) row[`${k} grown`] = is[k] - was[k]; }
  if (/area/.test(where) && !times) wrong.push(`${where}: she never got home`); rows.push(row); console.log(JSON.stringify(row)); if (is.heap - was.heap > 3) wrong.push(`${where}: ${row['heap grown']} MB more`); for (const k of ['geometries', 'textures', 'renderTargets', 'programs']) if (is[k] > was[k]) wrong.push(`${where}: ${is[k] - was[k]} ${k} more`);
}
console.table(rows); await browser.close(); site.close(); const half = rows.length >> 1, mean = (l) => l.reduce((s, r) => s + r.heap, 0) / l.length;
if (rows.length > 3 && mean(rows.slice(half)) - mean(rows.slice(0, half)) > 3) wrong.push('later nights hold more than earlier ones'); wrong.push(...new Set(errors.slice(0, 5)));
console.log(wrong.length ? `FAILED: ${wrong.join('; ')}` : 'PASSED'); process.exit(wrong.length ? 1 : 0);

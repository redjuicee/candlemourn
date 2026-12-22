// The longest tasks of the page's main thread in the rare moments of a night, with what the browser itself does in them: styling, laying out,
// painting, collecting garbage. bench/spikes.mjs sees only our own frame; a class set on the wrong element shows here. Thread time, so other
// programs matter less. Nothing is drawn by the graphics card.
//   npx vite build && node bench/tasks.mjs [--area weir|field] [--class ringer] [--only pages|lamps|boss] [--dist dist]
import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, cls = opt('class', 'mourner'), area = opt('area', 'abbey'), dist = opt('dist', 'dist'), only = opt('only', '');
const site = await serve(dist), b = await launch(false, ['--force-device-scale-factor=1']), page = await b.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => { const none = () => {}; if (window.GPUQueue) for (const k of ['submit', 'writeBuffer', 'writeTexture']) { const f = GPUQueue.prototype[k]; GPUQueue.prototype[k] = function (...a) { if (!window.__none) f.apply(this, a); }; } for (const P of [window.GPURenderPassEncoder, window.GPURenderBundleEncoder]) if (P) for (const k of ['draw', 'drawIndexed']) { const f = P.prototype[k]; P.prototype[k] = function (...a) { if (!window.__none) f.apply(this, a); }; } });
await page.goto(`${site.url}?still&ui&seed=1&tier=high&class=${cls}&area=${area}`);
const cdp = await b.newBrowserCDPSession(), ev = []; cdp.on('Tracing.dataCollected', (d) => ev.push(...d.value));
await page.waitForFunction(() => document.querySelector('#title, .title') || true); 
await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { recordMode: 'recordAsMuchAsPossible', includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink', 'cc', 'v8', 'toplevel', 'blink.user_timing'] } });
await page.waitForFunction(() => window.__cm?.ready, null, { timeout: 200000, polling: 200 });
await page.evaluate(() => { window.__none = true; performance.mark('READY'); });
await page.evaluate(async (only) => {
  const does = (k) => !only || only === k, cm = window.__cm, { g } = cm, T = cm.T, go = (p, off = 0) => { T.x[g.player] = T.px[g.player] = p.x + off; T.z[g.player] = T.pz[g.player] = p.z + off; }; g.ps.godMode = true;
  const run = async (n, name, act) => { performance.mark('AT ' + name); act?.(); for (let i = 0; i < n; i++) { await new Promise((r) => requestAnimationFrame(r)); cm.stepOnly(); cm.presentOnly(1); } };
  await run(300, 'warm');
  if (does('lamps')) for (const l of g.dungeon.lamps) { await run(260, 'lamp', () => go(l, 1.1)); await run(60, 'taken', () => { if (g.run.offers.length) g.commands.takeKindness(0); }); }
  const press = (code) => { window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); }, H = g.dungeon.home;
  if (does('pages')) {
  await run(120, 'home', () => { g.home.passing = 0.01; });
  for (let n = 1; n <= 4; n++) { await run(20, 'person ' + n, () => { go(H.stand[n]); g.home.talking = n; }); press('Escape'); g.home.talking = 0; await run(12, 'left'); }
  await run(100, 'out', () => { go(H.mat); g.home.passing = 0.01; });
  for (const [k, c] of [['keepsakes', 'KeyI'], ['close', 'Escape'], ['map', 'KeyM'], ['mapoff', 'KeyM'], ['pause', 'Escape'], ['unpause', 'Escape'], ['ledger', 'KeyB'], ['ledger shut', 'Escape'], ['her trade', 'KeyK'], ['her trade shut', 'Escape']]) await run(15, k, () => press(c));
  }
  if (!does('boss')) return;
  const A = g.dungeon.arenaLamps, mid = g.dungeon.boss ?? A[0]; for (let i = 0; i < g.level.lamps.length; i++) if (!g.level.lamps[i].lit) { g.level.lamps[i].lit = true; g.level.lampsLit++; }
  await run(500, 'boss', () => go(mid, 3)); const e = cm.keeper(); if (e >= 0) { for (const s of [0.6, 0.3]) await run(300, 'boss ' + s, () => { cm.H.hp[e] = cm.H.max[e] * s; }); await run(300, 'boss falls', () => { cm.H.hp[e] = 1; g.input.held = 2; }); }
  await run(150, 'ending', () => g.commands.finishCandle());
}, only);
const n = await page.evaluate(() => window.__cm.g.tick);
const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r)); await cdp.send('Tracing.end'); await done;
const ready = ev.find((e) => e.name === 'READY'), main = ev.filter((e) => e.ph === 'X' && e.pid === ready.pid && e.ts > ready.ts), at = (e) => ((e.ts - ready.ts) / 1e6).toFixed(2);
const marks = ev.filter((e) => e.name.startsWith?.('AT ')), where = (e) => { let w = ''; for (const m of marks) if (m.ts <= e.ts) w = m.name; return w; };
console.log('steps', n, 'events', main.length);
const m = main.filter((e) => e.tid === ready.tid), tasks = m.filter((e) => /RunTask|ThreadControllerImpl::RunTask/.test(e.name)).sort((p, q) => (q.tdur ?? 0) - (p.tdur ?? 0)).filter((e, i, l) => !l[i - 1] || Math.abs(l[i - 1].ts - e.ts) > 500).slice(0, 16);
for (const t of tasks) { console.log(`task ${(t.tdur / 1000).toFixed(1)} ms thread (${(t.dur / 1000).toFixed(1)} wall) at ${at(t)} s ${where(t)}`); for (const e of m.filter((e) => e !== t && e.ts >= t.ts && e.ts + e.dur <= t.ts + t.dur && (e.tdur ?? 0) > t.tdur * 0.2 && !/RunTask|BeginMainFrame|UpdateTime|serviceScripted|ExecuteFrame|FireAnimation|AsyncTask/.test(e.name)).sort((p, q) => q.tdur - p.tdur).slice(0, 8)) console.log(`     ${(e.tdur / 1000).toFixed(1)}  ${e.name} ${JSON.stringify(e.args).slice(0, 110)}`); }
const sum = new Map(); for (const e of main) if (/Decode|Layout|UpdateLayoutTree|Paint|Raster|GC|Commit|Layerize|Image/.test(e.name)) { const k = `${e.tid === ready.tid ? 'main' : 'other'} ${e.name}`, s = sum.get(k) ?? { n: 0, ms: 0, most: 0 }; s.n++; s.ms += (e.tdur ?? 0) / 1000; if ((e.tdur ?? 0) / 1000 > s.most) { s.most = (e.tdur ?? 0) / 1000; s.at = at(e); } sum.set(k, s); }
for (const [k, s] of [...sum].sort((p, q) => q[1].most - p[1].most).slice(0, 14)) console.log(`${k.padEnd(50)} ${String(s.n).padStart(5)} times ${s.ms.toFixed(0).padStart(6)} ms, longest ${s.most.toFixed(1)} at ${s.at} s`);
await b.close(); site.close();

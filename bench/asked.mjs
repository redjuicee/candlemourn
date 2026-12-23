// Each of the fifteen somebody at home asked for (docs/NIGHTS.md), in their own hall with a crowd round them: garbage a frame of our own, draw calls, triangles,
// and whether anything is made on the graphics card late. Counts only, no frame times.
//   npx vite build && node bench/asked.mjs [--who 0,1,...] [--class mourner] [--crowd 50] [--dist dist]
import { launch, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, PLACES = ['abbey', 'weir', 'field', 'school', 'snow'];
const site = await serve(opt('dist', 'dist')), browser = await launch(false), rows = {}, list = opt('who', '') === '' ? [...Array(15).keys()] : opt('who', '').split(',').map(Number);
for (const who of list) {
  const page = await browser.newPage({ viewport: { width: 320, height: 160 } }), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => { window.__late = null; const P = window.GPUDevice?.prototype; if (P) for (const n of ['createRenderPipeline', 'createRenderPipelineAsync', 'createShaderModule', 'createTexture', 'createBuffer']) { const f = P[n]; P[n] = function (d) { window.__late?.push(`${n} ${d.label ?? ''}`); return f.call(this, d); }; } });
  await page.goto(`${site.url}?still&ui&seed=1&tier=high&area=${PLACES[Math.floor(who / 3)]}&asked=${who}&class=${opt('class', 'mourner')}`);
  await page.waitForFunction(() => window.__cm?.ready || window.__cmError, null, { timeout: 240000, polling: 100 });
  const cdp = await page.context().newCDPSession(page), used = async () => (await cdp.send('Runtime.getHeapUsage')).usedSize;
  const there = await page.evaluate(async ([crowd]) => {
    const P = window.GPURenderPassEncoder; for (const k of ['draw', 'drawIndexed']) P.prototype[k] = () => {};
    const cm = window.__cm, { g } = cm, C = window.candlemourn.components, T = C.Transform, H = C.Health, find = () => { const q = g.world.query(C.Elite, C.Model); for (let i = 0; i < q.count; i++) if (C.Elite.name[q.ids[i]] <= -20) return q.ids[i]; return -1; };
    g.ps.godMode = true; for (let i = 0; i < 30; i++) cm.playOnly(1);
    // They are put there when she comes near one of the furthest lamps.
    let e = find(); for (const l of g.level.lamps) { if (e >= 0) break; T.x[g.player] = T.px[g.player] = l.x; T.z[g.player] = T.pz[g.player] = l.z + 1; cm.playOnly(20); e = find(); }
    if (e < 0) return null;
    const x = T.x[e], z = T.z[e], ids = [[1, 2, 3, 4, 5], [21, 22, 23, 1, 2], [25, 26, 27, 1, 2], [29, 30, 31, 1, 2], [35, 36, 37, 38, 1]][g.run.area];
    g.dungeon.start.x = x; g.dungeon.start.z = z; T.x[g.player] = T.px[g.player] = x + 1.5; T.z[g.player] = T.pz[g.player] = z; cm.wake(g, e, 0);
    window.__again = () => {
      g.ps.godMode = true; const who = find(); if (who >= 0) H.hp[who] = H.max[who] * 0.78;
      for (let i = 0, n = crowd - cm.dead0(); i < n; i++) { const r = 3 + (i % 5), at = i * 2.4, k = cm.spawnEnemy(g, ids[i % 5], x + Math.sin(at) * r, z + Math.cos(at) * r, 0, -1, 'idle', 3); if (k >= 0) { cm.wake(g, k, 0); H.hp[k] = H.max[k] = 1e5; } }
      return who >= 0;
    };
    cm.dead0 = () => { const q = g.world.query(C.Fighter, C.Model); let n = 0; for (let i = 0; i < q.count; i++) if (C.Fighter.side[q.ids[i]] !== C.Fighter.side[g.player] && !g.world.has(q.ids[i], C.Corpse)) n++; return n; };
    window.__again(); return { name: window.candlemourn.g ? C.Elite.name[e] : 0, crowd: cm.dead0() };
  }, [+opt('crowd', 50)]);
  if (!there) { console.log(who, 'was not found', errors.slice(0, 2).join(' ')); await page.close(); continue; }
  for (let i = 0; i < 5; i++) await page.evaluate(() => { window.__again(); window.__cm.playOnly(500); });
  const seen = []; let up = 0;
  for (let i = 0; i < 3; i++) { up += await page.evaluate(() => { const r = window.__again(); globalThis.gc?.(); return r ? 1 : 0; }); const before = await used(); await page.evaluate(() => window.__cm.playOnly(500)); seen.push(((await used()) - before - 3000) / 500 / 1024); }
  seen.sort((p, q) => p - q);
  const most = await page.evaluate(async () => { const cm = window.__cm, I = cm.view.renderer.info; I.autoReset = false; window.__late = []; let calls = 0, tri = 0; for (let i = 0; i < 24; i++) { if (i % 8 === 0) window.__again(); cm.playOnly(12); I.reset(); await cm.tick(true, true); calls = Math.max(calls, cm.stats.calls, I.render.drawCalls ?? 0); tri = Math.max(tri, cm.stats.triangles, I.render.triangles ?? 0); } return { calls, tri, crowd: cm.dead0(), late: [...new Set(window.__late)] }; });
  rows[who] = { there: `${up} of 3`, 'dead round her': most.crowd, 'our own KB': +seen[0].toFixed(1), 'worst of 3': +seen[2].toFixed(1), draws: most.calls, 'M triangles': +(most.tri / 1e6).toFixed(2), 'made late': most.late.length };
  console.log(who, JSON.stringify(rows[who]), most.late.slice(0, 5).join('; '), errors.slice(0, 2).join(' ')); await page.close();
}
console.table(rows); await browser.close(); site.close();

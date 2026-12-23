// What the feast in the Pouring Hall, the Keeping and the way out ask of a card on the Night of the Notice: draws, triangles, our own garbage a step, and whether
// anything is made late from the Porch to the road. Counts only, no frame times.
//   node bench/noticecount.mjs [--dist dist] [--tier high] [--class mourner] [--steps]   (--steps measures the garbage too)
import { launch, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const site = await serve(opt('dist', 'dist')), browser = await launch(false), page = await browser.newPage({ viewport: { width: 320, height: 180 } }), errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(() => { window.__late = null; const P = window.GPUDevice?.prototype; if (P) for (const n of ['createRenderPipeline', 'createRenderPipelineAsync', 'createShaderModule', 'createTexture', 'createBuffer']) { const f = P[n]; P[n] = function (d) { window.__late?.push(`${n} ${d.label ?? ''}`); return f.call(this, d); }; } });
await page.goto(`${site.url}?still&ui&seed=${opt('seed', 3)}&tier=${opt('tier', 'high')}&notice&class=${opt('class', 'mourner')}`);
await page.waitForFunction(() => window.__cm?.ready || window.__cmError, null, { timeout: 240000, polling: 100 });
const cdp = await page.context().newCDPSession(page), used = async () => (await cdp.send('Runtime.getHeapUsage')).usedSize;
await page.evaluate(() => {
  const P = window.GPURenderPassEncoder; for (const k of ['draw', 'drawIndexed']) P.prototype[k] = () => {};
  const cm = window.__cm, { g, T, notice: n } = cm, at = new Float32Array(2); window.__late = []; cm.view.renderer.info.autoReset = false;
  const put = (x, z) => { g.nav.nearestFree(x, z, 0.45, at); T.x[g.player] = T.px[g.player] = at[0]; T.z[g.player] = T.pz[g.player] = at[1]; };
  window.__most = {};
  window.__look = async (name) => { const I = cm.view.renderer.info, m = window.__most[name] ??= { calls: 0, tri: 0, up: 0 }; I.reset(); await cm.tick(true, true); m.calls = Math.max(m.calls, I.render.drawCalls ?? 0); m.tri = Math.max(m.tri, I.render.triangles ?? 0); let up = 0; for (let e = 0; e < 4096; e++) if (g.world.isAlive(e) && cm.F.side[e] === 1 && cm.H.hp[e] > 0) up++; m.up = Math.max(m.up, up); };
  window.__till = async (when, name, kill = true) => { const until = (0, eval)(`((n) => ${when})`); let t = 0; g.ps.godMode = true;
    while (!until(n) && t < 300) {
      if (n.door >= 0 && n.stage < 6) { const r = g.dungeon.notice.rooms[Math.min(5, n.room + 1)]; put(r.x, r.z); }
      if (n.stage === 7) { const e = g.dungeon.notice.out.end, x = T.x[g.player], z = T.z[g.player], d = Math.hypot(e.x - x, e.z - z) || 1; put(x + (e.x - x) / d, z + (e.z - z) / d); }
      if (kill && n.stage === 3 && n.since > 9) for (let e = 0; e < 4096; e++) if (g.world.isAlive(e) && cm.F.side[e] === 1 && cm.H.hp[e] > 0 && cm.H.hp[e] < 1e6) cm.damage(g, e, g.player, 1e5, 0, 0, 0, 0);
      for (let i = 0; i < 30; i++) await cm.tick(false, false); t += 0.5; if (name) await window.__look(name);
    } return t; };
});
const till = (w, name = null, kill = true) => page.evaluate(([w, n, k]) => window.__till(w, n, k), [w, name, kill]);
await till('n.stage === 1', 'porch'); await till('n.room === 1 && n.stage === 2'); await till('n.stage === 3 && n.since > 2', 'hall'); const f = await till('n.stage === 3 && n.since > 22', 'feast', false);
if (a.includes('--steps')) { const got = []; for (let i = 0; i < 3; i++) { await page.evaluate(() => { globalThis.gc?.(); }); const b = await used(); await page.evaluate(() => window.__cm.playOnly(300)); got.push(((await used()) - b - 3000) / 300 / 1024); } console.log('KB a step in the feast', got.map((x) => +x.toFixed(2)).join(' ')); }
await till('n.gone === 1', 'names'); await till('n.stage === 5', 'belfry and stair'); await till('n.beats >= 5', 'keeping'); await till('n.beats >= 15 || n.stage > 5', 'late'); await till('n.stage === 8', 'way out');
console.log(JSON.stringify(await page.evaluate(() => { const o = {}; for (const [k, m] of Object.entries(window.__most)) o[k] = `${m.calls} draws, ${(m.tri / 1e6).toFixed(2)} M, ${m.up} up`; return o; }), null, 1));
const late = await page.evaluate(() => { const m = {}; for (const l of window.__late) m[l] = (m[l] ?? 0) + 1; return m; }); console.log('made late', JSON.stringify(late, null, 1).slice(0, 3000)); if (errors.length) console.log('errors', errors.slice(0, 5));
await browser.close(); site.close();

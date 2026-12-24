// Pictures of the Night of the Notice, several in one page load. Build first.   node bench/hall.mjs <outdir> [names of the views, by commas] [--seed 3] [--tier low] [--webgl] [--dist dist] [--w 1920]
import { launch, open, serve } from './browser.mjs';
import fs from 'node:fs';
const a = process.argv.slice(2), out = a[0] ?? '/tmp/a-hall', only = (a[1] && !a[1].startsWith('--') ? a[1] : '').split(',').filter(Boolean), seed = a.includes('--seed') ? a[a.indexOf('--seed') + 1] : 3, W = a.includes('--w') ? +a[a.indexOf('--w') + 1] : a.includes('--big') ? 1120 : 960, H = W * 9 / 16, tier = a.includes('--tier') ? a[a.indexOf('--tier') + 1] : 'high';
fs.mkdirSync(out, { recursive: true });
/** By name: which room, metres along the way from its middle and to the right hand of whoever comes, and what of `hall` is changed first. */
const VIEWS = { porch: [0, 0, 0], door: [0, 6.5, 0], pouring: [1, -3, 0], row: [1, 6, 2], names: [2, -5, 0], plates: [2, 3, 3], dying: [2, 8, 0, 'for (let i = 0; i < 34; i++) hall.out(i); hall.light[2] = 0.55'], belfry: [3, 0, 0], ninth: [4, 0, 0], keeping: [5, 3, 0], beside: [5, 0, 4], sinking: [5, 0, 0, 'hall.light[5] = 0.4'], alone: [5, 0, 0, 'hall.light[5] = 0'], steps: [6, -14, 0], road: [6, -5, 0], home: [6, 4, 0] };
const site = await serve(a.includes('--dist') ? a[a.indexOf('--dist') + 1] : 'dist'), browser = await launch(a.includes('--webgl'));
try {
  const said = setInterval(async () => { const p = browser.contexts()[0]?.pages()[0]; if (p) console.log('waiting', await p.evaluate(() => [document.querySelector('#loading')?.innerText?.slice(0, 200), String(window.__cmError ?? '')]).catch((e) => String(e))); }, 30000);
  const t0 = Date.now(), { page, log } = await open(browser, `${site.url}?still&notice&tier=${tier}&seed=${seed}${a.includes('--webgl') ? '&webgl' : ''}`, W, H); clearInterval(said); console.log('open', ((Date.now() - t0) / 1000).toFixed(0), log.filter((l) => !/preload/.test(l)).join(' | ').slice(0, 1500));
  for (const name of only.length ? only : Object.keys(VIEWS)) {
    const [room, along, side, js] = VIEWS[name];
    const s = await page.evaluate(async ([room, along, side, js]) => {
      const cm = window.__cm, { g, T, hall } = cm, N = g.dungeon.notice, r = N.rooms[room], n = room === 6 ? N.out.end : N.rooms[Math.min(room + 1, 5)], o = room === 5 ? N.rooms[4] : room === 6 ? N.out.top : r, e = room === 5 ? r : n, l = Math.hypot(e.x - o.x, e.z - o.z) || 1, ax = (e.x - o.x) / l, az = (e.z - o.z) / l;
      for (let i = 0; i < 6; i++) { g.level.gatesOpen[i] = 1; g.nav.setGate(i, true); }
      hall.reset(); if (js) (0, eval)(`((hall) => { ${js} })`)(hall); hall.now.set(hall.light);
      const x = r.x + ax * along - az * side, z = r.z + az * along + ax * side, at = new Float32Array(2); g.nav.nearestFree(x, z, 0.45, at); T.x[g.player] = T.px[g.player] = at[0]; T.z[g.player] = T.pz[g.player] = at[1]; T.y[g.player] = T.py[g.player] = g.dungeon.ground[Math.floor(at[1]) * g.dungeon.w + Math.floor(at[0])] ?? 0; g.ps.godMode = true;
      for (let i = 0; i < 90; i++) cm.stepOnly(); const i = cm.view.renderer.info; i.autoReset = false; i.reset(); await cm.advance(1.0); /* two frames */ return { room, draws: i.render.drawCalls / 2, tris: Math.round(i.render.triangles / 2), mb: Math.round(i.memory.total / 1048576), flames: cm.view.flames.count };
    }, [room, along, side, js]);
    await page.screenshot({ path: `${out}/${name}.png`, timeout: 120000, style: '#loading{display:none!important}' });
    console.log(name, JSON.stringify(s), `${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  if (log.length) console.log([...new Set(log)].filter((l) => !/preload/.test(l)).slice(0, 12).join('\n'));
} finally { await browser.close(); site.close(); }

// The abbey's halls from the game's own camera, without the fight: for judging stone and light.   npx vite build first
//   node bench/spots.mjs OUT [--dist dist] [--at "44,84;36,78"] [--eye 1] [--ui] [--tier high] [--seed 1207] [--webgl] [--w 1920 --h 1080] [--pieces] [--rooms]
import fs from 'node:fs'; import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0], gl = a.includes('--webgl');
fs.mkdirSync(out, { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(gl), t0 = Date.now();
try {
  const { page, log } = await open(browser, `${site.url}?still&ui&tier=${opt('tier', 'high')}&seed=${opt('seed', '1207')}&class=mourner${gl ? '&webgl' : ''}${opt('q', '') && '&' + opt('q', '')}`, +opt('w', 1920), +opt('h', 1080));
  await page.evaluate(() => window.__cm.presenters.find((p) => p.name === 'dungeon').sharpen()); // the finest level of the stone, which a player has a moment after the door opens
  if (a.includes('--rooms')) console.log(await page.evaluate(() => window.__cm.g.dungeon.rooms.map((r) => `${r.place} ${r.x + r.w / 2},${r.z + r.d / 2} (${r.w} x ${r.d})`).join('\n')));
  for (const spot of opt('at', '44,84').split(';')) {
    const [x, z, eye = +opt('eye', 1)] = spot.split(',').map(Number);
    const at = await page.evaluate(async ([x, z, eye]) => {
      const cm = window.__cm, { g, T } = cm, p = g.player, o = new Float32Array(2); g.ps.godMode = true;
      g.nav.nearestFree(x, z, 0.5, o); T.x[p] = T.px[p] = o[0]; T.z[p] = T.pz[p] = o[1]; cm.rig.snap(o[0], o[1]); cm.rig.eye = eye;
      for (let i = 0; i < 160; i++) await cm.tick(false, false);
      T.x[p] = T.px[p] = o[0]; T.z[p] = T.pz[p] = o[1]; cm.rig.snap(o[0], o[1]);
      await cm.advance(0.02); const R = cm.view.renderer.info; R.reset(); cm.view.pipeline.render(cm.view.scene, cm.view.fxScene, cm.rig.camera);
      return { at: [o[0], o[1]], calls: R.render.drawCalls, tris: R.render.triangles, mb: Math.round(R.memory.total / 1048576) };
    }, [x, z, eye]);
    await page.screenshot({ path: `${out}/${spot.replace(/[^\d.,-]/g, '')}.png`, timeout: 120000, style: a.includes('--ui') ? '#loading{display:none!important}' : '#loading,#ui{display:none!important}' });
    console.log(spot, JSON.stringify(at), ((Date.now() - t0) / 1000).toFixed(0), 's');
    // What the building costs there, piece by piece: how many, triangles of one, of all, and of those that throw the moon's shadow.
    if (a.includes('--pieces')) console.log(await page.evaluate(() => {
      const d = window.__cm.presenters.find((p) => p.name === 'dungeon'), rows = d.batches.filter((b) => b.mesh.count).map((b) => { const g = b.mesh.geometry, n = Math.min(g.index.count, g.drawRange.count) / 3; return [b.name, b.mesh.count, n, b.mesh.count * n, b.casters]; }).sort((p, q) => q[3] - p[3]);
      return rows.map((r) => r.join(' ')).join('\n') + `\nall ${rows.reduce((s, r) => s + r[3], 0)} in ${rows.length} draws, the floor ${d.floor ? d.floor.group.children.reduce((s, m) => s + m.geometry.index.count / 3, 0) : 0} in all its squares`;
    }));
  }
  if (log.length) console.log([...new Set(log)].slice(0, 8).join('\n'));
} finally { await browser.close(); site.close(); }

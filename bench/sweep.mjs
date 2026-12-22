// The heaviest picture of a real run, not of the arena: stands in every room of the abbey with 60 of
// the dead around, and lists draw calls and triangles for each place against the contract.
//   npx vite build && node bench/sweep.mjs [--seeds 1,2] [--tier high] [--webgl]
import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, has = (k) => a.includes(`--${k}`);
const site = await serve(opt('dist', 'dist')), browser = await launch(has('webgl'));
let worst = { calls: 0, tris: 0 }, bad = false;
try {
  for (const seed of opt('seeds', '1').split(',')) {
    const { page } = await open(browser, `${site.url}?still&seed=${seed}&tier=${opt('tier', 'high')}${has('webgl') ? '&webgl' : ''}`, 128, 72);
    const rows = await page.evaluate(async () => {
      const cm = window.__cm, { g } = cm, C = window.candlemourn.components, T = C.Transform, count = cm.view.renderer.info, info = count.render, out = [], d = g.dungeon, spots = [{ n: 'stair', ...d.start }];
      const kinds = [1, 2, 1, 3, 2, 1, 2, 4, 1, 2, 3, 1, 2, 5, 1, 2, 1, 3, 2, 4];
      for (const l of d.lamps) spots.push({ n: l.place ?? 'lamp', x: l.x, z: l.z });
      for (const p of d.packs ?? []) { const s = p.spawns?.[0] ?? p; if (s?.x !== undefined && spots.every((q) => Math.hypot(q.x - s.x, q.z - s.z) > 9)) spots.push({ n: `pack at ${s.x.toFixed(0)},${s.z.toFixed(0)}`, x: s.x, z: s.z }); }
      if (d.arenaLamps.length) spots.push({ n: 'Keeping', x: d.arenaLamps.reduce((s, l) => s + l.x, 0) / d.arenaLamps.length, z: d.arenaLamps.reduce((s, l) => s + l.z, 0) / d.arenaLamps.length });
      g.ps.godMode = true; count.autoReset = false;
      const all = g.world.query(C.Fighter, C.Model);
      for (const s of spots) {
        const p = g.player; T.x[p] = T.px[p] = s.x + 1.2; T.z[p] = T.pz[p] = s.z + 1.2;
        cm.rig.snap(T.x[p], T.z[p]);
        for (let i = 0; i < 40; i++) await cm.tick(false, false);
        for (let i = 0; i < 4; i++) await cm.tick(false, false);
        let near = 0; for (let i = 0; i < all.count; i++) if (Math.hypot(T.x[all.ids[i]] - s.x, T.z[all.ids[i]] - s.z) < 14) near++;
        for (let k = 0; near < 61 && k < 60; k++, near++) { const r = 2 + Math.sqrt(k) * 1.1, w = k * 2.4; cm.spawnEnemy(g, kinds[k % 20], s.x + Math.cos(w) * r, s.z + Math.sin(w) * r, 0, -1, 'idle', 1); }
        await cm.tick(false, false);
        count.reset(); await cm.tick(false, true);
        out.push({ place: s.n, calls: info.drawCalls, tris: info.triangles, bodies: cm.crowd.visible, lights: cm.lights.visible });
        for (let i = 0; i < all.count; i++) if (all.ids[i] !== p) C.Health.hp[all.ids[i]] = 0, g.world.kill(all.ids[i]);
      }
      return out;
    });
    for (const r of rows) { const over = r.calls >= 300 || r.tris >= 1.5e6; bad ||= over; worst = { calls: Math.max(worst.calls, r.calls), tris: Math.max(worst.tris, r.tris) }; console.log(`${over ? 'FAIL' : 'pass'}  seed ${seed}  ${r.place.padEnd(18)} ${String(r.calls).padStart(4)} draws  ${(r.tris / 1e6).toFixed(2)} M triangles  ${r.bodies} bodies  ${r.lights} lights`); }
    await page.close();
  }
  console.log(`worst: ${worst.calls} draw calls of 300, ${(worst.tris / 1e6).toFixed(2)} M triangles of 1.5 M`);
} finally { await browser.close(); site.close(); }
process.exit(bad ? 1 : 0);

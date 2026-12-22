// The heaviest picture of a real run, not of the arena: stands in every room of the abbey with 60 of
// the dead around, beside every open door, and with everybody in the Late House, and lists draw calls
// and triangles for each place against the contract.
//   npx vite build && node bench/sweep.mjs [--seeds 1,2] [--tier high] [--night 1] [--webgl]
import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, has = (k) => a.includes(`--${k}`);
const site = await serve(opt('dist', 'dist')), browser = await launch(has('webgl'));
let worst = { calls: 0, tris: 0 }, bad = false;
try {
  for (const seed of opt('seeds', '1').split(',')) {
    const { page } = await open(browser, `${site.url}?still&seed=${seed}&night=${opt('night', 1)}&tier=${opt('tier', 'high')}${has('webgl') ? '&webgl' : ''}`, +opt('w', 256), +opt('h', 144));
    const rows = await page.evaluate(async () => {
      const cm = window.__cm, { g } = cm, C = window.candlemourn.components, T = C.Transform, count = cm.view.renderer.info, info = count.render, out = [], d = g.dungeon, spots = [{ n: 'stair', ...d.start }];
      const kinds = [1, 2, 1, 3, 2, 1, 2, 4, 1, 2, 3, 1, 2, 5, 1, 2, 1, 3, 2, 4];
      for (const l of d.lamps) spots.push({ n: l.place ?? 'lamp', x: l.x, z: l.z });
      for (const p of d.packs ?? []) { const s = p.spawns?.[0] ?? p; if (s?.x !== undefined && spots.every((q) => Math.hypot(q.x - s.x, q.z - s.z) > 9)) spots.push({ n: `pack at ${s.x.toFixed(0)},${s.z.toFixed(0)}`, x: s.x, z: s.z }); }
      if (d.arenaLamps.length) spots.push({ n: 'Keeping', x: d.arenaLamps.reduce((s, l) => s + l.x, 0) / d.arenaLamps.length, z: d.arenaLamps.reduce((s, l) => s + l.z, 0) / d.arenaLamps.length });
      for (const [i, p] of (d.home?.doors ?? []).entries()) spots.push({ n: `door ${i}`, x: p.x + Math.sin(p.rot) * 1.5, z: p.z + Math.cos(p.rot) * 1.5 });
      g.ps.godMode = true; count.autoReset = false;
      // Shadows are drawn once in a frame of the page, so a picture that is counted needs one of its own.
      const turn = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      const take = async (place) => { await cm.tick(false, false); await turn(); count.reset(); await cm.tick(false, true); out.push({ place, calls: info.drawCalls, tris: info.triangles, bodies: cm.crowd.visible, lights: cm.lights.visible, mb: count.memory.total / 1048576 }); };
      const home = d.home, away = home && !g.home.inside;
      if (home) {
        if (away) g.home.passing = 0.01;
        for (let i = 0; i < 90; i++) await cm.tick(false, false);
        for (const [n, s] of [['house, mat', home.mat], ...home.stand.slice(1).map((s, i) => [`house, person ${i + 1}`, s])]) { const p = g.player; T.x[p] = T.px[p] = s.x; T.z[p] = T.pz[p] = s.z; for (let i = 0; i < 60; i++) await cm.tick(false, false); await take(n); }
        g.home.passing = 0.01; for (let i = 0; i < 90; i++) await cm.tick(false, false);
      }
      for (const l of g.level.lamps) if (!l.lit) { l.lit = true; g.level.lampsLit++; }
      const all = g.world.query(C.Fighter, C.Model);
      for (const s of spots) {
        const p = g.player; T.x[p] = T.px[p] = s.x + 1.2; T.z[p] = T.pz[p] = s.z + 1.2;
        cm.rig.snap(T.x[p], T.z[p]);
        for (let i = 0; i < 40; i++) await cm.tick(false, false);
        for (let i = 0; i < 4; i++) await cm.tick(false, false);
        let near = 0; for (let i = 0; i < all.count; i++) if (Math.hypot(T.x[all.ids[i]] - s.x, T.z[all.ids[i]] - s.z) < 14) near++;
        for (let k = 0; near < 61 && k < 60; k++, near++) { const r = 2 + Math.sqrt(k) * 1.1, w = k * 2.4; cm.spawnEnemy(g, kinds[k % 20], s.x + Math.cos(w) * r, s.z + Math.sin(w) * r, 0, -1, 'idle', 1); }
        await take(s.n);
        for (let i = 0; i < all.count; i++) if (all.ids[i] !== p) C.Health.hp[all.ids[i]] = 0, g.world.kill(all.ids[i]);
      }
      return out;
    });
    for (const r of rows) { const over = r.calls >= 300 || r.tris >= 1.5e6; bad ||= over; worst = { calls: Math.max(worst.calls, r.calls), tris: Math.max(worst.tris, r.tris) }; console.log(`${over ? 'FAIL' : 'pass'}  seed ${seed}  ${r.place.padEnd(18)} ${String(r.calls).padStart(4)} draws  ${(r.tris / 1e6).toFixed(2)} M triangles  ${r.bodies} bodies  ${r.lights} lights  ${r.mb.toFixed(0)} MB`); }
    await page.close();
  }
  console.log(`worst: ${worst.calls} draw calls of 300, ${(worst.tris / 1e6).toFixed(2)} M triangles of 1.5 M`);
} finally { await browser.close(); site.close(); }
process.exit(bad ? 1 : 0);

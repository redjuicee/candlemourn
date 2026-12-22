// Every room of a place, one picture each, from one page: for looking at the places by eye (docs/PLACES.md).
//   node bench/rooms.mjs /tmp/out/prefix --area weir --seed 3 [--w 1600 --h 900] [--only net,lamp] [--lit] [--t 1.2] [--crowd 60] [--dist dist] [--js "code before each picture (cm, g, T)"]
// --lit catches every lamp first. --crowd puts that many of the place's dead round her.
import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, has = (k) => a.includes(`--${k}`);
const site = await serve(opt('dist', 'dist')), browser = await launch(has('webgl')), only = opt('only', '').split(',').filter(Boolean);
try {
  const { page, log } = await open(browser, `${site.url}?still&tier=${opt('tier', 'high')}&area=${opt('area', 'abbey')}&seed=${opt('seed', 3)}${has('webgl') ? '&webgl' : ''}${opt('q') ? `&${opt('q')}` : ''}`, +opt('w', 1600), +opt('h', 900));
  const spots = await page.evaluate((lit) => {
    const cm = window.__cm, { g } = cm, d = g.dungeon, out = [], at = (n, p, o = 0) => out.push([n, p.x + o, p.z + o]);
    g.ps.godMode = true;
    at('start', d.start); for (const r of d.rooms) if (r.id !== d.home?.room) out.push([`${r.id}-${r.place}`, r.x + r.w / 2, r.z + r.d / 2]);
    for (const l of d.lamps) at(`lamp-${l.place}`, l, 1.2); for (const [i, c] of d.chests.entries()) at(`chest-${i}`, c, 0.8); at('keeper', d.boss, 1.5);
    return out;
  });
  for (const [name, x, z] of spots) {
    if (only.length && !only.some((o) => name.includes(o))) continue;
    const r = await page.evaluate(async ([x, z, t, crowd, js, lit]) => {
      const cm = window.__cm, { g, T, rig } = cm, out = new Float32Array(2), C = window.candlemourn.components;
      if (lit && !window.__lit) { window.__lit = 1; for (const l of g.dungeon.lamps) { T.x[g.player] = T.px[g.player] = l.x + 1.1; T.z[g.player] = T.pz[g.player] = l.z + 1.1; for (let i = 0; i < 420; i++) await cm.tick(false, false); } const q = g.world.query(C.Fighter, C.Model); for (let i = q.count - 1; i >= 0; i--) if (q.ids[i] !== g.player) C.Health.hp[q.ids[i]] = 0; }
      g.nav.nearestFree(x, z, 0.5, out); T.x[g.player] = T.px[g.player] = out[0]; T.z[g.player] = T.pz[g.player] = out[1];
      if (crowd) for (let i = 0; i < crowd; i++) { const k = i * 2.4, R = 1.6 + Math.sqrt(i) * 0.95; g.nav.nearestFree(out[0] + Math.sin(k) * R, out[1] + Math.cos(k) * R, 0.4, new Float32Array(2)); const e = cm.spawnEnemy(g, cm.dead[i % cm.dead.length], out[0] + Math.sin(k) * R, out[1] + Math.cos(k) * R, k, -1, 'idle', 3); if (e >= 0) cm.wake(g, e, 0); }
      rig.snap(out[0], out[1]);
      let said; if (js) said = await (0, eval)(`(async (cm, g, T) => { ${js} })`)(cm, g, T);
      await cm.advance(t); const R = cm.view.renderer.info; R.reset(); cm.view.pipeline.render(cm.view.scene, cm.view.fxScene, cm.view.camera);
      return `${out[0].toFixed(0)},${out[1].toFixed(0)} ${R.render.drawCalls} calls ${(R.render.triangles / 1e6).toFixed(2)} M ${said === undefined ? '' : JSON.stringify(said)}`;
    }, [x, z, +opt('t', 1.2), +opt('crowd', 0), opt('js', ''), has('lit')]);
    await page.screenshot({ path: `${a[0]}-${name}.png`, timeout: 120000, style: '#loading,#ui{display:none!important}' });
    console.log(name, r);
  }
  if (log.length) console.log([...new Set(log)].slice(0, 12).join('\n'));
} finally { await browser.close(); site.close(); }

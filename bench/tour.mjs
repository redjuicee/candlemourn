// The same spots in several places and tiers, a page for each, in one go and with one line for each picture: for looking at the whole game by eye, before and after.
//   node bench/tour.mjs /tmp/out "abbey:high:2,4,10 weir:low.webgl:0,4+40" [--w 960 --h 540] [--seed 3] [--t 0.8] [--dist dist] [--js "code before each picture (cm, g, T)"]
// A spot is a room's number, `s` the start, `b` the keeper's floor, `h` the Late House, `x,z` written x_z a place; `+40` puts that many of the dead round her, `~deeps` leaves that part of the picture out.
import { launch, open, serve } from './browser.mjs';
import fs from 'node:fs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0]; fs.mkdirSync(out, { recursive: true });
const site = await serve(opt('dist', 'dist')), browsers = {}, t0 = Date.now(), at = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`;
try {
  for (const page of a[1].split(/\s+/)) {
    const [area, how, spots] = page.split(':'), [tier, gl] = how.split('.'), b = (browsers[gl ?? 'gpu'] ??= await launch(gl === 'webgl'));
    const { page: p, log } = await open(b, `${site.url}?still&tier=${tier}&area=${area}&seed=${opt('seed', 3)}${gl ? '&webgl' : ''}${opt('q') ? `&${opt('q')}` : ''}`, 480, 270);
    await p.setViewportSize({ width: +opt('w', 960), height: +opt('h', 540) }); await p.evaluate(() => window.__cm.resize()); console.log(page, 'is up', at());
    for (const spot of spots.split(',')) {
      const said = await p.evaluate(async ([spot, t, js]) => {
        const cm = window.__cm, { g, T, rig } = cm, [seen, less] = spot.split('~'), [where, crowd] = seen.split('+'), d = g.dungeon, r = d.rooms[+where], to = new Float32Array(2), H = d.home && d.rooms[d.home.room];
        const [x, z] = where === 's' ? [d.start.x, d.start.z] : where === 'b' ? [d.boss.x + 1.5, d.boss.z + 1.5] : where === 'h' ? [H.x + H.w / 2, H.z + H.d / 2] : where.includes('_') ? where.split('_').map(Number) : [r.x + r.w / 2, r.z + r.d / 2];
        g.ps.godMode = true; g.home.inside = where === 'h'; g.nav.nearestFree(x, z, 0.5, to); T.x[g.player] = T.px[g.player] = to[0]; T.z[g.player] = T.pz[g.player] = to[1];
        for (let i = 0; i < +(crowd ?? 0); i++) { const k = i * 2.4, R = 1.6 + Math.sqrt(i) * 0.95, X = to[0] + Math.sin(k) * R, Z = to[1] + Math.cos(k) * R; if (!g.nav.free(X, Z, 0.4)) continue; const e = cm.spawnEnemy(g, cm.dead[i % cm.dead.length], X, Z, k, -1, 'idle', 3); if (e >= 0) cm.wake(g, e, 0); }
        rig.snap(to[0], to[1]); if (js) await (0, eval)(`(async (cm, g, T) => { ${js} })`)(cm, g, T);
        const i = cm.view.renderer.info; i.autoReset = false; for (const o of cm.view.scene.children) if (o.name === 'deeps' && less === 'deeps') o.scale.setScalar(1e-4), o.updateMatrix(); else if (o.name === 'deeps') o.scale.setScalar(1), o.updateMatrix(); for (let s = 0; s < t; s += 1 / 60) await cm.tick(false, false); i.reset(); await cm.advance(0); const F = cm.info.backend === "WebGPU" ? 3 : 2; /* frames it draws */
        return `${to[0].toFixed(0)},${to[1].toFixed(0)} ${i.render.drawCalls / F} draws ${(i.render.triangles / F / 1e6).toFixed(2)} M`;
      }, [spot, +opt('t', 0.8), opt('js', '')]);
      await p.screenshot({ path: `${out}/${area}-${how}-${spot}.png`, timeout: 120000, style: '#loading,#ui{display:none!important}' }); console.log(area, how, spot, said, at());
    }
    if (log.length) console.log([...new Set(log)].slice(0, 6).join('\n')); await p.close();
  }
} finally { for (const b of Object.values(browsers)) await b.close(); site.close(); }

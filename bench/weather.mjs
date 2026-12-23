// Pictures of the weathers beside each place's own face: node bench/weather.mjs /tmp/out [--area abbey,weir] [--id 0,1,2] [--at towpath,race] [--seed 3] [--tier high]   (npx vite build first)
// One page for each weather, several views in it. `--flash` holds the first one in the middle of a flash.
import { launch, open, serve } from './browser.mjs';
import fs from 'node:fs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0] ?? '/tmp/weather', list = (k, d) => opt(k, d).split(',');
fs.mkdirSync(out, { recursive: true });
const HALLS = { abbey: ['belfry', 'pouring'], weir: ['towpath', 'race'], field: ['headland', 'corn'], school: ['yard', 'causeway'], snow: ['green', 'stones'] };
const site = await serve(opt('dist', 'dist')), browser = await launch(a.includes('--webgl'));
try {
  for (const area of list('area', 'abbey,weir,field,school,snow')) for (const id of list('id', '0,1,2')) {
    const { page, log } = await open(browser, `${site.url}?still&ui&tier=${opt('tier', 'high')}&seed=${opt('seed', '3')}&night=3&area=${area}&weather=${id}`, 1280, 720);
    for (const at of list('at', HALLS[area].join(','))) {
      const said = await page.evaluate(async ([at, flash]) => {
        const cm = window.__cm, { g, T } = cm, d = g.dungeon, r = d.rooms.filter((r) => r.place === at).sort((a, b) => b.w * b.d - a.w * a.d)[0], c = window.candlemourn.components, p = g.player; g.ps.godMode = true;
        // Somewhere near the middle that can be stood on.
        let best = [r.x + r.w / 2, r.z + r.d / 2], far = 1e9; const w = g.nav.walkable ?? null; for (let x = r.x + 2; x < r.x + r.w - 2; x++) for (let z = r.z + 2; z < r.z + r.d - 2; z++) { const q = (x - r.x - r.w / 2) ** 2 + (z - r.z - r.d / 2) ** 2; if (q < far && !d.opaque[(z | 0) * d.w + (x | 0)] && (!w || w[(z | 0) * d.w + (x | 0)])) { far = q; best = [x + 0.5, z + 0.5]; } }
        const put = () => { T.x[p] = T.px[p] = best[0]; T.z[p] = T.pz[p] = best[1]; }; put(); for (let i = 0; i < 150; i++) { cm.stepOnly(); if (i < 20) put(); }
        const sign = (kind, x, z, size) => { const k = g.events.emit(5, -1, cm.slam, kind, best[0] + x, 0, best[1] + z, size); g.events.w[k] = 3; g.events.dx[k] = 0.6; g.events.dz[k] = 0.8; }; sign(0, 3.4, -2.2, 2.2); sign(2, -4, 1, 5);
        const i = cm.view.renderer.info; i.autoReset = false; await cm.advance(1.4); i.reset(); await cm.advance(0); const n = [i.render.drawCalls / 2, Math.round(i.render.triangles / 2)];
        if (flash) { const s = cm.weather; for (let k = 0; k < 4000 && s.flash < 0.9; k++) await cm.tick(false, false); await cm.advance(0); }
        i.autoReset = true; return `draws ${n[0]} tris ${n[1]} place ${g.level.place}`;
      }, [at, a.includes('--flash')]);
      await page.waitForTimeout(300); await page.screenshot({ path: `${out}/${area}-${at}-${id}${a.includes('--flash') ? 'f' : ''}.png`, timeout: 120000 }); console.log(area, id, at, said);
    }
    if (log.length) console.log([...new Set(log)].slice(0, 6).join('\n'));
    await page.close();
  }
} finally { await browser.close(); site.close(); }

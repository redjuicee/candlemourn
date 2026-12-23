// Pictures of the weathers of each place: node bench/weather.mjs /tmp/out [--of abbey1,weir0,snow2] [--at towpath] [--seed 3] [--tier high] [--size 960x540] [--lit] [--later 9] [--flash] [--again] [--dist dist]   (npx vite build first)
// One page for each weather (0 is the place's own face), with two signs on the floor beside her. What is there already is left out, unless --again. --flash waits for lightning, --lit stands where most moonlight comes in, --later takes a second picture that many seconds on.
import { launch, open, serve } from './browser.mjs';
import fs from 'node:fs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0] ?? '/tmp/weather', flash = a.includes('--flash'), lit = a.includes('--lit'), later = +opt('later', '0'), [W, H] = opt('size', '1280x720').split('x').map(Number);
fs.mkdirSync(out, { recursive: true });
const HALL = { abbey: 'belfry', weir: 'towpath', field: 'headland', school: 'yard', snow: 'green' }, all = Object.keys(HALL).flatMap((k) => [0, 1, 2].map((i) => k + i)), left = opt('of', all.join(',')).split(',');
const site = await serve(opt('dist', 'dist')), browser = await launch(a.includes('--webgl'));
try {
  for (const one of left) {
    const area = one.slice(0, -1), id = one.slice(-1), halls = opt('at', HALL[area]).split(','), name = (at) => `${out}/${one}-${at}${flash ? '-flash' : ''}.png`;
    if (!a.includes('--again') && halls.every((at) => fs.existsSync(name(at)))) continue;
    const { page, log } = await open(browser, `${site.url}?still&ui&tier=${opt('tier', 'high')}&seed=${opt('seed', '3')}&area=${area}&weather=${id}`, W, H);
    for (const at of halls) {
      const said = await page.evaluate(async ([at, flash, lit]) => {
        const cm = window.__cm, { g, T } = cm, d = g.dungeon, r = d.rooms.filter((r) => r.place === at).sort((a, b) => b.w * b.d - a.w * a.d)[0], p = g.player; g.ps.godMode = true;
        const best = new Float32Array(2); let mx = r.x + r.w / 2, mz = r.z + r.d / 2;
        if (lit) { let most = -1; for (let z = r.z + 2; z < r.z + r.d - 2; z++) for (let x = r.x + 2; x < r.x + r.w - 2; x++) { let n = 0; for (let b = -3; b <= 3; b++) for (let c = -3; c <= 3; c++) if (cm.sky.shades(x + c, z + b)) n++; n -= Math.hypot(x - mx, z - mz) * 0.1; if (n > most) { most = n; best[0] = x; best[1] = z; } } mx = best[0]; mz = best[1]; }
        g.nav.nearestFree(mx, mz, 0.5, best);
        const put = () => { T.x[p] = T.px[p] = best[0]; T.z[p] = T.pz[p] = best[1]; }; put(); cm.rig.snap(best[0], best[1]); for (let i = 0; i < 60; i++) { cm.stepOnly(); if (i < 20) put(); }
        if (flash) cm.weather.next = 0; if (flash) for (let k = 0; k < 4000 && cm.weather.flash < 0.9; k++) { cm.stepOnly(); if (k % 6 === 0) cm.presentOnly(1); }
        const sign = (kind, x, z, size) => { const k = g.events.emit(5, -1, cm.slam, kind, best[0] + x, 0, best[1] + z, size); g.events.w[k] = 3; g.events.dx[k] = 0.6; g.events.dz[k] = 0.8; }; sign(0, 3.4, -2.2, 2.2); sign(2, -4, 1, 5);
        // Three pictures are drawn: two, and one that is read back.
        const i = cm.view.renderer.info; i.autoReset = false; i.reset(); await cm.advance(flash ? 0.05 : 1.3); const n = [Math.round(i.render.drawCalls / 3), Math.round(i.render.triangles / 3)]; i.autoReset = true;
        return `draws ${n[0]} tris ${n[1]} place ${g.level.place} flash ${cm.weather.flash.toFixed(2)}`;
      }, [at, flash, lit]);
      await page.screenshot({ path: name(at), timeout: 120000 }); console.log(one, at, said);
      if (later) { await page.evaluate(async (n) => { const cm = window.__cm; for (let i = 0; i < n * 60; i++) { cm.stepOnly(); if (i % 6 === 0) cm.presentOnly(0.1); } await cm.advance(0.3); }, later); await page.screenshot({ path: name(at).replace('.png', '-later.png'), timeout: 120000 }); }
    }
    if (log.length) console.log([...new Set(log)].slice(0, 6).join('\n'));
    await page.close();
  }
} finally { await browser.close(); site.close(); }

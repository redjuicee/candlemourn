// The Late House from the game's own camera and closer: rooms, people and what has been bought, on one page.   npx vite build first
//   node bench/home.mjs OUT [--dist dist] [--only "6,5;8.3,3.4;3.7,3.1,0.5"] [--q "night=9&house=all"] [--w 1280 --h 720] [--fov 0] [--tier high] [--webgl] [--ui] [--pieces] [--js "code with cm"] [--area abbey]
// A spot is x,z[,eye[,name]] in the house's own metres from its far corner; `free` in place of a number of eye leaves her out of the picture.
import fs from 'node:fs'; import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0], gl = a.includes('--webgl');
fs.mkdirSync(out, { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(gl), t0 = Date.now(), hide = a.includes('--ui') ? '#loading{display:none!important}' : '#loading,#ui{display:none!important}';
try {
  const { page, log } = await open(browser, `${site.url}?still&ui&tier=${opt('tier', 'high')}&seed=${opt('seed', '1207')}&class=${opt('class', 'mourner')}&area=${opt('area', 'abbey')}${gl ? '&webgl' : ''}&${opt('q', 'night=9&house=all')}`, +opt('w', 1280), +opt('h', 720));
  console.log('stands', ((Date.now() - t0) / 1000).toFixed(0), 's');
  await page.evaluate(async ([js, fov]) => { const cm = window.__cm; cm.g.ps.godMode = true; await cm.presenters.find((q) => q.name === 'dungeon').sharpen(); if (fov) { cm.rig.camera.fov = fov; cm.rig.camera.updateProjectionMatrix(); } for (let i = 0; i < 3000; i++) { cm.stepOnly(); if (i % 90 === 0) await new Promise((f) => setTimeout(f, 0)); } if (js) await (0, eval)(`(async (cm) => { ${js} })`)(cm); }, [opt('js', ''), +opt('fov', 0)]);
  for (const what of opt('only', '6,5').split(';')) {
    const [x, z, eye = '1', name, lx, lz] = what.split(',');
    const c = await page.evaluate(async ([x, z, eye, lx, lz]) => {
      const cm = window.__cm, { g, T } = cm, h = g.dungeon.home, ox = h.mat.x - 11, oz = h.mat.z - 1.35, p = g.player, o = new Float32Array(2); g.nav.nearestFree(ox + x, oz + z, 0.4, o);
      const put = () => { T.x[p] = T.px[p] = o[0]; T.z[p] = T.pz[p] = o[1]; cm.rig.snap(lx === null ? o[0] : ox + lx, lz === null ? o[1] : oz + lz); }; g.home.inside = true; cm.rig.eye = eye; put();
      for (let i = 0; i < 100; i++) { await cm.tick(false, false); if (i % 30 === 0) await new Promise((f) => setTimeout(f, 0)); } put(); await cm.advance(0.02);
      const R = cm.view.renderer.info; R.reset(); cm.view.pipeline.render(cm.view.scene, cm.view.fxScene, cm.rig.camera); return `at ${(o[0] - ox).toFixed(1)},${(o[1] - oz).toFixed(1)} draws ${R.render.drawCalls} tris ${R.render.triangles} mb ${Math.round(R.memory.total / 1048576)}`;
    }, [+x, +z, +eye, lx === undefined ? null : +lx, lz === undefined ? null : +lz]);
    await page.screenshot({ path: `${out}/${name || `${x},${z},${eye}`}.png`, timeout: 180000, style: hide }); console.log(what, ((Date.now() - t0) / 1000).toFixed(0), 's', c);
    if (a.includes('--pieces')) console.log(await page.evaluate(() => { const d = window.__cm.presenters.find((p) => p.name === 'dungeon'), rows = d.batches.filter((b) => b.mesh.count).map((b) => { const g = b.mesh.geometry, n = Math.min(g.index.count, g.drawRange.count) / 3; return [b.name, b.mesh.count, n, b.mesh.count * n, b.casters]; }).sort((p, q) => q[3] - p[3]); return rows.map((r) => r.join(' ')).join('\n') + `\nall ${rows.reduce((s, r) => s + r[3], 0)} in ${rows.length} draws`; }));
  }
  const bad = [...new Set(log)].filter((l) => !/preload|KTX2/.test(l)); if (bad.length) console.log(bad.slice(0, 8).join('\n'));
} finally { await browser.close(); site.close(); }

// One staged fight, always the same, from the game's own camera: for judging the look.   npx vite build first
//   node bench/stage.mjs OUT [--dist dist] [--at 44,84] [--eye 1] [--only wide,near,quiet] [--w 1920 --h 1080] [--tier high] [--q ""] [--js "code with cm, before the fight"] [--door: as it is when the door has just opened, without the finest levels that come behind it (engine/files.ts, APART)]
import fs from 'node:fs'; import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0], at = opt('at', '44,84').split(',').map(Number), only = opt('only', 'quiet,wide,near').split(',');
fs.mkdirSync(out, { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(a.includes('--webgl')), t0 = Date.now();
if (a.includes('--door')) { const fresh = browser.newPage.bind(browser); browser.newPage = async (o) => { const p = await fresh(o); await p.route(/_fine\.ktx2/, (r) => r.abort()); return p; }; }
try {
  const { page, log } = await open(browser, `${site.url}?still&ui&tier=${opt('tier', 'high')}&seed=1207&class=${opt('class', 'mourner')}${a.includes('--webgl') ? '&webgl' : ''}${opt('q', '') && '&' + opt('q', '')}`, +opt('w', 1920), +opt('h', 1080));
  await page.evaluate(async ([x, z, crowd, js]) => {
    const cm = window.__cm, { g, T, H } = cm, p = g.player; g.ps.godMode = true; g.ps.level = 6;
    const o = new Float32Array(2); g.nav.nearestFree(x, z, 0.5, o); window.at = [o[0], o[1]];
    T.x[p] = T.px[p] = o[0]; T.z[p] = T.pz[p] = o[1]; cm.rig.snap(o[0], o[1]);
    for (let i = 0; i < 40; i++) await cm.tick(false, false); window.crowd = crowd; if (js) (0, eval)(`((cm) => { ${js} })`)(cm);
  }, [...at, +opt('crowd', 12), opt('js', '')]);
  // The finest level of the stone, which a player has a moment after the door opens.
  await page.evaluate(() => window.__cm.presenters.find((p) => p.name === 'dungeon').sharpen());
  const shot = async (name, eye, ui) => {
    await page.evaluate(async (e) => { const cm = window.__cm; cm.rig.eye = e; await cm.advance(0.02); }, eye);
    await page.screenshot({ path: `${out}/${name}.png`, timeout: 120000, style: ui ? '#loading{display:none!important}' : '#loading,#ui{display:none!important}' });
    console.log(name, ((Date.now() - t0) / 1000).toFixed(0), 's');
  };
  if (only.includes('quiet')) await shot('quiet', +opt('eye', 1), true);
  if (only.includes('wide') || only.includes('near')) {
    await page.evaluate(async () => {
      const cm = window.__cm, { g, T } = cm, C = window.candlemourn.components, [x, z] = window.at, o = new Float32Array(2), kinds = [1, 1, 2, 1, 2, 1, 4, 1, 2, 1, 1, 2]; window.them = [];
      for (let i = 0; i < window.crowd; i++) { const k = i * 2.4 + 0.6, r = 1.9 + Math.sqrt(i) * 0.62; g.nav.nearestFree(x + Math.sin(k) * r, z + Math.cos(k) * r, 0.45, o); const e = cm.spawnEnemy(g, kinds[i % kinds.length], o[0], o[1], Math.atan2(x - o[0], z - o[1]), -1, 'idle', 3); if (e >= 0) { cm.wake(g, e, 0); C.Health.hp[e] = C.Health.max[e] = 1e4; window.them.push(e); } }
      // Three swings: held on the nearest of them.
      g.input.aimX = x + 1.6; g.input.aimZ = z + 1.2; for (let i = 0; i < 74; i++) { g.input.held = 257; if (i === 0) g.input.pressed = 257; await cm.tick(false, false); if (i % 20 === 0) await new Promise((f) => setTimeout(f, 0)); }
    });
    if (only.includes('wide')) await shot('wide', +opt('eye', 1), true);
    if (only.includes('near')) await shot('near', 0.494, false);
  }
  console.log(JSON.stringify(await page.evaluate(() => { const cm = window.__cm, R = cm.view.renderer.info; R.reset(); cm.view.pipeline.render(cm.view.scene, cm.view.fxScene, cm.rig.camera); return { calls: R.render.drawCalls, tris: R.render.triangles, mb: Math.round(R.memory.total / 1048576), living: cm.g.world && window.them?.length }; }).catch((e) => String(e).slice(0, 200))));
  if (log.length) console.log([...new Set(log)].slice(0, 8).join('\n'));
} finally { await browser.close(); site.close(); }

// Bodies alone in the hall's own light, each from three sides, nobody awake.   npx vite build first
//   node bench/portrait.mjs OUT [--kinds 4,5] [--dist dist] [--eye 0.42] [--at 44,84] [--gap 1.7] [--w 1920 --h 1080] [--webgl] [--tier high]
import fs from 'node:fs'; import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, gl = a.includes('--webgl');
fs.mkdirSync(a[0], { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(gl);
try {
  const { page, log } = await open(browser, `${site.url}?still&tier=${opt('tier', 'high')}&seed=1207&class=mourner${gl ? '&webgl' : ''}`, +opt('w', 1920), +opt('h', 1080));
  for (const kind of opt('kinds', '4,5').split(',').map(Number)) {
    await page.evaluate(async ([x, z, kind, eye, gap, back]) => {
      const cm = window.__cm, { g, T } = cm, C = window.candlemourn.components, p = g.player, o = new Float32Array(2); g.ps.godMode = true;
      const clear = () => { const q = g.world.query(C.Fighter, C.Health); for (let i = q.count - 1; i >= 0; i--) { const e = q.ids[i]; if (e !== p && C.Fighter.side[e] === 1) g.world.kill(e); } }; clear();
      g.nav.nearestFree(x, z, 0.5, o); const at = [o[0], o[1]]; T.x[p] = T.px[p] = at[0]; T.z[p] = T.pz[p] = at[1]; cm.rig.snap(...at); cm.rig.eye = eye;
      for (let i = 0; i < 40; i++) { await cm.tick(false, false); clear(); }
      // The camera looks from +x +z: a row across the picture, and a quarter turn each.
      const s = Math.SQRT1_2 * gap; for (let i = -1; i < 2; i++) cm.spawnEnemy(g, kind, at[0] + i * s - 0.5, at[1] - i * s - 0.5, Math.PI / 4 + (i + 1) * 2.1, -1, 'idle', 3);
      T.x[p] = T.px[p] = at[0] + 3.4; T.z[p] = T.pz[p] = at[1] + 3.4; for (let i = 0; i < 6; i++) await cm.tick(false, false); cm.rig.snap(at[0] - back, at[1] - back); await cm.advance(0.001);
    }, [...opt('at', '44,84').split(',').map(Number), kind, +opt('eye', kind === 5 ? 0.62 : 0.42), kind === 5 ? 2.7 : +opt('gap', 1.7), +opt('back', kind === 5 ? 1.6 : 1.5)]);
    await page.screenshot({ path: `${a[0]}/body-${kind}.png`, timeout: 120000, style: '#loading,#ui{display:none!important}' }); console.log('body', kind);
  }
  const bad = log.filter((l) => !/preload|KTX2/.test(l)); if (bad.length) console.log([...new Set(bad)].slice(0, 5).join('\n'));
} finally { await browser.close(); site.close(); }

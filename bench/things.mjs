// What stands about in a place, each thing where it stands, side by side on one sheet: for finding what looks poorest.   npx vite build first
//   node bench/things.mjs OUT.png --area weir --names bench,table,crate [--dist dist] [--eye 0.5] [--w 400 --h 320] [--cols 4] [--q ""] [--quiet: nobody of the dead]
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, gl = a.includes('--webgl'), W = +opt('w', 400), H = +opt('h', 320), tiles = [];
const site = await serve(opt('dist', 'dist')), browser = await launch(gl), t0 = Date.now();
try {
  const { page, log } = await open(browser, `${site.url}?still&tier=high&seed=${opt('seed', '1207')}&class=mourner&area=${opt('area', 'abbey')}&${opt('q', '')}${gl ? '&webgl' : ''}`, 1280, 720);
  await page.evaluate(() => window.__cm.presenters.find((p) => p.name === 'dungeon').sharpen());
  for (const name of opt('names', 'bench,table,crate').split(',')) {
    const at = await page.evaluate(async ([name, eye]) => {
      const cm = window.__cm, { g, T } = cm, C = window.candlemourn.components, p = g.player, P = g.dungeon.pieces, N = g.dungeon.pieceNames, o = new Float32Array(2); g.ps.godMode = true;
      const all = []; for (let i = 0; i < P.count; i++) if (N[P.piece[i]] === name) all.push(i); if (!all.length) return null; const i = all[Math.floor(all.length / 2)], x = P.x[i], z = P.z[i];
      const clear = () => { const q = g.world.query(C.Fighter, C.Health); for (let k = q.count - 1; k >= 0; k--) { const e = q.ids[k]; if (e !== p && C.Fighter.side[e] === 1) g.world.kill(e); } };
      g.nav.nearestFree(x + 1.3, z + 1.3, 0.45, o); if (Math.hypot(o[0] - x, o[1] - z) > 5) g.nav.nearestFree(x, z, 0.45, o); T.x[p] = T.px[p] = o[0]; T.z[p] = T.pz[p] = o[1]; cm.rig.eye = eye; cm.rig.snap(x, z); for (let k = 0; k < 24; k++) { clear(); await cm.tick(false, false); } T.x[p] = T.px[p] = o[0]; T.z[p] = T.pz[p] = o[1]; cm.rig.snap(x, z); await cm.advance(0.001); return [x, z, all.length];
    }, [name, +opt('eye', 0.5)]);
    if (!at) { console.log(name, 'stands nowhere here'); continue; }
    const f = `${opt('out', a[0])}.${tiles.length}.png`; await page.screenshot({ path: f, timeout: 180000, style: '#loading,#ui{display:none!important}', clip: { x: 640 - W / 2, y: 360 - H / 2 - 20, width: W, height: H } }); tiles.push(f); console.log(tiles.length, name, at.map((v) => +v.toFixed(1)).join(' '), ((Date.now() - t0) / 1000).toFixed(0), 's');
  }
  const bad = log.filter((l) => !/preload|KTX2/.test(l)); if (bad.length) console.log([...new Set(bad)].slice(0, 5).join('\n'));
} finally { await browser.close(); site.close(); }
execFileSync('python3', ['-c', 'import sys;from PIL import Image as I;f=sys.argv[3:];t=[I.open(x) for x in f];c=min(int(sys.argv[2]),len(t));w,h=t[0].size;o=I.new("RGB",(w*c,h*-(-len(t)//c)));[o.paste(x,(i%c*w,i//c*h)) for i,x in enumerate(t)];o.save(sys.argv[1])', a[0], opt('cols', '4'), ...tiles]); for (const f of tiles) fs.unlinkSync(f); console.log(a[0]);

// Farthing beside her: what he looks like dry and dressed, wet, and as he was found.   npx vite build first
// With --model anything else that lies about in his place (17 a headstone, 18 a skep, 19 the bell's frame, 34 the long table).
//   node bench/dog.mjs OUT.png [--dist dist] [--clips idle:0,walk:.2:90] [--eye 0.4] [--scarf 2] [--wild] [--class eater] [--q area=school] [--at 44,84] [--w 460 --h 400] [--webgl]
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, gl = a.includes('--webgl'), W = +opt('w', 460), H = +opt('h', 400);
const site = await serve(opt('dist', 'dist')), browser = await launch(gl), tiles = [];
try {
  const { page, log } = await open(browser, `${site.url}?still&dog=6&tier=${opt('tier', 'high')}&seed=1207&class=${opt('class', 'mourner')}&${opt('q', '')}${gl ? '&webgl' : ''}`, 1280, 720);
  let n = 0;
  for (const c of opt('clips', 'idle:0:20,idle:.9:110,walk:.2:90,run:.1:60,sit:.9:30,death:1.4:60').split(',')) {
    const [clip, t = 0, turn = 0, scarf = opt('scarf', '2')] = c.split(':');
    await page.evaluate(async ([x, z, clip, t, turn, eye, scarf, wild, model]) => {
      const cm = window.__cm, { g, T } = cm, C = window.candlemourn.components, p = g.player, o = new Float32Array(2); g.ps.godMode = true; cm.rig.eye = eye;
      const clear = () => { const q = g.world.query(C.Fighter, C.Health); for (let i = q.count - 1; i >= 0; i--) { const e = q.ids[i]; if (e !== p && C.Fighter.side[e] === 1) g.world.kill(e); } }; clear();
      g.nav.nearestFree(x, z, 0.5, o); T.x[p] = T.px[p] = o[0] - 0.9; T.z[p] = T.pz[p] = o[1] - 0.9; cm.rig.snap(o[0], o[1]); for (let i = 0; i < 40; i++) { await cm.tick(false, false); clear(); }
      g.home.register.counts['dog.scarf'] = scarf; let e = g.world.deref(cm.farthing.ref); if (wild) { T.x[e] = T.px[e] = o[0] - 9; e = cm.spawnEnemy(g, 31, o[0], o[1], 0, -1, 'idle', 3); }
      T.x[p] = T.px[p] = o[0] - 0.9; T.z[p] = T.pz[p] = o[1] - 0.9; T.x[e] = T.px[e] = o[0]; T.z[e] = T.pz[e] = o[1]; T.rot[e] = T.prot[e] = Math.PI / 4 + turn * Math.PI / 180; C.Model.dissolve[e] = 0; if (model) C.Model.id[e] = model; C.Anim.clip[e] = clip; C.Anim.time[e] = t; C.Anim.blend[e] = 1; C.Anim.loop[e] = 0; C.Anim.rate[e] = 0; cm.rig.snap(o[0], o[1]); await cm.advance(0.0001);
    }, [...opt('at', '44,84').split(',').map(Number), CLIPS(clip), +t, +turn, +opt('eye', 0.4), +scarf, a.includes('--wild'), +opt('model', 0)]);
    const f = `${a[0]}.${n++}.png`; await page.screenshot({ path: f, timeout: 120000, style: '#loading,#ui{display:none!important}', clip: { x: 640 - W / 2, y: 360 - H / 2 - 20, width: W, height: H } }); tiles.push(f);
  }
  const bad = log.filter((l) => !/preload|KTX2/.test(l)); if (bad.length) console.log([...new Set(bad)].slice(0, 5).join('\n'));
} finally { await browser.close(); site.close(); }
function CLIPS(k) { const m = /const CLIPS = \[([\s\S]*?)\]/.exec(fs.readFileSync(new URL('../src/game/ids.ts', import.meta.url), 'utf8'))[1].match(/'\w+'/g), i = m.indexOf(`'${k}'`); if (i < 0) throw new Error(`no clip ${k}`); return i; }
execFileSync('python3', ['-c', 'import sys;from PIL import Image as I;f=sys.argv[2:];t=[I.open(x) for x in f];c=min(3,len(t));w,h=t[0].size;o=I.new("RGB",(w*c,h*-(-len(t)//c)));[o.paste(x,(i%c*w,i//c*h)) for i,x in enumerate(t)];o.save(sys.argv[1])', a[0], ...tiles]); for (const f of tiles) fs.unlinkSync(f); console.log(a[0]);

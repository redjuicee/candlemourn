// One body from close by, in the staged fight's own light: the hero turned round, and some moments of her clips.   npx vite build first
//   node bench/turn.mjs OUT.png [--dist dist] [--faces 0.8,2.4,3.9,5.5] [--clips idle,run:0.2,reap1:0.18] [--fov 11] [--eye 1] [--w 480 --h 900] [--at 44,84] [--class mourner]
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = path.resolve(a[0]), at = opt('at', '44,84').split(',').map(Number), faces = opt('faces', '0.8,2.4,3.9,5.5').split(',').map(Number), clips = opt('clips', 'idle').split(','), w = +opt('w', 480), h = +opt('h', 900);
const CLIPS = { idle: 0, walk: 1, run: 2, hit: 3, death: 4 };
const site = await serve(opt('dist', 'dist')), browser = await launch(a.includes('--webgl')), t0 = Date.now(), pics = [];
try {
  const { page, log } = await open(browser, `${site.url}?still&ui&tier=high&seed=1207&class=${opt('class', 'mourner')}`, w, h);
  await page.evaluate(async ([x, z, fov]) => {
    const cm = window.__cm, { g, T } = cm, p = g.player, o = new Float32Array(2); g.ps.godMode = true; g.ps.level = 20; g.nav.nearestFree(x, z, 0.5, o); T.x[p] = T.px[p] = o[0]; T.z[p] = T.pz[p] = o[1]; cm.rig.snap(o[0], o[1]); cm.rig.camera.fov = fov; cm.rig.camera.updateProjectionMatrix();
    for (let i = 0; i < 40; i++) await cm.tick(false, false); cm.presenters.find((q) => q.name === 'dungeon').sharpen();
  }, [...at, +opt('fov', 11)]);
  for (const c of clips) for (const f of faces) {
    const [name, sec] = c.split(':');
    await page.evaluate(async ([name, sec, face, n]) => {
      const cm = window.__cm, C = window.candlemourn.components, A = C.Anim, T = cm.T, p = cm.g.player; cm.rig.eye = 1; const k = Number.isFinite(+name) ? +name : n; if (k !== undefined) { A.clip[p] = A.prevClip[p] = k; A.time[p] = A.prevTime[p] = +(sec ?? 0); A.rate[p] = 0; A.blend[p] = 1; }
      T.rot[p] = T.prot[p] = face; await cm.advance(0.0001);
    }, [name, sec, f, CLIPS[name]]);
    const file = `/tmp/turn_${process.pid}_${pics.length}.png`; await page.screenshot({ path: file, timeout: 120000, clip: { x: 0, y: Math.round(h * 0.38), width: w, height: Math.round(h * 0.62) }, style: '#loading,#ui{display:none!important}' }); pics.push(file); console.log(c, f, ((Date.now() - t0) / 1000).toFixed(0), 's');
  }
  if (log.length) console.log([...new Set(log)].slice(0, 5).join('\n'));
} finally { await browser.close(); site.close(); }
fs.mkdirSync(path.dirname(out), { recursive: true }); execFileSync('montage', [...pics, '-tile', `${faces.length}x`, '-geometry', '+2+2', '-background', '#000', out]); console.log(out);

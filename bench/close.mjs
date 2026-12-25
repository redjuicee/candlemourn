// Bodies from close by, one after another on one page: as near as the photo key goes, and nearer still for faces.   npx vite build first
//   node bench/close.mjs OUT.png [--dist dist] [--who mourner,osmer,ida] [--faces 0.8] [--zoom 1] [--up 0] [--w 520 --h 620] [--at 44,84 | --at keeper,: the middle of the keeper's own floor, or keeper,:3,-2 beside it] [--q area=field] [--webgl] [--tier high] [--clip 0:0.3] [--second]
// At --zoom 1 a pixel is as large on the body as in a picture of 1080 lines at the photo key's nearest; 3 is three times as near, 0.49 the ordinary one. --up lifts what is looked at (metres). A name may bring its own turn and lift: osmer:2.4:1.6
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, gl = a.includes('--webgl'), W = +opt('w', 520), H = +opt('h', 620), FILES = /MODEL_FILES = \[([\s\S]*?)\]/.exec(fs.readFileSync(new URL('../src/game/ids.ts', import.meta.url), 'utf8'))[1].match(/'[\w-]+'/g).map((s) => s.slice(1, -1));
const site = await serve(opt('dist', 'dist')), browser = await launch(gl), tiles = [], t0 = Date.now();
try {
  const { page, log } = await open(browser, `${site.url}?still&tier=${opt('tier', 'high')}&seed=1207&class=${opt('class', 'mourner')}&${opt('q', '')}${gl ? '&webgl' : ''}`, W, H); console.log('stands', ((Date.now() - t0) / 1000).toFixed(0), 's');
  await page.evaluate(async ([x, z, mx = 0, mz = 0]) => { const cm = window.__cm, { g } = cm, o = new Float32Array(2); g.ps.godMode = true; if (!Number.isFinite(x)) { const l = g.dungeon.arenaLamps, d = g.dungeon.boss; x = l.length ? l.reduce((s, v) => s + v.x, 0) / l.length : d.x; z = l.length ? l.reduce((s, v) => s + v.z, 0) / l.length : d.z; x += mx; z += mz; } g.nav.nearestFree(x, z, 0.5, o); window.at = [o[0], o[1]]; const T = cm.T, p = g.player; T.x[p] = T.px[p] = o[0]; T.z[p] = T.pz[p] = o[1]; cm.rig.snap(o[0], o[1]); for (let i = 0; i < 40; i++) await cm.tick(false, false); }, opt('at', '44,84').split(/[,:]/).map(Number));
  for (const who of opt('who', 'mourner').split(',')) for (const f of opt('faces', '0.8').split(',')) for (const zoom of opt('zoom', '1').split(',')) {
    const [name, own, high] = who.split(':'), id = FILES.indexOf(name); if (id < 0) throw new Error(`nobody is called ${name}`);
    await page.evaluate(async ([id, face, zoom, up, H, clip, t]) => {
      const cm = window.__cm, { g, T } = cm, C = window.candlemourn.components, p = g.player, [x, z] = window.at, ch = cm.presenters.find((q) => q.fetch && q.meshes), hero = [0, 12, 13, 14, 15, 16].includes(id) || window.heroes?.includes(id);
      const q = g.world.query(C.Fighter, C.Health); for (let i = q.count - 1; i >= 0; i--) { const e = q.ids[i]; if (e !== p && C.Fighter.side[e] === 1) g.world.kill(e); }
      for (let i = 0; i < 70; i++) await cm.tick(false, false);   // what a death throws up has burnt out
      window.mine ??= C.Model.id[p]; if (!ch.meshes[id]) await ch.fetch(cm.view, [id]);
      let e = p; C.Model.id[p] = window.mine; T.x[p] = T.px[p] = x; T.z[p] = T.pz[p] = z;
      if (ch.dyes[id]) C.Model.id[p] = id; else { e = cm.spawnEnemy(g, 1, x, z, 0, -1, 'idle', 3); T.x[p] = T.px[p] = x + 5; T.z[p] = T.pz[p] = z + 5; C.Model.id[e] = id; C.Model.scale[e] = 1; }
      T.x[e] = T.px[e] = x; T.z[e] = T.pz[e] = z; T.rot[e] = T.prot[e] = face; C.Anim.clip[e] = C.Anim.prevClip[e] = clip; C.Anim.time[e] = C.Anim.prevTime[e] = t; C.Anim.blend[e] = 1; C.Anim.rate[e] = 0; C.Model.dissolve[e] = 0;
      Object.assign(cm.rig, { candleX: NaN, last: 0, meet: 0, wide: 0, pull: 0 }); cm.rig.eye = 0.494; cm.rig.asideX = x - T.x[p]; cm.rig.asideZ = z - T.z[p]; cm.rig.snap(T.x[p], T.z[p]); const c = cm.rig.camera; c.fov = 2 * Math.atan(Math.tan(16 * Math.PI / 180) * H / 1080 / zoom) * 180 / Math.PI; c.updateProjectionMatrix();
      const s = Math.SQRT1_2 * up; cm.rig.asideX -= s; cm.rig.asideZ -= s; await cm.advance(0.0001); await cm.advance(0.0001);
    }, [id, +(own ?? f), +zoom, +(high ?? opt('up', 0)), H, ...opt('clip', '0:0.3').split(':').map(Number)]);
    const file = `/tmp/close_${process.pid}_${tiles.length}.png`; await page.screenshot({ path: file, timeout: 180000, style: '#loading,#ui{display:none!important}' }); tiles.push(file); console.log(who, f, zoom, ((Date.now() - t0) / 1000).toFixed(0), 's');
  }
  const bad = [...new Set(log)].filter((l) => !/preload|KTX2/.test(l)); if (bad.length) console.log(bad.slice(0, 6).join('\n'));
} finally { await browser.close(); site.close(); }
fs.mkdirSync(path.dirname(path.resolve(a[0])), { recursive: true }); execFileSync('montage', [...tiles, '-tile', `${opt('cols', Math.min(tiles.length, 4))}x`, '-geometry', '+2+2', '-background', '#000', a[0]]); for (const t of tiles) fs.unlinkSync(t); console.log(a[0]);

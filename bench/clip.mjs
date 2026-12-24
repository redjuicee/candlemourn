// A short film of the staged fight at the game's own camera, drawn picture by picture (so it says nothing about speed).   npx vite build first
//   node bench/clip.mjs out.mp4 [--dist dist] [--s 7] [--w 1280 --h 720] [--ui] [--dawn 2.5,6: the sun comes up between these seconds]      needs ffmpeg
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = path.resolve(a[0]), dir = `${out}.frames`, n = Math.round(+opt('s', 7) * 30), t0 = Date.now();
const up = opt('dawn', '').split(',').map(Number), dawnAt = (t) => up.length < 2 ? null : Math.min(1, Math.max(0, (t - up[0]) / (up[1] - up[0])));
fs.mkdirSync(dir, { recursive: true }); const site = await serve(opt('dist', 'dist')), browser = await launch(false);
try {
  const { page } = await open(browser, `${site.url}?still&ui&tier=high&seed=1207&class=mourner`, +opt('w', 1280), +opt('h', 720));
  await page.evaluate(async () => {
    const cm = window.__cm, { g, T } = cm, C = window.candlemourn.components, p = g.player, o = new Float32Array(2); g.ps.godMode = true; g.ps.level = 6; if (g.home) g.home.ways = 0; g.ps.unlocked.fill(1);
    g.nav.nearestFree(46, 82, 0.5, o); const at = [o[0], o[1]]; T.x[p] = T.px[p] = at[0]; T.z[p] = T.pz[p] = at[1]; cm.rig.snap(...at);
    const clear = () => { const q = g.world.query(C.Fighter, C.Health); for (let i = q.count - 1; i >= 0; i--) { const e = q.ids[i]; if (e !== p && C.Fighter.side[e] === 1) g.world.kill(e); } };
    clear(); for (let i = 0; i < 200; i++) { await cm.tick(false, false); if (i % 20 === 0) { clear(); await new Promise((f) => setTimeout(f, 0)); } }
    const kinds = [1, 2, 1, 1, 4, 2, 1, 1, 2, 1, 1, 4, 1, 2, 1, 1];
    for (let i = 0; i < 16; i++) { const k = i * 2.4 + 0.3, r = 3.2 + Math.sqrt(i) * 1.05; g.nav.nearestFree(at[0] + Math.sin(k) * r, at[1] + Math.cos(k) * r, 0.45, o); const e = cm.spawnEnemy(g, kinds[i], o[0], o[1], Math.atan2(at[0] - o[0], at[1] - o[1]), -1, 'idle', 3); if (e >= 0) cm.wake(g, e, 0); }
    // Swings at whoever is nearest, with a skill now and then: [second, button, how long].
    const PLAN = [[1.15, 2, 0.05], [2.4, 8, 0.05], [3.6, 16, 0.05], [4.6, 4, 0.7], [5.6, 32, 0.05]]; let t = 0;
    window.go = async () => {
      for (let s = 0; s < 2; s++) {
        let best = -1, d = 9; const q = g.world.query(C.Fighter, C.Health); for (let i = 0; i < q.count; i++) { const e = q.ids[i], r = Math.hypot(T.x[e] - T.x[p], T.z[e] - T.z[p]); if (C.Fighter.side[e] === 1 && !g.world.has(e, C.Corpse) && r < d) { d = r; best = e; } }
        if (best >= 0) { g.input.aimX = T.x[best]; g.input.aimZ = T.z[best]; }
        const now = PLAN.find(([at, , f]) => t >= at && t < at + f), was = g.input.held; if (now) { g.ps.flame = g.ps.flameMax; g.ps.cooldown.fill(0); }
        g.input.held = now ? now[1] : t > 0.35 && d < 2.6 ? 257 : d < 9 && t > 0.35 ? 1 : 0; g.input.pressed = g.input.held & ~was; t += 1 / 60; await cm.tick(false, false);
      }
      await cm.advance(0);
    };
  });
  for (let i = 0; i < n; i++) { await page.evaluate((d) => { if (d !== null) { const m = window.__cm.mood; m.held = true; m.dawn = d; } return window.go(); }, dawnAt(i / 30)); await page.screenshot({ path: `${dir}/${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 95, timeout: 120000, style: a.includes('--ui') ? '#loading{display:none!important}' : '#loading,#ui{display:none!important}' }); if (i % 30 === 0) console.log(i, ((Date.now() - t0) / 1000).toFixed(0), 's'); }
} finally { await browser.close(); site.close(); }
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', `${dir}/%04d.jpg`, '-c:v', 'libx264', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]); console.log(out);

// Osmer in the Keeping, from the game's own camera, at any hour of the morning: for judging him, his flame, his warnings and the sun together.   npx vite build first
//   node bench/keeping.mjs OUT [--dist dist] [--dawn 0,0.5,1] [--only alone,sweep,floor,reach,snuff,frenzy,down] [--eye 1] [--w 1280 --h 720] [--seed 1207] [--ui] [--q ""]
import fs from 'node:fs'; import { Clip } from '../src/game/ids.ts'; import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0], t0 = Date.now(), sec = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`;
const dawns = opt('dawn', '0,0.5,1').split(',').map(Number), only = opt('only', 'alone,sweep,floor').split(',');
/** By name: the clip's name, seconds into it, the part of the fight. */
const SHOTS = { sweep: ['attack', 0.66, 1], hit: ['attack', 0.86, 1], floor: ['attack2', 0.98, 1], broken: ['attack2', 1.25, 1], reach: ['reach', 0.5, 1], snuff: ['snuffout', 1.0, 2], frenzy: ['frenzy', 0.25, 3] };
fs.mkdirSync(out, { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(a.includes('--webgl'));
try {
  const { page, log } = await open(browser, `${site.url}?still&ui&tier=${opt('tier', 'high')}&seed=${opt('seed', '1207')}&class=mourner${a.includes('--webgl') ? '&webgl' : ''}${opt('q', '') && '&' + opt('q', '')}`, +opt('w', 1280), +opt('h', 720));
  await page.evaluate(async () => {
    const cm = window.__cm, { g, T } = cm, p = g.player, l = g.dungeon.arenaLamps; g.ps.godMode = true; g.ps.level = 6;
    window.put = (x, z) => { T.x[p] = T.px[p] = x; T.z[p] = T.pz[p] = z; }; window.who = () => g.world.deref(g.level.boss);
    window.mid = { x: l.reduce((s, v) => s + v.x, 0) / l.length, z: l.reduce((s, v) => s + v.z, 0) / l.length }; window.put(window.mid.x + 2, window.mid.z + 3); cm.rig.snap(window.mid.x + 2, window.mid.z + 3);
    for (let i = 0; i < 40; i++) await cm.tick(false, false);
    cm.presenters.find((q) => q.name === 'dungeon').sharpen();
  });
  const shot = async (name) => {
    for (const d of dawns) {
      await page.evaluate(async ([d, eye]) => { const cm = window.__cm; cm.mood.held = true; cm.mood.dawn = d; cm.rig.eye = eye; await cm.advance(0.004); await cm.advance(0.004); }, [d, +opt('eye', 1)]);
      await page.screenshot({ path: `${out}/${name}-${d}.png`, timeout: 120000, style: a.includes('--ui') ? '#loading{display:none!important}' : '#loading,#ui{display:none!important}' });
    }
    console.log(name, sec(), await page.evaluate(() => { const cm = window.__cm, R = cm.view.renderer.info; R.reset(); cm.view.pipeline.render(cm.view.scene, cm.view.fxScene, cm.rig.camera); return JSON.stringify({ calls: R.render.drawCalls, tris: R.render.triangles, mb: Math.round(R.memory.total / 1048576) }); }));
  };
  // He stands up and says what he has to say; she keeps a little way off, at the side the camera looks from, so that he faces it.
  const until = (clip, at, part) => page.evaluate(async ([want, at, part]) => {
    const cm = window.__cm, { g, T } = cm, C = window.candlemourn.components;
    for (let i = 0; i < 60 * 90; i++) {
      const e = window.who(); if (e >= 0) {
        if (g.level.bossPhase < part && g.level.bossPhase > 0 && i % 60 === 0) C.Health.hp[e] = C.Health.max[e] * (part === 2 ? 0.6 : 0.3);
        const s = window.off ?? [2.2, 2.6], tx = T.x[e] + s[0], tz = T.z[e] + s[1], ox = tx - T.x[g.player], oz = tz - T.z[g.player], d = Math.hypot(ox, oz) || 1, v = Math.min(d, 0.09);
        window.put(T.x[g.player] + ox / d * v, T.z[g.player] + oz / d * v);
        if (g.level.bossPhase >= part && C.Anim.clip[e] === want && C.Anim.time[e] >= at && C.Anim.time[e] < at + 0.12) break;
      }
      await cm.tick(false, false); if (i % 120 === 0) await new Promise((f) => setTimeout(f, 0));
    }
    // What shows goes on with it: the camera, the flames, the wax in the air.
    const e = window.who(); cm.rig.snap((T.x[g.player] + T.x[e]) / 2, (T.z[g.player] + T.z[e]) / 2); return `${g.level.bossPhase}`;
  }, [Clip[clip], at, part]);
  if (only.includes('alone')) { await until('idle', 0.4, 1); await shot('alone'); }
  for (const k of only) if (SHOTS[k]) { console.log(k, 'part', await until(...SHOTS[k])); await shot(k); }
  if (log.length) console.log([...new Set(log)].slice(0, 8).join('\n'));
} finally { await browser.close(); site.close(); }

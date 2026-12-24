// The Long Field from the game's own camera, quiet: its ground, its light, its bodies, always at the same spots.   npx vite build first
//   node bench/field.mjs OUT [--dist dist] [--only gap,head,corn,barn,yard,top,far,fight,near,row,keeper] [--js "code with cm before the pictures"] [--w 1280 --h 720] [--ui] [--tier high] [--webgl] [--seed 1207] [--late 0..2] [--eye 1] [--kinds 25,25,26,27]
import fs from 'node:fs'; import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0], gl = a.includes('--webgl'), only = opt('only', 'gap,head,corn,barn,yard,top').split(',');
const SPOTS = { gap: [105, 71], lane: [96, 51], head: [66, 45], corn: [39, 12], barn: [43, 72], yard: [90, 35], top: [15, 43], row: [66, 45], fight: [66, 47], near: [66, 47], heavy: [66, 47], keeper: [14, 47], tree: [70, 41], last: [41, 43], far: [66, 18] };
fs.mkdirSync(out, { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(gl), t0 = Date.now();
try {
  const { page, log } = await open(browser, `${site.url}?still&ui&area=field&tier=${opt('tier', 'high')}&seed=${opt('seed', '1207')}&class=${opt('class', 'mourner')}${gl ? '&webgl' : ''}${opt('q', '') && '&' + opt('q', '')}`, +opt('w', 1280), +opt('h', 720));
  await page.evaluate(async ([js, late]) => {
    const cm = window.__cm, { g, T } = cm, C = window.candlemourn.components, p = g.player; g.ps.godMode = true; g.ps.level = 6; if (late) g.level.evening = late;
    window.clear = () => { const q = g.world.query(C.Fighter, C.Health); for (let i = q.count - 1; i >= 0; i--) { const e = q.ids[i]; if (e !== p && C.Fighter.side[e] === 1 && g.world.deref(g.level.boss) !== e) g.world.kill(e); } };
    window.put = (x, z) => { T.x[p] = T.px[p] = x; T.z[p] = T.pz[p] = z; };
    cm.presenters.find((q) => q.name === 'dungeon').sharpen(); if (js) (0, eval)(`((cm) => { ${js} })`)(cm);
  }, [opt('js', ''), +opt('late', 0)]);
  for (const name of only) {
    const got = await page.evaluate(async ([name, x, z, eye, kinds]) => {
      const cm = window.__cm, { g, T } = cm, C = window.candlemourn.components, o = new Float32Array(2), S = Math.SQRT1_2; window.clear(); g.nav.nearestFree(x, z, 0.5, o); const [X, Z] = o; window.put(X, Z); cm.rig.snap(X, Z); cm.rig.eye = eye; g.input.held = 0;
      for (let i = 0; i < 50; i++) { await cm.tick(false, false); window.clear(); }
      if (name === 'row') {
        const list = kinds.length ? kinds : [25, 25, 25, 26, 27]; let at = -(list.length - 1) / 2 * 1.5; for (const [i, k] of list.entries()) { cm.spawnEnemy(g, k, X + at * S - 1, Z - at * S - 1, Math.PI / 4 + (i % 3 - 1) * 0.7, -1, 'idle', 3); at += 1.5; }
        window.put(X + 6, Z + 6); for (let i = 0; i < 14; i++) await cm.tick(false, false); cm.rig.snap(X - 2.4, Z - 2.4); cm.rig.eye = eye < 1 ? eye : 0.5;
      } else if (/fight|near|heavy/.test(name)) {
        const list = kinds.length ? kinds : [25, 25, 26, 25, 25, 27, 25, 25], many = name === 'heavy' ? 60 : 14;
        for (let i = 0; i < many; i++) { const k = i * 2.4 + 0.6, r = 1.9 + Math.sqrt(i) * (many > 20 ? 0.95 : 0.8); g.nav.nearestFree(X + Math.sin(k) * r, Z + Math.cos(k) * r, 0.45, o); const e = cm.spawnEnemy(g, list[i % list.length], o[0], o[1], Math.atan2(X - o[0], Z - o[1]), -1, 'idle', 3); if (e >= 0) { cm.wake(g, e, 0); C.Health.hp[e] = C.Health.max[e] = 1e4; } }
        g.input.aimX = X + 1.6; g.input.aimZ = Z + 1.2; for (let i = 0; i < 74; i++) { g.input.held = 257; if (i === 0) g.input.pressed = 257; await cm.tick(false, false); if (i % 20 === 0) await new Promise((f) => setTimeout(f, 0)); }
        if (name === 'near') cm.rig.eye = 0.494;
      } else window.put(X, Z);
      if (name !== 'row') cm.rig.snap(T.x[g.player], T.z[g.player]);
      await cm.advance(0.02); const R = cm.view.renderer.info; R.reset(); cm.view.pipeline.render(cm.view.scene, cm.view.fxScene, cm.rig.camera);
      return { at: [Math.round(X), Math.round(Z)], calls: R.render.drawCalls, tris: R.render.triangles, mb: Math.round(R.memory.total / 1048576) };
    }, [name, ...SPOTS[name], +opt('eye', 1), opt('kinds', '').split(',').filter(Boolean).map(Number)]);
    await page.screenshot({ path: `${out}/${name}.png`, timeout: 180000, style: a.includes('--ui') ? '#loading{display:none!important}' : '#loading,#ui{display:none!important}' });
    console.log(name, JSON.stringify(got), ((Date.now() - t0) / 1000).toFixed(0), 's');
  }
  const bad = log.filter((l) => !/preload/.test(l)); if (bad.length) console.log([...new Set(bad)].slice(0, 8).join('\n'));
} finally { await browser.close(); site.close(); }

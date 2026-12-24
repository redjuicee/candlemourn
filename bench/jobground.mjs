// The grounds of the small jobs, the Long Way Home and the Night of the Notice from the game's own camera, always at the same spots.   npx vite build first
//   node bench/jobground.mjs OUT --job toll [--area snow] [--only mid,far,side,fight,near] [--dist dist] [--seed 3] [--w 1280 --h 720] [--at "dx,dz[,eye];..."] [--room 4] [--js "code with cm"] [--webgl] [--tier high] [--ui] [--nocost]
// Offsets are metres from the middle of the ground (of a room of the road, with --room), in the world's own axes; the camera looks towards -x, -z.
import fs from 'node:fs'; import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0], gl = a.includes('--webgl'), job = opt('job', 'toll');
const SPOTS = { mid: [0, 1], far: [-5.5, -5.5], side: [6, -5], left: [-6, 6], fight: [0, 1], near: [0, 1], heavy: [0, 1] };
fs.mkdirSync(out, { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(gl), t0 = Date.now();
try {
  const { page, log } = await open(browser, `${site.url}?still&ui&job=${job}&round=${opt('round', '1')}&tier=${opt('tier', 'high')}&seed=${opt('seed', '3')}&class=${opt('class', 'mourner')}${opt('area') ? `&area=${opt('area')}` : ''}${gl ? '&webgl' : ''}${opt('q', '') && '&' + opt('q', '')}`, +opt('w', 1280), +opt('h', 720));
  console.log('open', ((Date.now() - t0) / 1000).toFixed(0), 's', await page.evaluate((js) => {
    const cm = window.__cm, { g, T } = cm, C = window.candlemourn.components, p = g.player; g.ps.godMode = true;
    window.clear = () => { const q = g.world.query(C.Fighter, C.Health); for (let i = q.count - 1; i >= 0; i--) { const e = q.ids[i]; if (e !== p && C.Fighter.side[e] === 1) g.world.kill(e); } };
    window.put = (x, z) => { T.x[p] = T.px[p] = x; T.z[p] = T.pz[p] = z; };
    cm.presenters.find((q) => q.name === 'dungeon').sharpen(); if (js) (0, eval)(`((cm) => { ${js} })`)(cm);
    const d = g.dungeon; return JSON.stringify({ job: d.job && { x: d.job.x, z: d.job.z, r: d.job.r }, area: d.area, rooms: d.road ? d.road.rooms.map((r) => `${r.x},${r.z} ${r.w}x${r.d}`) : d.rooms.length });
  }, opt('js', '')));
  const list = opt('at') ? opt('at').split(';').map((s, i) => [`at${i}`, ...s.split(',').map(Number)]) : opt('only', 'mid,far,side,fight,near').split(',').map((n) => [n, ...SPOTS[n]]);
  for (const rooms of opt('room', '-1').split(',').map(Number)) for (const [name, x, z, eye] of list) {
    const got = await page.evaluate(async ([name, dx, dz, eye, room, cost]) => {
      const cm = window.__cm, { g, T } = cm, C = window.candlemourn.components, o = new Float32Array(2), mid = room < 0 ? g.dungeon.job : g.dungeon.road.rooms[room]; window.clear(); g.nav.nearestFree(mid.x + dx, mid.z + dz, 0.5, o); const [X, Z] = o; window.put(X, Z); cm.rig.snap(X, Z); cm.rig.eye = eye; g.input.held = 0;
      for (let i = 0; i < 40; i++) { await cm.tick(false, false); window.clear(); }
      if (/fight|near|heavy/.test(name)) {
        const kinds = { 0: [1, 2, 1, 4, 2, 1, 2], 1: [21, 21, 22, 21, 23, 21, 22], 2: [25, 25, 26, 25, 25, 27, 25], 3: [30, 30, 29, 30], 4: [35, 35, 36, 35] }[g.dungeon.area ?? 0] ?? [1], many = name === 'heavy' ? 60 : 14;
        for (let i = 0; i < many; i++) { const k = i * 2.4 + 0.6, r = 1.9 + Math.sqrt(i) * (many > 20 ? 0.95 : 0.8); g.nav.nearestFree(X + Math.sin(k) * r, Z + Math.cos(k) * r, 0.45, o); const e = cm.spawnEnemy(g, kinds[i % kinds.length], o[0], o[1], Math.atan2(X - o[0], Z - o[1]), -1, 'idle', 3); if (e >= 0) { cm.wake(g, e, 0); C.Health.hp[e] = C.Health.max[e] = 1e4; } }
        g.input.aimX = X + 1.6; g.input.aimZ = Z + 1.2; for (let i = 0; i < 74; i++) { g.input.held = 257; if (i === 0) g.input.pressed = 257; await cm.tick(false, false); if (i % 20 === 0) await new Promise((f) => setTimeout(f, 0)); }
        if (name === 'near') cm.rig.eye = 0.494;
      } else window.put(X, Z);
      cm.rig.snap(T.x[g.player], T.z[g.player]);
      await cm.advance(0.02); const R = cm.view.renderer.info; if (cost) { R.reset(); cm.view.pipeline.render(cm.view.scene, cm.view.fxScene, cm.rig.camera); } // what one picture costs, if it was asked for: it takes another one
      return { at: [Math.round(X), Math.round(Z)], calls: R.render.drawCalls, tris: R.render.triangles, mb: Math.round(R.memory.total / 1048576) };
    }, [name, x, z, eye ?? +opt('eye', 1), rooms, !a.includes('--nocost')]);
    await page.screenshot({ path: `${out}/${rooms < 0 ? '' : `r${rooms}-`}${name}.png`, timeout: 180000, style: a.includes('--ui') ? '#loading{display:none!important}' : '#loading,#ui{display:none!important}' });
    console.log(name, JSON.stringify(got), ((Date.now() - t0) / 1000).toFixed(0), 's');
  }
  const bad = log.filter((l) => !/preload/.test(l)); if (bad.length) console.log([...new Set(bad)].slice(0, 8).join('\n').slice(0, 3000));
} finally { await browser.close(); site.close(); }

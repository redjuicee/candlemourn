// The dead of the abbey together: six of each kind in a row, asleep; twenty and sixty round the hero; and what that costs.   npx vite build first
//   node bench/crowd.mjs OUT [--dist dist] [--only row-1,row-2,row-4,row-5,twenty,sixty,close] [--w 1920 --h 1080] [--webgl] [--tier high] [--at 44,84] [--seconds 1.2]   film: [--hp 60: of the five nearest] [--steps 6: between two pictures]
import fs from 'node:fs'; import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0], only = opt('only', 'row-1,row-2,row-4,row-5,twenty,sixty').split(','), gl = a.includes('--webgl');
fs.mkdirSync(out, { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(gl), t0 = Date.now();
try {
  const { page, log } = await open(browser, `${site.url}?still&ui&tier=${opt('tier', 'high')}&seed=1207&class=mourner${gl ? '&webgl' : ''}`, +opt('w', 1280), +opt('h', 720));
  await page.evaluate(async ([x, z]) => {
    const cm = window.__cm, { g, T } = cm, C = window.candlemourn.components, p = g.player, o = new Float32Array(2); g.ps.godMode = true; g.ps.level = 6; g.nav.nearestFree(x, z, 0.5, o); window.at = [o[0], o[1]];
    window.clear = () => { const q = g.world.query(C.Fighter, C.Health); for (let i = q.count - 1; i >= 0; i--) { const e = q.ids[i]; if (e !== p && C.Fighter.side[e] === 1) g.world.kill(e); } };
    window.put = (x, z) => { T.x[p] = T.px[p] = x; T.z[p] = T.pz[p] = z; }; window.put(...window.at); cm.rig.snap(...window.at);
    for (let i = 0; i < 40; i++) await cm.tick(false, false); window.clear();
  }, opt('at', '44,84').split(',').map(Number));
  await page.evaluate(() => window.__cm.presenters.find((p) => p.name === 'dungeon').sharpen());
  const count = () => page.evaluate(() => {
    const cm = window.__cm, R = cm.view.renderer.info, seen = {};
    // Every draw of a body, in the picture and in each shadow, told by the mesh itself.
    const watch = []; for (const o of cm.view.scene.children) if (/^(crowd|fallen) /.test(o.name)) { const r = o.onAfterRender, s = o.onAfterShadow, k = (what) => { const d = o.geometry.drawRange, n = Math.min(o.geometry.index.count - d.start, d.count) / 3 * o.count; seen[what] = (seen[what] ?? 0) + n; }; watch.push([o, r, s]); o.onAfterRender = function (...q) { k('picture'); r.apply(this, q); }; o.onAfterShadow = function (...q) { k('shadows'); s.apply(this, q); }; }
    R.reset(); cm.view.pipeline.render(cm.view.scene, cm.view.fxScene, cm.rig.camera); for (const [o, r, s] of watch) { o.onAfterRender = r; o.onAfterShadow = s; }
    const all = Math.round((seen.picture ?? 0) + (seen.shadows ?? 0)); return { calls: R.render.drawCalls, triangles: R.render.triangles, bodies: all, picture: Math.round(seen.picture ?? 0), shadows: Math.round(seen.shadows ?? 0), drawn: cm.crowd.visible, mb: Math.round(R.memory.total / 1048576) };
  }).catch((e) => String(e).slice(0, 200));
  const shot = async (name, ui = false) => { await page.screenshot({ path: `${out}/${name}.png`, timeout: 180000, style: ui ? '#loading{display:none!important}' : '#loading,#ui{display:none!important}' }); console.log(name, ((Date.now() - t0) / 1000).toFixed(0), 's', JSON.stringify(await count())); };
  for (const name of only) {
    if (name === 'film') {
      // Eight pictures, a tenth of a second apart: they come, are struck, and the nearest fall.
      await page.evaluate(async (hp) => {
        const cm = window.__cm, { g } = cm, C = window.candlemourn.components, [x, z] = window.at, kinds = [1, 1, 2, 1, 1, 2, 1, 4]; window.clear(); window.put(x, z); cm.rig.snap(x, z); cm.rig.eye = 0.52; window.them = [];
        for (let i = 0; i < 12; i++) { const k = i * 0.52 + 0.2, r = i < 5 ? 2 : 4.4 + (i % 3) * 0.7, e = cm.spawnEnemy(g, kinds[i % 8], x + Math.sin(k) * r, z + Math.cos(k) * r, k + Math.PI, -1, 'idle', 3); if (e >= 0) { cm.wake(g, e, 0); C.Health.hp[e] = C.Health.max[e] = i < 5 ? hp : 1e4; window.them.push(e); } }
        g.input.aimX = x + 1.6; g.input.aimZ = z + 1.2; for (let i = 0; i < 14; i++) await cm.tick(false, false);
      }, +opt('hp', 60));
      for (let f = 0; f < 8; f++) { await page.evaluate(async ([f, n]) => { const cm = window.__cm; for (let i = 0; i < n; i++) { cm.g.input.held |= 257; if (i === 0) cm.g.input.pressed |= 257; await cm.tick(false, false); } await cm.advance(0.001); }, [f, +opt('steps', 6)]); await page.screenshot({ path: `${out}/film-${f}.png`, timeout: 180000, style: '#loading,#ui{display:none!important}' }); }
      console.log('film', ((Date.now() - t0) / 1000).toFixed(0), 's'); continue;
    }
    if (name.startsWith('row-')) {
      await page.evaluate(async (kind) => {
        const cm = window.__cm, { g } = cm, [x, z] = window.at, s = Math.SQRT1_2, gap = kind === 5 ? 2.3 : kind === 2 ? 1.75 : 1.2; window.clear();
        // The camera looks from +x +z: a row across the picture, all half turned to it. The hero stands behind the camera.
        for (let i = 0; i < 6; i++) cm.spawnEnemy(g, kind, x + (i - 2.5) * s * gap - 1, z - (i - 2.5) * s * gap - 1, Math.PI / 4 + 0.35, -1, 'idle', 3);
        window.put(x + 5.2, z + 5.2); for (let i = 0; i < 12; i++) await cm.tick(false, false); cm.rig.snap(x - (kind === 5 ? 3 : 2.3), z - (kind === 5 ? 3 : 2.3)); cm.rig.eye = kind === 5 ? 0.66 : kind === 2 ? 0.56 : 0.46; await cm.advance(0.001);
      }, +name.slice(4)); await shot(name);
    } else {
      await page.evaluate(async ([many, seconds, eye]) => {
        const cm = window.__cm, { g } = cm, C = window.candlemourn.components, [x, z] = window.at, o = new Float32Array(2), kinds = [1, 1, 2, 1, 2, 1, 4, 1, 2, 1]; window.clear(); window.put(x, z); cm.rig.snap(x, z); cm.rig.eye = eye;
        for (let i = 0; i < many; i++) { const k = i * 2.4 + 0.6, r = 2.4 + Math.sqrt(i) * 0.95; g.nav.nearestFree(x + Math.sin(k) * r, z + Math.cos(k) * r, 0.45, o); const e = cm.spawnEnemy(g, kinds[i % 10], o[0], o[1], Math.atan2(x - o[0], z - o[1]), -1, 'idle', 3); if (e >= 0) { cm.wake(g, e, 0); C.Health.hp[e] = C.Health.max[e] = 1e4; } }
        g.input.aimX = x + 1.6; g.input.aimZ = z + 1.2; for (let i = 0; i < seconds * 60; i++) { if (i > seconds * 60 - 40) { g.input.held |= 257; if (i % 20 === 0) g.input.pressed |= 257; } await cm.tick(false, false); if (i % 20 === 0) await new Promise((f) => setTimeout(f, 0)); }
        await cm.advance(0.001);
      }, [name === 'sixty' ? 60 : 20, +opt('seconds', 1.2), name === 'close' ? 0.494 : 1]); await shot(name, name !== 'close');
    }
  }
  const bad = log.filter((l) => !/preload|KTX2/.test(l)); if (bad.length) console.log([...new Set(bad)].slice(0, 6).join('\n'));
} finally { await browser.close(); site.close(); }

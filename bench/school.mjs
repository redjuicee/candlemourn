// The Ferry School from the game's own camera: places, a fight there, the keeper's deck, bodies in a row; one page for all of them.   npx vite build first
//   node bench/school.mjs OUT [--dist dist] [--only "43,95;66,24;fight;near;keeper;row-30,29"] [--lit 0] [--w 1280 --h 720] [--tier high] [--webgl] [--q ""] [--fight 43,98] [--pieces] [--js "code with cm"] [--eye 1] [--ui]
import fs from 'node:fs'; import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0], gl = a.includes('--webgl');
fs.mkdirSync(out, { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(gl), t0 = Date.now(), hide = a.includes('--ui') ? '#loading{display:none!important}' : '#loading,#ui{display:none!important}';
try {
  const { page, log } = await open(browser, `${site.url}?still&ui&tier=${opt('tier', 'high')}&seed=${opt('seed', '1207')}&class=${opt('class', 'mourner')}&area=${opt('area', 'school')}${gl ? '&webgl' : ''}${opt('q', '') && '&' + opt('q', '')}`, +opt('w', 1280), +opt('h', 720));
  console.log('stands', ((Date.now() - t0) / 1000).toFixed(0), 's');
  await page.evaluate(async ([js, lit]) => {
    const cm = window.__cm, { g, T } = cm, C = window.candlemourn.components, p = g.player; g.ps.godMode = true; g.ps.level = 6;
    window.clear = () => { const q = g.world.query(C.Fighter, C.Health); for (let i = q.count - 1; i >= 0; i--) { const e = q.ids[i]; if (e !== p && C.Fighter.side[e] === 1) g.world.kill(e); } };
    window.put = (x, z) => { const o = new Float32Array(2); g.nav.nearestFree(x, z, 0.5, o); T.x[p] = T.px[p] = o[0]; T.z[p] = T.pz[p] = o[1]; cm.rig.snap(o[0], o[1]); return [o[0], o[1]]; };
    for (let i = 0; i < lit; i++) if (g.level.lamps[i] && !g.level.lamps[i].lit) { g.level.lamps[i].lit = true; g.level.lampsLit = i + 1; }
    await cm.presenters.find((q) => q.name === 'dungeon').sharpen(); if (js) (0, eval)(`((cm) => { ${js} })`)(cm);
  }, [opt('js', ''), +opt('lit', 0)]);
  const shot = async (name) => {
    const c = await page.evaluate(() => { const cm = window.__cm, R = cm.view.renderer.info; R.reset(); cm.view.pipeline.render(cm.view.scene, cm.view.fxScene, cm.rig.camera); return `draws ${R.render.drawCalls} tris ${R.render.triangles} mb ${Math.round(R.memory.total / 1048576)}`; });
    await page.screenshot({ path: `${out}/${name}.png`, timeout: 180000, style: hide }); console.log(name, ((Date.now() - t0) / 1000).toFixed(0), 's', c);
    if (a.includes('--pieces')) console.log(await page.evaluate(() => { const d = window.__cm.presenters.find((p) => p.name === 'dungeon'), rows = d.batches.filter((b) => b.mesh.count).map((b) => { const g = b.mesh.geometry, n = Math.min(g.index.count, g.drawRange.count) / 3; return [b.name, b.mesh.count, n, b.mesh.count * n, b.casters]; }).sort((p, q) => q[3] - p[3]); return rows.map((r) => r.join(' ')).join('\n') + `\nall ${rows.reduce((s, r) => s + r[3], 0)} in ${rows.length} draws, the floor ${d.floor ? d.floor.group.children.reduce((s, m) => s + m.geometry.index.count / 3, 0) : 0} in all its squares`; }));
  };
  const at = opt('fight', '44,97').split(',').map(Number);
  for (const what of opt('only', '43,95').split(';')) {
    if (what === 'fight' || what === 'near') {
      await page.evaluate(async ([x, z, eye, many, swings, K]) => {
        const cm = window.__cm, { g, T } = cm, C = window.candlemourn.components, o = new Float32Array(2); window.clear(); cm.rig.eye = eye; [x, z] = window.put(x, z);
        for (let i = 0; i < 40; i++) await cm.tick(false, false); window.clear();
        for (let i = 0; i < many; i++) { const k = i * 2.4 + 0.6, r = 2.0 + Math.sqrt(i) * 0.70; g.nav.nearestFree(x + Math.sin(k) * r, z + Math.cos(k) * r, 0.45, o); const e = cm.spawnEnemy(g, K[i % K.length], o[0], o[1], Math.atan2(x - o[0], z - o[1]), -1, i % 6 === 5 && K[i % K.length] === 30 ? 'ink' : 'idle', 3); if (e >= 0) { cm.wake(g, e, 0); C.Health.hp[e] = C.Health.max[e] = 1e4; } }
        g.input.aimX = x + 1.6; g.input.aimZ = z + 1.2; for (let i = 0; i < swings; i++) { g.input.held = 257; if (i === 0) g.input.pressed = 257; await cm.tick(false, false); if (i % 20 === 0) await new Promise((f) => setTimeout(f, 0)); } await cm.advance(0.02);
      }, [...at, what === 'near' ? 0.494 : +opt('eye', 1), +opt('crowd', 12), +opt('swings', 74), opt('kinds', '30,30,30,29,30,5,30,30,30,29,30,30').split(',').map(Number)]);
      await shot(what);
    } else if (what === 'keeper') {
      await page.evaluate(async ([secs, eye]) => {
        const cm = window.__cm, { g, T } = cm; window.clear(); const who = () => g.world.deref(g.level.boss), b = g.dungeon.boss; for (let i = 0; i < 3; i++) if (g.level.lamps[i]) { g.level.lamps[i].lit = true; } g.level.lampsLit = 3; cm.rig.eye = eye; window.put(b.x + 2, b.z + 4);
        for (let i = 0; i < 60 * 25; i++) { cm.stepOnly(); if (i % 120 === 0) await new Promise((f) => setTimeout(f, 0)); const e = who(); if (e < 0) continue; if (g.level.bossPhase === 0) { T.x[g.player] = T.px[g.player] = T.x[e] + 1.5; T.z[g.player] = T.pz[g.player] = T.z[e] + 4; } else break; }
        const e = who(); if (e >= 0) { T.x[g.player] = T.px[g.player] = T.x[e] + 1.2; T.z[g.player] = T.pz[g.player] = T.z[e] + 3.4; } cm.rig.snap(T.x[g.player], T.z[g.player]); for (let i = 0; i < secs * 60; i++) await cm.tick(false, false); await cm.advance(0.02);
      }, [+opt('secs', 2.4), +opt('eye', 1)]); await shot(what);
    } else if (what.startsWith('row-')) {
      for (const kind of what.slice(4).split(',').map(Number)) {
        await page.evaluate(async ([kind, x, z, eye, many]) => {
          const cm = window.__cm, { g } = cm, s = Math.SQRT1_2, gap = kind === 29 ? 1.8 : 1.2; window.clear(); [x, z] = window.put(x, z);
          for (let i = 0; i < many; i++) cm.spawnEnemy(g, kind, x + (i - (many - 1) / 2) * s * gap - 1, z - (i - (many - 1) / 2) * s * gap - 1, Math.PI / 4 + 0.35, -1, i % 6 === 5 && kind === 30 ? 'ink' : 'idle', 3);
          window.put(x + 5.2, z + 5.2); for (let i = 0; i < 12; i++) await cm.tick(false, false); cm.rig.snap(x - 2.3, z - 2.3); cm.rig.eye = eye; await cm.advance(0.001);
        }, [kind, ...at, +opt('roweye', kind === 29 ? 0.56 : 0.46), 6]); await shot(`row-${kind}`);
      }
    } else {
      const [x, z, eye = +opt('eye', 1)] = what.split(',').map(Number);
      await page.evaluate(async ([x, z, eye]) => { const cm = window.__cm; cm.rig.eye = eye; let at = window.put(x, z); for (let i = 0; i < 90; i++) { await cm.tick(false, false); if (i % 30 === 0) await new Promise((f) => setTimeout(f, 0)); } window.put(...at); await cm.advance(0.02); }, [x, z, eye]);
      await shot(what.replace(/[^\d.,-]/g, ''));
    }
  }
  const bad = [...new Set(log)].filter((l) => !/preload|KTX2/.test(l)); if (bad.length) console.log(bad.slice(0, 8).join('\n'));
} finally { await browser.close(); site.close(); }

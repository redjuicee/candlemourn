// The Weir from the game's own camera, several views out of one page: places, a staged fight, the keeper on her floor, bodies alone.   npx vite build first
//   node bench/weir.mjs OUT "spot:66,43 fight:43,72 near:43,72 keeper body:21" [--dist dist] [--w 1280 --h 720] [--seed 1207] [--tier high] [--area weir] [--webgl] [--ui] [--q "dawn=1"] [--js "code with cm"] [--pieces]
//   spot:x,z[,eye]  fight:x,z[,many[,eye]]  near:x,z  keeper[:part[,eye]]  body:kind[,eye]  row:kind (six of them)  lit (all lamps)
import fs from 'node:fs'; import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0], gl = a.includes('--webgl');
fs.mkdirSync(out, { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(gl), t0 = Date.now();
try {
  const { page, log } = await open(browser, `${site.url}?still&ui&area=${opt('area', 'weir')}&tier=${opt('tier', 'high')}&seed=${opt('seed', '1207')}&class=${opt('class', 'mourner')}${gl ? '&webgl' : ''}${opt('q', '') && '&' + opt('q', '')}`, +opt('w', 1280), +opt('h', 720));
  await page.evaluate(async (js) => {
    const cm = window.__cm, { g, T } = cm, p = g.player, C = window.candlemourn.components; g.ps.godMode = true; g.ps.level = 6;
    cm.presenters.find((p) => p.name === 'dungeon').sharpen();
    window.put = (x, z) => { T.x[p] = T.px[p] = x; T.z[p] = T.pz[p] = z; };
    window.clear = () => { const q = g.world.query(C.Fighter, C.Health); for (let i = q.count - 1; i >= 0; i--) { const e = q.ids[i]; if (e !== p && C.Fighter.side[e] === 1) g.world.kill(e); } };
    window.go = async (x, z, eye, n = 40) => { const o = new Float32Array(2); g.nav.nearestFree(x, z, 0.5, o); window.put(o[0], o[1]); cm.rig.snap(o[0], o[1]); cm.rig.eye = eye; for (let i = 0; i < n; i++) await cm.tick(false, false); window.put(o[0], o[1]); cm.rig.snap(o[0], o[1]); return [o[0], o[1]]; };
    if (js) await (0, eval)(`(async (cm) => { ${js} })`)(cm);
  }, opt('js', ''));
  for (const view of a[1].split(/\s+/)) {
    const [what, rest = ''] = view.split(':'), n = rest ? rest.split(',').map(Number) : [];
    const got = await page.evaluate(async ([what, n]) => {
      const cm = window.__cm, { g, T } = cm, p = g.player, C = window.candlemourn.components, s = Math.SQRT1_2;
      if (what === 'lit') { for (const l of g.level.lamps) l.lit = true; g.level.lampsLit = 3; for (let i = 0; i < 200; i++) await cm.tick(false, false); return; }
      if (what === 'spot') { window.clear(); await window.go(n[0], n[1], n[2] ?? 1, 60); }
      if (what === 'fight') {
        window.clear(); const [x, z] = await window.go(n[0], n[1], 1), o = new Float32Array(2), kinds = [21, 21, 22, 21, 21, 23, 21, 22, 21, 21, 21, 23, 21, 21, 22]; window.them = [];
        for (let i = 0; i < (n[2] ?? 14); i++) { const k = i * 2.4 + 0.6, r = 1.9 + Math.sqrt(i) * 0.66; g.nav.nearestFree(x + Math.sin(k) * r, z + Math.cos(k) * r, 0.45, o); const e = cm.spawnEnemy(g, kinds[i % kinds.length], o[0], o[1], Math.atan2(x - o[0], z - o[1]), -1, 'idle', 3); if (e >= 0) { cm.wake(g, e, 0); C.Health.hp[e] = C.Health.max[e] = 1e4; window.them.push(e); } }
        g.input.aimX = x + 1.6; g.input.aimZ = z + 1.2; for (let i = 0; i < 74; i++) { g.input.held = 257; if (i === 0) g.input.pressed = 257; await cm.tick(false, false); if (i % 20 === 0) await new Promise((f) => setTimeout(f, 0)); } g.input.held = 0;
        cm.rig.eye = n[3] ?? 1;
      }
      if (what === 'near') cm.rig.eye = n[0] ?? 0.494;
      if (what === 'keeper') {
        const l = g.dungeon.arenaLamps, m = { x: l.reduce((s, v) => s + v.x, 0) / l.length, z: l.reduce((s, v) => s + v.z, 0) / l.length }; window.clear();
        const [x, z] = await window.go(m.x + 2, m.z + 3, n[1] ?? 1, 50), t = window.candlemourn; let e = g.world.deref(g.level.boss);
        for (let i = 0; i < 3000 && (e = g.world.deref(g.level.boss)) < 0; i++) { cm.stepOnly(); if (i % 120 === 0) await new Promise((f) => setTimeout(f, 0)); }
        if (e < 0) { e = cm.spawnEnemy(g, 24, m.x, m.z, 0, -1, 'idle', 3); }
        for (let i = 0; i < 4000 && g.level.bossPhase === 0; i++) { window.put(T.x[e] + 1, T.z[e] + 3); cm.stepOnly(); if (i % 120 === 0) await new Promise((f) => setTimeout(f, 0)); }
        window.put(T.x[e] + 1.5, T.z[e] + 3); for (let i = 0; i < Math.round((n[2] ?? 1.2) * 60); i++) await cm.tick(false, false);
        cm.rig.snap(T.x[e] + 1, T.z[e] + 1.6); await cm.advance(0.02); return `part ${g.level.bossPhase} clip ${C.Anim.clip[e]}`;
      }
      if (what === 'body' || what === 'row') {
        window.clear(); const at = window.where ??= [n[2] ?? T.x[p], n[3] ?? T.z[p]]; await window.go(at[0], at[1], 1, 10); window.clear(); const row = what === 'row', many = row ? 6 : 3, gap = (n[0] === 23 || n[0] === 24 ? 2.3 : 1.5) * (row ? 0.95 : 1.1), mid = (many - 1) / 2;
        for (let i = 0; i < many; i++) cm.spawnEnemy(g, n[0], at[0] + (i - mid) * s * gap - 0.5, at[1] - (i - mid) * s * gap - 0.5, Math.PI / 4 + (row ? 0.35 : (i + 1) * 2.1 - 2.1), -1, 'idle', 3);
        window.put(at[0] + 4.4, at[1] + 4.4); for (let i = 0; i < 8; i++) await cm.tick(false, false); cm.rig.eye = n[1] ?? (row ? 0.6 : 0.42); cm.rig.snap(at[0] - 1.6, at[1] - 1.6);
      }
      await cm.advance(0.02);
      const R = cm.view.renderer.info; R.reset(); cm.view.pipeline.render(cm.view.scene, cm.view.fxScene, cm.rig.camera); return `draws ${R.render.drawCalls} triangles ${R.render.triangles} MB ${Math.round(R.memory.total / 1048576)}`;
    }, [what, n]);
    if (what === 'lit') continue;
    await page.screenshot({ path: `${out}/${view.replace(/[:,]/g, '_')}.png`, timeout: 180000, style: a.includes('--ui') ? '#loading{display:none!important}' : '#loading,#ui{display:none!important}' });
    console.log(view, got, ((Date.now() - t0) / 1000).toFixed(0), 's');
    if (a.includes('--pieces')) console.log(await page.evaluate(() => { const d = window.__cm.presenters.find((p) => p.name === 'dungeon'); return d.batches.filter((b) => b.mesh.count).map((b) => { const g = b.mesh.geometry, n = Math.min(g.index.count, g.drawRange.count) / 3; return [b.name, b.mesh.count, n, b.mesh.count * n]; }).sort((p, q) => q[3] - p[3]).map((r) => r.join(' ')).join('\n'); }));
  }
  const bad = log.filter((l) => !/preload|KTX2/.test(l)); if (bad.length) console.log([...new Set(bad)].slice(0, 8).join('\n'));
} finally { await browser.close(); site.close(); }

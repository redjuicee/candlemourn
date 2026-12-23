// What the Long Way Home asks of a card, stretch by stretch and at the last gate: draws, triangles, how many are up, our own garbage a step in the
// fullest of them, and whether anything is made late from the first stretch to the last page. Counts only, no frame times.
//   npx vite build && node bench/roadcount.mjs [--on abbey,weir,field,school,snow] [--round 3] [--seed 3] [--tier high] [--class mourner] [--with ringer] [--webgl] [--dist dist]
import { launch, serve, SPY } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, gl = a.includes('--webgl');
const site = await serve(opt('dist', 'dist')), browser = await launch(gl); let bad = false;
for (const at of opt('on', 'abbey').split(',')) {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } }), errors = []; page.on('console', (m) => { if (process.env.SAY && m.text().startsWith('scene')) console.log(m.text()); }); page.on('pageerror', (e) => errors.push(String(e.stack ?? e))); await page.addInitScript(SPY);
  await page.goto(`${site.url}?still&ui&job=home&area=${at}&round=${opt('round', 3)}&seed=${opt('seed', 3)}&tier=${opt('tier', 'high')}&class=${opt('class', 'mourner')}${opt('with') ? `&with=${opt('with')}` : ''}${gl ? '&webgl' : ''}`);
  await page.waitForFunction(() => window.__cm?.ready || window.__cmError, null, { timeout: 240000, polling: 200 }); await page.waitForTimeout(1000);
  const r = await page.evaluate(async () => {
    const cm = window.__cm, { road, g, T, H, F, longway } = cm, C = window.candlemourn.components, info = cm.view.renderer.info, loading = window.__made.length, rows = [], q = g.world.query(C.Brain); info.autoReset = false; g.ps.godMode = true;
    const put = (x, z) => { const p = g.player; T.x[p] = T.px[p] = x; T.z[p] = T.pz[p] = z; }, enough = 6;
    let drawn = -999; const up = () => { let k = 0; for (let e = 0; e < 4096; e++) if (g.world.isAlive(e) && F.side[e] === 1 && H.hp[e] > 0) k++; return k; };
    /** Plays on; the dead are let come for `enough` seconds of a stretch before they are put on the floor. */
    const go = async (seconds, till) => { let since = 0; for (let i = 0; i < seconds * 60; i++) {
      const k = road.stretch, row = rows[k] ??= { stretch: k, kind: road.kind, draws: 0, tris: 0, up: 0 }, scene = `stretch ${k} kind ${road.kind} stage ${road.stage}`, look = g.tick - drawn > (road.stage === 2 ? 75 : 240) || scene !== window.__scene; if (look) drawn = g.tick; if (scene !== window.__scene) console.log(`scene ${scene} ${g.time.toFixed(0)} s`); window.__scene = scene;
      if (look) info.reset(); await cm.tick(road.stage === 2, look); if (look) { row.draws = Math.max(row.draws, info.render.drawCalls); row.tris = Math.max(row.tris, info.render.triangles); row.up = Math.max(row.up, up()); }
      if (i % 6 === 0) await new Promise((f) => setTimeout(f, 0)); if (till()) return true;
      const m = g.dungeon.road.rooms[road.room], X = Math.round(Math.sin(m.enter.rot)), Z = Math.round(Math.cos(m.enter.rot)); since = road.stage === 2 ? since + 1 : 0;
      if (road.kind === 5 && road.stage === 2) put(m.enter.x + X * ((Z ? m.d : m.w) - 3), m.enter.z + Z * ((Z ? m.d : m.w) - 3)); else if (since > enough * 60 && i % 20 === 0) for (let e = q.count - 1; e >= 0; e--) if (!g.world.has(q.ids[e], C.Corpse)) cm.damage(g, q.ids[e], g.player, 1e9, 0, 0, 1, 0);
    } return false; };
    let ended = false;
    for (let k = 0; k < 12 && !ended; k++) {
      if (!await go(240, () => road.stage >= 3)) break; g.input.held = g.input.pressed = 0; await go(1, () => false);
      if (road.stage >= 5) { ended = true; break; }
      const c = road.choices; let i = 0; for (let m = 0; m < c.n; m++) if (c.kind[m] === 2) i = m; for (let m = 0; m < c.n; m++) if (c.kind[m] === 5 && k % 2) i = m; let n = 0; if (!await go(40, () => { if (road.stage !== 0 && n++ % 180 === 0) { if (n > 1) console.log(`scene asked again, she is at ${T.x[g.player].toFixed(1)},${T.z[g.player].toFixed(1)}`); longway.chooseArm(i); } return road.stage === 1 || road.stage === 2; })) break;
    }
    if (await go(200, () => road.stage === 5)) { const h = g.dungeon.road.hill; put(h.x, h.z); await go(20, () => false); ended = true; }
    const made = {}; for (const x of window.__made.slice(loading)) { const k = `${x.at} | ${x.kind} | ${x.what}`; made[k] = (made[k] ?? 0) + 1; }
    return { ended, stretch: road.stretch, stage: road.stage, rows: rows.filter(Boolean), made, mb: Math.round(info.memory.total / 1048576) };
  }).catch((e) => ({ error: String(e), rows: [], made: {} }));
  console.log(at, r.error ?? '', `reached stretch ${r.stretch}, stage ${r.stage}, at the end: ${r.ended}; ${r.mb} MB at 320x180`); console.table(r.rows);
  const late = Object.entries(r.made); console.log(late.length ? `made late: ${JSON.stringify(late.slice(0, 20), null, 1)}` : 'nothing made late'); for (const e of errors.slice(0, 3)) console.log('error', e);
  bad ||= !r.ended || late.some(([k]) => !k.includes('| buffer |')) || errors.length > 0 || r.rows.some((x) => x.draws >= 300 || x.tris >= 1.5e6); await page.close();
}
await browser.close(); site.close(); console.log(bad ? 'FAILED' : 'PASSED'); process.exit(bad ? 1 : 0);

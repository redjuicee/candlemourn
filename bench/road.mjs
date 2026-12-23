// Pictures of the Long Way Home from one page: node bench/road.mjs /tmp/out [--area abbey] [--seed 3] [--only 0,1,2,3,4,5] [--round 3]   (npx vite build first)
import { launch, open, serve } from './browser.mjs';
import fs from 'node:fs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0] ?? '/tmp/road', seed = opt('seed', '3');
fs.mkdirSync(out, { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(false);
/** In the page: plays on, putting her where she is wanted and everybody on the floor, until `till` says so or the seconds are over. */
const play = `window.go = async (seconds, till, kill = true) => { const cm = window.__cm, { road, g, T, H } = cm, c = window.candlemourn.components; g.ps.godMode = true; const q = g.world.query(c.Brain);
  for (let i = 0; i < seconds * 60; i++) { cm.stepOnly(); /* Her ways are found by the worker, which only answers between two tasks. */ if (i % 6 === 0) await new Promise((f) => setTimeout(f, 0)); if (till && till(road, g)) return true; const r = g.dungeon.road.rooms[road.room], X = Math.round(Math.sin(r.enter.rot)), Z = Math.round(Math.cos(r.enter.rot));
    if (road.kind === 5 && road.stage === 2 && kill) window.put(r.enter.x + X * ((Z ? r.d : r.w) - 3), r.enter.z + Z * ((Z ? r.d : r.w) - 3)); else if (kill) for (let k = q.count - 1; k >= 0; k--) if (!g.world.has(q.ids[k], c.Corpse)) cm.damage(g, q.ids[k], g.player, 1e9, 0, 0, 1, 0); } return false; };
  window.put = (x, z) => { const cm = window.__cm, p = cm.g.player; cm.T.x[p] = cm.T.px[p] = x; cm.T.z[p] = cm.T.pz[p] = z; };
  window.post = () => window.go(200, (r) => r.stage >= 3);
  window.through = (i) => { const { road, longway } = window.__cm; longway.chooseArm(i); return window.go(30, (r) => r.stage === 1, false); };`;
const say = async (page, name) => { await page.waitForTimeout(900); await page.evaluate(async () => { const i = window.__cm.view.renderer.info; i.autoReset = false; await window.__cm.advance(0.8); i.reset(); await window.__cm.advance(0); window.drawn = [i.render.drawCalls / 2, Math.round(i.render.triangles / 2)]; i.autoReset = true; }); await page.screenshot({ path: `${out}/${name}.png`, timeout: 120000 }); console.log(name, await page.evaluate(() => { const { road } = window.__cm; return `stretch ${road.stretch} kind ${road.kind} stage ${road.stage} behind ${Array.from(road.walkers.who)} lit ${Array.from(road.walkers.lit)} draws ${window.drawn[0]} tris ${window.drawn[1]}`; })); };
try {
  const { page, log } = await open(browser, `${site.url}?still&tier=high&job=home&ui&round=${opt('round', '1')}&seed=${seed}${opt('area') ? `&area=${opt('area')}` : ''}`, 1280, 720);
  await page.evaluate(play); const only = opt('only', '0,1,2,3,4').split(',').map(Number), ev = (f, x) => page.evaluate(f, x);
  if (only.includes(0)) { await ev(() => window.go(4, null, false)); await ev(() => window.__cm.advance(0.1)); await say(page, 'first'); }
  await ev(() => window.post()); await ev(() => { window.__cm.longway.chooseArm(0); return window.go(2.6, null, false); });
  if (only.includes(1)) await say(page, 'post');
  // On, until there are three behind her; whoever is wanted is chosen where there is a choice.
  for (let k = 1; k < 8; k++) { await ev(() => window.go(30, (r) => r.stage === 1, false));
    if (only.includes(2) && await ev(() => window.__cm.road.kind === 5)) { await ev(async () => { await window.go(1, null, false); const { road, g } = window.__cm, r = g.dungeon.road.rooms[road.room]; window.put(r.x, r.z); await window.go(2.6, null, false); }); await say(page, `narrow${k}`); }
    else if (only.includes(3) && k >= 5 && await ev(() => window.__cm.road.kind < 3)) { await ev(() => window.go(4.5, null, false)); await say(page, `fight${k}`); if (only.includes(5) && await ev(() => window.go(25, (r) => r.tug.some((t) => t > 0.3), false))) await say(page, `stray${k}`); }
    await ev(async () => { await window.post(); const C = window.__cm.road.choices; let i = 0; for (let n = 0; n < C.n; n++) if (C.kind[n] === 2) i = n; for (let n = 0; n < C.n; n++) if (C.kind[n] === 5) i = n; window.__cm.longway.chooseArm(i); }); }
  if (only.includes(4)) { await ev(async () => { await window.go(30, (r) => r.stage === 2, false); await window.go(2, null, false); }); await say(page, 'last'); await ev(async () => { await window.go(200, (r) => r.stage === 5); const { g } = window.__cm, h = g.dungeon.road.hill; window.put(h.x, h.z); await window.go(30, (r) => r.walkers.home.some((h) => h), false); }); await say(page, 'door'); await ev(() => window.go(2, null, false)); await say(page, 'hill'); await ev(() => window.go(14, null, false)); await say(page, 'end'); }
  if (log.length) console.log([...new Set(log)].slice(0, 12).join('\n'));
} finally { await browser.close(); site.close(); }

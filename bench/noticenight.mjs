// Pictures of the Night of the Notice from one page: node bench/noticenight.mjs /tmp/out [--seed 3] [--class ringer] [--only porch,hall,feast,names,keeping,down]   (npx vite build first)
import { launch, open, serve } from './browser.mjs';
import fs from 'node:fs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0] ?? '/tmp/notice', only = opt('only', 'porch,hall,feast,names,keeping,down').split(',');
fs.mkdirSync(out, { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(false);
/** In the page: plays on until `till` says so or the seconds are over; puts her through the open doors and, with `kill`, everybody on the floor. */
const play = `window.put = (x, z) => { const cm = window.__cm, p = cm.g.player; cm.T.x[p] = cm.T.px[p] = x; cm.T.z[p] = cm.T.pz[p] = z; };
  window.go = async (seconds, till, kill = true) => { const cm = window.__cm, { g, notice } = cm, c = window.candlemourn.components, s = g.dungeon.notice; g.ps.godMode = true; const q = g.world.query(c.Brain);
  for (let i = 0; i < seconds * 60; i++) { cm.stepOnly(); if (i % 6 === 0) await new Promise((f) => setTimeout(f, 0)); if (till && till(notice, g)) return true;
    if (kill && notice.stage === 1) { if (notice.room === 4 && notice.gone < 5) { const d = g.dungeon.gates[s.rooms[4].out]; window.put(d.x, d.z + 1.5); } else { const n = s.rooms[notice.room + 1].enter; window.put(n.x + Math.sin(n.rot) * 1.5, n.z + Math.cos(n.rot) * 1.5); } }
    if (kill && (notice.stage === 3 || notice.stage === 5)) for (let k = q.count - 1; k >= 0; k--) if (!g.world.has(q.ids[k], c.Corpse)) cm.damage(g, q.ids[k], g.player, 1e9, 0, 0, 1, 0); } return false; };`;
const say = async (page, name) => { if (!only.includes(name)) return; await page.evaluate(() => window.__cm.advance(0.6)); await page.waitForTimeout(900); await page.evaluate(() => window.__cm.advance(0.3)); await page.screenshot({ path: `${out}/${name}.png`, timeout: 120000 }); console.log(name, await page.evaluate(() => { const { notice, view } = window.__cm; return `room ${notice.room} stage ${notice.stage} gone ${notice.gone} beats ${notice.beats} draws ${view.renderer.info.render.drawCalls} tris ${view.renderer.info.render.triangles}`; })); };
try {
  const { page, log } = await open(browser, `${site.url}?still&tier=high&notice&ui&seed=${opt('seed', '3')}&class=${opt('class', 'mourner')}`, 1280, 720), ev = (f) => page.evaluate(f);
  await ev(play);
  await ev(() => window.go(17.5, null, false)); await say(page, 'porch');
  await ev(() => window.go(30, (n) => n.room === 1)); await ev(async () => { const r = window.__cm.g.dungeon.notice.rooms[1]; window.put(r.x - 3, r.z); await window.go(5.4, null, false); }); await say(page, 'hall');
  await ev(() => window.go(17, null, false)); await say(page, 'feast');
  await ev(() => window.go(60, (n) => n.room === 2 && n.stage === 3)); await ev(async () => { const r = window.__cm.g.dungeon.notice.rooms[2]; window.put(r.x, r.z); await window.go(60, (n) => n.asks >= 0); await window.go(1.6, null, false); }); await say(page, 'names');
  await ev(() => window.go(200, (n) => n.room === 5)); await ev(async () => { const r = window.__cm.g.dungeon.notice.rooms[5]; window.put(r.x, r.z + 2); await window.go(60, (n) => n.beats >= 3); await window.go(12, (n) => n.offer[0] >= 0, false); await window.go(1, null, false); }); await say(page, 'keeping');
  await ev(async () => { await window.go(400, (n) => n.stage === 7); const { top, foot } = window.__cm.g.dungeon.notice.out; window.put(top.x + (foot.x - top.x) * 0.6, top.z + (foot.z - top.z) * 0.6); await window.go(1.5, null, false); }); await say(page, 'down');
  if (log.length) console.log([...new Set(log)].slice(0, 12).join('\n'));
} finally { await browser.close(); site.close(); }

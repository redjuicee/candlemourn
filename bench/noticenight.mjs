<<<<<<< HEAD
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
=======
// The Night of the Notice from the porch to the morning in the real game, with pictures on the way. Build first.
//   node bench/noticenight.mjs <outdir> [views by commas: porch,feast,asks,gift,offer,beat,late,dark,road,over] [--dist dist] [--class ringer] [--w 1280 --h 720]
import { launch, open, serve } from './browser.mjs';
import fs from 'node:fs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0], only = (a[1] && !a[1].startsWith('--') ? a[1] : '').split(',').filter(Boolean);
fs.mkdirSync(out, { recursive: true });
/** By name: when it is that far (n: the state of that night), and how many seconds later the picture is taken. */
const VIEWS = [['porch', 'n.five.is[2] === 1', 0.8], ['feast', 'n.room === 1 && n.stage === 3 && n.since > 9', 0], ['asks', 'n.stage === 4 && n.asks >= 0', 1.4], ['gift', 'n.gone === 1', 1], ['offer', 'n.stage === 5 && n.offer[0] >= 0', 1], ['beat', 'n.beats === 1', 0.9], ['late', 'n.beats >= 9 && n.offer[0] >= 0', 0.6], ['dark', 'n.stage === 7', 1.5], ['road', 'n.stage === 7 && n.since > 9', 0], ['over', 'n.stage === 8', 6]];
const site = await serve(opt('dist', 'dist')), browser = await launch(false);
try {
  const t0 = Date.now(), { page, log } = await open(browser, `${site.url}?still&ui&notice&tier=${opt('tier', 'medium')}&seed=3&class=${opt('class', 'mourner')}`, +opt('w', 1280), +opt('h', 720)); const last = only.length ? Math.max(...only.map((o) => VIEWS.findIndex((v) => v[0] === o))) : VIEWS.length - 1;
  for (let k = 0; k <= last; k++) {
    const [name, when, after] = VIEWS[k];
    const s = await page.evaluate(async ([when, after]) => {
      const cm = window.__cm, { g, T, notice: n } = cm, far = Math.hypot, until = (0, eval)(`((n) => ${when})`); at = new Float32Array(2); g.ps.godMode = true; let t = 0;
      const put = (x, z) => { g.nav.nearestFree(x, z, 0.45, at); T.x[g.player] = T.px[g.player] = at[0]; T.z[g.player] = T.pz[g.player] = at[1]; };
      const finish = () => { for (let e = 0; e < 4096; e++) if (g.world.isAlive(e) && cm.F.side[e] === 1 && cm.H.hp[e] > 0 && cm.H.hp[e] < 1e6 && g.world.ref(e) !== g.level.boss) cm.damage(g, e, g.player, 1e5, 0, 0, 0, 0); };
      // Goes on to the next door by herself, and nobody stands in front of her for long.
      while (!until(n) && t < 400) {
        if (n.door >= 0 && n.stage !== 7) { const N = g.dungeon.notice, r = N.rooms[Math.min(N.rooms.length - 1, n.room + 1)]; put(r.x, r.z); }
        if (n.stage === 7) { const e = g.dungeon.notice.out.end, x = T.x[g.player], z = T.z[g.player], d = far(e.x - x, e.z - z) || 1; put(x + (e.x - x) / d * Math.min(d, 1.2), z + (e.z - z) / d * Math.min(d, 1.2)); }
        if (n.stage === 3 && n.since > 10) finish(); for (let i = 0; i < 30; i++) await cm.tick(false, false); t += 0.5; // nothing is drawn on the way: in software that is seconds each time
      }
      if (after) await cm.advance(after); return { t, stage: n.stage, room: n.room, lost: n.lost, seconds: Math.round(n.seconds), kept: Math.round(n.kept), root: document.getElementById('ui').className };
    }, [when, after]);
    console.log(name, JSON.stringify(s), `${((Date.now() - t0) / 1000).toFixed(0)} s`);
    if (!only.length || only.includes(name)) { await page.waitForTimeout(700); await page.screenshot({ path: `${out}/${name}.png`, timeout: 120000 }); }
  }
>>>>>>> origin/a-page
  if (log.length) console.log([...new Set(log)].slice(0, 12).join('\n'));
} finally { await browser.close(); site.close(); }

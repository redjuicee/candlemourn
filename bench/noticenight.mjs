// The Night of the Notice from the porch to the morning in the real game, with pictures on the way. Build first.
//   node bench/noticenight.mjs <outdir> [views by commas: porch,feast,asks,gift,offer,beat,late,dark,steps,road,over] [--dist dist] [--class ringer] [--w 1280 --h 720]
import { launch, open, serve } from './browser.mjs';
import fs from 'node:fs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0], only = (a[1] && !a[1].startsWith('--') ? a[1] : '').split(',').filter(Boolean);
fs.mkdirSync(out, { recursive: true });
/** By name: when it is that far (n: the state of that night), and how many seconds later the picture is taken. */
const VIEWS = [['porch', 'n.five.is[2] === 1', 0.8], ['feast', 'n.room === 1 && n.stage === 3 && n.since > 9', 0], ['asks', 'n.stage === 4 && n.asks >= 0', 1.4], ['gift', 'n.gone === 1', 1], ['offer', 'n.stage === 5 && n.offer[0] >= 0', 1], ['beat', 'n.beats === 1', 0.9], ['late', 'n.beats >= 9 && n.offer[0] >= 0', 0.6], ['dark', 'n.stage === 7', 1.5], ['steps', 'n.stage === 7 && n.since > 3.4', 0], ['road', 'n.stage === 7 && n.since > 9', 0], ['over', 'n.stage === 8', 6]];
const site = await serve(opt('dist', 'dist')), browser = await launch(false);
try {
  const t0 = Date.now(), { page, log } = await open(browser, `${site.url}?still&ui&notice&tier=${opt('tier', 'medium')}&seed=3&class=${opt('class', 'mourner')}`, +opt('w', 1280), +opt('h', 720)); const last = only.length ? Math.max(...only.map((o) => VIEWS.findIndex((v) => v[0] === o))) : VIEWS.length - 1;
  await page.addStyleTag({ content: '.hint { display: none !important; }' }); // whoever may read it knows how to walk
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
      await cm.advance(after || 0.6); /* 0 would draw nothing: the picture would be the last one */ return { t, stage: n.stage, room: n.room, lost: n.lost, seconds: Math.round(n.seconds), kept: Math.round(n.kept), root: document.getElementById('ui').className };
    }, [when, after]);
    console.log(name, JSON.stringify(s), `${((Date.now() - t0) / 1000).toFixed(0)} s`);
    if (!only.length || only.includes(name)) { await page.waitForTimeout(700); await page.screenshot({ path: `${out}/${name}.png`, timeout: 120000 }); }
  }
  if (log.length) console.log([...new Set(log)].slice(0, 12).join('\n'));
} finally { await browser.close(); site.close(); }

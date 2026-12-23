// Pictures of what the things that turn a skill into another look like, from one page: node bench/turned.mjs /tmp/out [--class bidder] [--dist dist]   (npx vite build first)
import { launch, open, serve } from './browser.mjs';
import fs from 'node:fs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0] ?? '/tmp/turned', cls = opt('class', 'bidder');
fs.mkdirSync(out, { recursive: true });
/** By class: name, what is worn (numbers of Find), what is pressed (Button) and how long, the seconds until the picture. */
const SETS = [['lisle', 'ofLisle', 0, 0, 4.6], ['rook', 'ofRook', 'walk', 1.7, 0], ['quay', 'ofQuay', 'main', 1.3, 0]];
const OF = { bidder: [['staff', 'throwStaff', 'main', 1.42, 0], ['stands', 'standsUp', 'main', 2.5, 0], ...SETS], sexton: [['stone', 'allUp', 'W', 0.05, 1.5, 'W', 0.45], ['graves', 'ownAccord', 'main', 5, 0]], mourner: [['lance', 'comesHome', 'second', 0.05, 0.62], ['pins', 'ownHand', 'W', 0.05, 0.42]], ringer: [['peal', 'holdIt', 'second', 1.2, 0.12], ['peal2', 'holdIt', 'second', 0.8, 0], ['ringout', 'ringOut', 'main', 4, 0]], teller: [['bee', 'oneBee', 'main', 1.1, 0], ['hive', 'oldHive', 'Q', 0.05, 6]], eater: [['bowl', 'heldOut', 'Q', 1.4, 0], ['crust', 'ownCrust', 'second', 0.05, 0.3]] };
const site = await serve(opt('dist', 'dist')), t0 = Date.now(), since = () => `${Math.round((Date.now() - t0) / 1000)} s`;
/** One page load for each class; the others that have no pictures yet come after it while there is time (--long, in seconds). */
const long = +opt('long', 215) * 1000, done = (c) => fs.existsSync(`${out}/${c}-${OF[c].at(-1)[0]}.png`), ids = (await import('../src/game/data/finds.ts')).Find;
async function one(cls) {
  const browser = await launch(false);
  try {
  const { page, log } = await open(browser, `${site.url}?still&tier=${opt('tier', 'medium')}&scene=arena&crowd=${opt('crowd', '10')}&class=${cls}&seed=3`, +opt('w', 880), +opt('h', 495));
  console.log(cls, 'open', since());
  await page.evaluate(() => { window.BUTTONS = { main: 1 | 256, walk: 1, second: 2, Q: 4, W: 8 }; });
  for (const [name, find, what, hold, wait, again, more] of OF[cls]) {
    await page.evaluate(async ([at, what, hold, wait, again, more]) => {
      const cm = window.__cm, { g } = cm, p = g.player;
      g.ps.finds.fill(0); g.ps.finds[at] = 1; g.ps.found = 1; g.ps.level = 6; g.ps.unlocked.fill(1); g.ps.cooldown.fill(0); g.ps.flame = g.ps.flameMax; /* Nobody dies of a picture: she lay on the floor in half of them. */ g.ps.godMode = true; g.ps.dead = false; cm.H.hp[p] = cm.H.max[p] * (what === 'main' && hold === 1.3 ? 0.2 : 1); g.input.held = 0;
      // Drawing is dear here: everything up to the picture goes by without it.
      const pass = (t) => { for (; t > 0; t -= 1 / 60) { cm.stepOnly(); cm.presentOnly(1); } };
      pass(0.6);
      const near = () => { const { components: c } = window.candlemourn, q = g.world.query(c.Brain, c.Health); let b = -1, l = 1e9; for (let k = 0; k < q.count; k++) { const e = q.ids[k]; if (g.world.has(e, c.Corpse)) continue; const d = (cm.T.x[e] - cm.T.x[p]) ** 2 + (cm.T.z[e] - cm.T.z[p]) ** 2; if (d < l) { l = d; b = e; } } return b; };
      const press = async (w, s) => { const bits = window.BUTTONS[w]; g.input.pressed |= bits; for (let t = 0; t < s; t += 1 / 60) { const e = near(); if (w === 'walk') { g.input.aimX = cm.T.x[p] + 6; g.input.aimZ = cm.T.z[p] + 1; } else if (e >= 0) { g.input.aimX = cm.T.x[e]; g.input.aimZ = cm.T.z[e]; g.input.hover = g.world.ref(e); } g.input.held = bits; cm.stepOnly(); cm.presentOnly(1); } g.input.held = 0; };
      if (what) await press(what, hold); if (wait) pass(wait); if (again) { await press(again, more); }
      await cm.advance(0);
    }, [ids[find], what, hold, wait, again, more]);
    await page.screenshot({ path: `${out}/${cls}-${name}.png`, timeout: 120000 }); console.log(name, since());
  }
  if (log.length) console.log([...new Set(log)].slice(0, 12).join('\n'));
  } finally { await browser.close(); }
}
try { let took = 0; for (const c of [cls, ...Object.keys(OF).filter((k) => k !== cls)]) { if (c !== cls && (!long || done(c) || Date.now() - t0 + took > long)) continue; const t = Date.now(); await one(c); took = Math.max(took, Date.now() - t); } } finally { site.close(); }

// Walks through the rooms of some nights and through every weather on low with WebGL 2, and says what the page complained about: node bench/skywalk.mjs /tmp/out [--on 0,1,2,3,4] [--weathers 0,1,2] [--dist dist] [--tier low] [--shots]   (npx vite build first)
import fs from 'node:fs'; import { launch, open, serve } from './browser.mjs'; import { generate } from '../src/world/gen.ts'; import { EVERY, ROOMY } from '../src/game/data/extras.ts';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0], PLACES = ['abbey', 'weir', 'field', 'school', 'snow'], t0 = Date.now(); let bad = 0;
fs.mkdirSync(out, { recursive: true });
const seedOf = (p) => { let seed = 1; while ((generate(EVERY + ROOMY + seed, p).extras?.length ?? 0) < 2) seed++; return seed; }, site = await serve(opt('dist', 'dist')), browser = await launch(true);
try {
  for (const p of opt('on', '0,1,2,3,4').split(',').map(Number)) for (const w of opt('weathers', '0,1,2').split(',').map(Number)) {
    const { page, log } = await open(browser, `${site.url}?still&ui&webgl&rooms&tier=${opt('tier', 'low')}&seed=${seedOf(p)}&area=${PLACES[p]}&weather=${w}`, 480, 270);
    const said = await page.evaluate(async () => {
      const cm = window.__cm, { g, T } = cm, q = g.player, to = []; g.ps.godMode = true;
      const go = (x, z) => { const at = new Float32Array(2); g.nav.nearestFree(x, z, 0.5, at); T.x[q] = T.px[q] = at[0]; T.z[q] = T.pz[q] = at[1]; };
      // Through every room there is, with a picture drawn in each.
      for (const r of g.dungeon.rooms) { go(r.x + r.w / 2, r.z + r.d / 2); for (let i = 0; i < 20; i++) cm.stepOnly(); await cm.advance(0.05); to.push(g.level.place); if (!Number.isFinite(T.x[q])) throw new Error('nowhere'); }
      // And the two of tonight: what can be done there is done.
      const done = []; for (const e of g.dungeon.extras ?? []) { go(e.at.x, e.at.z); T.x[q] = T.px[q] = e.at.x; T.z[q] = T.pz[q] = e.at.z; g.ps.flame = g.ps.flameMax; cm.stepOnly(); const c = g.home.register.counts, was = c['room.done'] ?? 0; g.commands.doExtra(); cm.stepOnly(); if (e.kind === 6) for (const m of [[-2.3, 1.7], [0.9, 1.9], [2.4, -0.3], [-2.1, -1.5], [0.2, -1]]) { T.x[q] = T.px[q] = e.x + (1 - e.t) * m[0] + e.t * m[1]; T.z[q] = T.pz[q] = e.z + e.t * m[0] + (1 - e.t) * m[1]; for (let i = 0; i < 10; i++) cm.stepOnly(); } for (let i = 0; i < 90; i++) cm.stepOnly(); await cm.advance(0.3); done.push(`${e.kind} ${(c['room.done'] ?? 0) > was ? 'done' : 'NOT DONE'}`); }
      return `${new Set(to).size} places, rooms ${done.join(' ')}, ${cm.info.backend}`;
    });
    if (a.includes('--shots')) await page.screenshot({ path: `${out}/${PLACES[p]}${w}.png`, timeout: 120000 });
    const loud = [...new Set(log)].filter((l) => !l.includes('preload')); bad += loud.length;
    console.log(((Date.now() - t0) / 1000).toFixed(0), 's', PLACES[p], 'weather', w, said, loud.slice(0, 4).join('\n')); await page.close();
  }
} finally { await browser.close(); site.close(); }
console.log(bad ? `${bad} complaints` : 'nothing complained'); process.exit(bad ? 1 : 0);

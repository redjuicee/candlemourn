// Pictures of a keeper's own round, one for each kind of sign, two thirds of the way through it: node bench/fight.mjs /tmp/out [--on abbey] [--tier high] [--w 1100 --h 620] [--dist dist] [--parts 1,2,3]   (npx vite build first)
import fs from 'node:fs'; import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0], area = opt('on', 'abbey');
fs.mkdirSync(out, { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(false), t0 = Date.now();
try {
  const { page, log } = await open(browser, `${site.url}?still&ui&tier=${opt('tier', 'high')}&seed=3&area=${area}${opt('q', '') && '&' + opt('q', '')}`, +opt('w', 1100), +opt('h', 620));
  await page.evaluate(() => {
    const cm = window.__cm, { g, T } = cm; g.ps.godMode = true;
    window.put = (x, z) => { const q = g.player; T.x[q] = T.px[q] = x; T.z[q] = T.pz[q] = z; };
    const l = g.dungeon.arenaLamps; window.mid = l.length ? { x: l.reduce((s, v) => s + v.x, 0) / l.length, z: l.reduce((s, v) => s + v.z, 0) / l.length } : g.dungeon.boss;
    window.news = g.events.reader(); window.had = new Set(); window.put(window.mid.x + 2, window.mid.z + 3);
    // She walks a slow round, as whoever plays does.
    window.walk = () => { const a = g.time * 0.67, r = 4.4 + Math.sin(g.time * 0.46) * 1.6, q = g.player, ox = window.mid.x + Math.sin(a) * r - T.x[q], oz = window.mid.z + Math.cos(a) * r - T.z[q], d = Math.hypot(ox, oz) || 1, v = Math.min(d, 0.07); window.put(T.x[q] + ox / d * v, T.z[q] + oz / d * v); };
  });
  for (const part of opt('parts', '1,2,3').split(',').map(Number)) for (let n = 0; n < 6; n++) {
    const got = await page.evaluate(async (part) => {
      const cm = window.__cm, { g, T, H } = cm; let since = 0;
      for (let i = 0; i < 60 * 45; i++) {
        const e = g.world.deref(g.level.boss); if (e < 0) { cm.stepOnly(); continue; }
        if (g.level.bossPhase === 0) window.put(T.x[e] + 1, T.z[e] + 4); else window.walk();
        if (g.level.bossPhase < part && g.level.bossPhase > 0) H.hp[e] = Math.min(H.hp[e], H.max[e] * (part === 2 ? 0.6 : 0.3)); else if (g.level.bossPhase === part) H.hp[e] = Math.max(H.hp[e], H.max[e] * (part === 1 ? 0.95 : part === 2 ? 0.6 : 0.3));
        cm.stepOnly(); if (i % 60 === 0) { cm.presentOnly(1); await new Promise((f) => setTimeout(f, 0)); }
        let hit = null; while (window.news.next()) { const ev = g.events, k = window.news.i; if (ev.type[k] === 5 && ev.a[k] === e) { const key = `${part}-${ev.b[k]}-${ev.c[k]}`; if (!window.had.has(key)) { window.had.add(key); hit = { key, warn: ev.w[k] }; } } }
        if (hit && g.level.bossPhase === part) return hit;
      }
      return null;
    }, part);
    if (!got) break;
    await page.evaluate(async (s) => { const cm = window.__cm; for (let k = 0; k < Math.round(s * 60); k++) { window.walk(); await cm.tick(false, false); } await cm.advance(0.02); }, got.warn * 0.66);
    await page.screenshot({ path: `${out}/${area}-${got.key}.png`, timeout: 120000 });
    console.log(((Date.now() - t0) / 1000).toFixed(0), 's', JSON.stringify(got));
  }
  const said = [...new Set(log)].filter((l) => !l.includes('preload')); if (said.length) console.log(said.slice(0, 5).join('\n'));
} finally { await browser.close(); site.close(); }

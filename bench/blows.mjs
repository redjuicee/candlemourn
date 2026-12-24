// A strip of one blow at the game's own camera and size, cut to the middle of the picture: for judging effects in motion.   npx vite build first
//   node bench/blows.mjs OUT chain,lance,... [--dist dist] [--every 0.0333] [--from s] [--n 8] [--cols 4] [--cut 960x640] [--eye 1] [--crowd 12] [--webgl] [--tier high] [--each]
// chain (three swings) kill lance censer snuff vigil dawnfall step swipe lunge lob ladle slam: seconds count from the button, or from the warning for what the dead do. Needs ImageMagick's montage.
import path from 'node:path'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, has = (k) => a.includes(`--${k}`);
const out = path.resolve(a[0]), [w, h] = opt('cut', '960x640').split('x').map(Number), every = +opt('every', 1 / 30), t0 = Date.now();
fs.mkdirSync(out, { recursive: true });
/** [button, from, pictures, whose blow, crowd, 1/s between pictures] */
const ALL = { chain: [257, 0.0, 12, 0, 1], chain3: [257, 1.0, 12, 0, 1], kill: [257, 0.2, 12, 0, 1], lance: [2, 0.1, 12, 0, 1], censer: [4, 0.1, 8, 0, 1], snuff: [8, 0.3, 12, 0, 1], vigil: [16, 0.3, 10, 0, 1], dawnfall: [32, 0.4, 16, 0, 1], step: [64, 0.03, 10, 0, 1],
  swipe: [0, 0.1, 12, 1, 0], lunge: [0, 0.1, 12, 2, 0], lob: [0, 0.2, 12, 4, 0], ladle: [0, 0.1, 12, 40, 0], slam: [0, 0.2, 12, 5, 0] };
const site = await serve(opt('dist', 'dist')), browser = await launch(has('webgl'));
try {
  const { page, log } = await open(browser, `${site.url}?still&tier=${opt('tier', 'high')}&seed=1207&class=mourner${has('webgl') ? '&webgl' : ''}&${opt('q', '')}`, w, h);
  await page.evaluate(async ([w, h, eye, crowd]) => {
    const cm = window.__cm, { g, T } = cm, C = window.candlemourn.components, p = g.player, o = new Float32Array(2); g.ps.godMode = true; g.ps.level = 6; if (g.home) g.home.ways = 0; cm.rig.eye = eye;
    cm.rig.camera.setViewOffset(1920, 1080, (1920 - w) / 2, (1080 - h) / 2 - 20, w, h);
    g.nav.nearestFree(44, 84, 0.5, o); const at = [o[0], o[1]];
    window.play = async (name, btn, who, many) => {
      const clear = () => { const q = g.world.query(C.Fighter, C.Health); for (let i = q.count - 1; i >= 0; i--) { const e = q.ids[i]; if (e !== p && C.Fighter.side[e] === 1) g.world.kill(e); } }; clear(); window.them = [];
      g.input.held = g.input.pressed = 0; T.x[p] = T.px[p] = at[0]; T.z[p] = T.pz[p] = at[1]; cm.rig.snap(...at); g.input.aimX = at[0] + 1.6; g.input.aimZ = at[1] + 1.2;
      for (let i = 0; i < 260; i++) { T.x[p] = T.px[p] = at[0]; T.z[p] = T.pz[p] = at[1]; await cm.tick(false, false); if (i % 20 === 0) { clear(); await new Promise((f) => setTimeout(f, 0)); } }
      clear();
      const put = (k, x, z, hp) => { g.nav.nearestFree(x, z, 0.45, o); const e = cm.spawnEnemy(g, k, o[0], o[1], Math.atan2(at[0] - o[0], at[1] - o[1]), -1, 'idle', 3); if (e >= 0) { cm.wake(g, e, 0); C.Health.hp[e] = C.Health.max[e] = hp; window.them.push(e); } return e; };
      const kinds = [1, 1, 2, 1, 2, 1, 4, 1, 2, 1, 1, 2];
      if (many) for (let i = 0; i < crowd; i++) { const k = i * 2.4 + 0.6, r = 1.9 + Math.sqrt(i) * 0.62; put(kinds[i % 12], at[0] + Math.sin(k) * r, at[1] + Math.cos(k) * r, name === 'kill' ? 1 : 1e4); }
      if (who) {
        const k = who === 40 ? 4 : who === 2 ? 1 : who, d = who === 4 ? 5.5 : who === 5 ? 3 : who === 2 ? 2.8 : who === 40 ? 1.1 : 1.5; let seen = 0; const r = g.events.reader(); put(k, at[0] + d * 0.8, at[1] - d * 0.6, 1e4);
        for (let i = 0; i < 700 && !seen; i++) { T.x[p] = T.px[p] = at[0]; T.z[p] = T.pz[p] = at[1]; await cm.tick(false, false); while (r.next()) if (g.events.type[r.i] === window.telegraph && (who !== 40 || g.events.c[r.i] === 1)) seen = 1; if (i % 20 === 0) await new Promise((f) => setTimeout(f, 0)); }
        if (!seen) return 'no blow';
      } else for (let i = 0; i < 20; i++) await cm.tick(false, false);
      g.ps.flame = g.ps.flameMax; g.ps.unlocked.fill(1); g.ps.cooldown.fill(0); window.btn = btn; g.input.held = g.input.pressed = btn; window.n = 0; return '';
    };
    window.go = async (s, draw) => { for (let i = 0, n = Math.round(s * 60); i < n; i++) { g.input.held = window.btn === 257 || window.btn === 4 || window.n < 6 ? window.btn : 0; window.n++; await cm.tick(false, draw && i >= n - 1); } if (draw) await cm.advance(0); return [T.x[p] - at[0], T.z[p] - at[1]]; };
  }, [w, h, +opt('eye', 1), +opt('crowd', 12)]);
  await page.evaluate((k) => { window.telegraph = k; }, +fs.readFileSync(new URL('../src/core/events.ts', import.meta.url), 'utf8').match(/\bTelegraph: (\d+)/)[1]);
  for (const name of a[1].split(',')) {
    const [btn, from, n0, who, many] = ALL[name], n = +opt('n', n0), start = +opt('from', from), step = +opt('every', name === 'lob' || name === 'slam' ? 0.1 : name === 'swipe' || name === 'lunge' || name === 'ladle' ? 0.0667 : 1 / 30), pics = [], files = [];
    const said = await page.evaluate((x) => window.play(...x), [name, btn, who, many]); if (said) { console.log(name, said); continue; }
    for (let i = 0; i < n; i++) {
      await page.evaluate((s) => window.go(s, true), i ? step : start);
      const f = `${out}/${name}-${String(i).padStart(2, '0')}.png`; await page.screenshot({ path: f, timeout: 120000, style: '#loading,#ui{display:none!important}' }); files.push(f); pics.push('-label', `${name} ${(start + i * step).toFixed(3)}`, f);
    }
    execFileSync('montage', [...pics, '-tile', `${opt('cols', 4)}x`, '-geometry', '+3+3', '-background', '#222', '-fill', '#ddd', '-pointsize', '15', `${out}/${name}.png`]);
    if (!has('each')) for (const f of files) fs.rmSync(f);
    console.log(name, ((Date.now() - t0) / 1000).toFixed(0), 's');
  }
  const bad = log.filter((l) => !/preload/.test(l)); if (bad.length) console.log([...new Set(bad)].slice(0, 8).join('\n'));
} finally { await browser.close(); site.close(); }

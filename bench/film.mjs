// One hero's whole repertoire in motion, in the game's own light, through a longer lens than the game's: a row of pictures 1/15 s apart for each movement.
//   npx vite build && node bench/film.mjs /tmp/out --hero ringer [--only walk,chain,q] [--every 0.0667] [--fov 13] [--face 0.6] [--tier high] [--crowd 0] [--w 420 --h 340]
// Movements: idle walk run chain (three blows) second q w e r step hit drink death. Needs ImageMagick's montage. A label gives the seconds since the button, the clip's number (Clip in ids.ts) and its own time.
import { launch, open, serve } from './browser.mjs';
import path from 'node:path'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const out = path.resolve(a[0]), hero = opt('hero', 'ringer'), every = +opt('every', 1 / 15), w = +opt('w', 420), h = +opt('h', 340), only = opt('only')?.split(','), face = +opt('face', 0.6);
fs.mkdirSync(out, { recursive: true });
/** [name, pictures, button held or pressed, what to do first] */
const B = { Move: 1, Second: 2, Q: 4, W: 8, E: 16, R: 32, Step: 64, Drink: 128, Stand: 256 };
const ALL = [['idle', 6], ['walk', 12], ['run', 10], ['chain', 26, B.Move | B.Stand], ['second', 12, B.Second], ['q', 13, B.Q], ['w', 14, B.W], ['e', 14, B.E], ['r', 20, B.R], ['step', 9, B.Step], ['hit', 6], ['drink', 9, B.Drink], ['death', 22]];
const site = await serve(opt('dist', 'dist')), browser = await launch(true);
try {
  const { page, log } = await open(browser, `${site.url}?still&webgl&tier=${opt('tier', 'high')}&scene=arena&crowd=${opt('crowd', 0)}&class=${hero}&${opt('q', '')}`, w, h);
  await page.evaluate(async ([fov, face]) => {
    const cm = window.__cm, g = cm.g, C = window.candlemourn.components, T = C.Transform, e = g.player; cm.rig.camera.fov = fov; cm.rig.camera.updateProjectionMatrix();
    const home = [T.x[e] - 3, T.z[e] - 3]; g.ps.level = 20;
    window.film = {
      async ready() { g.input.aimX = T.x[e]; g.input.aimZ = T.z[e]; g.input.held = 0; g.input.pressed = 1; for (let i = 0; i < 20; i++) await cm.tick(false, false); C.Health.hp[e] = C.Health.max[e]; g.input.held = g.input.pressed = 0; g.ps.flame = g.ps.flameMax; g.ps.unlocked.fill(1); g.ps.cooldown.fill(0); g.ps.chrism = 3; g.ps.dead = false; g.ps.dark = 0;
        T.x[e] = T.px[e] = home[0]; T.z[e] = T.pz[e] = home[1]; T.rot[e] = T.prot[e] = face; this.aim(2.4); cm.rig.snap(home[0], home[1]); for (let k = 0; k < 2; k++) { T.x[e] = T.px[e] = home[0]; T.z[e] = T.pz[e] = home[1]; T.rot[e] = T.prot[e] = face; this.aim(2.4); for (let i = 0; i < 70; i++) await cm.tick(false, false); } g.ps.flame = g.ps.flameMax; T.rot[e] = T.prot[e] = face; },
      aim(d) { g.input.aimX = T.x[e] + Math.sin(face) * d; g.input.aimZ = T.z[e] + Math.cos(face) * d; },
      async go(s) { const n = Math.max(1, Math.round(s * 60)); for (let i = 0; i < n; i++) await cm.tick(false, i === n - 1); return [cm.T.x[e], window.candlemourn.components.Anim.clip[e], window.candlemourn.components.Anim.time[e]]; },
      press(b) { g.input.pressed = b; g.input.held = b; }, let(b) { g.input.held &= ~b; }, g, C, T, e, cm,
    };
  }, [+opt('fov', 13), face]);
  for (const [name, n, btn] of ALL) {
    if (only && !only.includes(name)) continue;
    await page.evaluate(() => window.film.ready());
    if (btn) await page.evaluate((b) => window.film.press(b), btn);
    const pics = [];
    for (let i = 0; i < n; i++) {
      const [, clip, at] = await page.evaluate(async ([s, name, i, face]) => {
        const f = window.film, g = f.g, e = f.e;
        if ((name === 'hit' || name === 'death') && i === 0) { const A = f.C.Anim; A.prevClip[e] = A.clip[e]; A.prevTime[e] = A.time[e]; A.clip[e] = name === 'hit' ? 3 : 4; A.time[e] = 0; A.rate[e] = 1; A.loop[e] = 0; A.done[e] = 0; A.blend[e] = 0; A.blendRate[e] = 12; f.C.Motion.kz[e] = name === 'hit' ? -3 : 0; g.ps.dead = true; }
        if (name === 'walk' || name === 'run') { f.aim(4); g.input.held = 1; }
        return f.go(s);
      }, [i ? every : 1 / 60, name, i, face]);
      if (i === 2 && btn && name !== 'chain' && btn !== B.W && btn !== B.E) await page.evaluate((b) => window.film.let(b), btn);
      const f = `${out}/.${hero}${String(i).padStart(2, '0')}.png`; await page.screenshot({ path: f, timeout: 120000, style: '#loading,#ui{display:none!important}' }); pics.push('-label', `${name} ${(i * every).toFixed(2)}  (${clip} ${at.toFixed(2)})`, f);
    }
    execFileSync('montage', [...pics, '-tile', '8x', '-geometry', '+2+2', '-background', '#222', '-fill', '#ddd', '-pointsize', '13', `${out}/${hero}-${name}.png`]);
    console.log(name);
  }
  if (log.length) console.log([...new Set(log)].slice(0, 8).join('\n'));
} finally { await browser.close(); site.close(); }

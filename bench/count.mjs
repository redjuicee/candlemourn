// What the heaviest fight asks of a graphics card, counted: draw calls, triangles, passes, memory, and how much of the picture its sparks,
// smoke and marks on the floor cover. 76 of the dead alive in every place and every small job, for each of the six.
//   npx vite build && node bench/count.mjs [--on abbey,weir,field,school,snow,toll,quarry,orchard,gate] [--class all|ringer,eater] [--tier high] [--seconds 20] [--json out.json] [--dist dist]
// --squares counts sprites as whole squares, as they were drawn before Dec 23.
import fs from 'node:fs'; import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const PLACES = ['abbey', 'weir', 'field', 'school', 'snow'], six = ['mourner', 'ringer', 'sexton', 'teller', 'bidder', 'eater'], on = opt('on', [...PLACES.slice(0, 4), 'toll', 'quarry', 'orchard', 'gate', 'wake'].join()).split(','), who = opt('class', 'all'), tier = opt('tier', 'high'), rows = [];
const site = await serve(opt('dist', 'dist')), browser = await launch(a.includes('--webgl'));
try {
  for (const at of on) for (const cls of who === 'all' ? six : who.split(',')) {
    const { page, log } = await open(browser, `${site.url}?still&bench&seed=1&class=${cls}&tier=${tier}${a.includes('--webgl') ? '&webgl' : ''}&${PLACES.includes(at) ? `area=${at}` : `job=${at}`}${opt('q') ? `&${opt('q')}` : ''}`, 480, 240);
    const r = await page.evaluate(async ([seconds, old]) => {
      const cm = window.__cm, { view, pipeline: p, g } = cm, info = view.renderer.info, fx = cm.presenters.find((x) => x.name === 'effects' || x.parts), cam = view.camera;
      const lay = [fx.parts.mesh, fx.decals.mesh, fx.over.mesh], W = 1920, H = 1080, f = 1 / Math.tan((cam.fov * Math.PI) / 360) * H / 2, kinds = ['glow', 'fire', 'smoke', 'spark', 'flame', 'beam', 'drop', 'flare', 'thread', 'straw', 'bird'];
      /** Every sprite that is alive, by how much of a picture of 1920x1080 its square covers; and those on the floor. */
      const cover = () => {
        const d = fx.parts.inst.data, now = fx.parts.now.value, m = cam.matrixWorldInverse.elements, by = {}, fby = {}; let n = 0, area = 0, floor = 0;
        for (let o = 0; o < d.length; o += 24) {
          const life = d[o + 7], age = now - d[o + 3]; if (!(d[o + 8] > 0) || (life > 0 && (age < 0 || age >= life))) continue;
          const t = life > 0 ? age / life : 0, k = d[o + 18] > 0 ? (1 - Math.exp(-d[o + 18] * age)) / d[o + 18] : age, up = d[o + 16] === 4 || d[o + 16] === 5 || d[o + 16] === 8, go = life > 0 && !up ? k : 0;
          const x = d[o] + d[o + 4] * go, y = d[o + 1] + d[o + 5] * go, z = d[o + 2] + d[o + 6] * go, vx = m[0] * x + m[4] * y + m[8] * z + m[12], vy = m[1] * x + m[5] * y + m[9] * z + m[13], dep = -(m[2] * x + m[6] * y + m[10] * z + m[14]), px = f / dep;
          if (dep < 0.5 || Math.abs(vx * px) > W / 2 || Math.abs(vy * px) > H / 2) continue;
          const late = Math.max(0, (t - 0.55) / 0.45), seen = 1 - late * late * (3 - 2 * late), oct = old ? 1 : d[o + 16] < 2.5 ? 0.828 : 1; if (!old && d[o + 16] === 2 && life > 0 && d[o + 15] * seen * Math.min(1, t / 0.1) < 0.012) continue;
          const e = 1 - (1 - t) ** 2, s = d[o + 8] + (d[o + 9] - d[o + 8]) * e, w = up ? 2 * d[o + 8] * 1.12 * d[o + 9] : d[o + 16] === 3 ? 4 * s * (s + Math.min(Math.hypot(d[o + 4], d[o + 5], d[o + 6]) * d[o + 20], 1.4)) : 4 * s * s, A = (w * oct * px * px) / (W * H);
          n++; area += A; const kind = kinds[d[o + 16]] ?? d[o + 16]; by[kind] = (by[kind] ?? 0) + A;
        }
        for (const D of [fx.decals, fx.over]) for (let i = 0; i < D.n; i++) { const q = i * 16, q0 = D.inst.data, x = q0[q], z = q0[q + 2], vx = m[0] * x + m[8] * z + m[12], vy = m[1] * x + m[9] * z + m[13], dep = -(m[2] * x + m[10] * z + m[14]), px = f / dep; if (dep > 0.5 && Math.abs(vx * px) < W / 2 && Math.abs(vy * px) < H / 2) { const A = (4 * (q0[q + 3] * 1.08) ** 2 * (old ? 1 : 0.828) * px * px * 0.75) / (W * H); floor += A; const k = `${D === fx.over ? 'over ' : ''}${q0[q + 7]}`; fby[k] = (fby[k] ?? 0) + A; } }
        return { n, area, floor, by, fby };
      };
      let calls = 0, tris = 0, sum = 0, m = 0, passes = 0, sprites = 0, area = 0, floor = 0, by = {}, marks = {}, when = 0;
      const sec = [];
      for (let i = 1; i <= seconds * 60; i++) {
        await cm.tick(true, false);
        if (i % 15 === 0) { sec.push(cover()); if (sec.length > 4) sec.shift(); const A = sec.reduce((q, c) => q + c.area, 0) / sec.length; { const c = sec[sec.length - 1]; if (c.floor > floor) { floor = c.floor; marks = c.fby; } } sprites = Math.max(sprites, sec[sec.length - 1].n); if (sec.length === 4 && A > area) { area = A; by = sec[3].by; when = i / 60; } }
        if (i % 150 === 0) {
          await new Promise((ok) => requestAnimationFrame(ok)); info.reset(); const was = info.calls; p.render(view.scene, view.fxScene, cam);
          calls = Math.max(calls, info.render.drawCalls); tris = Math.max(tris, info.render.triangles); sum += info.render.triangles; m++; passes = Math.max(passes, info.calls - was);
          await view.renderer.backend.device?.queue.onSubmittedWorkDone();
        }
      }
      let alive = 0; for (let i = 0; i < window.candlemourn.components.Health.hp.length; i++) if (g.world.isAlive(i) && g.world.has(i, window.candlemourn.components.Fighter) && window.candlemourn.components.Fighter.side[i] === 1 && window.candlemourn.components.Health.hp[i] > 0) alive++;
      const mem = info.memory; void lay;
      return { calls, 'tris k': Math.round(tris / 1000), 'mean k': Math.round(sum / m / 1000), passes, 'MB (480x240)': Math.round(mem.total / 1048576), 'textures MB': Math.round((mem.texturesSize ?? 0) / 1048576), alive, sprites, 'pictures covered': +area.toFixed(2), 'floor covered': +floor.toFixed(2), second: when, 'marks by kind (D in fx/decals.ts)': Object.entries(marks).sort((x, y) => y[1] - x[1]).slice(0, 5).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', '), mostly: Object.entries(by).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', ') };
    }, [+opt('seconds', 20), a.includes('--squares')]);
    rows.push({ at, cls, tier, ...r }); console.log(at, cls, JSON.stringify(r)); if (log.length) console.log([...new Set(log)].slice(0, 3).join('\n').slice(0, 600));
    if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(rows, null, 1));
    await page.close();
  }
} finally { await browser.close(); site.close(); }
console.table(rows);

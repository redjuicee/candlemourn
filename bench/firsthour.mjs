// The first minutes in the real page, as somebody sees them who has never been here: everything that is said, and when, in seconds of the
// game: hints, titles, names. A real mouse walks and strikes; nothing is weakened, nobody is set down anywhere, so the way to the first
// lamp is as long as it is. Only the ways are the game's own. One line for each thing that is said, and pictures on the way.
//   npx vite build && node bench/firsthour.mjs [--class ringer] [--w 1280 --h 720] [--shots DIR] [--minutes 6] [--nopics] [--wall 200]
import { hands } from './hands.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const me = await hands({ gpu: a.includes('--webgpu'), W: +opt('w', 1280), H: +opt('h', 720), dist: opt('dist', 'dist'), shots: opt('shots', 'bench/out/firsthour') });
const nopics = a.includes('--nopics'), { page, look, wait, goIn, part, url, point, press } = me, cls = opt('class', 'mourner'), shot = nopics ? async () => {} : me.shot;
await page.addInitScript(() => {
  const S = (window.__said = []), at = () => window.candlemourn?.g.time ?? 0, was = {};
  setInterval(() => {
    const put = (k, el, text) => { const t = el && getComputedStyle(el).opacity > 0.3 ? text(el) : ''; if (t && was[k] !== t) S.push([+at().toFixed(1), k, t]); was[k] = t; };
    put('hint', document.querySelector('.hint.on'), (e) => e.innerText.replace(/\s+/g, ' ').trim());
    put('said', document.querySelector('.notice'), (e) => `${e.classList[1] ?? ''}: ${e.innerText.replace(/\s+/g, ' ').trim()}`);
  }, 40);
});
await me.run(async () => {
  await part('the title, and in', async () => {
    const t0 = Date.now(); await page.goto(url('seed=3'), { timeout: 60000 }); await page.locator('button.start').waitFor({ state: 'visible', timeout: 400000 }); await wait(700); await shot('0-title');
    page.opening = async () => { await wait(1500); await shot('1-tale'); await page.keyboard.press('Escape'); };
    await goIn(cls); return `${((Date.now() - t0) / 1000).toFixed(0)} s on this computer`;
  });
  const marks = {}, note = (k, s) => { if (marks[k] === undefined) { marks[k] = +s.t.toFixed(1); console.log(`      ${k} at ${s.t.toFixed(1)}`); return true; } return false; };
  await part('to the first lamp and past it', async () => {
    const end = +opt('minutes', 6) * 60, l = await page.evaluate(() => { const g = window.candlemourn.g, s = g.dungeon.start; return g.dungeon.lamps.map((l, i) => ({ x: l.x, z: l.z, i })).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0]; });
    let down = false, s, after = 0; const from = await look(), wall = Date.now() + opt('wall', 200) * 1000;
    for (;;) {
      s = await look(); if (s.t > end || Date.now() > wall || s.dead) break;
      if (Math.hypot(s.x - from.x, s.z - from.z) > 1) note('first step', s);
      if (s.kills > 0 && note('first finished', s)) await shot('2-first-fight'); if (s.kills > 4) note('fifth finished', s);
      if (s.bag.length || s.worn.some(Boolean)) if (note('first find', s)) await shot('3-find');
      if (s.lamps > 0) { if (note('first lamp', s)) await shot('4-lamp'); if (++after > 160) break; }
      const { foe, way, offer } = await page.evaluate(([x, z]) => { const o = window.candlemourn.g.run.offers[1]; return { foe: window.J.foes(4)[0], way: o ? window.J.way(o.x, o.z) : window.J.way(x, z), offer: !!o }; }, [l.x, l.z]);
      if (offer && note('dishes', s)) { await wait(600); await shot('5-dishes'); }
      if (foe) { await point(foe.x, 0.8, foe.z); if (Math.random() < 0.12) { await page.mouse.up(); down = false; await page.mouse.click(...(await page.evaluate((f) => window.J.screen(f.x, 0.8, f.z), foe)), { button: 'right' }); await page.keyboard.press('KeyQ'); } if (s.hp < s.max * 0.45) await page.keyboard.press('Digit1'); }
      else { const d = Math.hypot(way[0] - s.x, way[1] - s.z) || 1, k = Math.min(1, 5 / d); await point(s.x + (way[0] - s.x) * k, 0, s.z + (way[1] - s.z) * k); }
      if (!down) { await page.mouse.down(); down = true; } else await wait(40);
    }
    if (down) await page.mouse.up(); await shot('6-after'); return `${s.t.toFixed(0)} s, ${s.kills} finished, ${s.dead ? 'she lies on the floor' : `${Math.round(s.hp)} of ${Math.round(s.max)} health`}`;
  });
  for (const [t, k, what] of await page.evaluate(() => window.__said)) console.log(`${String(t).padStart(7)}  ${k}  ${what}`);
});

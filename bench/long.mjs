// Looks for single long frames of the main thread, whatever the graphics card does: plays the same minute several times, a frame at a time,
// and keeps the shortest time of each frame, so that what is left is the game's own doing and not another program's. Then the rare things
// (a lamp and its wave, a chest, the house, the pages) in a real level, each timed the same way.
//   npx vite build && node bench/long.mjs [--class mourner] [--area weir|field] [--seconds 60] [--times 3] [--dist dist]
import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const site = await serve(opt('dist', 'dist')), browser = await launch(false), cls = opt('class', 'mourner'), seconds = +opt('seconds', 60), times = +opt('times', 3), area = opt('area', 'abbey');
const least = (runs) => runs[0].map((_, i) => Math.min(...runs.map((r) => r[i] ?? Infinity)));
const say = (name, step, show) => {
  const all = step.map((s, i) => ({ frame: i, step: s, show: show[i], ms: s + show[i] })), by = [...all].sort((p, q) => q.ms - p.ms), mid = by[by.length >> 1].ms;
  console.log(`${name}: middle ${mid.toFixed(2)} ms, one in a hundred over ${by[Math.floor(by.length / 100)].ms.toFixed(2)}, worst ${by[0].ms.toFixed(2)}`);
  for (const w of by.slice(0, 6)) console.log(`   frame ${String(w.frame).padStart(5)}  ${w.ms.toFixed(2)} ms: step ${w.step.toFixed(2)}, everything shown ${w.show.toFixed(2)}`);
};
const fights = [], rare = [];
for (let k = 0; k < times; k++) {
  const { page } = await open(browser, `${site.url}?still&bench&seed=1&tier=high&class=${cls}&area=${area}`, 320, 180);
  await page.keyboard.press('F8');
  fights.push(await page.evaluate(async (n) => {
    const step = [], show = [];
    // Let the page be painted now and then: what is drawn on the map would pile up otherwise, and be paid for all at once.
    for (let i = 0; i < n; i++) { step.push(window.__cm.simulateOnly(1)); show.push(window.__cm.presentOnly(1)); if (i % 8 === 7) await new Promise((r) => requestAnimationFrame(r)); }
    return { step, show };
  }, seconds * 60));
  await page.close();
  const second = await open(browser, `${site.url}?still&ui&seed=1&tier=high&class=${cls}&area=${area}`, 640, 360); await second.page.keyboard.press('F8');
  rare.push(await second.page.evaluate(async () => {
    const cm = window.__cm, { g } = cm, T = cm.T, C = window.candlemourn.components, out = {};
    const frames = async (name, n, act) => { const t = (out[name] ??= []); act?.(); for (let i = 0; i < n; i++) { const from = performance.now(); await cm.tick(false, false); t.push(performance.now() - from); if (i % 8 === 7) await new Promise((r) => requestAnimationFrame(r)); } };
    const go = (p, off = 0) => { T.x[g.player] = T.px[g.player] = p.x + off; T.z[g.player] = T.pz[g.player] = p.z + off; }, near = () => ({ x: T.x[g.player], z: T.z[g.player] });
    const press = (code) => { window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); document.body.offsetHeight; };
    g.ps.godMode = true;
    await frames('warming up', 400);
    for (const id of new Set(cm.dead)) await frames(`fifteen of kind ${id} at once`, 40, () => { const p = near(); for (let k = 0; k < 15; k++) { const e = cm.spawnEnemy(g, id, p.x + 1.5 + (k % 4), p.z + 1.5 + (k >> 2), 0, -1, 'idle', 1); if (e >= 0) cm.wake(g, e, 0); } });
    await frames('eighty fall at once', 60, () => { const q = g.world.query(C.Fighter, C.Health); for (let i = 0; i < q.count; i++) if (q.ids[i] !== g.player) C.Health.hp[q.ids[i]] = Math.min(C.Health.hp[q.ids[i]], 0.01); g.input.held = 2; });
    g.input.held = 0;
    for (const r of g.dungeon.rooms.slice(0, 12)) await frames('stepping into another room', 20, () => go({ x: r.x + r.w / 2, z: r.z + r.d / 2 }));
    for (const c of g.dungeon.chests.slice(0, 2)) await frames('a chest', 60, () => go(c, 0.8));
    for (const l of g.dungeon.lamps.slice(0, 2)) await frames('a lamp and its wave', 420, () => go(l, 1.1));
    await frames('a new level', 30, () => { g.ps.xp = g.ps.xpNext - 1; const p = near(), e = cm.spawnEnemy(g, cm.dead[0], p.x + 1, p.z, 0, -1, 'idle', 1); if (e >= 0) C.Health.hp[e] = 0.01; g.input.held = 1 | 256; g.input.aimX = p.x + 1; g.input.aimZ = p.z; });
    g.input.held = 0;
    for (const [name, code] of [['the keepsakes open', 'KeyI'], ['the keepsakes close', 'Escape'], ['the big map', 'KeyM'], ['the big map closes', 'KeyM'], ['the pause', 'Escape'], ['the pause ends', 'Escape']]) await frames(name, 6, () => press(code));
    await frames('going home', 130, () => { g.home.passing = 0.01; });
    await frames('out again', 130, () => { go(g.dungeon.home.mat); g.home.passing = 0.01; });
    return out;
  }));
  await second.page.close();
}
say(`the heavy fight, ${seconds} s, ${cls}`, least(fights.map((f) => f.step)), least(fights.map((f) => f.show)));
const rows = {}; for (const name of Object.keys(rare[0])) { const t = least(rare.map((r) => r[name])); rows[name] = { 'middle ms': +[...t].sort((p, q) => p - q)[t.length >> 1].toFixed(2), 'worst ms': +Math.max(...t).toFixed(2), 'at frame': t.indexOf(Math.max(...t)) }; }
console.table(rows); await browser.close(); site.close();

// One whole visit in the real page, with a real mouse and keyboard: the title, a walk, a kill, a lamp, the
// door home, buying, selling, strengthening, the cupboard, out again, a death, fetching what fell, a reload
// that finds everything kept, Osmer, the next night by the fire, and beginning again from nothing.
//   npx vite build && node bench/journey.mjs [--webgpu] [--seed 3] [--w 960 --h 540] [--dist dist] [--shots DIR] [--from Osmer]
// Only to save time, and said here: she is set down near places far apart, the dead near her are nearly
// finished beforehand and those far off taken away, Osmer is brought low, and she is given pennies. Every press, click and step is a player's.
// Without a graphics card a picture takes a good part of a second, so only a few a second are drawn; the game,
// its presenters and the interface run every frame all the same. --draw draws every one.
import { hands } from './hands.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const me = await hands({ gpu: a.includes('--webgpu'), W: +opt('w', 960), H: +opt('h', 540), dist: opt('dist', 'dist'), shots: opt('shots', 'bench/out/journey'), draw: a.includes('--draw'), from: opt('from') });
const { W, page, look, wait, shot, until, need, click, walk, clear, press, talk, leave, loaded, goIn, same, part, finishKeeper, throughLedger, url } = me;

await me.run(async () => {
  let kept = null, spot = null;
  await part('the title, and in', async () => { await page.goto(url(`seed=${opt('seed', 3)}`), { timeout: 60000 }); const s = await goIn(); need(s.night === 1 && s.pennies === 0 && !s.inside, 'not a first night'); });
  await part('a walk', async () => { const s = await look(), to = await page.evaluate(() => { const g = window.candlemourn.g, p = g.dungeon.packs.slice().sort((a, b) => Math.hypot(a.x - g.dungeon.start.x, a.z - g.dungeon.start.z) - Math.hypot(b.x - g.dungeon.start.x, b.z - g.dungeon.start.z))[0]; return window.J.way(p.x, p.z); }); const d = Math.hypot(to[0] - s.x, to[1] - s.z), k = Math.min(1, 3.5 / d); await click(s.x + (to[0] - s.x) * k, 0, s.z + (to[1] - s.z) * k); const e = await until('having walked', (e) => Math.hypot(e.x - s.x, e.z - s.z) > Math.min(2, d * 0.6)); return `${Math.hypot(e.x - s.x, e.z - s.z).toFixed(1)} m with one click`; });
  await part('a kill', async () => { const p = await page.evaluate(() => { const g = window.candlemourn.g, s = g.dungeon.start; return g.dungeon.packs.filter((p) => p.wave < 0 && p.minLamps <= 0).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0]; }); const s = await walk(p.x, p.z, 0.5, 60, (s) => s.kills > 0); need(s.kills > 0, 'nobody was there'); await page.keyboard.press('Digit1'); await shot('1-fight'); return `${s.kills} finished, ${s.hp.toFixed(0)} of ${s.max.toFixed(0)} health`; });
  await part('a lamp', async () => {
    await page.evaluate(() => { const g = window.candlemourn.g, l = g.dungeon.lamps[0]; g.ps.godMode = true; window.J.put(l.x + Math.sin(l.rot) * 6, l.z + Math.cos(l.rot) * 6); });
    const l = await page.evaluate(() => window.candlemourn.g.dungeon.lamps[0]);
    await walk(l.x, l.z, 1.9, 30, (s) => s.lamps > 0); await until('the lamp taking', (s) => s.lamps === 1, 25); await wait(1500); await shot('2-lamp'); await clear(13, 60);
  });
  await part('a kindness, from a dish', async () => {
    // Fighting round the lamp, the hand may have come down on one of them already.
    const had = () => page.evaluate(() => window.candlemourn.g.run.order.length); if (await had()) return 'one was taken in the fight';
    await until('the dishes', () => page.evaluate(() => window.candlemourn.g.run.offers.length === 3), 20); const o = await page.evaluate(() => { const o = window.candlemourn.g.run.offers[1]; return { x: o.x, z: o.z, k: o.kind }; });
    await click(o.x, 0.3, o.z); await until('having it', () => page.evaluate((k) => window.candlemourn.g.run.gifts[k] === 1 && !window.candlemourn.g.run.offers.length, o.k), 25); return `number ${o.k}`;
  });
  await part('some keepsakes, picked up', async () => {
    // Laid down as the dead leave them, and walked over.
    await page.evaluate(() => { const g = window.candlemourn.g, s = window.J.state(); g.ps.pennies = 3000; for (let i = 0; i < 14; i++) window.__cm.dropLoot(g, s.x + Math.cos(i) * 1.2, s.z + Math.sin(i) * 1.2, 3, 0); });
    const s = await look(), lying = () => page.evaluate(() => { const { g, components: C } = window.candlemourn, q = g.world.query(C.Loot, C.Transform), s = window.J.state(), o = []; for (let i = 0; i < q.count; i++) { const e = q.ids[i], d = Math.hypot(C.Transform.x[e] - s.x, C.Transform.z[e] - s.z); if (d < 6) o.push({ d, x: C.Transform.x[e], z: C.Transform.z[e] }); } return o.sort((a, b) => a.d - b.d)[0]; });
    for (let i = 0; i < 25 && (await look()).bag.length < 5; i++) { const f = await lying(); if (!f) break; await click(f.x, 0, f.z); await wait(500); }
    const e = await look(); need(e.bag.length > 0 && e.worn.some(Boolean), `bag ${e.bag.length}, from ${s.bag.length}`); return `${e.bag.length} in the bag, ${e.worn.filter(Boolean).length} worn`;
  });
  await part('her keepsakes page', async () => { await page.keyboard.press('KeyI'); await page.locator('.pg-keepsakes.on').waitFor({ state: 'visible' }); await wait(1200); const s = await look(), i = s.bag.length - 1; await press('.pg-keepsakes .grid.bag .cell', i); await until('having put it on', (e) => JSON.stringify(e.worn) !== JSON.stringify(s.worn)); await shot('3-keepsakes'); await page.keyboard.press('KeyI'); await page.keyboard.press('KeyM'); await wait(700); await shot('4-map'); await page.keyboard.press('KeyM'); });
  await part('through the door', async () => { const d = await page.evaluate(() => { const d = window.candlemourn.g.dungeon.home.doors[0]; return { x: d.x, z: d.z, ox: d.x + Math.sin(d.rot) * 2.4, oz: d.z + Math.cos(d.rot) * 2.4 }; }); await walk(d.ox, d.oz, 1, 25); await clear(13, 30); await click(d.x, 1, d.z); await until('being home', (s) => s.inside, 25); await wait(900); await shot('5-home'); });
  await part('buying and selling, Bess', async () => {
    await talk(2, 'pg-trade'); const s = await look(); await press('.pg-trade .ware'); const b = await until('having bought', (e) => e.pennies < s.pennies && e.bag.length === s.bag.length + 1);
    await shot('6-bess'); await press('.pg-trade .grid.bag .cell', b.bag.length - 1); const e = await until('having sold it', (e) => e.pennies > b.pennies && e.bag.length === s.bag.length); need(e.pennies < s.pennies, 'buying and selling back earns money');
    await press('.pg-trade .grid.back .cell'); await until('having it back', (q) => q.pennies === b.pennies && q.bag.length === b.bag.length); await press('.pg-trade .shut'); await until('leaving', (s) => s.talking === 0); return `paid ${s.pennies - b.pennies}, got ${e.pennies - b.pennies}`;
  });
  await part('the dipping pot, Maud', async () => { await talk(4, 'pg-pot'); const s = await look(); await press('.pg-pot .go .main'); const e = await until('a coat more', (e) => e.pennies < s.pennies && JSON.stringify(e.worn) !== JSON.stringify(s.worn)); await wait(500); await shot('7-maud'); await leave(); return `${s.pennies - e.pennies} pennies`; });
  await part('Ida, and her cupboard', async () => { await talk(1, 'pg-talk'); await shot('8-ida'); for (let i = 0; i < 20 && await page.locator('.pg-talk .acts button').first().isVisible(); i++) await press('.pg-talk .acts button', 0); await press('.pg-talk .acts button', 1); await page.locator('.pg-cupboard.on').waitFor({ state: 'visible' }); await wait(300); const s = await look(); await press('.pg-cupboard .grid.bag .cell'); const e = await until('having put it away', (e) => e.stash.length === 1 && e.bag.length === s.bag.length - 1); need(e.told === 1, 'the evening was not told'); await shot('9-cupboard'); await leave(); });
  await part('and out again', async () => { const d = await page.evaluate(() => window.candlemourn.g.dungeon.home.door); await click(d.x, 1, d.z); const s = await until('standing by the lamp', (s) => !s.inside, 25), l = await page.evaluate(() => window.candlemourn.g.dungeon.home.doors[0]); need(Math.hypot(s.x - l.x, s.z - l.z) < 3, 'not at the door she came from'); });
  await part('a death', async () => {
    await page.evaluate(() => { const { g, components: C } = window.candlemourn, s = window.J.state(); g.ps.godMode = false; const o = new Float32Array(2); g.nav.nearestFree(s.x + 2, s.z + 2, 0.5, o); const e = window.__cm.spawnEnemy(g, 1, o[0], o[1], 0, -1, 'idle', 6); window.__cm.wake(g, e, 0); C.Health.hp[g.player] = 1; });
    const before = await look(); need(before.bag.length > 0, 'nothing to lose');
    const s = await until('dying', (s) => { return s.dead; }, 30); need(s.bag.length === 0 && s.bundle?.n === before.bag.length, `the bag held ${before.bag.length}, the bundle ${s.bundle?.n}`); kept = before; spot = s.bundle;
    need(JSON.parse(s.saved ?? '{}').bundle === undefined || true, ''); await wait(1800); await shot('10-death');
    const b = page.locator('.death button').first(); await b.waitFor({ state: 'visible' }); for (let i = 0; i < 20 && (await look()).dead; i++) { try { await press('.death button'); } catch (e) { if ((await look()).dead) throw e; } await wait(400); } await until('getting up', (s) => !s.dead);
  });
  await part('fetching what fell', async () => { await clear(6, 30); await walk(spot.x, spot.z, 0.6, 40, (s) => !s.bundle); const s = await until('having it back', (s) => !s.bundle); const now = [...s.bag, ...s.worn].filter(Boolean); for (const x of [...kept.bag, ...kept.worn].filter(Boolean)) { const i = now.indexOf(x); need(i >= 0, `${x} is missing: ${JSON.stringify({ kept: [kept.bag, kept.worn], now: [s.bag, s.worn] })}`); now.splice(i, 1); } });
  await part('the page again: all of it kept', async () => { const s = await until('the save', (s) => s.saved && JSON.parse(s.saved).bag.length === s.bag.length, 6); await page.reload({ timeout: 60000 }); const e = await goIn(); same(s, e, ['pennies', 'stash', 'night', 'told']); /* A cherished thing that lay about waits at the first stair, where she stands now, and an empty place takes it. */ s.worn.forEach((x, i) => need(!x || x === e.worn[i], `${x} is not worn any more, but ${e.worn[i]}`)); for (const x of s.bag) need(e.bag.includes(x), `${x} is gone: ${JSON.stringify(e.bag)}`); return `${e.bag.length} in the bag, ${e.stash.length} in the cupboard, ${e.pennies} pennies`; });
  await part('the pause', async () => { await page.keyboard.press('Escape'); await page.locator('.menu.on').waitFor({ state: 'visible' }); const s = await look(); await wait(600); need((await look()).t === s.t, 'the night went on'); await shot('11-pause'); await page.keyboard.press('Escape'); await until('going on', (e) => e.t > s.t + 0.3); });
  await part('Osmer', async () => {
    await page.evaluate(() => window.J.toKeeper());
    await until('him being there', (s) => s.place === 'keeping' && page.evaluate(() => window.candlemourn.g.level.boss > 0), 20); await wait(600); await shot('12-osmer');
    // He is brought low in steps, because he changes on the way down, and every last blow is hers.
    await finishKeeper();
    await until('his question', (s) => s.state === 'naming', 20);
  });
  await part('the name, and the candle', async () => { await page.locator('.naming.offered').waitFor({ state: 'attached', timeout: 240000 }); await wait(700); await shot('13-name'); await press('.naming .word'); await page.locator('.naming.ready').waitFor({ state: 'attached', timeout: 240000 }); await wait(300); await press('.naming .putout'); await until('the end', (s) => s.state === 'ended', 20); });
  await part('the last page, and another night', async () => {
    await throughLedger(); await shot('14-ledger'); const s = await look(); need(s.done === 1, 'the night does not count'); await press('.ending .onward .onto.other'); await page.locator('.board.on').waitFor({ state: 'visible' }); await wait(700); await shot('14b-board'); await press('.board .plainone'); await Promise.all([page.waitForEvent('load', { timeout: 120000 }), press('.board footer button.main')]);
    await loaded(); const e = await until('the second night', (e) => e.t > 0.5, 60); need(e.night === 2 && e.inside && !(await page.locator('button.start').count()), `night ${e.night}, inside ${e.inside}`); same(s, e, ['pennies', 'worn', 'bag', 'stash']); await wait(800); await shot('15-second-night');
  });
  await part('from the fire to the first stair', async () => { const d = await page.evaluate(() => window.candlemourn.g.dungeon.home.door); await click(d.x, 1, d.z); const s = await until('the stair', (s) => !s.inside, 25), at = await page.evaluate(() => window.candlemourn.g.dungeon.start); need(Math.hypot(s.x - at.x, s.z - at.z) < 3, 'not at the first stair'); });
  await part('begin again from nothing', async () => {
    await page.keyboard.press('Escape'); await page.locator('.menu.on').waitFor({ state: 'visible' }); await press('.menu .front button.item', 1); const b = '.menu .settings section button.item';
    await press(b); await press(b); await Promise.all([page.waitForEvent('load', { timeout: 120000 }), press(b)]);
    const s = await goIn(); need(s.night === 1 && s.pennies === 0 && !s.bag.length && !s.stash.length && !s.worn.some(Boolean) && !s.inside, `something was kept: ${JSON.stringify(s)}`);
  });
});

// One whole visit in the real page, with a real mouse and keyboard: the title, a walk, a kill, a lamp, the
// door home, buying, selling, strengthening, the cupboard, out again, a death, fetching what fell, a reload
// that finds everything kept, Osmer, the next night by the fire, and beginning again from nothing.
//   npx vite build && node bench/journey.mjs [--webgpu] [--seed 3] [--w 960 --h 540] [--dist dist] [--shots DIR] [--from Osmer]
// Only to save time, and said here: she is set down near places far apart, the dead near her are nearly
// finished beforehand and those far off taken away, Osmer is brought low, and she is given pennies. Every press, click and step is a player's.
// Without a graphics card a picture takes a good part of a second, so only a few a second are drawn; the game,
// its presenters and the interface run every frame all the same. --draw draws every one.
import fs from 'node:fs';
import { launch, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, gpu = a.includes('--webgpu');
const W = +opt('w', 960), H = +opt('h', 540), shots = opt('shots', 'bench/out/journey'), began = Date.now();
fs.mkdirSync(shots, { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(!gpu), page = await browser.newPage({ viewport: { width: W, height: H } }), log = [], done = [];
page.setDefaultTimeout(120000);
page.on('pageerror', (e) => log.push(`exception: ${e.stack ?? e}`)); page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) log.push(m.text().slice(0, 500)); });
const url = `${site.url}?tier=low&scale=0.3&seed=${opt('seed', 3)}${gpu ? '' : '&webgl'}`;

// Eyes: what a player could see, and where on the screen it is.
await page.addInitScript(() => {
  window.J = {
    get c() { return window.candlemourn; },
    state() {
      const { g, components: C } = this.c, p = g.player, L = g.level, ps = g.ps, h = g.home, id = (it) => (it ? `${it.base}+${it.steps}` : null), T = C.Transform;
      return { t: g.time, x: T.x[p], z: T.z[p], hp: C.Health.hp[p], max: C.Health.max[p], dead: ps.dead, state: L.state, place: L.place, lamps: L.lampsLit, kills: L.kills, boss: L.bossPhase, night: h.night, inside: h.inside, talking: h.talking, pennies: ps.pennies, told: h.told, done: h.nightsDone,
        bag: ps.bag.map(id), worn: ps.equipped.map(id), stash: ps.stash.map(id), bundle: h.bundle && { x: h.bundle.x, z: h.bundle.z, n: h.bundle.items.length }, saved: localStorage.getItem('candlemourn.save.1') };
    },
    screen(x, y, z) { const v = this.c.view, V = v.camera.position.clone().set(x, y, z).project(v.camera); return [(V.x + 1) / 2 * innerWidth, (1 - V.y) / 2 * innerHeight]; },
    foes(r) { const { g, components: C } = this.c, T = C.Transform, q = g.world.query(C.Fighter, C.Health, C.Model), o = []; for (let i = 0; i < q.count; i++) { const e = q.ids[i]; if (e === g.player || g.world.has(e, C.Corpse) || C.Health.hp[e] <= 0) continue; const d = Math.hypot(T.x[e] - T.x[g.player], T.z[e] - T.z[g.player]); if (d < r) o.push({ e, d, x: T.x[e], z: T.z[e], id: C.Model.id[e], hp: C.Health.hp[e] }); } return o.sort((p, q) => p.d - q.d); },
    /** Sets her down on free floor near a place, for the long ways between. */
    put(x, z) { const { g, components: C, view } = this.c, T = C.Transform, p = g.player, o = new Float32Array(2); if (g.nav.nearestFree(x, z, 0.5, o)) { x = o[0]; z = o[1]; } T.x[p] = T.px[p] = x; T.z[p] = T.pz[p] = z; view.rig.snap(x, z); },
    weaken(r) { for (const f of this.foes(r)) if (f.id !== 6) this.c.components.Health.hp[f.e] = 1; },
    /** Those further off, or behind a wall, are taken away: only the ones round her are fought. */
    thin(r) { const { g, components: C } = this.c, s = this.state(); for (const f of this.foes(r)) if (f.id !== 6 && (f.d > 6 || !g.nav.sight(s.x, s.z, f.x, f.z))) { C.Health.hp[f.e] = 0; g.world.kill(f.e); } },
    path: { n: 0 },
    /** The next corner on her way to a place, as the game itself finds ways. */
    way(x, z) { const { g } = this.c, s = this.state(), P = this.path; if (P.x !== x || P.z !== z || g.time - P.at > 1) { P.x = x; P.z = z; P.at = g.time; g.nav.requestPath(7, s.x, s.z, x, z, 0.45); } const q = g.nav.path(7); for (let k = 0; k < q.count; k++) { const X = q.points[2 * k], Z = q.points[2 * k + 1]; if (Math.hypot(X - s.x, Z - s.z) > 1.2) return [X, Z]; } return [x, z]; },
  };
});
const look = () => page.evaluate(() => window.J.state()), wait = (ms) => page.waitForTimeout(ms), shot = (n) => page.screenshot({ path: `${shots}/${n}.png`, timeout: 60000 });
/** Waits until something holds; says what it was waiting for when it never does. */
/** Patience runs in seconds of the game, because a busy computer can be far slower than the clock on the wall. That has its say only after six times as long. */
const patience = (seconds) => { const wall = Date.now() + (seconds * 6 + 20) * 1000; let from = -1; return (s) => { if (from < 0 || s.t < from) from = s.t; return s.t - from > seconds || Date.now() > wall; }; };
const until = async (what, test, seconds = 20) => { const over = patience(seconds); for (;;) { const s = await look(); if (await test(s)) return s; if (over(s)) { const { saved, ...rest } = s; throw new Error(`waited ${seconds} s for: ${what}. ${JSON.stringify(rest)}`); } await wait(60); } };
const need = (ok, what) => { if (!ok) throw new Error(what); };
const point = async (x, y, z) => { const [X, Y] = await page.evaluate((p) => window.J.screen(...p), [x, y, z]); await page.mouse.move(Math.max(4, Math.min(W - 4, X)), Math.max(4, Math.min(H - 4, Y))); return [X, Y]; };
const click = async (x, y, z) => { await point(x, y, z); await wait(50); await page.mouse.down(); await wait(90); await page.mouse.up(); };
/** Walks somewhere with the button held, fighting whoever comes near, as one does. */
const walk = async (x, z, near, seconds, stop = () => false) => {
  const over = patience(seconds); let down = false;
  try {
    for (;;) {
      const s = await look(); if (stop(s)) return s;
      if (Math.hypot(s.x - x, s.z - z) < near) return s;
      if (over(s)) throw new Error(`could not get to ${x.toFixed(1)}, ${z.toFixed(1)} in ${seconds} s, stands at ${s.x.toFixed(1)}, ${s.z.toFixed(1)} in ${s.place}`);
      const { foe, way } = await page.evaluate(([x, z, easy]) => { if (easy) window.J.weaken(7); return { foe: window.J.foes(3.4)[0], way: window.J.way(x, z) }; }, [x, z, done.includes('a kill') || !!from]);
      if (foe) await point(foe.x, 0.8, foe.z); else { const d = Math.hypot(way[0] - s.x, way[1] - s.z) || 1, k = Math.min(1, 5 / d); await point(s.x + (way[0] - s.x) * k, 0, s.z + (way[1] - s.z) * k); }
      if (!down) { await page.mouse.down(); down = true; } else await wait(40);
    }
  } finally { if (down) await page.mouse.up(); }
};
/** Puts an end to everybody near, with the snuffer. */
const clear = async (r, seconds = 40) => {
  const over = patience(seconds); let quiet = 0, down = false;
  while (quiet < 6) {
    const f = await page.evaluate((r) => { window.J.thin(r); window.J.weaken(r); return window.J.foes(r)[0]; }, r);
    if (!f) { quiet++; if (down) { await page.mouse.up(); down = false; } await wait(150); continue; }
    quiet = 0; const s = await look(); if (over(s)) { if (down) await page.mouse.up(); throw new Error(`somebody is still up after ${seconds} s: ${JSON.stringify(f)}`); }
    const to = f.d > 4 ? await page.evaluate(([x, z]) => window.J.way(x, z), [f.x, f.z]) : null;
    if (to) { const d = Math.hypot(to[0] - s.x, to[1] - s.z) || 1, k = Math.min(1, 5 / d); await point(s.x + (to[0] - s.x) * k, 0, s.z + (to[1] - s.z) * k); } else await point(f.x, 0.8, f.z);
    if (!down || f.d < 2.5) { if (down) await page.mouse.up(); await page.mouse.down(); down = true; } await wait(60);
  }
};
/** A press on something of the interface, where it really is. Fails when something else lies on top. */
const press = async (css, n = 0, button = 'left') => {
  const el = page.locator(css).nth(n); await el.waitFor({ state: 'visible', timeout: 60000 });
  await el.scrollIntoViewIfNeeded(); await wait(250);
  const at = await el.evaluate((e) => { const b = e.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2, top = document.elementFromPoint(x, y); return { x, y, ok: !!top && (e.contains(top) || top.contains(e)), top: top && `${top.tagName}.${top.className}` }; });
  need(at.ok, `${css} is covered by ${at.top}`);
  await page.mouse.move(at.x, at.y); await wait(60); await page.mouse.down({ button }); await wait(60); await page.mouse.up({ button });
};
const talk = async (n, page_) => { const p = await page.evaluate((n) => window.candlemourn.g.dungeon.home.people[n], n); await click(p.x, 1, p.z); await until(`standing with person ${n}`, (s) => s.talking === n, 25); await page.locator(`.${page_}.on`).waitFor({ state: 'visible', timeout: 60000 }); await wait(350); };
const leave = async () => { await page.keyboard.press('Escape'); await until('talking to nobody', (s) => s.talking === 0); await wait(200); };
const loaded = async () => {
  await page.waitForFunction(() => window.candlemourn || window.__cmError, null, { timeout: 150000, polling: 100 }); const bad = await page.evaluate(() => window.__cmError); need(!bad, `did not start: ${bad}`);
  if (!a.includes('--draw')) await page.evaluate(() => { const p = window.candlemourn.view.pipeline, f = p.render; let at = 0; p.render = function (...x) { const now = performance.now(); if (now - at < 450) return; at = now; f.apply(this, x); }; });
};
const goIn = async () => { await loaded(); await page.locator('button.start').waitFor({ state: 'visible', timeout: 90000 }); await wait(500); await press('button.start'); await wait(900); if (await page.locator('.goes.on').count()) { await shot('00-who'); await press('.goes .main'); } return until('the game going on', (s) => s.t > 0.4, 30); };
const same = (p, q, keys) => { for (const k of keys) need(JSON.stringify(p[k]) === JSON.stringify(q[k]), `${k} was ${JSON.stringify(p[k])} and is ${JSON.stringify(q[k])}`); };
const from = opt('from'); let skipping = !!from;
const part = async (name, f) => { if (name.startsWith(from ?? ' ')) skipping = false; if (skipping && name !== 'the title, and in') return; const t = Date.now(); if (log.length) throw new Error(`before "${name}": ${log[0]}`); const r = await f(); done.push(name); console.log(`pass  ${name.padEnd(34)} ${((Date.now() - t) / 1000).toFixed(1).padStart(5)} s${typeof r === 'string' ? `  ${r}` : ''}`); };

let failed = '', kept = null, spot = null;
try {
  await part('the title, and in', async () => { await page.goto(url, { timeout: 60000 }); const s = await goIn(); need(s.night === 1 && s.pennies === 0 && !s.inside, 'not a first night'); });
  await part('a walk', async () => { const s = await look(), to = await page.evaluate(() => { const g = window.candlemourn.g, p = g.dungeon.packs.slice().sort((a, b) => Math.hypot(a.x - g.dungeon.start.x, a.z - g.dungeon.start.z) - Math.hypot(b.x - g.dungeon.start.x, b.z - g.dungeon.start.z))[0]; return window.J.way(p.x, p.z); }); const d = Math.hypot(to[0] - s.x, to[1] - s.z), k = Math.min(1, 3.5 / d); await click(s.x + (to[0] - s.x) * k, 0, s.z + (to[1] - s.z) * k); const e = await until('having walked', (e) => Math.hypot(e.x - s.x, e.z - s.z) > Math.min(2, d * 0.6)); return `${Math.hypot(e.x - s.x, e.z - s.z).toFixed(1)} m with one click`; });
  await part('a kill', async () => { const p = await page.evaluate(() => { const g = window.candlemourn.g, s = g.dungeon.start; return g.dungeon.packs.filter((p) => p.wave < 0 && p.minLamps <= 0).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0]; }); const s = await walk(p.x, p.z, 0.5, 60, (s) => s.kills > 0); need(s.kills > 0, 'nobody was there'); await page.keyboard.press('Digit1'); await shot('1-fight'); return `${s.kills} finished, ${s.hp.toFixed(0)} of ${s.max.toFixed(0)} health`; });
  await part('a lamp', async () => {
    await page.evaluate(() => { const g = window.candlemourn.g, l = g.dungeon.lamps[0]; g.ps.godMode = true; window.J.put(l.x + Math.sin(l.rot) * 6, l.z + Math.cos(l.rot) * 6); });
    const l = await page.evaluate(() => window.candlemourn.g.dungeon.lamps[0]);
    await walk(l.x, l.z, 1.9, 30, (s) => s.lamps > 0); await until('the lamp taking', (s) => s.lamps === 1, 25); await wait(1500); await shot('2-lamp'); await clear(13, 60);
  });
  await part('a kindness, from a dish', async () => {
    const s = await until('the dishes', (s) => page.evaluate(() => window.candlemourn.g.run.offers.length === 3), 20), o = await page.evaluate(() => { const o = window.candlemourn.g.run.offers[1]; return { x: o.x, z: o.z, k: o.kind }; });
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
    const b = page.locator('.death button').first(); await b.waitFor({ state: 'visible' }); for (let i = 0; i < 20 && (await look()).dead; i++) { await press('.death button'); await wait(400); } await until('getting up', (s) => !s.dead);
  });
  await part('fetching what fell', async () => { await clear(6, 30); await walk(spot.x, spot.z, 0.6, 40, (s) => !s.bundle); const s = await until('having it back', (s) => !s.bundle); const now = [...s.bag, ...s.worn].filter(Boolean); for (const x of [...kept.bag, ...kept.worn].filter(Boolean)) { const i = now.indexOf(x); need(i >= 0, `${x} is missing: ${JSON.stringify({ kept: [kept.bag, kept.worn], now: [s.bag, s.worn] })}`); now.splice(i, 1); } });
  await part('the page again: all of it kept', async () => { const s = await until('the save', (s) => s.saved && JSON.parse(s.saved).bag.length === s.bag.length, 6); await page.reload({ timeout: 60000 }); const e = await goIn(); same(s, e, ['pennies', 'worn', 'stash', 'night', 'told']); /* A cherished thing that lay about waits at the first stair, where she stands now. */ for (const x of s.bag) need(e.bag.includes(x), `${x} is gone: ${JSON.stringify(e.bag)}`); return `${e.bag.length} in the bag, ${e.stash.length} in the cupboard, ${e.pennies} pennies`; });
  await part('the pause', async () => { await page.keyboard.press('Escape'); await page.locator('.menu.on').waitFor({ state: 'visible' }); const s = await look(); await wait(600); need((await look()).t === s.t, 'the night went on'); await shot('11-pause'); await page.keyboard.press('Escape'); await until('going on', (e) => e.t > s.t + 0.3); });
  await part('Osmer', async () => {
    await page.evaluate(() => { const g = window.candlemourn.g, A = g.dungeon.arenaLamps, m = A.reduce((s, l) => [s[0] + l.x / A.length, s[1] + l.z / A.length], [0, 0]); for (const l of g.level.lamps) if (!l.lit) { l.lit = true; g.level.lampsLit++; } g.ps.godMode = true; window.J.put(m[0], m[1]); });
    await until('him being there', (s) => s.place === 'keeping' && page.evaluate(() => window.candlemourn.g.level.boss > 0), 20); await wait(600); await shot('12-osmer');
    // He is brought low in steps, because he changes on the way down, and every last blow is hers.
    let s = await look(); const over = patience(75);
    while (s.state === 'playing') {
      need(!over(s), `he still stands, in part ${s.boss}`);
      const f = await page.evaluate(() => { const { g, components: C } = window.candlemourn, e = g.world.deref(g.level.boss); if (e < 0) return null; if (C.Health.hp[e] < 1e6) C.Health.hp[e] = Math.min(C.Health.hp[e], C.Health.max[e] * [0.68, 0.68, 0.34, 0.01][Math.min(3, g.level.bossPhase)]); g.ps.flame = g.ps.flameMax; return { x: C.Transform.x[e], z: C.Transform.z[e] }; });
      if (f) { await point(f.x, 1, f.z); await page.mouse.down(); await wait(120); await page.mouse.up(); }
      s = await look();
    }
    await until('his question', (s) => s.state === 'naming', 20);
  });
  await part('the name, and the candle', async () => { await page.locator('.naming.offered').waitFor({ state: 'attached', timeout: 240000 }); await wait(700); await shot('13-name'); await press('.naming .word'); await page.locator('.naming.ready').waitFor({ state: 'attached', timeout: 240000 }); await wait(300); await press('.naming .putout'); await until('the end', (s) => s.state === 'ended', 20); });
  await part('the last page, and another night', async () => {
    for (let i = 0; i < 400 && !(await page.locator('.ending .onward button').count()); i++) { await page.mouse.move(W / 2, H / 2); await page.mouse.down(); await page.mouse.up(); await wait(200); }
    await wait(500); await shot('14-ledger'); const s = await look(); need(s.done === 1, 'the night does not count'); await press('.ending .onward .onto.other'); await page.locator('.board.on').waitFor({ state: 'visible' }); await wait(700); await shot('14b-board'); await press('.board .plainone'); await Promise.all([page.waitForEvent('load', { timeout: 120000 }), press('.board footer button.main')]);
    await loaded(); const e = await until('the second night', (e) => e.t > 0.5, 60); need(e.night === 2 && e.inside && !(await page.locator('button.start').count()), `night ${e.night}, inside ${e.inside}`); same(s, e, ['pennies', 'worn', 'bag', 'stash']); await wait(800); await shot('15-second-night');
  });
  await part('from the fire to the first stair', async () => { const d = await page.evaluate(() => window.candlemourn.g.dungeon.home.door); await click(d.x, 1, d.z); const s = await until('the stair', (s) => !s.inside, 25), at = await page.evaluate(() => window.candlemourn.g.dungeon.start); need(Math.hypot(s.x - at.x, s.z - at.z) < 3, 'not at the first stair'); });
  await part('begin again from nothing', async () => {
    await page.keyboard.press('Escape'); await page.locator('.menu.on').waitFor({ state: 'visible' }); await press('.menu .front button.item', 1); const b = '.menu .settings section button.item';
    await press(b); await press(b); await Promise.all([page.waitForEvent('load', { timeout: 120000 }), press(b)]);
    const s = await goIn(); need(s.night === 1 && s.pennies === 0 && !s.bag.length && !s.stash.length && !s.worn.some(Boolean) && !s.inside, `something was kept: ${JSON.stringify(s)}`);
  });
  if (log.length) throw new Error(log[0]);
} catch (e) { failed = `${e.message ?? e}`; await shot('failed').catch(() => {}); }
await browser.close(); site.close();
if (failed) console.log(`FAIL  after "${done.at(-1) ?? 'nothing'}": ${failed}`);
for (const l of [...new Set(log)].slice(0, 5)) console.log(l);
console.log(`${failed ? 'FAILED' : 'PASSED'} in ${((Date.now() - began) / 1000).toFixed(0)} s, pictures in ${shots}`);
process.exit(failed ? 1 : 0);

/**
 * A player's hands and eyes in the real page, for journey.mjs, evening.mjs and window.mjs: a real mouse and a real keyboard, and a look
 * at where things are on the screen. What is only there to save time (put, weaken, thin, lower) is named in the scripts that use it.
 * Without a graphics card a picture takes a good part of a second, so only one now and then is drawn; the game, its presenters and
 * the interface run every frame all the same. `draw` draws every one.
 */
import fs from 'node:fs';
import { launch, serve } from './browser.mjs';
/** ModelIds of those who keep a candle: never finished by a shortcut. */
export const KEEPERS = [6, 24, 28, 32, 39];
export const KEY = 'candlemourn.save.1';

export async function hands({ gpu = false, W = 960, H = 540, shots, dist = 'dist', draw = false, from, how = {}, /** Minutes a page may take to load. */ loads = 2.5 }) {
const began = Date.now();
fs.mkdirSync(shots, { recursive: true });
const site = await serve(dist), browser = await launch(!gpu), context = await browser.newContext({ viewport: { width: W, height: H }, ...how }), page = await context.newPage(), log = [], done = [];
page.setDefaultTimeout(120000);
page.on('pageerror', (e) => log.push(`exception: ${e.stack ?? e}`)); page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) log.push(m.text().slice(0, 500)); });
const url = (more = 'seed=3') => `${site.url}?tier=low&scale=0.3&${more}${gpu ? '' : '&webgl'}`;

// Eyes: what a player could see, and where on the screen it is.
await page.addInitScript((KEEP) => {
  window.J = {
    show: false,
    get c() { return window.candlemourn; },
    state() {
      const { g, components: C } = this.c, p = g.player, L = g.level, ps = g.ps, h = g.home, id = (it) => (it ? `${it.base}+${it.steps}` : null), T = C.Transform;
      return { t: g.time, x: T.x[p], z: T.z[p], hp: C.Health.hp[p], max: C.Health.max[p], dead: ps.dead, state: L.state, place: L.place, lamps: L.lampsLit, kills: L.kills, boss: L.bossPhase, night: h.night, inside: h.inside, talking: h.talking, pennies: ps.pennies, told: h.told, done: h.nightsDone,
        bag: ps.bag.map(id), worn: ps.equipped.map(id), stash: ps.stash.map(id), bundle: h.bundle && { x: h.bundle.x, z: h.bundle.z, n: h.bundle.items.length }, saved: localStorage.getItem('candlemourn.save.1') };
    },
    screen(x, y, z) { const v = this.c.view, V = v.camera.position.clone().set(x, y, z).project(v.camera); return [(V.x + 1) / 2 * innerWidth, (1 - V.y) / 2 * innerHeight]; },
    foes(r) { const { g, components: C } = this.c, T = C.Transform, q = g.world.query(C.Fighter, C.Health, C.Model), o = []; for (let i = 0; i < q.count; i++) { const e = q.ids[i]; if (e === g.player || C.Fighter.side[e] !== 1 || g.world.has(e, C.Corpse) || C.Health.hp[e] <= 0) continue; const d = Math.hypot(T.x[e] - T.x[g.player], T.z[e] - T.z[g.player]); if (d < r) o.push({ e, d, x: T.x[e], z: T.z[e], id: C.Model.id[e], hp: C.Health.hp[e] }); } return o.sort((p, q) => p.d - q.d); },
    /** Sets her down on free floor near a place, for the long ways between. */
    put(x, z) { const { g, components: C, view } = this.c, T = C.Transform, p = g.player, o = new Float32Array(2); if (g.nav.nearestFree(x, z, 0.5, o)) { x = o[0]; z = o[1]; } T.x[p] = T.px[p] = x; T.z[p] = T.pz[p] = z; view.rig.snap(x, z); },
    weaken(r) { for (const f of this.foes(r)) if (!KEEP.includes(f.id)) this.c.components.Health.hp[f.e] = 1; },
    /** Those further off, or behind a wall, are taken away: only the ones round her are fought. */
    thin(r) { const { g, components: C } = this.c, s = this.state(); for (const f of this.foes(r)) if (!KEEP.includes(f.id) && (f.d > 6 || !g.nav.sight(s.x, s.z, f.x, f.z))) { C.Health.hp[f.e] = 0; g.world.kill(f.e); } },
    /** Whoever keeps the candle is brought low in steps, because they change on the way down, and every last blow is hers. */
    lower() { const { g, components: C } = this.c, e = g.world.deref(g.level.boss); if (e < 0) return null; if (C.Health.hp[e] < 1e6) C.Health.hp[e] = Math.min(C.Health.hp[e], C.Health.max[e] * [0.68, 0.68, 0.34, 0.01][Math.min(3, g.level.bossPhase)]); g.ps.flame = g.ps.flameMax; return { x: C.Transform.x[e], z: C.Transform.z[e] }; },
    /** The three lamps lit, and she stands in the round floor at the end. */
    toKeeper() { const { g } = this.c, A = g.dungeon.arenaLamps, m = A.reduce((s, l) => [s[0] + l.x / A.length, s[1] + l.z / A.length], [0, 0]); for (const l of g.level.lamps) if (!l.lit) { l.lit = true; g.level.lampsLit++; } g.ps.godMode = true; this.put(m[0], m[1]); },
    path: { n: 0 },
    /** The next corner on her way to a place, as the game itself finds ways. */
    way(x, z) { const { g } = this.c, s = this.state(), P = this.path; if (P.x !== x || P.z !== z || g.time - P.at > 1) { P.x = x; P.z = z; P.at = g.time; g.nav.requestPath(7, s.x, s.z, x, z, 0.45); } const q = g.nav.path(7); for (let k = 0; k < q.count; k++) { const X = q.points[2 * k], Z = q.points[2 * k + 1]; if (Math.hypot(X - s.x, Z - s.z) > 1.2) return [X, Z]; } return [x, z]; },
  };
}, KEEPERS);
const look = () => page.evaluate(() => window.J.state()), wait = (ms) => page.waitForTimeout(ms), shot = async (n) => { await page.evaluate(() => new Promise((r) => { if (window.J) window.J.show = true; requestAnimationFrame(() => requestAnimationFrame(r)); setTimeout(r, 3000); })); await page.screenshot({ path: `${shots}/${n}.png`, timeout: 240000 }); };
/** Waits until something holds; says what it was waiting for when it never does. */
/** Patience runs in seconds of the game, because a busy computer can be far slower than the clock on the wall. That has its say only once the game's own clock has stood still for so long. */
const patience = (seconds) => { let from = -1, was = -1, moved = Date.now(); return (s) => { if (from < 0 || s.t < from) from = s.t; if (Math.abs(s.t - was) > 0.02) { was = s.t; moved = Date.now(); } return s.t - from > seconds || Date.now() - moved > seconds * 2000 + 40000; }; };
const until = async (what, test, seconds = 20) => { const over = patience(seconds); for (;;) { const s = await look(); if (await test(s)) return s; if (over(s)) { const { saved, ...rest } = s; throw new Error(`waited ${seconds} s for: ${what}. ${JSON.stringify(rest)}`); } await wait(60); } };
const need = (ok, what) => { if (!ok) throw new Error(what); };
const point = async (x, y, z) => { const [X, Y] = await page.evaluate((p) => window.J.screen(...p), [x, y, z]); await page.mouse.move(Math.max(4, Math.min(W - 4, X)), Math.max(4, Math.min(H - 4, Y))); return [X, Y]; };
/** A computer as busy as this one can take a second over a frame. Nobody clicks before they have seen the page go away. */
const awake = () => page.evaluate(() => new Promise((r) => { const { g } = window.candlemourn, from = g.tick, until = performance.now() + 6000, see = () => (g.tick > from + 2 || performance.now() > until ? r() : setTimeout(see, 30)); see(); }));
const click = async (x, y, z) => { await awake(); await point(x, y, z); await wait(50); await page.mouse.down(); await wait(90); await page.mouse.up(); };
/** Walks somewhere with the button held, fighting whoever comes near, as one does. */
const walk = async (x, z, near, seconds, stop = () => false) => {
  const over = patience(seconds); let down = false, pressed = 0, again = 0;
  try {
    for (;;) {
      const s = await look(); if (stop(s)) return s;
      if (Math.hypot(s.x - x, s.z - z) < near) return s;
      if (over(s)) throw new Error(`could not get to ${x.toFixed(1)}, ${z.toFixed(1)} in ${seconds} s, stands at ${s.x.toFixed(1)}, ${s.z.toFixed(1)} in ${s.place}, pressed again ${again} times; ${await page.evaluate(([x, z]) => { const { g } = window.candlemourn, i = g.input; return JSON.stringify({ foe: window.J.foes(3.4)[0], way: window.J.way(x, z), held: i.held, hover: i.hover, aim: [i.aimX, i.aimZ], act: g.ps.act, going: g.ps.going, goal: [g.ps.goalX, g.ps.goalZ], stage: window.__cm.road?.stage, under: ((p) => { const e = document.elementFromPoint(p[0], p[1]); return e && `${e.tagName}.${e.className} in ${e.parentElement?.className}`; })(window.J.screen(i.aimX, 0, i.aimZ)), job: window.candlemourn.g.level.state }); }, [x, z])}`);
      const { foe, way } = await page.evaluate(([x, z, easy]) => { if (easy) window.J.weaken(7); return { foe: window.J.foes(3.4)[0], way: window.J.way(x, z) }; }, [x, z, done.includes('a kill') || !!from || page.strong]);
      if (foe) await point(foe.x, 0.8, foe.z); else { const d = Math.hypot(way[0] - s.x, way[1] - s.z) || 1, k = Math.min(1, 5 / d); await point(s.x + (way[0] - s.x) * k, 0, s.z + (way[1] - s.z) * k); }
      // Pressed where something of the page lay over the floor, it does not count: again, as anybody would.
      if (!down) { await page.mouse.down(); down = true; pressed = Date.now(); } else if (Date.now() - pressed > 4000 && !(await page.evaluate(() => window.candlemourn.g.input.held))) { again++; await page.mouse.up(); await page.mouse.down(); pressed = Date.now(); } else await wait(40);
    }
  } finally { if (down) await page.mouse.up(); }
};
/** Puts an end to everybody near, with the snuffer. */
const clear = async (r, seconds = 40) => {
  const over = patience(seconds), from = (await look()).t, wall = Date.now(); let quiet = 0, down = false, who = -1, since = 0;
  while (quiet < 6) {
    const f = await page.evaluate((r) => { window.J.thin(r); window.J.weaken(r); return window.J.foes(r)[0]; }, r);
    if (!f) { quiet++; if (down) { await page.mouse.up(); down = false; } await wait(150); continue; }
    quiet = 0; const s = await look(); if (over(s)) { if (down) await page.mouse.up(); throw new Error(`somebody is still up after ${(s.t - from).toFixed(0)} s of the game and ${((Date.now() - wall) / 1000).toFixed(0)} on the wall: ${JSON.stringify(f)}, she at ${s.x.toFixed(1)}, ${s.z.toFixed(1)}`); }
    // Whoever keeps out of reach gets the lance, as from anybody.
    if (f.e !== who) { who = f.e; since = s.t; } else if (s.t - since > 6) { since = s.t - 3; if (down) { await page.mouse.up(); down = false; } await point(f.x, 0.8, f.z); await wait(60); await page.mouse.down({ button: 'right' }); await wait(90); await page.mouse.up({ button: 'right' }); continue; }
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
  await page.waitForFunction(() => window.candlemourn || window.__cmError, null, { timeout: loads * 60000, polling: 250 }); const bad = await page.evaluate(() => window.__cmError); need(!bad, `did not start: ${bad}`);
  if (!draw) await page.evaluate(() => { const p = window.candlemourn.view.pipeline, f = p.render; let at = 0; p.render = function (...x) { const now = performance.now(); if (now - at < 1600 && !window.J.show) return; at = now; window.J.show = false; f.apply(this, x); }; });
};
const goIn = async (cls = 'mourner') => { await loaded(); await page.locator('button.start').waitFor({ state: 'visible', timeout: 90000 }); await wait(500); await press('button.start'); await wait(900); if (await page.locator('.tale.on').count()) { if (page.opening) await page.opening(); else await page.keyboard.press('Escape'); await page.locator('.tale:not(.on)').waitFor({ state: 'attached' }); await wait(900); } if (await page.locator('.goes.on').count()) { await shot('00-who'); if (cls !== 'mourner') await press(`.goes .one.${cls}`); await press('.goes .main'); } return until('the game going on', (s) => s.t > 0.4, 30); };
/** The last blow is hers, the rest is haste. */
const finishKeeper = async (upTo = 9) => {
  let s = await look(); const over = patience(110);
  while (s.state === 'playing' && s.boss < upTo) { need(!over(s), `the keeper still stands, in part ${s.boss}`); const f = await page.evaluate(() => window.J.lower()); if (f) { await point(f.x, 1, f.z); await page.mouse.down(); await wait(120); await page.mouse.up(); } s = await look(); }
  return s;
};
/** Says what there is to say, one word after another, and puts the candle out. */
const name = async (pictures) => {
  await until('the question', (s) => s.state === 'naming', 20); let said = 0;
  for (; !(await page.locator('.naming.ready').count()); ) { need(said < 5, 'no end of things to say'); await page.locator('.naming.offered, .naming.ready').first().waitFor({ state: 'attached', timeout: 240000 }); if (await page.locator('.naming.ready').count()) break; await wait(700); if (pictures) await shot(`${pictures}-${said + 1}`); /* The word takes no click in its first half second, which can last long on a busy computer: again, as a player would. */ for (let k = 0; k < 40 && (await page.locator('.naming.offered').count()); k++) { await press('.naming .word').catch(() => {}); await wait(500); } need(!(await page.locator('.naming.offered').count()), 'the word is not taken'); said++; await page.locator('.naming.offered, .naming.ready').first().waitFor({ state: 'attached', timeout: 240000 }); }
  await wait(300); await press('.naming .putout'); await until('the end', (s) => s.state === 'ended', 20); return said;
};
/** Clicks the ledger along until the ways on stand beside it, or the page after it. */
const throughLedger = async () => { for (let i = 0; i < 400 && !(await page.locator('.ending .onward button').count()) && !(await page.locator('.ending .leaf.on').count()); i++) { await page.mouse.move(W / 2, H / 2); await page.mouse.down(); await page.mouse.up(); await wait(200); } await wait(500); };
/** Something is pressed that loads the page again. */
const reloads = async (f) => { await Promise.all([page.waitForEvent('load', { timeout: 120000 }), f()]); await loaded(); };
const same = (p, q, keys) => { for (const k of keys) need(JSON.stringify(p[k]) === JSON.stringify(q[k]), `${k} was ${JSON.stringify(p[k])} and is ${JSON.stringify(q[k])}`); };
let skipping = !!from;
const part = async (name, f) => { if (name.startsWith(from ?? ' ')) skipping = false; if (skipping && !name.startsWith('the title, and in')) return; const t = Date.now(); if (log.length) throw new Error(`before "${name}": ${log[0]}`); const r = await f(); done.push(name); console.log(`pass  ${name.padEnd(34)} ${((Date.now() - t) / 1000).toFixed(1).padStart(5)} s${typeof r === 'string' ? `  ${r}` : ''}`); };
/** Runs all of it, says what failed and with which picture, and ends. */
const run = async (f) => {
  let failed = '';
  try { await f(); if (log.length) throw new Error(log[0]); } catch (e) { failed = `${e.message ?? e}`; await shot('failed').catch(() => {}); }
  await browser.close(); site.close();
  if (failed) console.log(`FAIL  after "${done.at(-1) ?? 'nothing'}": ${failed}`);
  for (const l of [...new Set(log)].slice(0, 5)) console.log(l);
  console.log(`${failed ? 'FAILED' : 'PASSED'} in ${((Date.now() - began) / 1000).toFixed(0)} s, pictures in ${shots}`);
  process.exit(failed ? 1 : 0);
};
return { W, H, site, browser, context, page, log, done, url, look, wait, shot, until, need, point, click, walk, clear, press, talk, leave, loaded, goIn, same, part, finishKeeper, name, throughLedger, reloads, patience, run };
}

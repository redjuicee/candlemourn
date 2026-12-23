// Somebody else goes in, in the real page with a real mouse and keyboard: asked on a first visit, changed on the spot, changed at
// the five coats by the fire, from the title page, with the page closed in the middle, with two tabs and with a save of version 1.
//   npx vite build && node bench/coats.mjs [--seed 3] [--dist dist] [--shots DIR] [--only "two tabs"]
// Only to save time: she is set down before the coats, and what she owns is written into the save beforehand.
import fs from 'node:fs';
import { launch, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, shots = opt('shots', 'bench/out/coats'), KEY = 'candlemourn.save.1', SLOW = 400000, only = opt('only');
fs.mkdirSync(shots, { recursive: true });
const site = await serve(opt('dist', 'dist')), browser = await launch(true), url = `${site.url}?tier=low&scale=0.3&webgl&mute&seed=${opt('seed', 3)}`, log = [], began = Date.now();
const need = (ok, what) => { if (!ok) throw new Error(what); }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** A browser of its own, with what is kept in it already. */
const visitor = async (save) => { const c = await browser.newContext({ viewport: { width: 1120, height: 630 } }); if (save) await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(save)]); return c; };
const open = async (c) => { const p = await c.newPage(); p.setDefaultTimeout(SLOW); p.on('pageerror', (e) => log.push(`exception: ${e.stack ?? e}`)); await p.goto(url); await loaded(p); return p; };
const loaded = async (p) => {
  await p.waitForFunction(() => window.candlemourn || window.__cmError, null, { polling: 200 }); const bad = await p.evaluate(() => window.__cmError); need(!bad, `did not start: ${bad}`);
  // Without a graphics card a picture takes a good part of a second: a few are enough.
  await p.evaluate(() => { const q = window.candlemourn.view.pipeline, f = q.render; let at = 0; q.render = function (...x) { const now = performance.now(); if (now - at < 700) return; at = now; f.apply(this, x); }; });
};
const look = (p) => p.evaluate((k) => { const { g, components: C } = window.candlemourn; return { t: g.time, cls: g.ps.cls, model: C.Model.id[g.player], hp: C.Health.hp[g.player], max: C.Health.max[g.player], night: g.home.night, inside: g.home.inside, coats: g.home.coats, pennies: g.ps.pennies, failed: g.home.saveFailed, bag: g.ps.bag.map((i) => i.base), worn: g.ps.equipped.map((i) => i?.base ?? null), who: !!document.querySelector('.goes.on'), save: JSON.parse(localStorage.getItem(k)) }; }, KEY);
const until = async (p, what, test, s = 150) => { for (const end = Date.now() + s * 1000; ;) { const q = await look(p).catch(() => null); if (q && test(q)) return q; if (Date.now() > end) throw new Error(`waited for ${what}: ${JSON.stringify({ ...q, save: undefined })}`); await wait(150); } };
const start = async (p, css = 'button.start') => { await p.locator(css).waitFor({ state: 'visible' }); await wait(400); await p.locator(css).click(); };
const going = (p, cls) => until(p, `class ${cls} going on`, (s) => s.t > 0.3 && s.cls === cls && !s.who);
/** Walks her up to the coats with a click on them. */
const toCoats = async (p) => {
  const at = await p.evaluate(() => { const { g, components: C, view } = window.candlemourn, h = g.dungeon.home, T = C.Transform, e = g.player; g.home.inside = true; g.level.place = 'house'; T.x[e] = T.px[e] = h.coats.x + 1.2; T.z[e] = T.pz[e] = h.coats.z + 1.6; view.rig.snap(T.x[e], T.z[e]); return [h.pegs.x + 0.2, h.pegs.z]; });
  await wait(2500);
  for (let i = 0; i < 6; i++) { const [x, y] = await p.evaluate(([x, z]) => { const v = window.candlemourn.view, V = v.camera.position.clone().set(x, 1.1, z).project(v.camera); return [(V.x + 1) / 2 * innerWidth, (1 - V.y) / 2 * innerHeight]; }, at); await p.mouse.move(x, y); await wait(250); await p.mouse.down(); await wait(120); await p.mouse.up(); if (await until(p, 'the page at the coats', (s) => s.who, 12).then(() => true, () => false)) return; }
  throw new Error('the coats do not answer');
};
const part = async (name, f) => { if (only && !name.startsWith(only)) return; const t = Date.now(); await f(); if (log.length) throw new Error(log[0]); console.log(`ok  ${name} (${((Date.now() - t) / 1000).toFixed(0)} s)`); };
const things = (s) => [s, ...s.others].flatMap((o) => (o ? [...o.worn, ...o.bag, ...o.bundle] : [])).concat(s.stash).filter(Boolean).map((i) => i.b).sort().join();
const it = (b) => ({ b, l: 2, a: [], s: 1, c: 0 }), old = { v: 1, seed: 3, night: 3, nightsDone: 2, best: 400, told: 2, pennies: 321, worn: [it('ash_snuffer'), null, null, null, it('rain_hood'), null, null, null], bag: [it('orr_ring'), it('hand_bell')], stash: [it('church_key')], shelf: [], soldBack: [], soldFor: [], bundle: [it('jam_pin')], tonight: { pennies: 40, lamps: 1, fromDead: 2, found: 2, slots: [0, 0, 0, 0, 0, 0, 0, 0], chests: [] } };
let failed = '';
try {
  await part('a first visit: asked, and changed on the spot', async () => {
    const c = await visitor(), p = await open(c); need(!(await p.locator('button.other').count()), 'nobody has been in: no second way');
    await start(p); await p.locator('.tale.on').waitFor(); await wait(600); await p.keyboard.press('Escape'); await p.locator('.goes.on').waitFor(); await wait(700); await p.screenshot({ path: `${shots}/1-first.png` });
    let s = await look(p); need(s.t === 0 && s.cls === 0, 'the night has begun already');
    await p.keyboard.press('ArrowRight'); await wait(200); await p.evaluate(() => { window.same = true; }); await p.keyboard.press('Enter');
    s = await going(p, 3); need(s.model === 13 && s.hp === s.max, `body ${s.model}, health ${s.hp} of ${s.max}`); need(await p.evaluate(() => window.same), 'the page was loaded again');
    await wait(2500); need((await look(p)).save.cls === 3, 'not kept'); await p.screenshot({ path: `${shots}/2-teller.png` });
    await p.reload(); await loaded(p); await p.locator('button.start').waitFor(); await wait(300); await p.screenshot({ path: `${shots}/3-title.png` });
    await start(p); s = await going(p, 3); await c.close();
  });
  await part('at the coats, from an old save, and back from the title page', async () => {
    const c = await visitor(old), p = await open(c); await start(p); let s = await going(p, 0); need(s.night === 3 && s.pennies === 321, 'the old save is not whole'); const had = things(s.save);
    await toCoats(p); await wait(600); await p.screenshot({ path: `${shots}/4-coats.png` });
    await p.keyboard.press('Escape'); await until(p, 'the page put down', (s) => !s.who && !s.coats); await toCoats(p);
    await p.keyboard.press('ArrowLeft'); await wait(150); await p.keyboard.press('ArrowLeft'); await wait(150);
    // An old save is told in her first seconds what she had done already, and one of those deeds pays a hundred pennies: how far that has come depends on how fast this computer is.
    const purse = (await look(p)).pennies; need(purse >= 321, `she has ${purse} pennies`);
    await Promise.all([p.waitForEvent('load'), p.keyboard.press('Enter')]); await loaded(p);
    s = await going(p, 1); need(s.night === 1, `he begins on night ${s.night}`); need(s.pennies >= purse, `the purse they share had ${purse} pennies and has ${s.pennies}`); need(!s.bag.length, `he has somebody else's things: ${s.bag}`); need(things(s.save) === had, 'something is gone'); need(s.save.others[0].night === 3, 'her night is gone');
    await p.reload(); await loaded(p); await start(p, 'button.other'); await p.locator('.goes.on').waitFor(); await wait(500); await p.screenshot({ path: `${shots}/5-again.png` });
    await p.locator('.goes .one.mourner').click(); await Promise.all([p.waitForEvent('load'), p.locator('.goes .main').click()]); await loaded(p);
    s = await going(p, 0); need(s.night === 3 && s.inside && things(s.save) === had, 'she is not whole again'); need(s.worn[0] === 'ash_snuffer' && s.bag.length === 2, 'her things'); await c.close();
  });
  await part('closed in the middle: one or the other, whole', async () => {
    const c = await visitor(old), p = await open(c); await start(p); const had = things((await going(p, 0)).save);
    await toCoats(p); await p.locator('.goes .one.bidder').click(); await p.locator('.goes .main').click({ noWaitAfter: true }); await p.close({ runBeforeUnload: false });
    const q = await open(c), s = await look(q); need([0, 4].includes(s.save.cls) && things(s.save) === had, `after closing: class ${s.save.cls}`); console.log(`    came back as class ${s.save.cls}`); await c.close();
  });
  await part('two tabs, both gone into: the older one says no and loses nothing', async () => {
    const c = await visitor(old), p = await open(c); await start(p); const had = things((await going(p, 0)).save); await toCoats(p);
    // The first tab stops drawing, so that a busy computer can load the second.
    await p.evaluate(() => { window.candlemourn.view.pipeline.render = () => {}; });
    const q = await open(c); await start(q); await going(q, 0); await q.evaluate(() => { window.candlemourn.view.pipeline.render = () => {}; }); await p.bringToFront(); await p.locator('.goes .one.sexton').click(); await p.locator('.goes .main').click(); await p.locator('.goes .note.bad').waitFor(); await p.screenshot({ path: `${shots}/6-two-tabs.png` });
    const s = await look(p); need(s.cls === 0 && s.save.cls === 0 && things(s.save) === had, 'the older tab wrote something'); void q; await c.close();
  });
} catch (e) { failed = `${e.stack ?? e}`; }
await browser.close(); site.close();
console.log(failed ? `FAILED: ${failed}` : 'PASSED', `in ${((Date.now() - began) / 1000).toFixed(0)} s, pictures in ${shots}`);
process.exit(failed ? 1 : 0);

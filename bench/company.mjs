// One of the others comes along (docs/COMPANY.md), in the real page with a real mouse and keyboard: from home with two candles out to the long
// table, somebody asked and paid, out and into a fight, their light out and up again by F, a lamp, the page closed in the middle, her own death,
// whoever keeps the candle, the way home, and the next night with nobody.
//   npx vite build && node bench/company.mjs [--dist dist] [--shots DIR] [--cls mourner] [--with ringer] [--area abbey] [--w 1280 --h 720] [--quick] [--notalk]
//   --quick leaves out the fight, the lamp, the page closed and her death: only who comes, the keeper, the way home and the next night.
import { newSave } from '../src/game/save.ts';
import { hands, KEY } from './hands.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, KEYS = ['mourner', 'ringer', 'sexton', 'teller', 'bidder', 'eater'];
const cls = KEYS.indexOf(opt('cls', 'mourner')), who = KEYS.indexOf(opt('with', 'ringer')), area = ['abbey', 'weir', 'field', 'school'].indexOf(opt('area', 'abbey'));
const me = await hands({ W: +opt('w', 1280), H: +opt('h', 720), dist: opt('dist', 'dist'), shots: opt('shots', 'bench/out/company') });
const { page, look, wait, shot, until, need, click, walk, clear, press, loaded, part, finishKeeper, name, throughLedger, reloads, url } = me; page.strong = true;
const save = newSave(cls); Object.assign(save, { night: 3, nightsDone: 2, best: 3, candles: [1, 1, 0, 0], pennies: 100 }); save.run.area = area; save.run.with = -1; const friend = [2, 3].find((k) => k !== cls && k !== who); if (!a.includes('--notalk')) Object.assign(save.register.counts, { [`with.${KEYS[friend]}`]: 10, [`heard.${KEYS[friend]}`]: 3 });
const enter = async () => { await loaded(); await page.locator('button.start').waitFor({ state: 'visible', timeout: 90000 }); await wait(300); await press('button.start'); await wait(900); };
/** Whoever comes along, as the game has them. */
const theirs = () => page.evaluate(() => { const { g, components: C } = window.candlemourn, along = window.__cm.along, e = along.ref ? g.world.deref(along.ref) : -1, T = C.Transform, p = g.player; return { with: g.run.with, e, down: along.down, d: e < 0 ? -1 : Math.hypot(T.x[e] - T.x[p], T.z[e] - T.z[p]), hp: e < 0 ? 0 : C.Health.hp[e], max: e < 0 ? 0 : C.Health.max[e], x: e < 0 ? 0 : T.x[e], z: e < 0 ? 0 : T.z[e], body: e < 0 ? -1 : C.Model.id[e] }; });
const doorway = (n) => page.evaluate((n) => { const { g, components: C } = window.candlemourn, q = g.world.query(C.Doorway, C.Transform); for (let i = 0; i < q.count; i++) if (C.Doorway.index[q.ids[i]] === n) return { x: C.Transform.x[q.ids[i]], z: C.Transform.z[q.ids[i]] }; return null; }, n);
const outside = async () => { const d = await page.evaluate(() => window.candlemourn.g.dungeon.home.door); await click(d.x, 1, d.z); return until('standing outside', (s) => !s.inside, 25); };
const near = async (what) => { let h; await until(what, async () => { h = await theirs(); return h.e >= 0 && h.d < 6; }, 15); return h; };
let was; const quick = a.includes('--quick'), long = async (what, f) => { if (!quick) await part(what, f); };
await me.run(async () => {
  await part('at home, to the long table', async () => {
    await page.goto(`${url().split('?')[0]}favicon.none`, { timeout: 60000 }); await page.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, s); localStorage.setItem('candlemourn.asked', '1'); }, [KEY, JSON.stringify(save)]);
    await page.goto(url('seed=3'), { timeout: 60000 }); await enter(); was = await look(); need(was.inside, 'not at home'); need((await theirs()).with === -1, 'somebody is along already');
    // How long the page's own thread stands still at most, from now on, and how long it draws.
    await page.evaluate(() => { window.__gap = window.__draws = 0; const P = window.candlemourn.view.pipeline, was = P.render; P.render = function (...x) { const t = performance.now(); was.apply(this, x); window.__draws += performance.now() - t; }; let at = performance.now(); const f = () => { const n = performance.now(); window.__gap = Math.max(window.__gap, n - at); at = n; setTimeout(f, 0); }; f(); });
    const at = await doorway(9); need(at, 'no long table'); await click(at.x, 1, at.z); await until('the page', () => page.locator('.attable.on').count(), 25); await wait(700); await shot('1-page');
    await page.keyboard.press('Escape'); await until('the page away', async () => !(await page.locator('.attable.on').count()), 10); await wait(300); await click(at.x, 1, at.z); await until('the page again', () => page.locator('.attable.on').count(), 25); await wait(400);
  });
  await part('the five come by themselves while she stands about', async () => {
    await page.keyboard.press('Escape'); await until('the page away', async () => !(await page.locator('.attable.on').count()), 10); await wait(500);
    const t = Date.now(), here = () => page.evaluate((c) => [0, 1, 2, 3, 4, 5].filter((k) => k !== c && window.__cm.crowd.has(k)).length, cls), before = await here();
    await until('all five', async () => (await here()) === 5, 90); const gap = await page.evaluate(() => { const n = Math.round(window.__gap); window.__gap = 0; return n; }); await wait(4000); const usual = await page.evaluate(() => Math.round(window.__gap));
    const at = await doorway(9); await click(at.x, 1, at.z); await until('the page once more', () => page.locator('.attable.on').count(), 25); await wait(700);
    return `${before} were here already; ${Date.now() - t} ms, stood still ${gap} ms at most since she came in (${usual} once all are here)`;
  });
  if (!a.includes('--notalk')) await part('somebody has something to say, for the last time', async () => {
    const lines = () => page.locator('.attable .lines p').count(), main = async (sel) => { await press(sel); await wait(250); };
    need(await page.locator(`.attable .one.${KEYS[friend]}.at`).count(), 'not who has something to say'); need(await page.locator('.attable .one.now').count() === 1, 'more than one has'); await shot('1b-due');
    const at = await page.locator('.attable .said .press .button, .attable .said .press button').evaluateAll((l) => l.findIndex((b) => !b.hidden)); await press('.attable .said .press button', at); await wait(300); need(await lines() === 1, 'nothing said');
    for (let i = 2; i <= 4; i++) { await main('.attable .told button'); need(await lines() === i, `${await lines()} lines and not ${i}`); } await shot('1c-talk'); await main('.attable .told button');
    const g = await page.evaluate((k) => { const g = window.candlemourn.g; return { heard: g.home.register.counts[`heard.${k}`], stash: g.ps.stash.filter((i) => i.base === `from_${k}`).length }; }, KEYS[friend]);
    need(g.heard === 4 && g.stash === 1, JSON.stringify(g)); need(await page.locator('.attable .said').isVisible() && !(await page.locator('.attable .one.now').count()), 'still talking'); await shot('1d-after');
  });
  await part('asked, and paid once', async () => {
    was = await look(); // a deed may have paid something while she stood about
    await press(`.attable .one.${KEYS[who]}`); await wait(300); await shot('2-one');
    // The longest that the page's own thread stood still while the body came, and how long it drew.
    await page.evaluate(() => { window.__gap = window.__draws = 0; });
    const t = Date.now(); await press('.attable .said .press .main:not([hidden])'); await until('somebody along', async () => (await theirs()).e >= 0, 40); const took = Date.now() - t;
    const h = await theirs(), s = await look(); need(h.with === who, `${h.with} is along`); need(s.pennies === was.pennies - [18, 15, 20, 18, 24, 12][who], `pennies ${was.pennies} to ${s.pennies}`); need(!(await page.locator('.attable.on').count()), 'the page still stands');
    await wait(900); await shot('3-table'); return `${took} ms, stood still ${Math.round(await page.evaluate(() => window.__gap))} ms at most, the pictures ${Math.round(await page.evaluate(() => window.__draws))}`;
  });
  await part('out with them, and a fight', async () => {
    await outside(); await wait(1200); const h = await near('beside her'); need(h.body >= 0, 'no body'); await wait(1500); await shot('4-out');
    await page.evaluate(() => { const { g, components: C } = window.candlemourn, s = window.J.state(), o = new Float32Array(2); g.ps.godMode = true; window.__did = 0; for (let k = 0; k < 5; k++) { g.nav.nearestFree(s.x + Math.sin(k * 1.3) * 3.5, s.z + Math.cos(k * 1.3) * 3.5, 0.5, o); const e = window.__cm.spawnEnemy(g, [1, 21, 25, 30][g.run.area], o[0], o[1], 0, -1, 'idle', 6); window.__cm.wake(g, e, 0); } });
    await until('one of the dead being hit, though she stands still', () => page.evaluate(() => { const { g, components: C } = window.candlemourn; return window.J.foes(12).length < 5 || window.J.foes(12).some((f) => f.hp < C.Health.max[f.e]); }), 15); await shot('5-fight'); await clear(12, 60);
  });
  await long('their light goes out, and F', async () => {
    let h = await near('beside her'); await page.evaluate((e) => { const { g, components: C } = window.candlemourn; C.Health.invuln[e] = 0; window.__cm.damage(g, e, -1, 1e6, 0, 0, 0, 0); }, h.e);
    await until('sitting', async () => (await theirs()).down, 5); await wait(1500); h = await theirs(); need(h.d < 9, 'far off'); await walk(h.x, h.z, 1.3, 20); if ((await theirs()).down) { await shot('6-down'); await page.keyboard.press('KeyF'); } await until('up again', async () => !(await theirs()).down, 3); await wait(500); await shot('7-up');
  });
  await long('a lamp gets them up', async () => {
    const l = await page.evaluate(() => { const g = window.candlemourn.g, l = g.dungeon.lamps[0]; g.ps.godMode = true; window.J.put(l.x + Math.sin(l.rot) * 5, l.z + Math.cos(l.rot) * 5); return l; });
    await near('come after her'); await clear(14, 80); const h = await near('beside her'); await page.evaluate((e) => { const { g, components: C } = window.candlemourn; C.Health.invuln[e] = 0; window.__cm.damage(g, e, -1, 1e6, 0, 0, 0, 0); }, h.e); await until('sitting', async () => (await theirs()).down, 5);
    const n = (await look()).lamps; await walk(l.x, l.z, 1.9, 30, (s) => s.lamps > n); await until('the lamp taking', (s) => s.lamps === n + 1, 25); await until('up by the lamp', async () => !(await theirs()).down, 3); await wait(400); await shot('8-lamp');
  });
  await long('the page closed there, and open again', async () => {
    const s0 = await look(); await wait(400); await page.reload({ timeout: 60000 }); await enter(); await until('something going on', (s) => s.t > 0.4, 30); const h = await theirs(), s = await look(); need(h.with === who, 'nobody along'); need(s.pennies >= s0.pennies, `pennies ${s0.pennies} to ${s.pennies}`); if ((await look()).inside) { await until('at the table', async () => (await theirs()).e >= 0, 10); await outside(); } await near('beside her'); await wait(900); await shot('9-again');
  });
  await long('she goes out, and gets up', async () => {
    await wait(1500); await page.evaluate(() => { const { g, components: C } = window.candlemourn; g.ps.godMode = false; C.Health.invuln[g.player] = 0; window.__cm.damage(g, g.player, -1, 1e6, 0, 0, 0, 0); }); await until('dying', (s) => s.dead, 10); await until('home before her', async () => (await theirs()).e < 0, 5); await wait(1500);
    await page.locator('.death button').first().waitFor({ state: 'visible' }); for (let i = 0; i < 25 && (await look()).dead; i++) { await press('.death button').catch(() => {}); await wait(400); } await until('getting up', (s) => !s.dead); if ((await look()).inside) await outside(); await near('there again');
  });
  await part('whoever keeps the candle', async () => {
    await page.evaluate(() => window.J.toKeeper()); await until('the keeper being there', () => page.evaluate(() => window.candlemourn.g.level.boss > 0), 20); await near('in with her'); await wait(900); await shot('10-keeper'); await finishKeeper(3); await near('in at the end'); await finishKeeper();
  });
  await part('the way home', async () => {
    await name(''); await page.waitForFunction(() => /, afterwards: /.test(document.querySelector('.ending')?.textContent ?? ''), null, { timeout: 90000, polling: 100 }); await wait(1200); await shot('11-dark'); need((await theirs()).e < 0, 'still standing there');
    await throughLedger(); await shot('12-ways');
  });
  await part('the next night, nobody', async () => {
    await reloads(async () => { await press('.ending .onward .other'); await wait(700); if (await page.locator('.board.on').count()) { await press('.board.on .slip, .board.on .notice', 0).catch(() => {}); await wait(300); await press('.board.on button.main:visible'); } }); await loaded(); await wait(1500); if (await page.locator('button.start').isVisible()) { await press('button.start'); await wait(900); } await until('home', (s) => s.inside && s.t > 0.3, 60);
    const h = await theirs(); need(h.with === -1 && h.e < 0, `${h.with} is along`); const n = await page.evaluate((w) => window.candlemourn.g.home.register.counts[`with.${w}`], KEYS[who]); need(n === 1, `counted ${n} times`);
    const at = await doorway(9); await click(at.x, 1, at.z); await until('the page', () => page.locator('.attable.on').count(), 25); await wait(700); await shot('13-next');
  });
});

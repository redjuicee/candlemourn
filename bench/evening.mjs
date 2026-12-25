// Later evenings in the real page, with a real mouse and keyboard, as journey.mjs does it for the first night.
//   npx vite build && node bench/evening.mjs --area weir --cls ringer     one night there: the last page of the night before, the board, the
//       fire, a point of the trade spent, the register, the first lamp, the page closed in a fight, a death, the boss in three parts with
//       the page closed in the middle, what there is to say, the last page closed and opened, and on down
//   node bench/evening.mjs --sitting --cls teller     one sitting through all three places, the page after the third candle, one stub
//       after another until it is morning, and everything begun again
//   node bench/evening.mjs --old save.json     somebody comes back with an older save (test/home/old): what the first minute says
//   [--shots DIR] [--dist dist] [--from "name of a part"] [--w 960 --h 540] [--draw]
// The shortcuts are those of journey.mjs: she is set down near places far apart, the dead near her are nearly finished and those far off
// taken away, and whoever keeps the candle is brought low in steps. A night begins from a save, as after the night before.
import fs from 'node:fs';
import { hands, KEY } from './hands.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const cls = opt('cls', 'mourner'), CLS = ['mourner', 'ringer', 'sexton', 'teller', 'bidder', 'eater'].indexOf(cls), area = ['abbey', 'weir', 'field', 'school', 'snow'].indexOf(opt('area', 'weir')), sitting = a.includes('--sitting');
const me = await hands({ W: +opt('w', 960), H: +opt('h', 540), dist: opt('dist', 'dist'), shots: opt('shots', `bench/out/${sitting ? 'sitting' : opt('area', 'weir')}`), draw: a.includes('--draw'), from: opt('from') });
const { W, H, page, look, wait, shot, until, need, point, click, walk, clear, press, leave, loaded, goIn, same, part, finishKeeper, name, throughLedger, reloads, url } = me;
page.strong = true;

const run = () => page.evaluate(() => { const { g } = window.candlemourn, r = g.run; return { area: r.area, notice: r.notice, gifts: r.order.slice(), offers: r.offers.length, depth: r.depth, stubs: r.stubs, over: r.over, level: g.ps.level, night: g.home.night, done: g.home.nightsDone, candles: g.home.candles.slice(), board: g.home.board, state: g.level.state, seed: g.dungeon.seed, deeds: g.home.register.deeds.length, start: g.dungeon.start.place, inside: g.home.inside, cls: g.ps.cls, longest: g.home.longest }; });
/** A page of the browser's own storage, with nothing of the game running in it, to lay a save down in. */
const lay = async (save) => { await page.goto(`${url().split('?')[0]}favicon.none`, { timeout: 60000 }); await page.evaluate(([k, s]) => { localStorage.clear(); sessionStorage.clear(); if (s) localStorage.setItem(k, s); localStorage.setItem('candlemourn.asked', '1'); }, [KEY, save && JSON.stringify(save)]); };
const enter = async () => { await loaded(); await page.locator('button.start').waitFor({ state: 'visible', timeout: 90000 }); await wait(300); await press('button.start'); await wait(900); };
/** On the first level nobody puts a candle out but by the shortcuts here: the page then takes her for as good as whoever does (save.ts). */
const deeperKept = (was, now) => { need(JSON.stringify(was.gifts) === JSON.stringify(now.gifts), `kindnesses were ${was.gifts}, are ${now.gifts}`); need(now.level === was.level || was.level === 1, `level was ${was.level}, is ${now.level}`); };
const lampAt = (i) => page.evaluate((i) => window.candlemourn.g.dungeon.lamps[i], i);
/** To a lamp from six metres off, on foot, and one kindness of three. */
const lamp = async (i) => {
  await page.evaluate((i) => { const g = window.candlemourn.g, l = g.dungeon.lamps[i]; g.ps.godMode = true; window.J.put(l.x + Math.sin(l.rot) * 6, l.z + Math.cos(l.rot) * 6); }, i);
  const l = await lampAt(i), n = (await look()).lamps, had = (await run()).gifts.length; await walk(l.x, l.z, 1.9, 30, (s) => s.lamps > n); await until('the lamp taking', (s) => s.lamps === n + 1, 25); await wait(1500); await shot(`lamp-${(await run()).area}-${i}`); await clear(13, 60);
  await kindness(had);
};
/** One of the dishes, by a click. Standing by one while the last of the dead is seen off takes it as well. */
const kindness = async (had) => {
  if (await page.evaluate(() => window.candlemourn.g.run.notice?.condition === 12)) return;
  const have = () => page.evaluate(() => window.candlemourn.g.run.order.length); const n = had ?? await have();
  await until('the dishes', async () => (await have()) > n || page.evaluate(() => window.candlemourn.g.run.offers.length > 0), 20); if ((await have()) > n) return; await clear(8, 30);
  for (let i = 0; i < 4 && (await have()) === n; i++) { if (i) await clear(8, 40); const o = await page.evaluate(() => { const s = window.J.state(), far = (o) => Math.hypot(o.x - s.x, o.z - s.z), o = window.candlemourn.g.run.offers.slice().sort((p, q) => far(p) - far(q))[0]; return o && { x: o.x, z: o.z }; }); if (o) await click(o.x, 0.3, o.z); await until('having the kindness', async () => (await have()) > n, 8).catch((e) => { if (i === 3) throw e; }); }
};
const dies = async () => {
  const g0 = await run();
  await page.evaluate(() => { const { g, components: C } = window.candlemourn, s = window.J.state(), o = new Float32Array(2); g.ps.godMode = false; C.Health.invuln[g.player] = 0; g.nav.nearestFree(s.x + 1.6, s.z + 1.2, 0.5, o); const e = window.__cm.spawnEnemy(g, [1, 21, 25, 30, 35][g.run.area], o[0], o[1], 0, -1, 'idle', 6); window.__cm.wake(g, e, 0); C.Health.hp[g.player] = 1; C.Transform.rot[g.player] = Math.atan2(s.x - o[0], s.z - o[1]); }); // Her back to him: a Slate stands still while he is looked at
  await until('dying', (s) => s.dead, 40); return g0;
};
const getsUp = async () => { await wait(1500); const b = page.locator('.death button').first(); await b.waitFor({ state: 'visible' }); for (let i = 0; i < 25 && (await look()).dead; i++) { try { await press('.death button'); } catch (e) { if ((await look()).dead) throw e; } await wait(400); } await until('getting up', (s) => !s.dead); };
const outside = async () => { const d = await page.evaluate(() => window.candlemourn.g.dungeon.home.door); await click(d.x, 1, d.z); return until('standing outside', (s) => !s.inside, 25); };
const keeper = async (picture, stopIn) => { await page.evaluate(() => window.J.toKeeper()); await until('the keeper being there', () => page.evaluate(() => window.candlemourn.g.level.boss > 0), 20); await wait(900); if (picture) await shot(picture); return finishKeeper(stopIn); };
const button = async (css) => { const el = page.locator(css).first(); await el.waitFor({ state: 'visible', timeout: 60000 }); };
/** The ways on, on a last page that is opened again. Closed on the page after the third candle, that one comes again as well. */
const ways = async () => { await button('.ending .onward button, .ending .leaf.on button'); await wait(400); if (await page.locator('.ending .leaf.on').count()) await press('.ending .leaf button'); await button('.ending .onward button'); };

/** --again: whoever keeps the candle has met her before, and has one more move. */
const AGAIN = a.includes('--again') ? { 'candles.abbey': 2, 'candles.weir': 1, 'candles.field': 1 } : {};
const save = (over) => ({ v: 5, cls: CLS, told: 1, pennies: 700, stash: [], candles: [1, 0, 0], register: { counts: AGAIN, deeds: [] }, others: [], seed: 11, night: 1, nightsDone: 1, best: 500, repeat: false, worn: [], bag: [], shelf: [], soldBack: [], soldFor: [], bundle: [], tonight: {}, run: { area: 0, level: 9, xp: 0, gifts: [], stubs: 3 }, board: [], picked: -1, longest: 0, trade: { earned: 900, knacks: [] }, ...over });

const oneNight = async () => {
  let was = null, r = null;
  await part('the title, and in on the last page', async () => {
    // Taken up later than the board: by the fire of a night in that place.
    if (opt('from')) { await lay(save({ night: 3, nightsDone: 2, candles: area === 2 ? [2, 1, 0] : [2, 0, 0], run: { area, level: 1, xp: 0, gifts: [], stubs: 3 } })); await page.goto(url('_=1'), { timeout: 60000 }); await enter(); await until('the night', (s) => s.state === 'playing', 20); r = await run(); return; }
    await lay(save(area === 2 ? { night: 2, nightsDone: 2, candles: [1, 1, 0], run: { area: 1, level: 9, xp: 0, gifts: ['bread'], stubs: 3 } } : area === 1 ? {} : area === 4 ? { night: 4, nightsDone: 4, candles: [2, 1, 1, 1], run: { area: 3, level: 9, xp: 0, gifts: ['bread'], stubs: 3 } } : { night: 3, nightsDone: 3, candles: [2, 1, 1], run: { area: 2, level: 9, xp: 0, gifts: [], stubs: 3 } }));
    await page.goto(url('_=1'), { timeout: 60000 }); await enter(); await until('the last page', (s) => s.state === 'ended', 20); await button('.ending .onward button'); await wait(500); await shot('01-lastpage'); r = await run(); need(r.area === area - 1, `the last page is of area ${r.area}`);
  });
  await part('the board', async () => {
    await press('.ending .onward .onto.other'); await button('.board.on'); await wait(700); await shot('02-board'); const n = r.board.findIndex((n) => n.area === area);
    if (area > 0) need(n >= 0, 'nobody has written about the new place'); if (n < 0) await press('.board .plainone'); else await press(`.board .slipp.n${n}`); await wait(300); was = r;
    await reloads(() => press('.board footer button.main')); await until('the next night', (e) => e.t > 0.5, 60); r = await run();
    need(r.area === area && r.night === was.night + 1 && r.inside && (n < 0 ? !r.notice : r.notice.condition === was.board[n].condition), `area ${r.area}, night ${r.night}, inside ${r.inside}, ${JSON.stringify(r.notice)}`); need(!(await page.locator('button.start').count()), 'the title came up again'); await wait(1500); await shot('03-fire');
    return n < 0 ? 'a plain night' : `condition ${was.board[n].condition}`;
  });
  await part('a point of the trade, with the mouse', async () => {
    await page.keyboard.press('KeyK'); await button('.pg-craft.on'); await wait(500); const free = () => page.evaluate(() => window.candlemourn.g.home.trade.knacks.reduce((s, n) => s + n, 0)), n = await free();
    await press('.pg-craft .knack', 0); await until('the point being spent', async () => (await free()) === n + 1, 10); await press('.pg-craft .knack', 1); await until('and another', async () => (await free()) === n + 2, 10); await wait(300); await shot('04-trade'); await page.keyboard.press('Escape'); await wait(300); need(!(await page.locator('.pg-craft.on').count()), 'the page stays open');
  });
  await part('the register, at its lectern', async () => {
    const at = await page.evaluate(() => { const { g, components: C } = window.candlemourn, q = g.world.query(C.Doorway, C.Transform), o = {}; for (let i = 0; i < q.count; i++) o[C.Doorway.index[q.ids[i]]] = { x: C.Transform.x[q.ids[i]], z: C.Transform.z[q.ids[i]] }; return o; });
    await click(at[6].x, 1, at[6].z); await until('standing at the book', () => page.locator('.register.on').count(), 25); await wait(500); const n = await page.locator('.register .chapter:visible').count();
    for (let i = 0; i < n; i++) { await press('.register .chapter:visible', i); await wait(120); need((await page.locator('.register .leafpage').textContent()).trim().length > 5, `leaf ${i} is empty`); if (i === n - 2 || i === 1 || i === n - 1) await shot(`05-register-${i}`); }
    await press('.register .shut'); await until('the book shut', async () => !(await page.locator('.register.on').count())); await wait(600);
    await click(at[5].x, 1, at[5].z); await until('standing at the board', () => page.locator('.board.on').count(), 25); await wait(400); await press('.board .slipp', 0); await press('.board footer button.main'); await until('having said yes', () => page.evaluate(() => window.candlemourn.g.home.picked === 0), 10); await shot('06-board-home'); await page.keyboard.press('Escape'); await until('the board put away', async () => !(await page.locator('.board.on').count()));
  });
  await part('out, and three kindnesses at the stair', async () => { await outside(); r = await run(); await wait(1500); await shot('07-start'); need((await look()).place === r.start, `not at ${r.start}`); await kindness(); });
  await part('a lamp and a kindness', async () => { await lamp(0); });
  await part('the page closed in a fight', async () => {
    await page.evaluate(() => { const { g } = window.candlemourn, s = window.J.state(); for (let i = 0; i < 4; i++) window.__cm.wake(g, window.__cm.spawnEnemy(g, [1, 21, 25, 30, 35][g.run.area], s.x + 2 + i * 0.4, s.z + 2, 0, -1, 'idle', 2), 0); }); await wait(500);
    was = await run(); const s = await look(); await page.reload({ timeout: 60000 }); await enter(); await until('the night going on', (e) => e.t > 0.4, 30); r = await run();
    need(r.area === was.area && r.seed === was.seed && r.night === was.night && JSON.stringify(r.notice) === JSON.stringify(was.notice) && r.state === 'playing', `it is ${JSON.stringify(r)}`); need(JSON.stringify(r.gifts) === JSON.stringify(was.gifts), `kindnesses were ${was.gifts}, are ${r.gifts}`); same(s, await look(), ['pennies', 'worn']); await wait(900); await shot('08-again');
  });
  await part('a death, and up again', async () => { /* Once Only: then it is morning. */ if (r.notice?.condition === 13) return; if (r.inside) await outside(); await page.evaluate(() => { window.candlemourn.g.ps.godMode = true; }); await lamp(1); await dies(); await wait(1800); await shot('09-death'); await getsUp(); r = await run(); need(r.state === 'playing' || r.over, r.state); });
  await part('home, and back through the door', async () => { const d = await page.evaluate(() => { const g = window.candlemourn.g, d = g.dungeon.home.doors[1]; g.ps.godMode = true; return { x: d.x, z: d.z, ox: d.x + Math.sin(d.rot) * 2.4, oz: d.z + Math.cos(d.rot) * 2.4 }; }); await clear(13, 40); await walk(d.ox, d.oz, 1, 25); await click(d.x, 1, d.z); await until('being home', (s) => s.inside, 25); await wait(600); await outside(); });
  await part('the keeper, as far as the second part', async () => { await keeper('10-keeper', 2); await wait(1200); await shot('11-second'); });
  await part('the page closed there, and all of it again', async () => { was = await run(); await page.reload({ timeout: 60000 }); await enter(); await until('the night going on', (e) => e.t > 0.4, 30); r = await run(); need(r.area === area && r.state === 'playing' && r.night === was.night && r.candles.join() === was.candles.join(), JSON.stringify(r)); need(JSON.stringify(r.gifts) === JSON.stringify(was.gifts), 'kindnesses lost'); if (r.inside) await outside(); await keeper(null, 3); await wait(1500); await shot('12-third'); await finishKeeper(); });
  await part('what there is to say, and the candle', async () => { const n = await name('13-name'); return `${n} said`; });
  await part('the last page', async () => { await wait(4500); await shot('14-dark'); await throughLedger(); await wait(800); await shot('15-ledger'); if (await page.locator('.ending .leaf.on').count()) { await press('.ending .leaf button'); await wait(500); } r = await run(); need(r.done === r.night && r.candles[area] > 0, JSON.stringify(r)); });
  await part('the register, from there', async () => { await press('.ending .small2 button', (await page.locator('.ending .small2 button').count()) - 1); await button('.register.on'); await wait(600); await shot('16-register'); await page.keyboard.press('Escape'); await wait(400); need(!(await page.locator('.register.on').count()), 'the book stays open'); });
  await part('the last page closed and opened', async () => { was = await run(); const s = await look(); await page.reload({ timeout: 60000 }); await enter(); await until('the last page', (s) => s.state === 'ended', 20); await ways(); r = await run(); same(s, await look(), ['pennies', 'worn', 'bag', 'stash']); deeperKept(was, r); need(r.area === was.area && r.candles.join() === was.candles.join(), JSON.stringify(r)); await wait(600); await shot('17-lastpage'); });
  await part('on down', async () => { was = await run(); await reloads(() => press('.ending .onward .onto.down')); await until('the next stair', (e) => e.t > 0.5, 60); r = await run(); need(r.depth === 1 && r.night === was.night + 1 && r.area !== was.area && !r.inside && r.stubs >= 3, JSON.stringify(r)); deeperKept(was, r); await wait(1200); await shot('18-down'); });
};

const oneSitting = async () => {
  let was = null, r = null;
  await part('the title, and in for the first time', async () => { await lay(null); await page.evaluate(() => localStorage.clear()); await page.goto(url('seed=3'), { timeout: 60000 }); await goIn(cls); r = await run(); need(r.cls === CLS && r.night === 1 && !r.inside, JSON.stringify(r)); });
  // The seed belongs to the first night only.
  for (let d = 0; d < 4; d++) {
    await part(`a lamp in place ${d}`, async () => { if (d > 0) { await until('the dishes at the stair', async () => (await run()).offers > 0, 20); await kindness(); } await lamp(0); });
    if (d === 1) await part('a death, and a stub gone', async () => { const n = (await run()).stubs; await dies(); await wait(1800); await shot('s-death'); await getsUp(); r = await run(); need(r.stubs === n - 1, `${r.stubs} stubs of ${n}`); });
    await part(`the keeper of place ${d}`, async () => { r = await run(); need(r.area === d, `it is place ${r.area}`); await keeper(`s-keeper-${d}`); const n = await name(); return `${n} said`; });
    await part(`the last page of place ${d}`, async () => {
      await throughLedger(); const leaf = await page.locator('.ending .leaf.on').count(); need(!!leaf === (d >= 2), leaf ? 'the page after the third candle came early' : 'the page after the third candle, or the lamp, did not come');
      if (leaf) { await wait(900); await shot(d === 2 ? 's-three' : 's-lamp'); await press('.ending .leaf button'); await button('.ending .onward button'); }
      await wait(700); await shot(`s-ledger-${d}`); was = await run();
      if (d === 3) { await page.reload({ timeout: 60000 }); await enter(); await until('the last page', (s) => s.state === 'ended', 20); await ways(); await wait(600); await shot('s-ledger-again'); r = await run(); deeperKept(was, r); need(r.depth === 3 && r.stubs === was.stubs, JSON.stringify(r)); }
    });
    await part(`on down from place ${d}`, async () => { was = await run(); await reloads(() => press('.ending .onward .onto.down')); await until('the next stair', (e) => e.t > 0.5, 60); r = await run(); need(r.depth === d + 1 && r.area === (d + 1) % 4 && !r.inside, JSON.stringify(r)); deeperKept(was, r); await wait(900); await shot(`s-stair-${d + 1}`); });
  }
  await part('the page closed on a stair', async () => { was = await run(); await page.reload({ timeout: 60000 }); await enter(); await until('the night going on', (e) => e.t > 0.4, 30); r = await run(); need(r.depth === was.depth && r.stubs === was.stubs && r.area === was.area && !r.inside, JSON.stringify(r)); deeperKept(was, r); });
  await part('one stub after another, until morning', async () => {
    let n = (await run()).stubs; const had = n;
    for (; n > 1; n--) { await wait(2500); await dies(); await getsUp(); need((await run()).stubs === n - 1, 'no stub burned'); }
    await wait(2500); await dies(); await page.locator('.morning.on').waitFor({ state: 'visible', timeout: 120000 }); await wait(2200); await shot('s-morning'); r = await run(); need(r.over && r.longest === 4, JSON.stringify(r)); return `${had} left for it`;
  });
  await part('and another night after it', async () => { was = await run(); await press('.morning .foot2 button'); await button('.board.on'); await wait(500); await shot('s-board'); await press('.board .slipp.n1'); await reloads(() => press('.board footer button.main')); await until('the next night', (e) => e.t > 0.5, 60); r = await run(); need(r.depth === 0 && !r.over && r.inside && r.gifts.length === 0, JSON.stringify(r)); await wait(1200); await shot('s-next'); });
  await part('begin again from nothing', async () => {
    await page.keyboard.press('Escape'); await page.locator('.menu.on').waitFor({ state: 'visible' }); await press('.menu .front button.item', 1); const b = '.menu .settings section button.item'; await press(b); await press(b); await Promise.all([page.waitForEvent('load', { timeout: 120000 }), press(b)]);
    const s = await goIn(); r = await run(); need(s.night === 1 && s.pennies === 0 && r.deeds === 0 && r.candles.every((n) => n === 0) && r.area === 0, JSON.stringify(r));
  });
};
/** Somebody comes back with a save from before all this: what the first minute says to them, in the order it is said. */
const comeBack = async (file) => {
  const old = JSON.parse(fs.readFileSync(file, 'utf8')); let said = [];
  const hear = async (seconds) => { const over = Date.now() + seconds * 1000; while (Date.now() < over) { const now = await page.evaluate(() => [...document.querySelectorAll('#ui .notice, #ui .hint')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && Number(getComputedStyle(e).opacity) > 0.5; }).map((e) => `${[...e.childNodes].map((n) => n.textContent.trim()).filter(Boolean).join(' | ')}`)); for (const t of now) if (t && !said.includes(t)) { said.push(t); if (process.env.SHOTS) await shot(`old-${said.length}`); } await wait(300); } };
  await part('the title, and in', async () => { await lay(old); await page.goto(url('_=1'), { timeout: 60000 }); await loaded(); await page.locator('button.start').waitFor({ state: 'visible', timeout: 90000 }); await wait(500); await shot('old-title'); await press('button.start'); await wait(900); await until('the night', (s) => s.t > 0.3, 30); });
  await part('the first minute', async () => {
    const s = await look(), r = await run(); if (s.state === 'ended') { await button('.ending .onward button'); await wait(500); await shot('old-lastpage'); await press('.ending .onward .onto.other'); await button('.board.on'); await wait(500); await shot('old-board'); const n = r.board.findIndex((n) => n.area > 0 && !r.candles[n.area]); need(n >= 0, 'the board says nothing of the new place'); await press(`.board .slipp.n${n}`); await reloads(() => press('.board footer button.main')); await until('the next night', (e) => e.t > 0.4, 60); }
    await hear(+opt('hear', 60)); const e = await run(); for (const t of said) console.log(`      "${t}"`); need(said.filter((t) => /register/.test(t) && /\d+ lines/.test(t)).length <= 1, 'the deeds are told more than once'); await shot('old-minute'); return `night ${e.night}, area ${e.area}, ${e.deeds} deeds, ${said.length} things said`;
  });
};
await me.run(opt('old') ? () => comeBack(opt('old')) : sitting ? oneSitting : oneNight);

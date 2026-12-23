// A leaf of the almanack in the real page, with a real mouse and keyboard: the last page of a night, the board, the leaf, its night in
// lent things with the house dark, the page closed and opened again in the middle, the keeper, the last page with its score and "Copy it out",
// the board again (counted), the register's sheet, and home to her own things.
//   npx vite build && node bench/leaf.mjs [--w 1280 --h 720] [--shots DIR] [--dist dist]
import { hands, KEY } from './hands.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const me = await hands({ W: +opt('w', 1280), H: +opt('h', 720), dist: opt('dist', 'dist'), shots: opt('shots', 'bench/out/leaf'), how: { permissions: ['clipboard-read', 'clipboard-write'] } });
const { page, look, wait, shot, until, need, press, goIn, part, finishKeeper, name, throughLedger, reloads, url } = me;
const it = (b) => ({ b, l: 6, a: [], s: 1, c: 0 }), save = { v: 7, cls: 0, told: 2, pennies: 700, stash: [], candles: [2, 1, 1, 1], register: { counts: {}, deeds: [] }, others: [], seed: 11, night: 3, nightsDone: 3, best: 500, worn: [it('ash_snuffer'), null, null, null, it('rain_hood')], bag: [it('orr_ring')], tonight: {}, run: { area: 0, level: 9, xp: 0, gifts: [], stubs: 3 } };
const leaf = () => page.evaluate(() => { const { g } = window.candlemourn, r = g.run; return { leaf: r.leaf && { date: r.leaf.date, tally: r.leaf.tally, score: r.leaf.score, counted: r.leaf.counted, tries: r.leaf.tries }, area: r.area, heavy: r.heavy, gifts: r.order.slice(), lent: g.ps.equipped.filter((i) => i?.lent).length, worn: g.ps.equipped.map((i) => i?.base ?? null), bag: g.ps.bag.map((i) => i.base), inside: g.home.inside, night: g.home.night, failed: g.home.saveFailed, dates: Object.keys(g.home.almanack).length }; });
const board = async () => { await page.locator('.board.on').waitFor({ state: 'visible' }); await wait(900); };

await me.run(async () => {
  let first = null;
  await part('the last page of a night, and the board', async () => {
    await page.goto(url('_=0'), { timeout: 60000 }); await page.evaluate(([k, s]) => { localStorage.setItem(k, s); localStorage.setItem('candlemourn.asked', '1'); }, [KEY, JSON.stringify(save)]);
    await page.goto(url('_=1'), { timeout: 60000 }); await goIn(); await throughLedger(); await press('.ending .onward .onto.other'); await board(); await press('.board .leaflet'); await wait(400); await shot('1-board');
  });
  await part('the leaf is taken: lent things, the first stair, two conditions, one kindness', async () => {
    await reloads(() => press('.board footer .main')); await until('the first stair', (s) => s.t > 0.5, 60);
    first = await leaf(); need(first.leaf && first.lent === 8 && !first.inside && first.gifts.length === 1 && first.bag.length === 0, JSON.stringify(first)); await wait(2500); await shot('2-begins'); return JSON.stringify(first.leaf);
  });
  await part('a lamp, and the house is dark', async () => {
    await page.evaluate(() => { const g = window.candlemourn.g, l = g.dungeon.lamps[0]; g.ps.godMode = true; window.J.put(l.x + Math.sin(l.rot) * 1.6, l.z + Math.cos(l.rot) * 1.6); window.J.thin(14); });
    await until('the lamp', (s) => s.lamps === 1, 30); await wait(1500); await page.evaluate(() => { const d = window.candlemourn.g.dungeon.home.doors[0]; window.J.put(d.x + Math.sin(d.rot) * 2, d.z + Math.cos(d.rot) * 2); window.J.thin(20); }); await wait(4000); await shot('3-dark');
  });
  await part('closed in the middle, and opened again', async () => {
    const was = (await leaf()).leaf; await page.reload({ timeout: 60000 }); await goIn(); const s = await leaf(); need(s.leaf?.date === was.date && s.leaf.tally[3] >= was.tally[3] && s.lent === 8, `${JSON.stringify(was)} ${JSON.stringify(s)}`);
  });
  await part('the keeper, and the score', async () => { await page.evaluate(() => window.J.toKeeper()); await finishKeeper(); await name(); await throughLedger(); await wait(800); await shot('4-last-page'); const s = await leaf(); need(s.leaf.score > 0 && s.leaf.counted && s.dates === 1, JSON.stringify(s)); return JSON.stringify(s.leaf); });
  await part('copied out for a friend', async () => { await press('.copycard .lk-btn'); await wait(500); const t = await page.evaluate(() => navigator.clipboard.readText().catch(() => '')), shown = await page.locator('.copycard .lk-btn').innerText(); need(/Candlemourn, the almanack/.test(t), `${t} (${shown})`); return t.replace(/\n/g, ' / '); });
  await part('the register', async () => { await press('.ending .small2 .lk-btn', 1); await page.locator('.register.on').waitFor({ state: 'visible' }); await press('.chapter.almanack'); await wait(700); await shot('5-register'); await page.keyboard.press('Escape'); });
  await part('the board says that it counted, and home', async () => {
    await press('.ending .onward .onto.other'); await board(); await press('.board .leaflet'); await wait(400); await shot('6-counted'); await press('.board .plainone'); await reloads(() => press('.board footer .main')); await until('the fire', (s) => s.t > 0.5, 60); const s = await leaf(); need(!s.leaf && s.lent === 0 && s.worn[0] === 'ash_snuffer' && s.bag.includes('orr_ring') && s.night === 4 && s.inside && s.failed === 0, JSON.stringify(s)); return `night ${s.night}, bag ${s.bag.length}`;
  });
});

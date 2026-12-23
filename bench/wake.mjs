// The Wake in the real page, with a real mouse and keyboard: from the board to the green, two rings and what is chosen at them, the page closed
// in the middle, out, the last page, home, and once more there and home early through the pause.
//   npx vite build && node bench/wake.mjs [--dist dist] [--shots DIR] [--cls ringer]
import { newSave } from '../src/game/save.ts';
import { hands, KEY } from './hands.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const me = await hands({ W: 1280, H: 720, dist: opt('dist', 'dist'), shots: opt('shots', 'bench/out/wake') });
const { page, look, wait, shot, until, need, press, loaded, part, reloads, url } = me; page.strong = true;
const save = newSave(Math.max(0, ['mourner', 'ringer', 'sexton', 'teller', 'bidder', 'eater'].indexOf(opt('cls', 'mourner'))));
save.night = 4; save.nightsDone = 3; save.best = 3; save.candles = [2, 1, 0, 0]; save.pennies = 500;
const enter = async () => { await loaded(); await page.locator('button.start').waitFor({ state: 'visible', timeout: 90000 }); await wait(300); await press('button.start'); await wait(900); };
const job = () => page.evaluate(() => { const { g } = window.candlemourn, j = g.level.job; return j && { id: g.run.job, asks: j.asks, stage: j.stage, score: j.score, pennies: j.pennies, gifts: g.run.gifts.reduce((s, n) => s + n, 0), t: g.time, bundle: g.home.bundle?.items.length ?? 0 }; });
/** A drip or two short of a ring: the dead round her are finished in one blow, the rest is hers. */
const ring = async () => { const over = Date.now() + 240000; for (;;) { const j = await job(); if (j.asks > 0) return j; if (Date.now() > over) throw new Error(`no ring: ${JSON.stringify(j)}`); await page.evaluate(() => { window.candlemourn.g.ps.godMode = true; window.J.weaken(9); }); const f = await page.evaluate(() => { const f = window.J.foes(12)[0]; return f && window.J.screen(f.x, 1, f.z); }); if (f) { await page.mouse.move(Math.max(4, Math.min(1276, f[0])), Math.max(4, Math.min(560, f[1]))); await page.mouse.down(); await wait(350); await page.mouse.up(); } else await wait(200); } };
let was, r;
await me.run(async () => {
  await part('there', async () => {
    await page.goto(`${url().split('?')[0]}favicon.none`, { timeout: 60000 }); await page.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, s); localStorage.setItem('candlemourn.asked', '1'); }, [KEY, JSON.stringify(save)]);
    await page.goto(url('seed=3'), { timeout: 60000 }); await enter(); was = await look(); need(was.inside, 'not at home');
    const at = await page.evaluate(() => { const { g, components: C } = window.candlemourn, q = g.world.query(C.Doorway, C.Transform); for (let i = 0; i < q.count; i++) if (C.Doorway.index[q.ids[i]] === 5) return { x: C.Transform.x[q.ids[i]], z: C.Transform.z[q.ids[i]] }; return null; });
    await me.click(at.x, 1, at.z); await until('standing at the board', () => page.locator('.board.on').count(), 25); await wait(400); await press('.board footer button:has-text("Small jobs")'); await wait(700); await shot('1-page');
    await press('.slipp:has-text("The Wake")'); await wait(400); await reloads(() => press('button.main:visible:has-text("Go")')); await until('the green', async () => (await job())?.id === 5, 60);
  });
  await part('the first three, and a ring chosen with the keys', async () => {
    await wait(1500); await shot('2-green'); let j = await ring(); const n = j.gifts, t = j.t; await page.keyboard.press('Digit2'); await wait(900); await shot('3-choice'); if ((await job()).asks > 0) await page.keyboard.press('Digit2');
    await until('having chosen', async () => (await job()).asks === 0, 10); j = await job(); need(j.gifts >= n, `gifts ${n} to ${j.gifts}`); return `${n} to ${j.gifts} gifts`;
  });
  await part('another, with the mouse', async () => { const j = await ring(); await wait(1500); const t = (await job()).t; await wait(700); need((await job()).t - t < 0.05, 'time goes on while she chooses'); await press('.wakepick .pick', 0); await until('having chosen', async () => (await job()).asks === 0, 10); });
  await part('the page closed there', async () => { await page.reload({ timeout: 60000 }); await enter(); await until('something going on', (e) => e.t > 0.4, 30); r = await job(); const s = await look(); need(s.pennies >= was.pennies, `pennies ${was.pennies} to ${s.pennies}`); return r ? `at the green again, ${r.gifts} gifts` : 'at home'; });
  await part('out, and the last page', async () => {
    for (let k = 0; k < 12 && (await job()).stage < 2; k++) { if ((await job()).asks > 0) { await wait(800); await page.keyboard.press('Digit1'); await wait(300); } await page.evaluate(() => { const { g, components: C } = window.candlemourn; g.ps.godMode = false; g.ps.chrism = 0; C.Health.invuln[g.player] = 0; C.Health.hp[g.player] = 1; }); await wait(2500); }
    await until('the last page', () => page.locator('.jobover.on').count(), 60); await wait(1500); await shot('4-end'); await reloads(() => press('.jobover .lk-btn:has-text("Home")')); await until('home', (e) => e.inside && e.t > 0.3, 60);
    const s = await look(); need(s.night === was.night && s.done === was.done, `night ${was.night}/${was.done}, is ${s.night}/${s.done}`); need(JSON.stringify(s.worn) === JSON.stringify(was.worn), 'she wears something else'); return `${was.pennies} to ${s.pennies} pennies`;
  });
  await part('there again, and home early', async () => {
    const at = await page.evaluate(() => { const { g, components: C } = window.candlemourn, q = g.world.query(C.Doorway, C.Transform); for (let i = 0; i < q.count; i++) if (C.Doorway.index[q.ids[i]] === 5) return { x: C.Transform.x[q.ids[i]], z: C.Transform.z[q.ids[i]] }; return null; });
    await me.click(at.x, 1, at.z); await until('standing at the board', () => page.locator('.board.on').count(), 25); await wait(400); await press('.board footer button:has-text("Small jobs")'); await wait(700); await press('.slipp:has-text("The Wake")'); await wait(400); await shot('5-page-after');
    await reloads(() => press('button.main:visible:has-text("Go")')); await until('the green', async () => (await job())?.id === 5, 60); await wait(1200); await page.keyboard.press('Escape'); await wait(700); await shot('6-pause');
    await press('.menu button:has-text("Go home"), .pause button:has-text("ome")'); await wait(400); await reloads(() => press('button.sure')); await until('home', (e) => e.inside && e.t > 0.3, 60); need((await look()).night === was.night, 'another night');
  });
});

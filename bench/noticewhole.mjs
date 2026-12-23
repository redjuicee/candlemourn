// The Night of the Notice from the door at home and back to it, in the real page with its own save: the paper on the door and its page, the page closed in the
// middle (nothing lost), read again, the two that are held out while Osmer speaks, Esc and a hidden page, the way out step by step, the last page, Go in, and
// whether everything at home is as it was. Build with NOTICE_OPEN first.
//   node bench/noticewhole.mjs <outdir> [--dist dist] [--tier medium] [--cls mourner] [--w 1280 --h 720] [--quick]     (--quick: not closed in the middle)
import { launch, open, serve } from './browser.mjs';
import { newSave } from '../src/game/save.ts';
import fs from 'node:fs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, out = a[0], KEY = 'candlemourn.save.1', KEYS = ['mourner', 'ringer', 'sexton', 'teller', 'bidder', 'eater'];
fs.mkdirSync(out, { recursive: true }); const W = +opt('w', 1280), H = +opt('h', 720), t0 = Date.now(); let bad = 0;
const site = await serve(opt('dist', 'dist')), browser = await launch(false), context = await browser.newContext({ viewport: { width: W, height: H } }), page = await context.newPage(), log = [];
const say = (...x) => console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s`, ...x), need = (ok, what) => { if (!ok) { bad++; say('WRONG:', what); } };
page.on('pageerror', (e) => log.push(`exception: ${e.stack ?? e}`)); page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load/.test(m.text())) log.push(m.text().slice(0, 400)); });
await page.addInitScript(() => {
  /** Plays on by itself, undrawn: she is put where the way goes, and nobody stands long. */
  window.go = async (when, seconds = 300, kill = 10) => {
    const cm = window.__cm, { g, T, notice: n } = cm, until = (0, eval)(`((n, g) => ${when})`), at = new Float32Array(2), put = (x, z) => { g.nav.nearestFree(x, z, 0.45, at); T.x[g.player] = T.px[g.player] = at[0]; T.z[g.player] = T.pz[g.player] = at[1]; }; let t = 0; g.ps.godMode = true;
    while (!until(n, g) && t < seconds) {
      if (n.on && n.door >= 0 && n.stage < 6) { const r = g.dungeon.notice.rooms[Math.min(5, n.room + 1)]; put(r.x, r.z); }
      if (n.on && n.stage === 3 && n.since > kill) for (let e = 0; e < 4096; e++) if (g.world.isAlive(e) && cm.F.side[e] === 1 && cm.H.hp[e] > 0 && cm.H.hp[e] < 1e6) cm.damage(g, e, g.player, 1e5, 0, 0, 0, 0);
      cm.playOnly(15); t += 0.25; await new Promise((r) => setTimeout(r, 0));
    } return until(n, g); };
  /** Down the steps by her own feet: so many seconds towards the end of the road. */
  window.on = async (metres) => { const cm = window.__cm, { g, T } = cm, e = g.dungeon.notice.out.end; let left = metres; while (left > 0 && cm.notice.stage === 7) { const x = T.x[g.player], z = T.z[g.player], d = Math.hypot(e.x - x, e.z - z) || 1, s = Math.min(0.09, d); T.x[g.player] = T.px[g.player] = x + (e.x - x) / d * s; T.z[g.player] = T.pz[g.player] = z + (e.z - z) / d * s; T.rot[g.player] = T.prot[g.player] = Math.atan2(e.x - x, e.z - z); cm.playOnly(1); left -= s; } };
});
const shot = async (n) => { await page.waitForTimeout(900); await page.screenshot({ path: `${out}/${n}.png`, timeout: 120000 }); }, go = (w, s, k) => page.evaluate(([w, s, k]) => window.go(w, s, k), [w, s, k]);
const ready = async () => { await page.waitForFunction(() => window.__cm?.ready || window.__cmError, null, { timeout: 240000, polling: 200 }); const e = await page.evaluate(() => window.__cmError); if (e) throw new Error(e); };
/** What must be the same afterwards. */
const kept = async () => JSON.parse(await page.evaluate((k) => localStorage.getItem(k), KEY)), same = (p, q, but) => { for (const k of new Set([...Object.keys(p), ...Object.keys(q)])) if (!but.includes(k) && JSON.stringify(p[k]) !== JSON.stringify(q[k])) need(false, `${k}: ${JSON.stringify(p[k])?.slice(0, 200)} is ${JSON.stringify(q[k])?.slice(0, 200)}`); };
const page2 = () => page.evaluate(() => { const seen = (s) => [...document.querySelectorAll(s)].map((e) => { let o = 1; for (let k = e; k; k = k.parentElement) { const c = getComputedStyle(k); o *= +c.opacity; if (c.visibility === 'hidden' || c.display === 'none') o = 0; } return Math.round(o * 100) / 100; }).join(' '), g = window.__cm.g; return { hud: seen('.hud'), pictures: seen('.skill .picture'), figures: seen('.vital .figure b'), map: seen('.mini'), root: document.getElementById('ui').className, on: window.__cm.notice.on, inside: g.home.inside, open: [...g.ps.unlocked].reduce((s, v) => s + v, 0), draught: g.ps.chrismMax, level: g.ps.level, along: g.run.with }; });
try {
  const cls = KEYS.indexOf(opt('cls', 'mourner')), save = newSave(cls); Object.assign(save, { night: 7, nightsDone: 6, best: 6, told: +opt('told', 6), candles: [3, 2, 1, 0, 0], pennies: 300 }); save.run.with = (cls + 2) % 6; save.run.level = 9;
  await page.goto(`${site.url}favicon.none`); await page.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, s); localStorage.setItem('candlemourn.asked', '1'); }, [KEY, JSON.stringify(save)]);
  await page.goto(`${site.url}?tier=${opt('tier', 'medium')}&seed=3`, { timeout: 120000 }); await ready(); await page.locator('button.start').waitFor({ state: 'visible', timeout: 90000 }); await page.waitForTimeout(400); await page.locator('button.start').click(); await page.waitForTimeout(1500);
  await page.evaluate(() => window.__cm.playOnly(300)); await shot('01-home'); const was = await page2(), before = await kept(); say('at home', JSON.stringify(was)); need(was.inside, 'not at home');
  await page.evaluate(() => { const cm = window.__cm, { g, T } = cm, m = g.dungeon.home.mat; T.x[g.player] = T.px[g.player] = m.x; T.z[g.player] = T.pz[g.player] = m.z + 1.4; cm.playOnly(60); }); await shot('02-door');
  need(await page.locator('.nosign.on').count(), 'no sign on the door'); await page.keyboard.press('KeyF'); await shot('03-paper'); need(await page.locator('.nopage.on').count(), 'the page did not come');
  const read = async () => { await Promise.all([page.waitForEvent('load', { timeout: 60000 }), page.keyboard.press('Enter')]); await ready(); await page.waitForTimeout(500); if (await page.locator('button.start').isVisible().catch(() => false)) { say('a title page stands in the way'); await page.locator('button.start').click(); } };
  await read(); await page.waitForTimeout(1200); need(await page.evaluate(() => window.__cm.notice.on), 'that night did not begin'); say('in the porch');
  if (!a.includes('--quick')) {
    await go('n.beats >= 2 && n.offer[0] < 0', 400, 3); say('two beats', await page.evaluate(() => window.__cm.notice.lost)); await page.reload(); await ready(); await page.waitForTimeout(400); await page.locator('button.start').click({ timeout: 20000 }).catch(() => say('no title')); await page.waitForTimeout(1200); await page.evaluate(() => window.__cm.playOnly(300));
    const now = await page2(), s = await kept(); say('closed in the middle', JSON.stringify(now)); for (const k of Object.keys(was)) need(String(now[k]) === String(was[k]), `after closing, ${k}: ${now[k]} for ${was[k]}`); same(before, s, ['register', 'others']); need(!s.register.counts['notice.told'], 'counted');
    await page.evaluate(() => { const cm = window.__cm, { g, T } = cm, m = g.dungeon.home.mat; T.x[g.player] = T.px[g.player] = m.x; T.z[g.player] = T.pz[g.player] = m.z + 1.4; cm.playOnly(60); }); await page.waitForTimeout(700); await page.keyboard.press('KeyF'); await page.waitForTimeout(900); await read(); await page.waitForTimeout(800);
  }
  await go('n.stage === 5 && n.beats === 3 && n.offer[0] >= 0', 400, 2); say('three beats and two held out'); await page.evaluate(() => { const cm = window.__cm; cm.notice.beats = 3; }); await go('n.beats === 4', 60); await page.evaluate(() => window.__cm.playOnly(100)); await go('n.offer[0] >= 0', 30); await shot('04-offer');
  // Esc in the middle of it: the clock stands, and goes on afterwards.
  await page.keyboard.press('Escape'); await page.waitForTimeout(800); const p1 = await page.evaluate(() => window.__cm.notice.kept); await page.waitForTimeout(1500); const p2b = await page.evaluate(() => window.__cm.notice.kept); need(p1 === p2b, `the menu does not hold it: ${p1} ${p2b}`); await shot('05-menu'); await page.keyboard.press('Escape'); await page.waitForTimeout(600);
  await go('n.stage === 7', 400); await page.evaluate(() => window.__cm.playOnly(30)); await shot('06-dark'); await page.evaluate(() => window.on(9)); await shot('07-steps'); await page.evaluate(() => window.on(8)); await shot('08-foot'); await page.evaluate(() => window.on(9)); await shot('09-road'); await page.evaluate(() => window.on(9)); await shot('10-road2');
  await page.evaluate(() => window.on(60)); say('stage', await page.evaluate(() => window.__cm.notice.stage)); await page.evaluate(() => window.__cm.playOnly(300)); await page.waitForTimeout(2500); await shot('11-morning');
  const home = page.locator('.noticeover button', { hasText: 'Go in' }); need(await home.count(), 'no Go in'); await Promise.all([page.waitForEvent('load', { timeout: 60000 }), home.click()]); await ready(); await page.waitForTimeout(700); if (await page.locator('button.start').isVisible().catch(() => false)) { say('a title page after Go in'); await page.locator('button.start').click(); }
  await page.waitForTimeout(1500); await page.evaluate(() => window.__cm.playOnly(300)); await shot('12-home'); const now = await page2(), s = await kept(); say('home again', JSON.stringify(now)); for (const k of Object.keys(was)) need(String(now[k]) === String(was[k]), `afterwards ${k}: ${now[k]} for ${was[k]}`);
  same(before, s, ['register', 'others', 'stash', 'pennies']); say('in the cupboard', JSON.stringify(s.stash), 'pennies', s.pennies, 'register', JSON.stringify(Object.fromEntries(Object.entries(s.register.counts).filter(([k]) => /notice|with/.test(k))))); need(s.stash.length === before.stash.length + 1, 'nothing in the cupboard');
} catch (e) { bad++; say('stopped:', String(e.stack ?? e).slice(0, 600)); await shot('stopped').catch(() => {}); } finally { if (log.length) console.log([...new Set(log)].slice(0, 8).join('\n')); console.log(bad ? `${bad} WRONG` : 'all well'); await browser.close(); site.close(); }

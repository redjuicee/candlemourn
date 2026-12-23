// The Long Way Home in the real page, with a real mouse and keyboard: from the page of small jobs at home, four stretches and more on foot, an arm
// pressed and one taken with a key, the page closed and opened at a post, the last gate, the hill, the last page, and a night as usual after it.
//   npx vite build && node bench/roadwalk.mjs [--minutes 3.5 --keep FILE] [--stretches 4] [--shots DIR] [--dist dist] [--draw] [--nopics] [--w 1280] [--loads minutes]
// The shortcuts are those of hands.mjs: the dead near her are nearly finished and those far off taken away; after `stretches` she is set down at the way out.
// With --minutes it ends after the part in which they are over, and writes into --keep what the page has kept; begun again with that file it goes on there.
import fs from 'node:fs';
import { hands, KEY } from './hands.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; };
const me = await hands({ W: +opt('w', 1280), H: +opt('w', 1280) * 9 / 16, dist: opt('dist', 'dist'), shots: opt('shots', 'bench/out/roadwalk'), draw: a.includes('--draw'), loads: +opt('loads', 8) });
const KEEP = opt('keep', ''), kept = KEEP && fs.existsSync(KEEP) ? JSON.parse(fs.readFileSync(KEEP, 'utf8')) : null, ENDS = Date.now() + +opt('minutes', 999) * 60000, had = new Set(kept?.done ?? []);
const { page, look, wait, until, need, click, walk, clear, press, leave, loaded, same, part: once, reloads, url, log } = me, STRETCHES = +opt('stretches', 4);
page.strong = true; const shot = a.includes('--nopics') ? async () => {} : me.shot;
class Later extends Error {}
/** One part, unless an earlier run has had it. Whatever the page keeps then is laid by: at a post that is the road itself. */
const part = async (name, f) => {
  if (had.has(name)) return; if (kept && !part.back) { part.back = true; await once('taken up again', async () => { await lay(kept.save); await page.goto(url('_=1'), { timeout: 240000 }); await enter(); await until('the game', (s) => s.t > 0.4, 60); await listen(); await page.evaluate(() => { window.candlemourn.g.ps.godMode = true; });
    const was = kept.save.job?.road; if (!was) return 'from the beginning'; const now = await R(), arms = await page.locator('.roadarm.on').count(); same({ room: was.room, who: was.who, lit: was.lit, purse: was.purse, met: was.met, drinks: was.drinks }, now, ['room', 'who', 'lit', 'purse', 'met', 'drinks']); need(now.stage === 4 && arms === now.n, `stage ${now.stage}, ${arms} arms for ${now.n} gates`); return `at the post of stretch ${now.stretch + 1}, ${now.lit.filter(Boolean).length} lit, ${now.purse} pennies, ${arms} arms, life ${Math.round(now.life)}`; }); if (ENDS <= Date.now()) throw new Later('that is all'); }
  await once(name, f); had.add(name); const save = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY); if (KEEP) fs.writeFileSync(KEEP, JSON.stringify({ done: [...had], save }));
  if (Date.now() > ENDS) throw new Later('more another time');
};
const warned = []; page.on('console', (m) => { if (/preload/.test(m.text())) warned.push(m.text().slice(0, 160)); });
const R = () => page.evaluate(() => { const { road, g } = window.__cm, w = road.walkers, c = road.choices; return { on: road.on, stretch: road.stretch, kind: road.kind, stage: road.stage, room: road.room, area: g.run.area, who: [...w.who], lit: [...w.lit], purse: road.purse, met: road.met, ending: road.ending, scene: road.scene, bench: road.bench, wares: [...road.wares], n: c.n, arms: [...c.kind].slice(0, c.n), gates: [...c.x].slice(0, c.n).map((x, i) => [x, c.z[i]]), rooms: [...c.room].slice(0, c.n), drinks: g.ps.chrism, life: g.world && window.J.state().hp, job: g.run.job, jobStage: g.level.job?.stage, seed: g.dungeon.seed }; });
const button = (css) => page.locator(css).first().waitFor({ state: 'visible', timeout: 60000 });
const lay = async (save) => { await page.goto(`${url().split('?')[0]}favicon.none`, { timeout: 240000 }); await page.evaluate(([k, s]) => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem(k, s); localStorage.setItem('candlemourn.asked', '1'); }, [KEY, JSON.stringify(save)]); };
const enter = async () => { await loaded(); await page.locator('button.start').waitFor({ state: 'visible', timeout: 240000 }); await wait(300); await press('button.start'); await wait(900); };
/** Every frame: how long each line has stood over somebody, by the game's clock. */
const listen = () => page.evaluate(() => { const o = (window.LINES = { all: [], text: '', from: 0 }); const see = () => { const el = document.querySelector('.roadsays'), t = window.candlemourn?.g.time ?? 0, on = el?.classList.contains('on') ? el.textContent : ''; if (on !== o.text) { if (o.text) o.all.push([o.text, +(t - o.from).toFixed(1)]); o.text = on; o.from = t; } requestAnimationFrame(see); }; see(); });
const lines = () => page.evaluate(() => [...window.LINES.all, ...(window.LINES.text ? [[window.LINES.text, +(window.candlemourn.g.time - window.LINES.from).toFixed(1)]] : [])]);
const links = () => page.evaluate(() => { const here = performance.getEntriesByType('resource').map((e) => e.name); return { asked: [...document.querySelectorAll('link[rel=preload]')].map((l) => l.getAttribute('href')).filter((h) => /assets/.test(h)), n: here.length }; });
const toPost = async (onFoot = true) => {
  for (let k = 0; k < 900; k++) {
    const r = await R(); if (r.stage >= 3) return r;
    if (r.stage === 2 && r.kind === 5) { const q = await page.evaluate(() => { const { road, g } = window.__cm, m = g.dungeon.road.rooms[road.room], X = Math.round(Math.sin(m.enter.rot)), Z = Math.round(Math.cos(m.enter.rot)), l = (Z ? m.d : m.w) - 2.5; return [m.enter.x + X * l, m.enter.z + Z * l]; }); await walk(q[0], q[1], 0.9, 60, () => false); await wait(1500); }
    else if (onFoot) await clear(30, 90); else await page.evaluate(() => { const { g, damage } = window.__cm; for (const f of window.J.foes(40)) damage(g, f.e, g.player, 1e9, 0, 0, 1, 0); });
    await wait(200);
  }
  throw new Error(`no post: ${JSON.stringify(await R())}`);
};
const byBench = async (r) => { if (r.stage === 3 && ((r.kind === 3 && !r.bench) || r.kind === 4)) { await button('.roadstop.on'); await wait(400); await shot(`stop-${r.kind === 3 ? 'bench' : 'cart'}`); const n = await page.locator('.roadstop.on .thing').count(); if (r.kind === 3) { await page.keyboard.press('Digit1'); await wait(500); need((await R()).bench === 1, 'the bench took nothing from the key'); return ' (rested)'; } const b = page.locator('.roadstop.on .thing:not(:disabled)'), can = await b.count(); if (can > 1) { await press('.roadstop.on .thing:not(:disabled)', 0); await wait(500); need((await R()).purse < r.purse, 'nothing was bought'); } await page.keyboard.press(`Digit${n}`); await wait(500); need(!(await page.locator('.roadstop.on').count()), 'the cart stays open'); return ` (${can > 1 ? 'bought' : 'too poor'})`; } return ''; };
const inNext = async (room, stretch) => until('the next stretch', async () => { const r = await R(); return r.stretch === stretch + 1 && r.stage >= 1; }, 40);

const save = { v: 10, cls: 0, told: 1, pennies: 100, stash: [], candles: [1, 1, 1, 0, 0], register: { counts: {}, deeds: [] }, others: [], seed: 11, night: 4, nightsDone: 3, best: 500, repeat: false, worn: [], bag: [], shelf: [], soldBack: [], soldFor: [], bundle: [], tonight: {}, run: { area: 0, level: 6, xp: 0, gifts: [], stubs: 3 }, board: [], picked: -1, longest: 0, trade: { earned: 900, knacks: [] } };
await me.run(async () => { try {
  if (opt('at')) { had.add('the page of small jobs, at home').add('begun, and the right files asked for').add('the page closed at a post, and opened'); await lay(save); await page.goto(url(opt('at')), { timeout: 240000 }); await enter(); await until('the road', async () => (await R()).on && (await R()).stage >= 1, 60); await listen(); await page.evaluate(() => { window.candlemourn.g.ps.godMode = true; }); }
  await part('the page of small jobs, at home', async () => {
    await lay(save); await page.goto(url('_=1'), { timeout: 240000 }); await enter(); await until('home', (s) => s.inside && s.t > 0.5, 40);
    const at = await page.evaluate(() => { const { g, components: C } = window.candlemourn, q = g.world.query(C.Doorway, C.Transform); for (let i = 0; i < q.count; i++) if (C.Doorway.index[q.ids[i]] === 5) return { x: C.Transform.x[q.ids[i]], z: C.Transform.z[q.ids[i]] }; });
    await click(at.x, 1, at.z); await button('.board.on'); await wait(500); await page.locator('.board.on footer button', { hasText: 'Small jobs' }).click(); await button('.board.jobs.on'); await wait(400);
    const n = await page.locator('.board.jobs .slipp').count(); need(n === 6, `${n} small jobs`); await press('.board.jobs .slipp', 5); await wait(300); await shot('01-jobs');
    await reloads(() => press('.board.jobs footer button.main'));
  });
  await part('begun, and the right files asked for', async () => {
    await until('the road', async () => (await R()).on && (await R()).stage >= 1, 40); await listen(); const r = await R(), l = await links(), own = ['', 'weir', 'field', 'school', 'snow'], other = l.asked.filter((f) => own.some((k, i) => k && i !== r.area && new RegExp(`(kit_${k}\\.glb|tex/${k}_)`).test(f)));
    need(!other.length, `for nothing: ${other}`); if (r.area > 0) need(l.asked.some((f) => f.includes(`kit_${own[r.area]}`)), 'its own kit is not asked for ahead'); await page.evaluate(() => { window.candlemourn.g.ps.godMode = true; }); await wait(1200); await shot('02-first'); return `in ${own[r.area] || 'abbey'}, seed ${r.seed}, ${l.asked.length} files ahead`;
  });
  for (let k = 0; k < STRETCHES; k++) await part(`stretch ${k + 1}, on foot`, async () => {
    const r = await toPost(); let how = await byBench(r); need(r.n > 0, 'no arms'); await wait(1400); const arms = await page.locator('.roadarm.on').count(); need(arms === r.n, `${arms} arms for ${r.n} gates`); await shot(`1${k}-post`);
    if (k === 0) { await press('.roadarm.on .plank', 0); how += ' arm pressed'; } else if (k === 1 || k === 2) { const d = r.drinks; await page.keyboard.press(`Digit${k}`); await wait(200); need((await R()).drinks === d, 'the key drank'); how += ` key ${k}`; }
    else { const [x, z] = r.gates[0], q = await page.evaluate((i) => { const m = window.__cm.g.dungeon.road.rooms[i]; /* well inside: it begins there, not in the gate */ return [m.enter.x + Math.sin(m.enter.rot) * 4, m.enter.z + Math.cos(m.enter.rot) * 4]; }, r.rooms[0]); await walk(x, z, 1, 40, () => false); await walk(q[0], q[1], 1, 30, () => false).catch(() => {}); how += ' walked through'; }
    await inNext(r.room, r.stretch); const n = await R(); need(k !== 2 || n.room === r.rooms[1], 'not the second arm'); return `kind ${r.kind}${how}, arms ${r.arms}, ${r.lit.filter(Boolean).length} lit, ${r.purse} pennies`;
  });
  await part('the page closed at a post, and opened', async () => {
    const r = await toPost(); await wait(1500); const was = await R(); await page.reload({ timeout: 240000 }); await enter(); await until('the road again', async () => (await R()).stage >= 3, 40); await listen(); const now = await R();
    same(was, now, ['area', 'seed', 'stretch', 'room', 'who', 'lit', 'purse', 'met', 'arms', 'drinks']); need(Math.abs(was.life - now.life) < was.life * 0.03, `life ${was.life} and ${now.life}`); const l = await links(), own = ['', 'weir', 'field', 'school', 'snow']; if (now.area > 0) need(l.asked.some((f) => f.includes(`kit_${own[now.area]}`)), 'its own kit is not asked for ahead'); await page.evaluate(() => { window.candlemourn.g.ps.godMode = true; }); await wait(1500); await shot('20-again'); return `stretch ${r.stretch + 1}, ${now.lit.filter(Boolean).length} lit, ${now.purse} pennies`;
  });
  await part('on to the last gate', async () => {
    for (;;) { const r = await toPost(false); if (r.stage === 5) return `ending ${r.ending}`; await byBench(r); if (await page.locator('.roadstop.on').count()) await press('.roadstop.on .on2'); await page.keyboard.press('Digit1'); if (r.stretch === 7 && opt('ending')) await page.evaluate((e) => { const g = window.candlemourn.g, o = g.rng.int; g.rng.int = (a, b) => (a === 0 && b === 3 ? e : o.call(g.rng, a, b)); }, +opt('ending')); await inNext(r.room, r.stretch); }
  });
  await part('the hill', async () => {
    const r = await R(), n = r.lit.filter(Boolean).length, h = await page.evaluate(() => { const q = window.candlemourn.g.dungeon.road.hill; return [q.x, q.z]; }); await walk(h[0], h[1], 1.2, 60, () => false); await page.mouse.move(400, 200); await wait(3500); await shot('30-hill'); await until('the last page', () => page.locator('.jobover.on').count(), 60); need(await page.evaluate(() => window.candlemourn.g.level.arenaLamps.filter((l) => l.lit).length) === n, 'not a window for each'); await wait(2500); await shot('31-over'); return `${n} went in`;
  });
  await part('no line stands for ever', async () => { const l = await lines(), worst = l.reduce((m, q) => Math.max(m, q[1]), 0); need(worst < 5.5, `${JSON.stringify(l.filter((q) => q[1] >= 5.5))}`); return `${l.length} said, the longest ${worst} s`; });
  await part('home, and a night as usual', async () => {
    await reloads(() => page.locator('.jobover .ways2 button').last().click()); await until('home', (s) => s.inside && s.t > 0.5, 60); const r = await R(); need(!r.on && !r.job && r.who.every((w) => w < 0), `left over: ${JSON.stringify(r)}`);
    for (const css of ['.roadarm.on', '.behind.on', '.roadsays.on', '.roadstop.on', '.roaddrawn.on']) need(!(await page.locator(css).count()), `${css} is still there`); const s = await look(); need(s.night === 4 && s.pennies > 100, `night ${s.night}, ${s.pennies} pennies`); await wait(1200); await shot('40-home'); return `${s.pennies} pennies`;
  });
  await part('begun again, and home early', async () => {
    await page.evaluate(() => window.candlemourn.g.commands.toJob(6, 2)).catch(() => {}); await wait(1500); await loaded(); await until('the road', async () => (await R()).on && (await R()).stage >= 1, 60); await page.evaluate(() => { window.candlemourn.g.ps.godMode = true; }); await toPost(false); const p = (await look()).pennies;
    await page.keyboard.press('Escape'); await wait(700); await shot('50-menu'); const b = page.locator('button:visible', { hasText: /^(Go home|Home)$/ }); need(await b.count(), `no way home on the menu: ${await page.locator('button:visible').allTextContents()}`); await b.first().click(); await wait(400); if (await page.locator('button:visible', { hasText: /^(Go home|Home)$/ }).count()) await reloads(() => page.locator('button:visible', { hasText: /^(Go home|Home)$/ }).first().click()); else await loaded(); await until('home', (s) => s.inside && s.t > 0.5, 60); const r = await R(); need(!r.on && !r.job, 'still on the road'); return `${p} pennies and then ${(await look()).pennies}`;
  });
  if (warned.length) console.log(`preloaded for nothing: ${[...new Set(warned)].join(' | ')}`);
} catch (e) { if (!(e instanceof Later)) throw e; console.log('the minutes are over'); } });
void leave; void log;

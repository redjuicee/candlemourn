// Which functions make the longest frames, and who they were for. Plays the heavy fight, or the rare moments of a real night (--rare), a frame at a
// time under the profiler, and lists the longest frames with what ran in them. A frame costs as many samples as it was seen running, so other programs
// on a busy computer count for little. Build with --minify false for readable names.
//   npx vite build --minify false --outDir /tmp/dbg && node bench/spikes.mjs --dist /tmp/dbg [--area weir|field] [--class teller] [--rare] [--seconds 20] [--top 8] [--mean: what each part costs on average] [--q odd]
import { launch, open, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, has = (k) => a.includes(`--${k}`);
const site = await serve(opt('dist', 'dist')), browser = await launch(false), rare = has('rare'), top = +opt('top', 8);
const { page } = await open(browser, `${site.url}?still&${rare ? 'ui' : 'bench'}&seed=${opt('seed', 1)}&tier=high&class=${opt('class', 'mourner')}&area=${opt('area', 'abbey')}&${opt('q', '')}`, 320, 180), cdp = await page.context().newCDPSession(page);
await page.keyboard.press('F8');
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 100 });
await page.evaluate(() => {
  const S = (window.__S = { at: [], what: [], step: [], show: [] }), cm = window.__cm;
  // A frame drawn now and then lets the page be painted, or what is drawn on the map would pile up and be paid for all at once.
  S.frame = async (what, scripted) => { const t0 = performance.now(); if (scripted) cm.bench.drive(cm.g); await cm.stepOnly(); const t1 = performance.now(); cm.presentOnly(1); const t2 = performance.now(); S.at.push(t0); S.what.push(what); S.step.push(t1 - t0); S.show.push(t2 - t1); if (S.at.length % 6 === 0) await new Promise((r) => requestAnimationFrame(r)); };
});
if (!rare) await page.evaluate(async () => { for (let i = 0; i < 900; i++) await window.__S.frame('warm', true); });
else await page.evaluate(async () => { window.__cm.g.ps.godMode = true; for (let i = 0; i < 400; i++) await window.__S.frame('warm', false); });
await page.evaluate(() => { for (const k of ['at', 'what', 'step', 'show']) window.__S[k].length = 0; });
await cdp.send('Profiler.start');
const S = await page.evaluate(async ([rare, seconds]) => {
  const S = window.__S, cm = window.__cm, { g } = cm, T = cm.T, C = window.candlemourn.components;
  // The clock of the profiler and the page's: a piece of work with a name of its own shows where they meet.
  const zero = performance.now(); (function meetingPoint() { while (performance.now() - zero < 8); })();
  if (!rare) for (let i = 0; i < seconds * 60; i++) await S.frame('the fight', true);
  else {
    const go = (p, off = 0) => { T.x[g.player] = T.px[g.player] = p.x + off; T.z[g.player] = T.pz[g.player] = p.z + off; }, near = () => ({ x: T.x[g.player], z: T.z[g.player] });
    const press = (code) => { window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); };
    const run = async (what, n, act) => { act?.(); for (let i = 0; i < n; i++) await S.frame(what, false); };
    for (const id of cm.dead) await run(`fifteen of kind ${id} wake`, 40, () => { const p = near(); for (let k = 0; k < 15; k++) { const e = cm.spawnEnemy(g, id, p.x + 1.5 + (k % 4), p.z + 1.5 + (k >> 2), 0, -1, 'idle', 1); if (e >= 0) cm.wake(g, e, 0); } });
    await run('eighty fall at once', 60, () => { const q = g.world.query(C.Fighter, C.Health); for (let i = 0; i < q.count; i++) if (q.ids[i] !== g.player) C.Health.hp[q.ids[i]] = Math.min(C.Health.hp[q.ids[i]], 0.01); g.input.held = 2; }); g.input.held = 0;
    for (const r of g.dungeon.rooms.slice(0, 12)) await run('into another room', 20, () => go({ x: r.x + r.w / 2, z: r.z + r.d / 2 }));
    for (const c of g.dungeon.chests.slice(0, 2)) await run('a chest', 60, () => go(c, 0.8));
    for (const l of g.dungeon.lamps) { await run('a lamp and its wave', 420, () => go(l, 1.1)); if (g.run.offers.length) await run('a kindness taken', 90, () => g.commands.takeKindness(0)); else { cm.offer(g, near().x, near().z, 0, 3, 1); await run('the dishes', 60); await run('a kindness taken', 90, () => g.commands.takeKindness(0)); } }
    await run('a new level', 30, () => { g.ps.xp = g.ps.xpNext - 1; const p = near(), e = cm.spawnEnemy(g, cm.dead[0], p.x + 1, p.z, 0, -1, 'idle', 1); if (e >= 0) C.Health.hp[e] = 0.01; g.input.held = 1 | 256; g.input.aimX = p.x + 1; g.input.aimZ = p.z; }); g.input.held = 0;
    for (const [what, code] of [['the keepsakes open', 'KeyI'], ['the keepsakes close', 'Escape'], ['the big map', 'KeyM'], ['the big map closes', 'KeyM'], ['the pause', 'Escape'], ['the pause ends', 'Escape']]) await run(what, 10, () => press(code));
    await run('going home', 130, () => { g.home.passing = 0.01; });
    const H = g.dungeon.home; for (let n = 1; n <= 4; n++) { await run(`talking to person ${n}`, 20, () => { go(H.stand[n]); g.home.talking = n; }); press('Escape'); g.home.talking = 0; await run('leaving them', 12); }
    await run('out again', 130, () => { go(g.dungeon.home.mat); g.home.passing = 0.01; });
    const gate = g.dungeon.gates[0]; if (gate) await run('the last gate', 180, () => go(gate, 2.5));
    const A = g.dungeon.arenaLamps, mid = g.dungeon.boss ?? { x: A.reduce((s, l) => s + l.x, 0) / A.length, z: A.reduce((s, l) => s + l.z, 0) / A.length };
    await run('who keeps the candle', 600, () => go(mid, 3)); const e = cm.keeper();
    if (e >= 0) { for (const share of [0.6, 0.3]) await run(`the keeper below ${share}`, 500, () => { C.Health.hp[e] = C.Health.max[e] * share; }); await run('the keeper falls', 400, () => { C.Health.hp[e] = 1; g.input.held = 2; }); }
    g.input.held = 0; await run('the ending', 200, () => g.commands.finishCandle());
  }
  return { zero, at: S.at, what: S.what, step: S.step, show: S.show };
}, [rare, +opt('seconds', 20)]);
const { profile } = await cdp.send('Profiler.stop'), nodes = new Map(profile.nodes.map((n) => [n.id, n])), up = new Map(); for (const n of profile.nodes) for (const c of n.children ?? []) up.set(c, n.id);
const name = (n) => n.callFrame.functionName || `(${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber + 1})`;
const TICK = 0.1, own = (i) => Math.min(TICK * 1.5, Math.max(0, (profile.timeDeltas[i + 1] ?? 0) / 1000)), times = []; let t = profile.startTime; for (const d of profile.timeDeltas) times.push(t += d);
const meet = times[profile.samples.findIndex((id) => { for (let k = id; k; k = up.get(k)) if (name(nodes.get(k)) === 'meetingPoint') return true; return false; })], clock = (ms) => meet + (ms - S.zero) * 1000;
const chain = (id) => { const l = []; for (let k = id; k; k = up.get(k)) l.push(name(nodes.get(k))); return l; };
const inside = (from, to, deep) => { const by = new Map(); let lo = times.findIndex((x) => x >= from); for (let i = lo; i >= 0 && i < times.length && times[i] < to; i++) { const l = chain(profile.samples[i]), cut = l.findIndex((x) => /^(presentOnly|stepOnly)$/.test(x)); const k = l[0] === '(garbage collector)' || l[0] === '(program)' ? l[0] : (cut < 0 ? l.slice(0, 4) : l.slice(0, cut)).reverse().slice(0, deep).join(' > '); by.set(k, (by.get(k) ?? 0) + own(i)); } return [...by].sort((p, q) => q[1] - p[1]); };
let next = 0; const spent = (from, to) => { while (next < times.length && times[next] < from) next++; let sum = 0; while (next < times.length && times[next] < to) sum += own(next++); return sum; };
const all = S.at.map((at, i) => { const wall = S.step[i] + S.show[i], step = spent(clock(at), clock(at + S.step[i])), show = spent(clock(at + S.step[i]), clock(at + wall)); return { i, at, what: S.what[i], step, show, wall, ms: step + show }; }), by = [...all].sort((p, q) => q.ms - p.ms), mean = all.reduce((s, f) => s + f.ms, 0) / all.length;
console.log(`${opt('area', 'abbey')}, ${opt('class', 'mourner')}: ${all.length} frames, ${mean.toFixed(2)} ms on average, middle ${by[by.length >> 1].ms.toFixed(2)}, one in a hundred over ${by[Math.floor(by.length / 100)].ms.toFixed(2)}`);
if (rare) { const worst = new Map(); for (const f of all) if (!worst.has(f.what) || worst.get(f.what).ms < f.ms) worst.set(f.what, f); for (const f of [...worst.values()].sort((p, q) => q.ms - p.ms)) console.log(`  ${f.ms.toFixed(1).padStart(6)} ms  ${f.what}`); }
const seen = new Set(); let said = 0;
for (const f of by) { if (said >= top) break; if (rare && seen.has(f.what)) continue; seen.add(f.what); said++; console.log(`\n${f.ms.toFixed(1)} ms, frame ${f.i}, ${f.what}: step ${f.step.toFixed(1)}, shown ${f.show.toFixed(1)}`); for (const [k, v] of inside(clock(f.at), clock(f.at + f.wall), 12).slice(0, 7)) console.log(`   ${v.toFixed(1).padStart(5)}  ${k}`); }
if (has('mean')) { console.log('\non average, ms a frame'); const sum = new Map(); profile.samples.forEach((id, i) => { const l = chain(id).reverse(), cut = l.findIndex((x) => /^(presentOnly|stepOnly)$/.test(x)); if (cut < 0) return; for (let d = 1; d <= 4 && cut + d < l.length; d++) { const k = l.slice(cut + 1, cut + 1 + d).join(' > '); sum.set(k, (sum.get(k) ?? 0) + own(i)); } }); for (const [k, v] of [...sum].sort((p, q) => q[1] - p[1]).slice(0, +opt('list', 45))) console.log(`   ${(v / all.length).toFixed(3)}  ${k}`); }
await browser.close(); site.close();

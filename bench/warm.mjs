// Checks that nothing is compiled, created or grown on the GPU once the loading screen has gone: plays
// a scripted run through the whole abbey with every skill, every kind of enemy, loot, lamps, a new
// level, a death, the house and everybody in it, every page of the interface, the boss and the ending,
// then the start of a later night in a page of its own, and lists every pipeline, texture, target and buffer made on the way.
//   npx vite build && node bench/warm.mjs [--tier high] [--webgl] [--every 12] [--dist dist] [--part first|later|ringer|sexton|teller|bidder|eater]
// --area weir|field|school|snow plays that place instead: its dead, everything its effects can do, its lamps and gates, who keeps its candle in all three parts, and the end.
// --job toll|quarry|orchard|gate|wake plays a small job: three dishes, everything it has news of (Ev.Job), a minute of it, and the last page.
import { launch, serve } from './browser.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(`--${k}`); return i < 0 ? d : a[i + 1]; }, has = (k) => a.includes(`--${k}`);
const SPY = () => {
  const made = (window.__made = []), log = (kind, what) => { made.push({ kind, what, at: window.__scene ?? 'loading' }); };
  const wrap = (proto, name, kind, say) => { if (!proto?.[name]) return; const f = proto[name]; proto[name] = function (...x) { log(kind, say(x, this)); return f.apply(this, x); }; };
  if (window.GPUDevice) {
    const P = GPUDevice.prototype, size = (s) => (Array.isArray(s) ? s.join('x') : `${s.width}x${s.height ?? 1}x${s.depthOrArrayLayers ?? 1}`);
    for (const n of ['createRenderPipeline', 'createRenderPipelineAsync', 'createComputePipeline', 'createComputePipelineAsync']) wrap(P, n, 'pipeline', ([d]) => d.label || 'unnamed');
    wrap(P, 'createShaderModule', 'shader', ([d]) => d.label || 'unnamed');
    wrap(P, 'createTexture', 'texture', ([d]) => `${d.label || 'unnamed'} ${size(d.size)} ${d.format}`);
    wrap(P, 'createBuffer', 'buffer', ([d]) => `${d.label || 'unnamed'} ${d.size}`);
  }
  if (window.WebGL2RenderingContext) {
    const P = WebGL2RenderingContext.prototype;
    wrap(P, 'linkProgram', 'pipeline', ([p]) => p?.name ?? 'program');
    wrap(P, 'texStorage2D', 'texture', (x) => x.slice(3).join('x')); wrap(P, 'texStorage3D', 'texture', (x) => x.slice(3).join('x'));
    wrap(P, 'createFramebuffer', 'target', () => 'framebuffer'); wrap(P, 'createRenderbuffer', 'target', () => 'renderbuffer'); wrap(P, 'createVertexArray', 'vertex array', () => 'vao');
    wrap(P, 'bufferData', 'buffer', ([, d]) => String(typeof d === 'number' ? d : d?.byteLength));
  }
};
const site = await serve(opt('dist', 'dist')), browser = await launch(has('webgl')), t0 = Date.now();
let bad = false;
let ran = 0;
for (const part of opt('job') ? ['job'] : opt('area') ? ['area'] : ['first', 'later', 'ringer', 'sexton', 'teller', 'bidder', 'eater']) {
if (opt('part') && opt('part') !== part) continue; ran++;
const page = await browser.newPage({ viewport: { width: 128, height: 72 } }), errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack ?? e))); page.on('console', (m) => { if (process.env.SAY && m.text().startsWith('scene')) console.log(((Date.now() - t0) / 1000).toFixed(0), m.text()); if (m.type() === 'error') errors.push(m.text().slice(0, 400)); });
await page.addInitScript(SPY);
await page.goto(`${site.url}?still&ui${part === 'later' ? '&night=3&dog=6' : part === 'first' ? '' : part === 'area' ? `&area=${opt('area')}` : part === 'job' ? `&job=${opt('job')}` : `&class=${part}`}&seed=${opt('seed', 1)}&tier=${opt('tier', 'high')}${has('webgl') ? '&webgl' : ''}`);
await page.waitForFunction(() => window.__cm?.ready || window.__cmError, null, { timeout: 240000, polling: 200 });
await page.waitForTimeout(1500);
const played = await page.evaluate(async ([every, part]) => {
  const cm = window.__cm, { g } = cm, C = window.candlemourn.components, T = C.Transform, H = C.Health, seen = [], loading = window.__made.length;
  let n = 0, visited = false;
  const run = async (name, seconds, scripted, each) => { window.__scene = name; seen.push(name); console.log(`scene ${name}`); for (let i = 0; i < seconds * 60; i++) { each?.(i); await cm.tick(scripted, i < 2 || n++ % every === 0); } };
  const go = (p, off = 0) => { T.x[g.player] = T.px[g.player] = p.x + off; T.z[g.player] = T.pz[g.player] = p.z + off; };
  const start = { x: g.dungeon.start.x, z: g.dungeon.start.z }, near = () => ({ x: T.x[g.player], z: T.z[g.player] });
  const press = (code) => { window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); };
  /** Every page of the interface that opens by a key, moved about in with the arrows, over whatever is going on. */
  const pages = async () => { for (const [name, keys] of [['keepsakes', ['KeyI', 'ArrowDown', 'ArrowRight', 'ArrowDown', 'Escape']], ['the big map', ['KeyM', 'KeyM']], ['the pause', ['Escape', 'ArrowDown', 'Escape']]]) for (const k of keys) { press(k); await run(name, 0.3, false); } };
  /** Through a door, a visit to everybody in the Late House, and out again. `cameBy` is what she came through. */
  const house = g.dungeon.home;
  const visit = async (going) => {
    if (!house) return;
    if (going) { g.home.passing = 0.01; await run('going home', 2, false); }
    visited = g.home.inside; g.ps.pennies = 9000;
    for (let n = 1; n <= 4; n++) {
      go(house.stand[n]); g.home.talking = n; await run(`the house, person ${n}`, 0.8, false);
      for (const k of ['ArrowDown', 'Enter', 'ArrowRight', 'Enter', 'Enter', 'Enter']) { press(k); await run(`the page of person ${n}`, 0.2, false); }
      press('Escape'); await run('leaving them', 0.4, false);
    }
    g.home.talking = 0; await pages();
    go(house.mat); g.home.passing = 0.01; await run('going out', 2, false);
    visited = visited && !g.home.inside;
  };
  /** Everything of docs/NIGHTS.md that shows: dishes, every kindness, every trait, a stub burning down, a night without a moon and one in fog. */
  const oddities = async () => {
    const p = near(), E = g.events, led = [];
    cm.offer(g, p.x, p.z, 0, 3, 1); await run('dishes', 1.5, false); g.commands.takeKindness(0); await run('a dish is taken', 2, false);
    for (let k = 0; k < g.run.gifts.length; k++) cm.give(g, k);
    for (let t = 1; t <= 12; t++) { const e = cm.spawnEnemy(g, 1 + (t % 2), p.x + Math.sin(t) * 3, p.z + Math.cos(t) * 3, 0, -1, 'idle', 3); if (e < 0) continue; cm.crown(g, e, t); cm.wake(g, e, 0); led.push(e); }
    await run('the well-remembered and every kindness', 6, true);
    await run('all they do', 4, true, (i) => { const q = near(); if (i % 4 === 0) E.emit(35, g.player, (i / 4) % 4, (i / 4) % g.run.gifts.length, q.x + 1, 0, q.z, 1.5); if (i % 16 === 0) { const t = 1 + (i / 16) % 12, e = led.find((x) => g.world.isAlive(x)) ?? -1, k = E.emit(37, e, -1, t, q.x + 1, 0, q.z + 1, 1.5); E.w[k] = 0.7; } if (i % 100 === 50) E.emit(38, g.player, -1, i > 120 ? 2 : 1); });
    for (const e of led) if (g.world.isAlive(e)) H.hp[e] = Math.min(H.hp[e], 1);
    await run('they are finished', 3, true);
    for (const c of [1, 14]) { g.run.notice = { area: 0, condition: c, pay: 0, slot: 0, pennies: 0 }; await run(`condition ${c}`, 1.5, false); } g.run.notice = null;
  };
  // Whoever keeps a candle has met her before, and does what he only does then (enemies/again.ts).
  for (const k of ['abbey', 'weir', 'field', 'school', 'snow']) g.home.register.counts[`candles.${k}`] = 1;
  if (part === 'job') {
    g.ps.godMode = true; await run('the first look', 1, false);
    for (let i = 0; i < 3; i++) { g.commands.takeKindness(0); await run('a dish', 0.6, false); }
    await run('it begins', 6, false); const j = g.level.job, marks = g.dungeon.job.marks;
    await run('all it has news of', 8, false, (i) => { if (i % 12) return; const n = i / 12, p = marks[n % marks.length], c = [1, 4, ...Array.from({ length: 20 }, (_, k) => 10 + k)][n % 22], e = g.events.emit(62, c === 4 ? g.player : -1, n % 3, c, p.x, 0.5, p.z, 1); g.events.dx[e] = 1; g.events.w[e] = 0.8; });
    for (const l of g.level.arenaLamps) { go(l, 0.9); await run('a fire', 1.6, false); }
    await run('at work', 50, true, (i) => { if (i % 600 === 0) go(marks[(i / 600) % marks.length], 1.5); });
    // The Wake: a ring and its question, and the ninth minute with everybody in it.
    if (g.run.job === 5) { cm.candle.wax = 500; await run('a ring', 1.5, false); cm.chooseAtWake(0); await run('it is chosen', 1, false); j.seconds = 540; await run('everybody', 45, true, (i) => { if (j.asks > 0.6) cm.chooseAtWake(1); if (i % 600 === 0) go(marks[(i / 600) % marks.length], 1.5); }); }
    await pages();
    g.ps.godMode = false; H.invuln[g.player] = 0; await run('going out', 8, false, () => { if (!g.ps.dead) { H.invuln[g.player] = 0; H.hp[g.player] = 0; g.ps.dead = true; } });
    return { loading, seen, draws: Math.round(n / every), facts: { died: j.stage === (g.run.job === 5 ? 2 : 3), visited: true, state: g.level.state, seconds: Math.round(j.seconds), steps: g.tick } };
  }
  if (part === 'area') {
    const E = g.events, dead = g.run.area === 1 ? [21, 22, 23] : g.run.area === 2 ? [25, 26, 27] : g.run.area === 4 ? [35, 36, 37, 38] : [29, 30, 31], school = g.run.area === 3, Fi = C.Fighter, Mo = C.Model;
    const some = () => { const p = near(); for (const id of dead) for (let k = 0; k < 2; k++) { const e = cm.spawnEnemy(g, id, p.x + 2 + k, p.z + 1.5 - k * 2, 0, -1, 'idle', 3); if (e >= 0) cm.wake(g, e, 0); } };
    g.ps.godMode = true; await run('the first room', 1.5, false);
    for (const l of g.dungeon.lamps) { go(l, 1.1); some(); await run('lamp', 4, false); await run('its room', 5, true); }
    for (const l of g.level.lamps) if (!l.lit) { l.lit = true; g.level.lampsLit++; }
    // Whatever the fight did not happen to show: every event the effects of a place answer to, one after another.
    await run('all that shows', 5, false, (i) => {
      const p = near(), n = i / 6; if (i % 6) return;
      const e = E.emit([39, 40, 41, 42, 43, 13, 49, 48, 45, 50][n % 10], g.player, -1, [n % 6, n % 3, n % 2, n % 2, n % 3, 0, (n * 7) % 30, 2, 0, 3][n % 10], p.x + 0.5, n % 10 === 3 ? 1.7 : 0, p.z, 2); E.w[e] = 1; E.dx[e] = 1;
      if (school) { const e = E.emit([52, 53, 54, 55, 56][n % 5], g.player, 1, [n % 2, n % 4, 0, n % 2, n % 3][n % 5], p.x + 0.5, 1.8, p.z, 6); E.w[e] = 1; }
      if (n % 5 === 0) for (const s of school ? [38, 80, 82, 83, 84, 85, 87, 88, 89] : [25, 26, 29, 30, 31, 9, 10, 11, 12, 13, 14, 15]) { const t = E.emit(5, g.player, s, 2, p.x, 1.2, p.z, 3); E.dx[t] = 1; E.w[t] = 0.1; const h = E.emit(4, g.player, 2, s, p.x, 0, p.z, 3); E.dx[h] = 1; }
    });
    const gate = g.dungeon.gates[0]; if (gate) { go(gate, 2.5); await run('the last gate', 3, false); }
    const A = g.dungeon.arenaLamps, mid = g.dungeon.boss ?? { x: A[0].x, z: A[0].z };
    // As for somebody who has been here often, on a heavy night: everything they have (data/more.ts).
    g.home.register.counts[`candles.${['abbey', 'weir', 'field', 'school', 'snow'][g.run.area]}`] = 2; g.run.heavy = 3;
    go(mid, 3); await run('who keeps the candle', 14, false);
    const boss = () => { const q = g.world.query(Fi, Mo); for (let i = 0; i < q.count; i++) if ([6, 24, 28, 32, 39].includes(Mo.id[q.ids[i]])) return q.ids[i]; return -1; }, met = boss() >= 0;
    for (const share of [0.6, 0.3]) { const e = boss(); if (e >= 0) H.hp[e] = H.max[e] * share; await run(`below ${share}`, 16, false); }
    { const e = boss(); if (e >= 0) H.hp[e] = 1; } // Some take their time over it, and some do not come to her.
    for (let i = 0; i < 4 && g.level.state !== 'ended'; i++) { await run('the end of it', 12, true, (i) => { const e = i % 90 ? -1 : boss(); if (e >= 0 && H.hp[e] > 0) go({ x: T.x[e], z: T.z[e] }, 1); }); g.commands.finishCandle(); await run('the ending', 8, false); }
    return { loading, seen, draws: Math.round(n / every), facts: { died: true, visited: true, met, area: g.run.area, lamps: g.level.lampsLit, state: g.level.state, steps: g.tick } };
  }
  // The other four: only what is theirs. Two rounds of every skill among all kinds of the dead, a fall in the middle of it, and up again.
  if (part !== 'first' && part !== 'later') {
    await run('the stair', 1, false);
    const more = () => { const p = near(); for (let id = 1; id <= 5; id++) for (let k = 0; k < 3; k++) { const e = cm.spawnEnemy(g, id, p.x + 1.5 + k, p.z + 1.5, 0, -1, 'idle', 3); if (e >= 0) cm.wake(g, e, 0); } };
    g.ps.godMode = true; more(); await run('every skill', 9, true); more();
    await run('drink', 1, false, (i) => { if (i === 5) { H.hp[g.player] = 10; g.ps.chrism = 3; g.input.pressed = 128; } });
    await run('every skill again', 9, true, (i) => { if (i % 240 === 0) more(); });
    await oddities();
    g.ps.godMode = false; H.invuln[g.player] = 0; more(); g.input.held = g.input.pressed = 0;
    // One more log keeps her in once.
    g.run.gifts.fill(0); g.run.order.length = 0;
    await run('death', 8, false, () => { if (!g.ps.dead) H.hp[g.player] = Math.min(H.hp[g.player], 1); });
    const died = g.ps.dead; g.commands.respawn(); await run('standing up again', 2, false); await pages();
    return { loading, seen, draws: Math.round(n / every), facts: { died, visited: true, cls: g.ps.cls, steps: g.tick } };
  }
  if (part === 'later') {
    await run('the mat', 2, false); const inside = g.home.inside; await visit(false);
    // Farthing goes along on this night: petted, in every scarf, with a penny in his mouth, wet, and knocked down.
    const F = cm.farthing, him = () => g.world.deref(F.ref), pet = async () => { const e = him(), p = near(); T.x[e] = T.px[e] = p.x + 0.3; T.z[e] = T.pz[e] = p.z + 1.1; g.commands.dog(1); await run('Farthing, petted', 4, false); };
    for (const what of [7, 3, 4, 5]) { g.commands.dog(what); await run('Farthing, a scarf', 0.4, false); } await pet();
    const p = near(); for (let id = 1; id <= 5; id++) { const e = cm.spawnEnemy(g, id, p.x + 1.5 + id * 0.5, p.z + 1.5, 0, -1, 'idle', 3); if (e >= 0) cm.wake(g, e, 0); }
    g.ps.godMode = true; await run('every enemy', 4, false); await run('every skill', 9, true); F.wet = 1; await run('Farthing, wet', 6, false); await pet(); g.events.emit(4, him(), 0, 30, T.x[him()], 0, T.z[him()], 2); await run('Farthing, down', 3, false);
    const l = g.dungeon.lamps[0]; go(l, 1.1); await run('lamp', 4, false); await run('its room', 4, true);
    await visit(true);
    return { loading, seen, draws: Math.round(n / every), facts: { inside, visited, night: g.home.night, lamps: g.level.lampsLit, steps: g.tick } };
  }
  await run('the stair', 2, false); await pages();
  for (let id = 1; id <= 5; id++) { const p = near(); for (let k = 0; k < 3; k++) { const e = cm.spawnEnemy(g, id, p.x + 1.5 + k, p.z + 1.5, 0, -1, 'idle', 3); if (e >= 0) cm.wake(g, e, 0); } }
  g.ps.godMode = true;
  await run('every enemy, blows of the dead', 6, false);
  await run('every skill', 9, true);
  await run('drink', 1.5, false, (i) => { if (i === 5) { H.hp[g.player] = 10; g.ps.chrism = 3; g.input.pressed = 128; } });
  await run('loot of every kind', 3, false, (i) => { if (i % 20 === 0) { const p = near(); cm.dropLoot(g, p.x + 1, p.z - 1, 5, (i / 20) % 5); } });
  await run('a new level', 2, false, (i) => { if (i === 2) g.ps.xp = g.ps.xpNext - 1; if (i === 3) { const p = near(), e = cm.spawnEnemy(g, 1, p.x + 1, p.z, 0, -1, 'idle', 1); if (e >= 0) H.hp[e] = 1; } if (i > 3) { g.input.held = 1 | 256; const p = near(); g.input.aimX = p.x + 1; g.input.aimZ = p.z; } });
  for (const r of g.dungeon.chests) { go(r, 0.8); await run('chest', 1, false); }
  for (const l of g.dungeon.lamps) { go(l, 1.1); await run('lamp', 4, false); await run('its room', 4, true); }
  await visit(true); await pages();
  await run('low health', 2, false, () => { H.hp[g.player] = Math.max(1, H.max[g.player] * 0.15); });
  g.ps.godMode = false; H.invuln[g.player] = 0;
  { const p = near(); for (let k = 0; k < 8; k++) { const e = cm.spawnEnemy(g, 5, p.x + 1.5, p.z + k * 0.6 - 2, 0, -1, 'idle', 30); if (e >= 0) cm.wake(g, e, 0); } }
  H.hp[g.player] = 1;
  // She stays where she is: an old walking order would carry her away from them.
  const stay = near(); g.input.held = g.input.pressed = 0;
  await run('death', 8, false, () => { if (!g.ps.dead) go(stay); if (!g.ps.dead) H.hp[g.player] = Math.min(H.hp[g.player], 1); });
  const died = g.ps.dead; g.commands.respawn();
  await run('standing up again', 2, false);
  g.ps.godMode = true;
  for (let i = 0; i < g.level.lamps.length; i++) if (!g.level.lamps[i].lit) { g.level.lamps[i].lit = true; g.level.lampsLit++; }
  const gate = g.dungeon.gates[0]; if (gate) { go(gate, 2.5); await run('the last door', 3, false); }
  const A = g.dungeon.arenaLamps, mid = A.length ? { x: A.reduce((s, l) => s + l.x, 0) / A.length, z: A.reduce((s, l) => s + l.z, 0) / A.length } : start;
  go(mid, 3); await run('the Keeping', 3, false);
  if (g.level.boss === 0 && g.level.bossPhase === 0) cm.spawnOsmer(g, mid.x, mid.z);
  const boss = () => { const q = g.world.query(C.Fighter, C.Model); for (let i = 0; i < q.count; i++) if (C.Model.id[q.ids[i]] === 6) return q.ids[i]; return -1; };
  await run('Osmer', 14, false);
  const met = boss() >= 0;
  for (const share of [0.6, 0.3]) { const e = boss(); if (e >= 0) H.hp[e] = H.max[e] * share; await run(`Osmer below ${share}`, 12, true); }
  { const e = boss(); if (e >= 0) H.hp[e] = 1; }
  await run('his end', 12, true); g.commands.finishCandle(); await run('the ending', 10, false);
  return { loading, seen, draws: Math.round(n / every), facts: { died, met, visited, state: g.level.state, lamps: g.level.lampsLit, level: g.ps.level, steps: g.tick } };
}, [+opt('every', 12), part]).catch((e) => ({ error: String(e) }));
const made = await page.evaluate(() => window.__made);
await page.close();
if (played.error) { console.error(played.error, errors.slice(0, 5)); bad = true; continue; }
const late = made.slice(played.loading), by = (list) => { const m = new Map(); for (const x of list) { const k = `${x.at} | ${x.kind} | ${x.what}`; m.set(k, (m.get(k) ?? 0) + 1); } return [...m]; };
const count = (l, k) => l.filter((x) => x.kind === k).length;
console.log(`${part === 'later' ? 'A later night' : part === 'first' ? 'The first night' : part === 'area' ? `The ${opt('area')}` : part === 'job' ? `The job at the ${opt('job')}` : part}. While loading: ${count(made.slice(0, played.loading), 'pipeline')} pipelines, ${count(made.slice(0, played.loading), 'texture')} textures, ${count(made.slice(0, played.loading), 'buffer')} buffers`);
console.log(`afterwards, over ${played.facts.steps} steps and about ${played.draws} drawn frames: ${count(late, 'pipeline')} pipelines, ${count(late, 'shader')} shaders, ${count(late, 'texture')} textures, ${count(late, 'target')} targets, ${count(late, 'buffer')} buffers`, JSON.stringify(played.facts));
for (const [k, n] of by(late).slice(0, 40)) console.log(`  ${String(n).padStart(4)}  ${k}`);
for (const e of [...new Set(errors)].slice(0, 5)) console.log('error:', e);
const facts = played.facts, wrong = late.some((x) => x.kind !== 'buffer') || errors.length > 0 || !facts.visited || (part === 'later' ? !facts.inside : !facts.died || ((part === 'first' || part === 'area') && (!facts.met || facts.state !== 'ended')));
bad ||= wrong; console.log(wrong ? 'FAILED' : 'nothing is compiled or created after loading');
}
await browser.close(); site.close();
if (!ran) { bad = true; console.log(`There is no part ${opt('part')} here: with --area or --job leave --part out.`); }
console.log(bad ? 'FAILED' : 'PASSED');
process.exit(bad ? 1 : 0);

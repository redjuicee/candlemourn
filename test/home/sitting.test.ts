/** Sitting up (docs/NIGHTS.md, 4): from candle to candle, through the browser's own storage, until the last stub is gone; and what is counted on the way. */
import { goOut } from '../../src/game/askedafter.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Elite, Health, Loot, Model, Transform } from '../../src/game/components.ts';
import { DEEPEST_FINDS, longRoad, NIGHT, YEARS } from '../../src/game/data/home.ts';
import { Condition, CONDITION_WEIGHT, Kind, NOTICES, SITTING } from '../../src/game/data/nights.ts';
import { DEEDS } from '../../src/game/data/deeds.ts';
import { burn } from '../../src/game/damage.ts';
import { spawnEnemy } from '../../src/game/enemies/index.ts';
import { deadHealth, deadPower, deeperFinds, pennyShare } from '../../src/game/foes.ts';
import type { Game } from '../../src/game/game.ts';
import { ClassId, ModelId, Rarity } from '../../src/game/ids.ts';
import { deeper, goingOn, isDone, newSave, nextNight, readSave, SAVE_KEY, SAVE_VERSION, toSave, type Save } from '../../src/game/save.ts';
import { crown, leadersFor } from '../../src/game/systems/elites.ts';
import { dropLoot } from '../../src/game/systems/loot.ts';
import { home } from './util.ts';
import { night, notice, savedNight } from './night.ts';

type Night = ReturnType<typeof night>;
const counts = (g: Game) => g.home.register.counts;
/** Pennies the register has paid so far, for deeds that were done on the way. */
const forDeeds = (g: Game) => DEEDS.reduce((n, d) => n + (typeof d.pay === 'number' && g.home.register.deeds.includes(d.id) ? d.pay : 0), 0);

// ---------------------------------------------------------------------------------- as much of a browser as it takes

const store = new Map<string, string>(); let reloads = 0;
const box = (m: Map<string, string>) => ({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } });
const page = () => ({ addEventListener() {}, hidden: false });
Object.assign(globalThis, { localStorage: box(store), sessionStorage: box(new Map()), window: page(), document: page(), addEventListener() {}, location: { href: 'http://x/', reload() { reloads++; }, replace() { reloads++; } } });
/** The page is opened: whatever is kept, and somebody who writes it down. Every visit is a page of its own. */
let visits = 0;
async function open(seed = 5) {
  const m = (await import(`../../src/engine/keep.ts?sitting${visits++}`)) as typeof import('../../src/engine/keep.ts'), s = m.load(false), r = night(s, seed), k = new m.Keeper(r.g);
  k.enter(); r.g.ps.godMode = true; r.run(0.1);
  return { ...r, k, was: s, close: () => k.now() };
}
const kept = () => readSave(store.get(SAVE_KEY))!;

test('three candles in one sitting, the page closed in the middle of the second: everything is still there', async () => {
  store.clear(); const start = savedNight(3); start.pennies = 100; store.set(SAVE_KEY, JSON.stringify(start));
  const a = await open(); assert.ok(a.g.home.inside, 'an ordinary night begins by the fire');
  a.g.commands.goDown(); assert.equal(reloads, 0, 'not before the candle is out');
  a.g.run.gifts[Kind.bread] = 2; a.g.run.gifts[Kind.dog] = 1; a.g.run.order = [Kind.bread, Kind.dog, Kind.bread]; a.g.ps.level = 6; a.candle();
  assert.equal(a.g.level.state, 'ended'); assert.equal(a.g.home.nightsDone, 3); assert.equal(a.g.home.longest, 0, 'one candle is an evening like any other'); assert.equal(counts(a.g)['sittings'], undefined);
  a.g.commands.goDown(); assert.equal(reloads, 1);

  const b = await open(6), { g } = b; assert.deepEqual([g.home.night, g.run.depth, g.run.stubs, g.ps.level, g.run.gifts[Kind.bread], g.run.gifts[Kind.dog], g.run.notice], [4, 1, 3, 6, 2, 1, null]);
  assert.ok(!g.home.inside && g.level.place === 'stair', 'only the next stair'); assert.equal(g.ps.flame, g.ps.flameMax); assert.equal(g.level.lampsLit, 0); assert.equal(g.home.board.length, 3);
  b.light(0); b.fall(); assert.equal(g.run.stubs, 2); assert.equal(b.saw(Ev.Stub).length, 1); b.k.frame(0); assert.equal(kept().run.stubs, 2, 'written down at once');
  g.commands.respawn(); b.run(0.1); assert.ok(!g.ps.dead); g.ps.godMode = true; g.ps.level = 8; g.ps.xp = 33; b.run(0.1); const board = JSON.stringify(g.home.board), pennies = g.ps.pennies, earned = Math.floor(g.home.trade.earned), led = g.home.tonight.led; b.close();

  const c = await open(6), h = c.g; assert.deepEqual([h.home.night, h.run.depth, h.run.stubs, h.ps.level, h.ps.xp, h.run.gifts[Kind.bread], h.run.gifts[Kind.dog], h.ps.pennies, h.home.trade.earned, h.home.tonight.led], [4, 1, 2, 8, 33, 2, 1, pennies, earned, led]);
  assert.equal(JSON.stringify(h.home.board), board); assert.equal(h.dungeon.seed, 6); assert.ok(!h.home.inside);
  c.light(0); assert.equal(h.ps.pennies, pennies, 'and nobody pays twice'); c.candle(); assert.equal(h.level.state, 'ended'); assert.equal(h.home.longest, 2); assert.equal(counts(h)['sittings'], 1);
  // Closed without a word: the last page again, and she goes on down from there.
  c.close(); const q = await open(6); assert.deepEqual([q.g.level.state, q.g.home.night, q.g.run.depth, q.g.run.stubs, q.g.home.inside], ['ended', 4, 1, 2, true]); q.g.commands.goDown(); reloads--; const d = await open(7); assert.deepEqual([d.g.home.night, d.g.run.depth, d.g.run.stubs, d.g.run.gifts[Kind.bread]], [5, 2, 2, 2]); assert.ok(d.g.ps.level >= 8);
  d.candle(); assert.equal(d.g.level.state, 'ended'); assert.equal(d.g.home.longest, 3); assert.equal(counts(d.g)['sittings'], 1, 'one sitting'); assert.deepEqual(['candles.abbey', 'candles.weir', 'candles.field'].map((k) => counts(d.g)[k]), [1, 1, 1], 'one in each place, in turn'); assert.deepEqual(d.g.home.candles, [2 + 1, 1, 1, 0, 0]); assert.equal(d.g.home.nightsDone, 5);
  // That will do for tonight.
  d.g.commands.nextNight(); const e = await open(8); assert.deepEqual([e.g.home.night, e.g.run.depth, e.g.run.stubs, e.g.ps.level, e.g.run.order.length, e.g.home.longest], [6, 0, 3, 1, 0, 3]); assert.ok(e.g.home.inside);
});

test('closed on the last page after an ordinary candle: the three ways are there again, with her level and every kindness; a lost night just makes room for the next', async () => {
  const done = async (old = false) => {
    store.clear(); store.set(SAVE_KEY, JSON.stringify(savedNight(3))); const a = await open(); a.g.run.gifts[Kind.bread] = 2; a.g.run.order = [Kind.bread, Kind.bread]; a.g.ps.level = 5; a.g.ps.xp = 40; a.candle(); a.close();
    // As an older page wrote it down: how far she had got was only kept in a sitting.
    if (old) { const s = JSON.parse(store.get(SAVE_KEY)!); s.run.level = 1; s.run.xp = 0; store.set(SAVE_KEY, JSON.stringify(s)); }
    // Opened twice, and nothing said either time.
    (await open(5)).close(); return open(5);
  };
  const was = kept, b = await done(); assert.deepEqual([b.g.level.state, b.g.home.night, b.g.home.nightsDone, b.g.run.depth, b.g.ps.level, b.g.run.gifts[Kind.bread], b.g.home.board.length], ['ended', 3, 3, 0, 5, 2, 3]);
  const pennies = b.g.ps.pennies, candles = b.g.home.candles[0]; b.run(5); assert.deepEqual([b.g.level.state, b.g.ps.pennies, b.g.home.candles[0], b.g.ps.dead], ['ended', pennies, candles, false], 'nobody pays twice, and nobody comes up');
  b.g.commands.goDown(); const c = await open(6); assert.deepEqual([c.g.level.state, c.g.home.night, c.g.run.depth, c.g.run.stubs, c.g.ps.level, c.g.run.gifts[Kind.bread]], ['playing', 4, 1, 3, 5, 2]); assert.ok(c.g.ps.xp >= 40);
  const o = await done(true); assert.ok(o.g.ps.level > 1); o.g.commands.goDown(); assert.ok(was().run.level > 1);
  const n = await done(); n.g.commands.nextNight(); const e = await open(7); assert.deepEqual([e.g.level.state, e.g.home.night, e.g.ps.level, e.g.run.order.length], ['playing', 4, 1, 0]);
  const r = await done(); r.g.commands.restart(); const f = await open(5); assert.deepEqual([f.g.level.state, f.g.home.night, f.g.ps.level], ['playing', 3, 1]);
  // The very first candle: no fire to sit by yet, and nobody left standing about.
  store.clear(); const one = await open(); one.candle(); one.close(); const two = await open(); assert.deepEqual([two.g.level.state, two.g.home.night, two.g.home.inside], ['ended', 1, true]); two.g.commands.goDown(); assert.equal(was().run.depth, 1);
});

test('a notice from the board: taken for the next night, paid when its candle is out, and never again', async () => {
  store.clear(); store.set(SAVE_KEY, JSON.stringify(savedNight(3))); const a = await open(); a.candle();
  a.g.home.board = [notice('coffee'), notice('noMoon', 'pennies', -1, 520), notice('fog')]; const before = a.g.ps.pennies; a.g.commands.nextNight(1);
  const b = await open(6); assert.deepEqual(b.g.run.notice, notice('noMoon', 'pennies', -1, 520)); assert.deepEqual([b.g.home.night, b.g.ps.pennies], [4, before]); b.close();
  const c = await open(6); assert.deepEqual(c.g.run.notice, b.g.run.notice, 'still agreed after a reload'); c.candle(); const paid = c.g.ps.pennies - before; assert.ok(paid >= 150 + 520); assert.equal(counts(c.g)['notices'], 1); assert.ok(c.g.home.board.every((n) => n.condition !== Condition.noMoon));
  // The same night again: he pays, whoever wrote the notice does not.
  c.g.commands.restart(); const d = await open(6); assert.equal(d.g.home.night, 4); const had = d.g.ps.pennies - forDeeds(d.g), killed = d.g.home.tonight.pennies; d.candle(); assert.equal(d.g.ps.pennies - forDeeds(d.g) - had - (d.g.home.tonight.pennies - killed), 150); assert.equal(counts(d.g)['notices'], 1);
  // None of them: a plain night, whatever she said at the board.
  d.g.home.picked = 2; d.g.commands.nextNight(-1); const e = await open(7); assert.deepEqual([e.g.home.night, e.g.run.notice], [5, null]); e.candle(); e.g.home.picked = 2; const said = e.g.home.board[2]; e.g.commands.nextNight(); assert.deepEqual(kept().run.notice, said);
});

test('the last stub: it is morning, the candle still burns, and the next night is an ordinary one', async () => {
  store.clear(); const s = deeper(savedNight(5), 0, 7, 10); s.run.depth = 2; s.run.gifts = ['bread']; store.set(SAVE_KEY, JSON.stringify(s));
  const a = await open(), { g } = a; let left = 3;
  for (; left > 0; left--) { assert.equal(g.run.stubs, left); a.fall(); const said = a.saw(Ev.Stub); assert.equal(said.length, 1); assert.equal(g.events.c[said[0]!], left - 1); if (left > 1) { g.commands.respawn(); a.run(0.1); assert.ok(!g.ps.dead); } }
  assert.ok(g.run.over); a.k.frame(0); assert.ok(kept().run.over, 'closing the page now makes it no night again'); assert.equal(g.level.state, 'dead');
  g.commands.respawn(); a.run(3); assert.ok(g.ps.dead); assert.equal(g.level.state, 'ended'); assert.equal(g.home.longest, 2); assert.equal(g.home.nightsDone, 4, 'nothing was finished'); assert.equal(counts(g)['deaths'], 3); assert.equal(counts(g)['candles.abbey'], undefined);
  const was = reloads; g.commands.goDown(); assert.equal(reloads, was, 'no way down any more');
  a.close(); const b = await open(9); assert.deepEqual([b.g.home.night, b.g.run.depth, b.g.run.stubs, b.g.run.over, b.g.run.order.length, b.g.ps.level, b.g.home.longest], [6, 0, 3, false, 0, 1, 2]);
  // "Start the night again" does the same.
  g.commands.restart(); assert.equal(reloads, was + 1); assert.deepEqual([kept().night, kept().run.depth, kept().run.over], [6, 0, false]);
});

test('going out at every point of a deeper night costs a stub, and only until he has come to his end', () => {
  const s = deeper(savedNight(4), 0, 6, 0), at = (go: (r: Night) => void) => { const r = night(s); r.g.ps.godMode = true; go(r); r.saw(-1); r.fall(); return r; };
  const up = (r: Night) => { r.g.commands.respawn(); r.run(0.1); assert.ok(!r.g.ps.dead); return [Transform.x[r.p]!, Transform.z[r.p]!] as const; };
  const near = (q: readonly [number, number], to: { x: number; z: number }, by: number) => Math.hypot(q[0] - to.x, q[1] - to.z) < by;
  const stair = at(() => {}); assert.equal(stair.g.run.stubs, 2); assert.ok(near(up(stair), stair.d.start, 1.5));
  for (let lamps = 1; lamps <= 3; lamps++) { const r = at((q) => { for (let i = 0; i < lamps; i++) q.light(i); }); assert.equal(r.g.run.stubs, 2); assert.ok(near(up(r), r.d.lamps[lamps - 1]!, 3)); assert.equal(r.g.level.lampsLit, lamps); }
  const boss = at((q) => { for (let i = 0; i < 3; i++) q.light(i); q.go(q.d.boss.x, q.d.boss.z + 3); q.run(3); assert.equal(q.g.level.place, 'keeping'); }); assert.equal(boss.g.run.stubs, 2); up(boss); assert.equal(boss.g.level.state, 'playing');
  boss.g.ps.godMode = true; boss.candle(); assert.equal(boss.g.level.state, 'ended'); assert.equal(boss.g.run.stubs, 2);
  const after = night(s); after.g.ps.godMode = true; after.candle(); after.fall(); after.run(3); assert.equal(after.g.run.stubs, 3); assert.equal(after.g.run.over, false);
  // An ordinary night has no stubs to burn.
  const plain = night(savedNight(4)); plain.leave(); plain.fall(); plain.run(3); assert.equal(plain.g.run.stubs, 3); assert.equal(plain.saw(Ev.Stub).length, 0); up(plain);
});

test('both in the same breath, on the last stub: the candle is put out after all; but once it is morning, it is', () => {
  const s = deeper(savedNight(4), 0, 6, 0); s.run.stubs = 1; s.nightsDone = 4;
  for (const late of [false, true]) {
    const r = night(s), { g, d } = r; g.ps.godMode = true; r.go(d.boss.x, d.boss.z + 3); r.run(3); const b = g.world.deref(g.level.boss); assert.ok(b >= 0);
    // As far as his last hour.
    for (let i = 0; i < 80 && g.level.bossPhase < 3; i++) { Health.invuln[b] = 0; r.finish(b); r.run(0.5); } assert.equal(g.level.state, 'playing');
    r.fall(); assert.ok(g.run.over); if (late) r.run(3); assert.equal(g.level.state, late ? 'ended' : 'dead');
    // He was burning already.
    burn(g, b, r.p, 1e6, 2); if (!late) { Health.invuln[b] = 0; r.finish(b); } r.run(5);
    if (late) { assert.equal(g.level.state, 'ended'); assert.ok(g.run.over && g.ps.dead); assert.equal(g.home.nightsDone, 4); assert.equal(counts(g)['candles.abbey'], undefined); continue; }
    assert.equal(g.level.state, 'naming'); assert.ok(!g.run.over && !g.ps.dead); assert.equal(g.run.stubs, 1); g.commands.finishCandle(); r.run(0.1); assert.equal(g.level.state, 'ended'); assert.equal(g.home.longest, 2); assert.equal(g.home.nightsDone, 5);
  }
});

test('deeper: heavier without end, better things, more pennies', () => {
  const at = (n: number, depth: number) => { const { g } = home(3); g.home.night = n; g.run.depth = depth; return { hp: deadHealth(g, ModelId.TallowedA), power: deadPower(g), pennies: pennyShare(g), finds: deeperFinds(g) }; };
  let was = at(3, 0); for (let d = 1; d < 40; d++) { const now = at(3 + d, d); assert.ok(now.hp > was.hp && now.power > was.power && now.pennies > was.pennies, `${d}`); was = now; }
  assert.equal(was.finds, DEEPEST_FINDS); assert.equal(at(40, 0).hp, at(NIGHT.last, 0).hp * (1 + NIGHT.long.hp * longRoad(40)), 'an ordinary night grows only as her years do'); assert.equal(at(400, 0).hp, at(NIGHT.long.until, 0).hp);
  assert.ok(Math.abs(was.pennies - (1 + SITTING.pennies * 39)) < 1e-9);
  const { g, step } = home(3); g.home.night = 5; g.run.depth = 2; g.events.emit(Ev.BossDead, -1); step(); assert.equal(g.ps.pennies, 225); assert.equal(g.home.trade.earned, YEARS.candle + 2 * YEARS.deeper);
  const level = (depth: number) => { const h = home(3).g; h.home.night = 5; h.run.depth = depth; const e = dropLoot(h, 5, 5, 3, Rarity.Kept); return h.ps.floorItems[Loot.item[e]!]!.level; }; assert.equal(level(2) - level(0), 2 * SITTING.items);
});

test('the same candle again in a sitting is no second sitting', () => {
  const { g, step } = home(3); g.home.night = 5; g.home.nightsDone = 4; g.run.depth = 1; g.events.emit(Ev.BossDead, -1); step(); assert.equal(counts(g)['sittings'], 1); g.events.emit(Ev.BossDead, -1); step(); assert.equal(counts(g)['sittings'], 1); assert.equal(g.home.longest, 2);
});

// ------------------------------------------------------------------------------------- years and the register

test('years in the trade: one, six, ten, twenty-five, a hundred, so many for each candle a notice is heavy; and half as much again when that is what it pays', () => {
  for (const [more, pay] of [[1, 'pennies'], [NOTICES.years, 'years']] as const) {
    const s = savedNight(4, notice('again', pay)), r = night(s), { g } = r; g.ps.godMode = true; r.leave(); r.run(0.1);
    const one = (model: number, trait = 0) => { const e = spawnEnemy(g, model, r.d.start.x, r.d.start.z, 0, -1, 'idle', 1); if (trait) crown(g, e, trait, 0, -1, 20); const had = g.home.trade.earned; r.finish(e); r.run(0.05); return (g.home.trade.earned - had) / more; };
    assert.equal(one(ModelId.TallowedA), 1); assert.equal(one(ModelId.Tollman), 6); assert.equal(one(ModelId.Wickhound, 9), 11, 'somebody, and somebody remembered');
    assert.deepEqual(['kill.tallowed_a', 'kill.tollman', 'kill.wickhound', 'remembered'].map((k) => counts(g)[k]), [1, 1, 1, 1]);
    const had = g.home.trade.earned, killed = () => Object.entries(counts(g)).filter(([k]) => k.startsWith('kill.') && k !== 'kill.osmer').reduce((n, [k, v]) => n + v * (k === 'kill.tollman' ? 6 : 1), 0), before = killed(), led = counts(g)['remembered']!;
    r.light(0); assert.equal((g.home.trade.earned - had) / more, YEARS.lamp + killed() - before + 10 * (counts(g)['remembered']! - led)); assert.equal(counts(g)['lamps'], 1);
    const h = home(3); h.g.home.night = 4; h.g.home.nightsDone = 3; h.g.run.notice = s.run.notice; h.step(); h.g.events.emit(Ev.BossDead, -1); h.step(); assert.equal(h.g.home.trade.earned / more, 100 + CONDITION_WEIGHT[Condition.again]! * YEARS.notice); assert.equal(counts(h.g)['notices'], 1); assert.equal(counts(h.g)['candles.abbey'], 1);
  }
});

test('the register: kindnesses, going out, what is found, pennies; kept with the house, whoever is out', () => {
  const r = night(savedNight(3)), { g } = r; r.leave(); g.events.emit(Ev.Kindness, r.p, 1, Kind.soup); g.events.emit(Ev.Kindness, r.p, 2, Kind.soup); g.events.emit(Ev.ChestOpen, r.p, -1, 0, 5, 0, 5); r.fall(); r.run(0.1); dropLoot(g, r.d.start.x, r.d.start.z, 3, Rarity.Cherished);
  assert.deepEqual(['kindness.soup', 'deaths', 'pennies', 'found.cherished'].map((k) => counts(g)[k]), [2, 1, 25, 1]);
  const s = r.kept(); assert.deepEqual(s.register.counts, counts(g)); assert.deepEqual(nextNight(s).register, { ...s.register, counts: goOut(s.register.counts, 0, s.cls) }); assert.equal(nextNight(s).trade.earned, s.trade.earned);
  // Reopened in the middle of the night: what was counted is not counted again.
  const again = night(s); again.g.ps.godMode = true; again.leave(); again.light(0); const once = { ...counts(again.g) }, half = night(again.kept()); half.g.ps.godMode = true; half.leave(); half.light(0); assert.equal(counts(half.g)['lamps'], 1); assert.equal(counts(half.g)['remembered'], once['remembered']); assert.equal(counts(half.g)['pennies'], once['pennies']); assert.equal(Math.floor(half.g.home.trade.earned), Math.floor(again.g.home.trade.earned));
});

// ------------------------------------------------------------------------------------------- the well-remembered, all night

test('both halves of a twin in one blow: read out once, paid once', () => {
  const r = night(savedNight(4)), { g } = r; g.ps.godMode = true; r.leave(); r.run(0.1); const e = spawnEnemy(g, ModelId.TallowedA, r.d.start.x, r.d.start.z, 0, -1, 'idle', 1); crown(g, e, 7, 0, 44, 21); g.world.query(Elite);
  const own = () => r.foes().filter((q) => g.world.has(q, Elite) && Elite.name[q] === 44); r.run(0.5); Health.hp[e] = Health.max[e]! * 0.4; r.run(1); assert.equal(own().length, 2); for (const q of own()) r.finish(q); r.run(0.2);
  assert.equal(own().length, 0); assert.equal(g.level.finished.filter((n) => n === 44).length, 1); assert.equal(counts(g)['remembered'], 1);
});

test('a sitting has its well-remembered too, more and more of them, and the same after a reload', () => {
  const s = deeper(savedNight(5), 0, 7, 0), a = night(s, 6), b = night(a.kept(), 6); assert.equal(leadersFor(b.g).length, 5); a.g.home.night = 30; assert.equal(leadersFor(a.g).length, 8);
});

// --------------------------------------------------------------------------------------------------- old saves

test('saves from before any of this: read whole, played on, with a board from the first step', () => {
  const now = savedNight(4), old = (v: number, without: readonly string[]) => { const o = { ...now, v } as Record<string, unknown>; for (const k of without) delete o[k]; const t = { ...now.tonight } as Record<string, unknown>; delete t['led']; delete t['extra']; o['tonight'] = t; return readSave(JSON.stringify(o))!; };
  const late = ['run', 'board', 'picked', 'longest', 'trade', 'candles', 'register'];
  for (const s of [old(1, [...late, 'cls', 'others', 'repeat']), old(2, late)]) {
    assert.equal(s.v, SAVE_VERSION); assert.equal(s.cls, ClassId.Mourner); assert.equal(isDone(s), false); assert.deepEqual([s.night, s.nightsDone, s.candles[0], s.picked, s.longest, s.tonight.led, s.tonight.extra, s.run.over], [4, 3, 3, -1, 0, 0, 0, false]);
    const r = night(s); r.run(0.2); assert.equal(r.g.home.board.length, 3); assert.equal(r.g.run.notice, null); assert.ok(r.g.home.inside); assert.equal(leadersFor(r.g).length, 4); assert.equal(r.g.home.trade.earned, 0);
  }
  // One that had finished its night, and one from the first days of version 3, before `over` and `picked`.
  const done = old(2, late); done.nightsDone = 4; assert.deepEqual([goingOn(done).night, goingOn(done).run.notice], [5, null]);
  const v3 = JSON.parse(JSON.stringify(deeper(now, 0, 8, 5))) as Save; delete (v3.run as Partial<Save['run']>).over; delete (v3 as Partial<Save>).picked; const s = readSave(JSON.stringify(v3))!; assert.deepEqual([s.run.over, s.picked, s.run.depth, s.run.level], [false, -1, 1, 8]);
  assert.equal(goingOn(newSave(0)).night, 1); assert.ok(Condition.dogs === 0 && Model.id.length > 0); assert.equal(toSave(night(s).g).run.level, 8);
});

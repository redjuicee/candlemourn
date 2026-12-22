/** The dishes round the lamps: which, how many, where, and how one is taken; and that what was given outlasts death, a reload, a change of coat and a stair. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Health, Transform } from '../../src/game/components.ts';
import { changedSave } from '../../src/game/coats.ts';
import { Condition, KINDNESS as K, KINDNESS_COUNT, KINDNESS_MOST, Kind, kindFor, PAY_IDS } from '../../src/game/data/nights.ts';
import { KIND_NEEDS } from '../../src/game/data/deeds.ts';
import { spawnEnemy, wake } from '../../src/game/enemies/index.ts';
import { damage } from '../../src/game/damage.ts';
import { Button, STEP, type Game, type Notice } from '../../src/game/game.ts';
import { ClassId, ModelId } from '../../src/game/ids.ts';
import { Simulation } from '../../src/game/run.ts';
import { deeper, nextNight, readSave, toSave, type Save } from '../../src/game/save.ts';
import { newGame } from '../../src/game/state.ts';
import { systems } from '../../src/game/systems.ts';
import { clearOffers, give, has, offer } from '../../src/game/systems/kindness.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { arena, post, press, release, tap } from './arena.ts';

const TWO = PAY_IDS.indexOf('twoAtLamps');
const notice = (condition: number, pay = 0): Notice => ({ area: 0, condition, pay, slot: 0, pennies: 0 });
let last: Game | null = null;
/** The real game, from a save or from the start. */
function real(save: Save | null = null, seed = 3) {
  last?.world.reset();
  const d = generate(save?.seed || seed), g = newGame(d, createLocalNav(d), d.seed, save), s = new Simulation(g, systems);
  last = g; s.init(); s.step(STEP);
  const run = (sec: number) => { for (let i = 0; i < Math.round(sec / STEP); i++) { Health.hp[g.player] = Math.max(Health.hp[g.player]!, g.ps.dead ? 0 : 60); s.step(STEP); } };
  const go = (x: number, z: number) => { g.home.inside = false; Transform.x[g.player] = Transform.px[g.player] = x; Transform.z[g.player] = Transform.pz[g.player] = z; };
  /** Stands by a vigil lamp until it burns. */
  const light = (i: number) => { const l = g.level.lamps[i]!, spot = new Float32Array(2); g.nav.nearestFree(l.x + 1.2, l.z, 0.45, spot); go(spot[0]!, spot[1]!); for (let k = 0; k < 400 && !g.level.lamps[i]!.lit; k++) { go(spot[0]!, spot[1]!); run(STEP); } assert.ok(g.level.lamps[i]!.lit, `lamp ${i}`); run(STEP * 2); };
  return { g, s, run, go, light };
}
const through = (s: Save) => readSave(JSON.stringify(s))!;
const kinds = (g: Game) => g.run.offers.map((o) => o.kind);
const at = (g: Game, x: number, z: number) => { Transform.x[g.player] = x; Transform.z[g.player] = z; };

test('three different ones, none at its most, one of the class\'s own at most, and from the second lamp on always one while there are any', () => {
  let early = 0;
  for (let cls = 0; cls < 5; cls++) for (let i = 0; i < 80; i++) {
    const { g } = arena(5, 100 + i, [], cls), full = i % 7, mine = 36 + cls * 6;
    g.level.lampsLit = 1 + (i % 3);
    for (let k = 0; k < 36; k++) if (k % 7 === full) while (give(g, k));
    if (i % 5 === 0) for (let k = mine; k < mine + 6; k++) give(g, k);
    offer(g, 20, 20, 1, 3, 1);
    const all = kinds(g), own = all.filter((k) => kindFor(k) >= 0);
    assert.equal(all.length, 3); assert.equal(new Set(all).size, 3);
    assert.ok(all.every((k) => has(g, k) < KINDNESS_MOST[k]!)); assert.ok(own.every((k) => kindFor(k) === cls)); assert.ok(own.length <= 1);
    if (i % 5 === 0) assert.equal(own.length, 0); else if (g.level.lampsLit >= 2) assert.equal(own.length, 1); else early += own.length;
    assert.ok(all.every((k) => !(cls === ClassId.Ringer && k === Kind.armsLength)));
  }
  assert.ok(early > 20 && early < 90, `${early}`);
});
test('they stand on free floor, apart from each other, near the lamp; and in the real rooms too', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const { g } = real(null, seed);
    g.dungeon.lamps.forEach((l, i) => {
      offer(g, l.x, l.z, i, 3, 1);
      const o = g.run.offers; assert.equal(o.length, 3);
      for (const q of o) { assert.ok(g.nav.free(q.x, q.z, 0.4), `seed ${seed}, lamp ${i}`); assert.ok(Math.hypot(q.x - l.x, q.z - l.z) < K.dishes.ring * 1.8); for (const p of o) if (p !== q) assert.ok(Math.hypot(q.x - p.x, q.z - p.z) > 1.4); }
      clearOffers(g); assert.equal(g.run.offers.length, 0);
    });
  }
});
test('nothing is offered that could not matter any more', () => {
  const { g } = arena(5, 7, [], 0); g.level.lampsLit = 3; g.level.lamps.length = 3;
  for (let i = 0; i < 200; i++) { offer(g, 20, 20, 1, 3, 1); assert.ok(!kinds(g).includes(Kind.twoCups)); }
  g.home.register.deeds.push(...KIND_NEEDS.filter((d) => d)); g.level.lampsLit = 1; let seen = 0; for (let i = 0; i < 200; i++) { offer(g, 20, 20, 1, 3, 1); if (kinds(g).includes(Kind.twoCups)) seen++; } assert.ok(seen > 3);
  // When nearly everything is taken there are fewer, and at last none.
  for (let k = 0; k < KINDNESS_COUNT; k++) if (k !== Kind.bread) while (give(g, k));
  offer(g, 20, 20, 1, 3, 1); assert.deepEqual(kinds(g), [Kind.bread]); while (give(g, Kind.bread)); offer(g, 20, 20, 1, 3, 1); assert.deepEqual(kinds(g), []);
});

test('taken by asking, and the others go out', () => {
  const { g, run } = arena(5, 7, [], 0), news = g.events.reader(); offer(g, 20, 14, 0, 3, 1); const k = kinds(g)[1]!, dish = { ...g.run.offers[1]! };
  g.commands.takeKindness(1); run(STEP); assert.equal(has(g, k), 1); assert.deepEqual(g.run.offers, []); assert.equal(g.run.takes, 0); assert.equal(g.run.offered, 1);
  let found = false; while (news.next()) if (g.events.type[news.i] === Ev.Kindness) { found = true; assert.equal(g.events.c[news.i], k); assert.ok(Math.abs(g.events.x[news.i]! - dish.x) < 0.01); } assert.ok(found);
  g.commands.takeKindness(0); g.commands.takeKindness(-1); g.commands.takeKindness(99); run(0.1); assert.equal(g.run.order.length, 1);
});
test('taken by a click on the dish: she walks there, also with somebody awake beside it', () => {
  const { g, run } = arena(5, 7, [], 0); offer(g, 20, 14, 0, 3, 1); const o = { ...g.run.offers[2]! }; post(g, o.x + 2.5, o.z);
  tap(g, Button.Move, o.x + 0.2, o.z); run(3); assert.equal(has(g, o.kind), 1);
  // With the button held down she gets there as well.
  offer(g, 20, 26, 1, 3, 1); const q = { ...g.run.offers[0]! }; press(g, Button.Move, q.x, q.z); run(6); release(g, Button.Move); assert.equal(g.run.order.length, 2); assert.equal(g.run.order[1], q.kind);
});
test('taken by standing by it, but not while anybody is awake about, not in passing, and not when it was put down at her feet', () => {
  const { g, run } = arena(5, 7, [], 0); offer(g, 20, 14, 0, 3, 1); const o = { ...g.run.offers[0]! };
  at(g, o.x, o.z); run(K.dishes.hold * 0.6); at(g, 30, 30); run(1); assert.equal(g.run.order.length, 0, 'in passing');
  const e = post(g, o.x + 3, o.z); at(g, o.x, o.z); run(3); assert.equal(g.run.order.length, 0, 'somebody is about'); damage(g, e, -1, 1e9, 0, 0, 0, 0);
  run(K.dishes.hold + 0.2); assert.deepEqual(g.run.order, [o.kind]);
  offer(g, 20, 14, 1, 3, 1); const p = { ...g.run.offers[0]! }; clearOffers(g); at(g, p.x, p.z); run(0.1); offer(g, p.x, p.z + K.dishes.ring, 1, 3, 1);
  const mine = g.run.offers.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.7); if (mine) { run(3); assert.equal(g.run.order.length, 1, 'at her feet'); }
});
test('Two Cups and a notice let her take more, and the rest go out then', () => {
  const { g, light, run } = real(null, 5); g.run.gifts.fill(0); light(0); assert.equal(g.run.takes, 1); g.commands.takeKindness(0); run(STEP);
  give(g, Kind.twoCups); light(1); assert.equal(g.run.offers.length, 3); assert.equal(g.run.takes, 3);
  g.commands.takeKindness(0); run(STEP); assert.equal(g.run.offers.length, 2); assert.equal(g.run.takes, 2); g.commands.takeKindness(0); run(STEP); g.commands.takeKindness(0); run(STEP); assert.equal(g.run.offers.length, 0);
  const b = real(null, 5); b.g.run.notice = notice(0, TWO); b.light(0); assert.equal(b.g.run.takes, 2); assert.ok(!kinds(b.g).includes(Kind.twoCups));
});
test('with the condition nobody there is nothing, at no lamp and not at the stair', () => {
  const a = real(), b = real(through(nextNight(toSave(a.g), notice(Condition.nobody)))); assert.equal(b.g.run.notice?.condition, Condition.nobody); assert.equal(b.g.run.offers.length, 0);
  b.light(0); assert.equal(b.g.run.offers.length, 0);
});
test('the first night has none at the stair; from the second on there are three, once', () => {
  const a = real(); assert.equal(a.g.run.offers.length, 0);
  const b = real(through(nextNight(toSave(a.g)))); assert.equal(b.g.run.offers.length, 3); assert.ok(b.g.run.offers.every((o) => o.by === -1)); assert.equal(b.g.run.takes, 1);
  // Opened anew before she has chosen: the same three. After: none.
  const was = kinds(b.g), c = real(through(toSave(b.g))); assert.deepEqual(kinds(c.g), was);
  c.go(c.g.run.offers[0]!.x + 6, c.g.run.offers[0]!.z); c.g.commands.takeKindness(0); c.run(0.1); assert.equal(c.g.run.order.length, 1); assert.equal(c.g.run.offered & 8, 8);
  const d = real(through(toSave(c.g))); assert.equal(d.g.run.offers.length, 0); assert.deepEqual(d.g.run.order, c.g.run.order);
});
test('after a reload the same night, a lamp that has given gives no more; one that has not does', () => {
  const a = real(null, 4); a.light(0); a.g.commands.takeKindness(0); a.run(STEP); a.light(1); assert.equal(a.g.run.offers.length, 3);
  const b = real(through(toSave(a.g))); assert.equal(b.g.run.order.length, 1); assert.equal(b.g.run.gifts[b.g.run.order[0]!], 1); b.light(0); assert.equal(b.g.run.offers.length, 0); b.light(1); assert.equal(b.g.run.offers.length, 3);
});
test('what was given is there after a reload, with all it does, and what was used up is not', () => {
  const a = real(null, 4), { g } = a; for (const k of [Kind.bread, Kind.bread, Kind.oil, Kind.headstart, Kind.flask, Kind.stairs, Kind.oneMoreLog, Kind.bothSides]) assert.ok(give(g, k)); a.run(0.1);
  const b = real(through(toSave(g))).g; assert.deepEqual(b.run.order, g.run.order); assert.deepEqual([...b.run.gifts], [...g.run.gifts]); assert.equal(b.run.finds, 3); assert.equal(b.run.treasures, 1);
  assert.equal(b.ps.flameMax, 100 + K.oil.flame); assert.equal(b.ps.stepChargesMax, 3); assert.equal(b.ps.stepCharges, 3); assert.equal(b.ps.chrismMax, 5); assert.equal(b.ps.chrism, 5); assert.equal(Health.hp[b.player], Health.max[b.player]);
  Health.invuln[b.player] = 0; b.home.inside = false; b.home.passing = 0; damage(b, b.player, -1, 1e5, 0, 0, 0, 0); assert.equal(b.ps.dead, false);
  const c = real(through(toSave(b))).g; assert.equal(has(c, Kind.oneMoreLog), 0); assert.equal(has(c, Kind.bread), 2);
});
test('after death, everything given is still there', () => {
  const a = real(null, 4), { g } = a; for (const k of [Kind.bread, Kind.headstart, Kind.smallLights, Kind.dog]) give(g, k); a.light(0); const dishes = g.run.offers.length;
  Health.invuln[g.player] = 0; const max = Health.max[g.player]!; damage(g, g.player, -1, 1e6, 0, 0, 0, 0); assert.ok(g.ps.dead); for (let i = 0; i < 120; i++) a.s.step(STEP); g.commands.respawn(); for (let i = 0; i < 240 && g.ps.dead; i++) a.s.step(STEP);
  assert.equal(g.ps.dead, false); assert.equal(g.run.order.length, 4); assert.equal(Health.max[g.player], max); assert.equal(g.run.offers.length, dishes, 'and so are the dishes'); assert.equal(g.ps.stepChargesMax, 3);
});
test('each has their own: another coat has none of hers, and she has them again', () => {
  const a = real(null, 4); a.light(0); clearOffers(a.g); give(a.g, Kind.bread); give(a.g, Kind.bothSides); a.run(0.1);
  const other = real(through(changedSave(a.g, ClassId.Sexton))); assert.equal(other.g.ps.cls, ClassId.Sexton); assert.deepEqual(other.g.run.order, []); give(other.g, Kind.widerSpade);
  const back = real(through(changedSave(other.g, ClassId.Mourner))); assert.deepEqual(back.g.run.order, [Kind.bread, Kind.bothSides]);
});
test('a new night begins with none; further down in the same sitting they are kept, and the stair and the lamps give again', () => {
  const a = real(null, 4); give(a.g, Kind.bread); a.g.run.offered = 15; const s = toSave(a.g);
  assert.deepEqual(real(through(nextNight(s))).g.run.order, []);
  const d = real(through(deeper(s, 0, 6, 0))).g; assert.deepEqual(d.run.order, [Kind.bread]); assert.equal(d.run.offers.length, 3); assert.equal(d.run.offers.filter((o) => kindFor(o.kind) >= 0).length, 1);
});
test('with dishes out and everything given, a step makes nothing that has to be cleared away', () => {
  const { g, s } = arena(5, 7, [], 0); for (let k = 0; k < KINDNESS_COUNT; k++) if (k !== Kind.oneMoreLog) give(g, k); offer(g, 20, 14, 0, 3, 1);
  const crowd = Array.from({ length: 20 }, (_, i) => post(g, 14 + (i % 10) * 1.2, i < 10 ? 18.5 : 22, 1e9)), steps = 6000;
  const go = (n: number) => { for (let i = 0; i < n; i++) { g.ps.flame = g.ps.flameMax; Health.hp[g.player] = Health.max[g.player]!; if (i % 40 === 0) { g.ps.cooldown.fill(0); damage(g, g.player, crowd[i % 20]!, 5, 0, 0, 0, 0); g.input.pressed = [Button.Second, Button.Q, Button.W, Button.Step][(i / 40) % 4]!; } s.step(STEP); } };
  go(3000); let least = Infinity;
  // The least of a few stretches: whatever the engine clears away in between only ever makes one of them look too small, and those are left out.
  for (let k = 0; k < 6; k++) { const was = process.memoryUsage().heapUsed; go(steps / 6); const more = process.memoryUsage().heapUsed - was; if (more > 0) least = Math.min(least, more / (steps / 6)); }
  assert.ok(least < 4096, `${least.toFixed(0)} bytes a step`);
});
test('somebody awake near does not keep a click from working in a real room', () => {
  const a = real(null, 6); a.light(0); const o = { ...a.g.run.offers[0]! }, e = spawnEnemy(a.g, ModelId.TallowedA, o.x + 1.5, o.z, 0, 0, 'idle', 1); wake(a.g, e);
  a.g.commands.takeKindness(0); a.run(STEP * 2); assert.equal(a.g.run.order.length, 1);
});

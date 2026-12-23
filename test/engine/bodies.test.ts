import test from 'node:test';
import assert from 'node:assert/strict';
import { Bodies, CHAR, Fate, LEAN, NUDGE, THROW, TICKS_BURN, nudgeOf } from '../../src/engine/bodies.ts';
import { MANNER_LASTS, MANNER_OF, Manner } from '../../src/engine/manners.ts';
import { Ev, HitFlag } from '../../src/core/events.ts';
import { Corpse, Health, Motion, Transform } from '../../src/game/components.ts';
import { damage, spawnFighter } from '../../src/game/damage.ts';
import { STEP } from '../../src/game/game.ts';
import { AREA_COUNT, CLASS_COUNT, ClassId, ModelId, Side } from '../../src/game/ids.ts';
import { flatSim } from '../harness.ts';

function room(cls: number = ClassId.Mourner) {
  const sim = flatSim([]); sim.init(); const g = sim.g;
  g.ps.cls = cls as ClassId; g.player = spawnFighter(g, ModelId.Mourner, Side.Mourner, 20, 20, 0, 100, 0.4, 1.2);
  const b = new Bodies(); b.lies[ModelId.TallowedA] = Math.PI; b.frame(g, STEP);
  const foe = (mass = 1) => spawnFighter(g, ModelId.TallowedA, Side.Dead, 20, 22, Math.PI, 10, 0.4, mass);
  return { g, b, foe };
}

test('there is a manner for every place and a word on fire for every class', () => {
  assert.equal(MANNER_OF.length, AREA_COUNT); assert.equal(MANNER_LASTS.length, Object.keys(Manner).length); assert.equal(TICKS_BURN.length, CLASS_COUNT);
  for (const m of MANNER_OF) assert.ok(MANNER_LASTS[m]! > 1.5);
});

test('a heavy last blow throws them, and they fall the way it went', () => {
  const { g, b, foe } = room(), e = foe();
  damage(g, e, g.player, 50, HitFlag.Heavy, 1, 0, 8.5); b.frame(g, STEP);
  assert.equal(b.fate[e], Fate.Cut); assert.ok(b.high[e]! > 0.2 && b.high[e]! <= THROW.most);
  const air = b.aloft(e); assert.ok(air > 0.2 && air <= THROW.longest);
  assert.ok(b.pose(e, air / 2)); assert.ok(Math.abs(b.out[0]! - b.high[e]!) < 1e-5); assert.ok(b.out[1]! > 0.3); assert.ok(Math.abs(b.out[2]!) < 1e-6);
  // Back on the floor, upright no more by us, turned towards where the blow sent them: a quarter turn from its back.
  b.pose(e, 2); assert.equal(b.out[0], 0); assert.equal(b.out[1], 0); assert.ok(Math.abs(b.out[3]! - Math.PI / 2) < 0.35, `${b.out[3]}`);
  assert.ok(b.flies(e, 5) > 1);
});

test('a big one stays on its feet until it folds', () => {
  const { g, b, foe } = room(), e = foe(9);
  damage(g, e, g.player, 50, HitFlag.Heavy, 0, 1, 8.5); b.frame(g, STEP);
  assert.equal(b.aloft(e), 0);
});

test('fire makes them black and eats holes, a bee does not', () => {
  for (const cls of [ClassId.Mourner, ClassId.Teller]) {
    const { g, b, foe } = room(cls), e = foe();
    damage(g, e, g.player, 50, HitFlag.Burn, 0, 0, 0); b.frame(g, STEP);
    assert.equal(b.fate[e], cls === ClassId.Teller ? Fate.Cut : Fate.Burnt);
    const changed = b.pose(e, 3);
    if (cls === ClassId.Mourner) { assert.ok(changed); assert.equal(b.out[4], 1); assert.ok(Math.abs(b.out[5]! - CHAR.share) < 1e-6); assert.equal(b.out[0], 0); }
    else assert.equal(changed, false);
  }
});

test('the bells shake them, and it is over soon', () => {
  const { g, b, foe } = room(ClassId.Ringer), e = foe();
  damage(g, e, g.player, 50, 0, 0, 1, 1); b.frame(g, STEP);
  assert.equal(b.fate[e], Fate.Rung);
  let most = 0; for (let t = 0; t < 0.5; t += 0.005) { b.pose(e, t); most = Math.max(most, Math.abs(b.out[1]!)); }
  assert.ok(most > 0.04 && most < 0.2);
});

test('the same body used again for somebody else remembers nothing', () => {
  const { g, b, foe } = room(), e = foe();
  damage(g, e, g.player, 50, HitFlag.Heavy, 1, 0, 8.5); b.frame(g, STEP); g.world.kill(e); g.world.flush();
  const n = foe(); damage(g, n, g.player, 50, 0, 0, 0, 0); b.frame(g, STEP);
  if (n === e) assert.equal(b.aloft(n), 0);
  assert.ok(g.world.has(n, Corpse));
});

test('she leans into a start, back out of a stop, gives when struck, and comes to rest', () => {
  const { g, b } = room(), p = g.player;
  const run = (v: number, n: number) => { let far = 0; for (let i = 0; i < n; i++) { Transform.px[p] = Transform.x[p]!; Transform.x[p] = Transform.x[p]! + v * STEP; b.frame(g, STEP); if (Math.abs(b.leanX()) > Math.abs(far)) far = b.leanX(); } return far; };
  const start = run(5.4, 40); assert.ok(start > 0.06 && start < 0.24, `${start}`);
  run(5.4, 120); assert.ok(Math.abs(b.leanX()) < 0.01);
  const stop = run(0, 40); assert.ok(stop < -0.06 && stop > -0.24, `${stop}`);
  run(0, 150); assert.ok(Math.abs(b.leanX()) < 0.005);
  damage(g, p, -1, 20, 0, 1, 0, 0); const struck = run(0, 20); assert.ok(struck > 0.03, `${struck}`);
  run(0, 150); assert.ok(Math.abs(b.leanX()) < 0.005);
  // Put through a door: not a lean at all.
  Transform.px[p] = 0; b.frame(g, STEP); assert.equal(b.leanX(), 0);
  assert.ok(LEAN.most < 0.24 && Health.hp[p]! > 0 && Motion.mass[p]! > 0);
});

test('fire and kindness do not move the picture, a heavy blow moves it most', () => {
  assert.equal(nudgeOf(HitFlag.Burn), 0); assert.equal(nudgeOf(HitFlag.Kind), 0);
  assert.ok(nudgeOf(HitFlag.Heavy) > nudgeOf(0) && NUDGE.heavy <= 0.15);
});

test('a year in the trade lifts her head for a moment, and only a moment', () => {
  const { g, b } = room(); g.events.emit(Ev.LevelUp, g.player, -1, 0, 0, 0, 0, 2);
  let most = 0; for (let i = 0; i < 60; i++) { b.frame(g, STEP); most = Math.max(most, b.glad()); }
  assert.equal(most, 1); for (let i = 0; i < 60; i++) b.frame(g, STEP); assert.equal(b.glad(), 0);
});

test('a heavy blow takes them off their heels, a light one and a big body do not', () => {
  const { g, b, foe } = room(), hit = (mass: number, flags: number) => { const e = foe(mass); Health.hp[e] = Health.max[e] = 500; damage(g, e, g.player, 5, flags, 0, 1, 3); b.frame(g, STEP); return b.heels(e, 0.5); };
  assert.ok(hit(1, HitFlag.Heavy) > 0.1); assert.equal(hit(1, 0), 0); assert.equal(hit(9, HitFlag.Heavy), 0);
  const e = foe(); Health.hp[e] = Health.max[e] = 500; damage(g, e, g.player, 5, HitFlag.Heavy, 0, 1, 3); b.frame(g, STEP); assert.ok(b.heels(e, 0) === 0 && b.heels(e, 1) < 1e-6);
});

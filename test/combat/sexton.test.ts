/** The Sexton: every skill, every cherished effect, and that all he does to the floor is taken back. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Corpse, Fighter, Health, Model, Motion, Status, Transform, Zone } from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { EFFECT } from '../../src/game/data/items.ts';
import { DIG, FILL, GRAVE, LYCH, SEXTON_EFFECT, SPADEFUL, STONE, UNDER } from '../../src/game/data/sexton.ts';
import { LANTERN } from '../../src/game/data/skills.ts';
import { Button, STEP, type Game } from '../../src/game/game.ts';
import { ClassId, ModelId, Side, SkillId } from '../../src/game/ids.ts';
import { endAction } from '../../src/game/player/skills.ts';
import { P, refreshStats, resetPlayerState } from '../../src/game/player/state.ts';
import { cherishedWith } from '../../src/game/systems/loot.ts';
import { arena, dummies, post, press, release, spawnTallowed, tap } from './arena.ts';

const plain = (g: { rng: { next(): number; range(a: number, b: number): number } }) => { g.rng.next = () => 0.5; g.rng.range = (a, b) => (a + b) / 2; };
const near = (a: number, b: number, e = 0.02) => assert.ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), `${a} is not ${b}`);
const lost = (e: number, of = 1000) => of - Health.hp[e]!;

/** Everything learned, power 1, no luck. */
function dugout(level = 6, live = false) {
  const a = arena(level, 7, live ? [dummies] : [], ClassId.Sexton), { g, p } = a;
  plain(g); Fighter.power[p] = 1; g.ps.flame = 100;
  return a;
}
type Named = Parameters<typeof cherishedWith>[1];
function wear(g: Game, effect: Named) { const it = cherishedWith(g, effect); it.affixes = []; g.ps.equipped[it.slot] = it; refreshStats(g); Fighter.power[g.player] = 1; }
const all = (g: Game, model: number) => { const out: number[] = []; for (let e = 0; e < 1024; e++) if (g.world.isAlive(e) && g.world.has(e, Model) && Model.id[e] === model && !g.world.has(e, Corpse)) out.push(e); return out; };
const loose = (e: number, mass = 1) => { Motion.mass[e] = mass; return e; };

test('Dig: two cuts and a stamp that jolts all round him; feeds the Flame', () => {
  const { g, run } = dugout(1); g.ps.flame = 30;
  const a = loose(post(g, 21.5, 20), 1), beside = loose(post(g, 20.4, 21.9), 1);
  press(g, Button.Move, 21.5, 20, a); run(DIG.contact[0]! + 0.05);
  near(lost(a), DIG.damage[0]!); near(g.ps.flame, 30 + DIG.flame, 0.05);
  run(DIG.total[0]! * 2 + DIG.contact[2]!);
  near(lost(a), DIG.damage[0]! + DIG.damage[1]! + DIG.damage[2]!, 0.05);
  assert.ok(lost(beside) >= DIG.damage[2]! - 0.1, 'the stamp reaches those beside him');
  assert.ok(Status.stunUntil[a]! > g.time && Status.stunUntil[beside]! > g.time);
  release(g, Button.Move);
});

test('Spadeful: a cone, burning and slowed for two seconds, costs 10; held it goes on', () => {
  const { g, run } = dugout(1); g.ps.flame = 60;
  const a = post(g, 22, 20), b = post(g, 24.6, 21), aside = post(g, 21.5, 22.5), far = post(g, 26.2, 20);
  tap(g, Button.Second, 30, 20); run(0.3);
  near(g.ps.flame, 60 - SPADEFUL.cost); near(lost(a), SPADEFUL.damage, 0.3); assert.ok(Status.slowUntil[b]! > g.time + 1.5); near(Status.slow[b]!, SPADEFUL.slow);
  assert.equal(lost(aside), 0); assert.equal(lost(far), 0);
  run(2.5); near(lost(b), SPADEFUL.damage + SPADEFUL.burnDps * SPADEFUL.burnFor, 0.12);
  const from = g.events.head; g.ps.flame = 25; g.ps.unlocked[SkillId.Dig] = 0;
  press(g, Button.Second, 30, 20); run(1.4);
  let casts = 0; for (let i = from; i < g.events.head; i++) if (g.events.type[i % 1024] === Ev.Cast && g.events.c[i % 1024] === SkillId.Spadeful) casts++;
  assert.equal(casts, 2);
});

test('Open Grave: drags them to it, holds them waist deep, hurts them all the while, and lets them go', () => {
  const { g, run } = dugout(2); Fighter.power[g.player] = 1;
  const edge = loose(post(g, 25 + GRAVE.radius + 0.2, 20)), out = loose(post(g, 25, 23.5));
  tap(g, Button.Q, 25, 20); run(0.4);
  const pit = all(g, ModelId.Grave); assert.equal(pit.length, 1); near(Transform.x[pit[0]!]!, 25); near(g.ps.flame, 100 - GRAVE.cost);
  run(1);
  assert.ok(Transform.x[edge]! < 25 + GRAVE.radius, `dragged to ${Transform.x[edge]}`); near(Transform.y[edge]!, -GRAVE.depth, 0.1);
  assert.equal(Transform.y[out], 0); assert.equal(lost(out), 0);
  assert.ok(Status.slowUntil[edge]! > g.time); near(Status.slow[edge]!, GRAVE.crawl);
  // A blow does not get him out of it.
  damage(g, edge, g.player, 1, 0, 1, 0, 12); run(0.5); assert.ok(Transform.x[edge]! < 25 + GRAVE.radius + 0.1);
  run(GRAVE.life);
  near(lost(edge), 1 + GRAVE.dps * (GRAVE.life - 0.4), 0.12);
  assert.equal(all(g, ModelId.Grave).length, 0); near(Transform.y[edge]!, 0); assert.ok(Status.slowUntil[edge]! < g.time);
});

test('Open Grave: at most 8 m away, three at once, and the oldest shuts for the fourth', () => {
  const { g, run } = dugout(2);
  for (const [i, x] of [40, 22, 24, 26].entries()) { g.ps.flame = 100; g.ps.cooldown.fill(0); tap(g, Button.Q, x, 20 + i); run(0.7); }
  const xs = all(g, ModelId.Grave).map((e) => Math.round(Transform.x[e]!)).sort();
  assert.deepEqual(xs, [22, 24, 26]);
});

test('Open Grave: a Tollman only wades, Osmer walks through', () => {
  const { g, run } = dugout(2);
  const toll = post(g, 24, 20, 1000, ModelId.Tollman, 0.85); Motion.mass[toll] = 9;
  const osmer = post(g, 25.5, 20, 4000, ModelId.Osmer, 0.9);
  tap(g, Button.Q, 25, 20); run(1);
  near(Status.slow[toll]!, GRAVE.wade); assert.equal(Transform.y[toll], 0); near(Transform.x[toll]!, 24, 0.03);
  assert.equal(Status.slowUntil[osmer], 0); assert.equal(Transform.y[osmer], 0); assert.ok(lost(osmer, 4000) > 0);
});

test('the dead walk into a grave and do not come out of it', () => {
  const { g, p, run } = dugout(2, true);
  Health.max[p] = Health.hp[p] = 1e6;
  tap(g, Button.Q, 24, 20); run(0.3);
  const them = [0, 1, 2, 3].map((i) => spawnTallowed(g, 28 + i * 0.5, 19.4 + i * 0.4, 1, 0));
  for (const e of them) Health.hp[e] = Health.max[e] = 1e4;
  run(5);
  for (const e of them) { const d = Math.hypot(Transform.x[e]! - 24, Transform.z[e]! - 20); assert.ok(d < GRAVE.radius + 0.4, `${d}`); assert.ok(Transform.y[e]! < 0); }
});

test('Headstone: comes up with a jolt, on her side, and goes with a bang when its time is up', () => {
  const { g, p, run } = dugout(3); Fighter.power[p] = 1;
  const a = post(g, 21.8, 20.6);
  tap(g, Button.W, 30, 20); run(0.45);
  const [stone] = all(g, ModelId.Headstone); assert.ok(stone !== undefined);
  near(Transform.x[stone]!, 20 + STONE.ahead); assert.equal(Fighter.side[stone], Side.Mourner); near(Health.max[stone]!, STONE.hp * (1 + STONE.hpPerLevel * 2));
  near(lost(a), STONE.jolt.damage); assert.ok(Status.stunUntil[a]! > g.time); near(g.ps.flame, 100 - STONE.cost);
  damage(g, stone, a, 5, 0, 1, 0, 9); run(1); near(Transform.x[stone]!, 20 + STONE.ahead); near(Transform.y[stone]!, 0);
  const deaths = g.level.kills;
  run(STONE.life - 0.6); assert.equal(all(g, ModelId.Headstone).length, 0); near(lost(a), STONE.jolt.damage + STONE.burst.damage); assert.equal(g.level.kills, deaths);
});

test('Headstone: broken, it bursts at once, and gives nothing for it', () => {
  const { g, run } = dugout(3); Fighter.power[g.player] = 1;
  const a = post(g, 21.8, 20.6);
  tap(g, Button.W, 30, 20); run(1);
  const [stone] = all(g, ModelId.Headstone), xp = g.ps.xp, flame = g.ps.flame;
  damage(g, stone!, a, 1e5, 0, 1, 0, 3); run(0.1);
  near(lost(a), STONE.jolt.damage + STONE.burst.damage); assert.equal(g.ps.xp, xp); near(g.ps.flame, flame);
  run(1); assert.equal(all(g, ModelId.Headstone).length, 0); assert.equal(g.world.isAlive(stone!), false);
});

test('Lych Way: runs out along a line, once through each, throws them up and towards the nearest grave', () => {
  const { g, run } = dugout(4); Fighter.power[g.player] = 1;
  tap(g, Button.Q, 24, 23.5); run(0.6);
  const a = loose(post(g, 22.5, 20.3)), b = post(g, 29.5, 20), past = post(g, 32, 20), aside = post(g, 25, 17.8);
  tap(g, Button.E, 35, 20); run(LYCH.contact + 0.12);
  near(lost(a), LYCH.damage); assert.equal(lost(b), 0, 'not there yet');
  run(0.12); assert.ok(Transform.y[a]! > 0.2, `up ${Transform.y[a]}`);
  run(1);
  near(lost(b), LYCH.damage); assert.equal(lost(past), 0); assert.equal(lost(aside), 0); near(lost(a), LYCH.damage, 0.6);
  assert.ok(Transform.z[a]! > 20.9, `pulled to ${Transform.z[a]}`); assert.ok(Transform.y[a]! <= 0.001);
});

test('Fill Them In: hurts round him with nothing open, far more in a grave that was dug, nobody twice; burns all the Flame', () => {
  const { g, p, run } = dugout(5); Fighter.power[p] = 1; g.ps.flame = 100;
  tap(g, Button.Q, 27, 20); run(0.5); g.ps.cooldown.fill(0); tap(g, Button.Q, 20, 23); run(0.5);
  g.ps.flame = 80;
  const inBig = post(g, 17.5, 20), inOwn = post(g, 27, 20), inBoth = post(g, 20, 23), none = post(g, 23.8, 16);
  const before = [inOwn, inBoth].map((e) => Health.hp[e]!);
  tap(g, Button.R, 20, 20); run(FILL.contact + 0.05); assert.equal(g.ps.flame < 3, true); assert.ok(Health.invuln[p]! > g.time);
  assert.equal(lost(inBig), 0, 'open, not yet shut');
  run(0.9);
  near(lost(inBig), 80 * FILL.damagePerFlame);
  near(before[0]! - Health.hp[inOwn]!, 80 * FILL.dug, 0.1); near(before[1]! - Health.hp[inBoth]!, 80 * FILL.dug, 0.1); assert.equal(lost(none), 0);
  assert.equal(all(g, ModelId.Grave).length, 0); assert.ok(g.ps.lanternRadius < LANTERN.far * 0.7);
});

test('Go Under: five metres on, nothing touches him, a hole that slows, and he stands on the floor again', () => {
  const { g, p, run } = dugout(1);
  const a = post(g, 20.3, 20.3);
  tap(g, Button.Step, 30, 20); run(UNDER.time / 2);
  assert.ok(Transform.y[p]! < -1); assert.equal(damage(g, p, a, 50, 0, 1, 0, 5), 0);
  run(0.4);
  near(Transform.x[p]!, 20 + UNDER.length, 0.02); near(Transform.y[p]!, 0); assert.equal(g.ps.stepCharges, 1); assert.equal(Motion.ghost[p], 0);
  assert.ok(Status.slowUntil[a]! > g.time); near(Status.slow[a]!, UNDER.holeSlow); assert.equal(lost(a), 0);
  run(2.2); assert.ok(Status.slowUntil[a]! < g.time);
});

test('Go Under into a wall: he comes up where he is stopped', () => {
  const { g, p, run } = dugout(1);
  Transform.x[p] = 37; tap(g, Button.Step, 60, 20); run(0.6);
  near(Transform.y[p]!, 0); assert.ok(Transform.x[p]! > 37.5 && Transform.x[p]! < 39);
});

test('Go Under cut short in the middle: he is on the floor on the very next step, and never below it after that', () => {
  for (const how of ['a wall', 'a skill']) {
    const { g, p, s, run } = dugout(6); if (how === 'a wall') Transform.x[p] = 37.4; g.ps.flame = 100;
    tap(g, Button.Step, 60, 20); let low = 0, after = 0, over = false;
    for (let i = 0; i < 40; i++) {
      if (how === 'a skill' && i === 9) endAction(g);
      s.step(STEP); if (P.act === SkillId.GoUnder) low = Math.min(low, Transform.y[p]!); else { over = true; after = Math.min(after, Transform.y[p]!); }
    }
    assert.ok(over && low < -0.5, `${how}: only ${low} deep`); assert.ok(after > -1e-6, `${how}: ${after} below the floor`); run(0.1); near(Transform.y[p]!, 0);
  }
});

test('deepGrave: pulls them in from 4 m', () => {
  const pull = (worn: boolean) => { const { g, run } = dugout(2); if (worn) wear(g, 'deepGrave'); const e = loose(post(g, 25, 23.5)); tap(g, Button.Q, 25, 20); run(3); return Transform.z[e]!; };
  near(pull(false), 23.5); assert.ok(pull(true) < 20 + GRAVE.radius + 0.1);
});

test('secondStone: stands up once more, and only once', () => {
  const { g, run } = dugout(3); wear(g, 'secondStone');
  const a = post(g, 21.8, 20.6);
  tap(g, Button.W, 30, 20); run(1);
  damage(g, all(g, ModelId.Headstone)[0]!, a, 1e5, 0, 1, 0, 0); run(SEXTON_EFFECT.secondStone.after + 0.2);
  const again = all(g, ModelId.Headstone); assert.equal(again.length, 1); near(Health.max[again[0]!]!, STONE.hp * (1 + STONE.hpPerLevel * 2) * SEXTON_EFFECT.secondStone.health);
  run(SEXTON_EFFECT.secondStone.life + 1); assert.equal(all(g, ModelId.Headstone).length, 0); near(lost(a), STONE.jolt.damage + STONE.burst.damage * 2);
});

test('sharedPlot: mends him for each one that is shut in', () => {
  const heal = (worn: boolean) => { const { g, p, run } = dugout(5); if (worn) wear(g, 'sharedPlot'); for (let i = 0; i < 5; i++) post(g, 18 + i * 0.9, 22); Health.hp[p] = 50; g.ps.flame = 90; tap(g, Button.R, 20, 20); run(1.4); return (Health.hp[p]! - 50) / Health.max[p]!; };
  assert.equal(heal(false), 0); near(heal(true), 5 * SEXTON_EFFECT.sharedPlot.share);
});

test('warmHands and lateGuest work on the spade', () => {
  { const { g, p, run } = dugout(1); wear(g, 'warmHands'); const a = post(g, 21.4, 20); Health.hp[p] = 50; press(g, Button.Move, 21.4, 20, a); run(1.6); release(g, Button.Move); near((Health.hp[p]! - 50) / Health.max[p]!, EFFECT.warmHands.share, 0.05); }
  { const { g, run } = dugout(1); wear(g, 'lateGuest'); run(1.2); const a = post(g, 21.4, 20), flame = (g.ps.flame = 40); tap(g, Button.Move, 21.4, 20, a); run(0.45); near(lost(a), DIG.damage[0]! * 2); near(g.ps.flame, flame + DIG.flame, 0.05); }
});

test('an action cut short before its blow costs nothing', () => {
  const { g, run } = dugout(6);
  for (const b of [Button.Q, Button.W, Button.E, Button.R]) { g.ps.flame = 90; g.ps.stepCharges = 2; g.ps.cooldown.fill(0); tap(g, b, 25, 20); run(0.1); tap(g, Button.Step, 25, 20); run(0.6); near(g.ps.flame, 90); }
  assert.equal(all(g, ModelId.Grave).length + all(g, ModelId.Headstone).length, 0);
});

test('when he falls, and when he gets up, the floor is whole and everybody stands on it', () => {
  for (const fall of [true, false]) {
    const { g, p, run } = dugout(6);
    const a = loose(post(g, 25, 20));
    tap(g, Button.Q, 25, 20); run(0.7); tap(g, Button.W, 20, 25); run(0.7); assert.ok(Transform.y[a]! < -0.4);
    if (fall) { g.ps.dead = true; run(2 * STEP); } else resetPlayerState(g);
    g.world.flush();
    near(Transform.y[a]!, 0); assert.equal(all(g, ModelId.Grave).length + all(g, ModelId.Headstone).length, 0);
    g.ps.dead = false; Health.hp[p] = 50; run(0.5); near(Transform.y[a]!, 0);
    void Zone;
  }
});

test('after a wild minute in a crowd everybody stands on the floor again', () => {
  const { s, g, p, run } = arena(6, 5, [dummies], ClassId.Sexton), all7 = [Button.Q, Button.E, Button.Second, Button.Q, Button.W, Button.R, Button.Step, Button.Q];
  // A lamp as well, so that none of those that fall down here is put on and finishes everybody by itself.
  for (const e of ['deepGrave', 'secondStone', 'sharedPlot', 'brimful'] as const) { const it = cherishedWith(g, e); g.ps.equipped[it.slot] = it; }
  refreshStats(g);
  for (let i = 0; i < 3600; i++) {
    if (i % 24 === 0) {
      for (let c = s.countEnemies(); c < 40; c++) { const a = g.rng.range(0, 6.28); spawnTallowed(g, 20 + Math.sin(a) * 9, 20 + Math.cos(a) * 9, 6); }
      Health.hp[p] = Health.max[p]!; g.ps.flame = 80; g.ps.cooldown.fill(0); g.ps.stepCharges = 2; g.input.aimX = 20 + g.rng.range(-7, 7); g.input.aimZ = 20 + g.rng.range(-7, 7);
      g.input.pressed |= all7[(i / 24) % 8]!; g.input.held = Button.Move;
    }
    s.step(STEP);
  }
  g.input.held = 0; run(STONE.life + SEXTON_EFFECT.secondStone.life + 3);
  let living = 0;
  for (let e = 0; e < 1024; e++) if (g.world.isAlive(e) && g.world.has(e, Fighter) && !g.world.has(e, Corpse)) { living++; near(Transform.y[e]!, 0, 1e-4); }
  assert.ok(living > 1); assert.equal(all(g, ModelId.Grave).length + all(g, ModelId.Headstone).length, 0);
});

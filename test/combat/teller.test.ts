/** The Teller: each of her seven skills, the three cherished effects, and that her left button feels right from a distance. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Corpse, Fighter, Health, Model, Motion, Projectile, Status, Transform, Zone } from '../../src/game/components.ts';
import { die } from '../../src/game/damage.ts';
import { EFFECT, EffectBit } from '../../src/game/data/items.ts';
import { BEE, CRAPE, DRIFT, HONEY, QUEEN, SKEP, SMOKE, TELL, TELLER } from '../../src/game/data/teller.ts';
import { Button, STEP, type Game } from '../../src/game/game.ts';
import { ClassId, ModelId, SkillId } from '../../src/game/ids.ts';
import { resetPlayerState, P } from '../../src/game/player/state.ts';
import { smoked } from '../../src/game/player/kits/teller.ts';
import { arena, dummies, post, press, release, spawnTallowed, tap } from './arena.ts';

const room = (level = 6, enemies: Parameters<typeof arena>[2] = [], seed = 7) => arena(level, seed, enemies, ClassId.Teller);
/** Turns luck off, and her level's power with it, so that numbers can be compared. */
const plain = (g: Game) => { g.rng.next = () => 0.5; g.rng.range = (a, b) => (a + b) / 2; Fighter.power[g.player] = 1; g.ps.flame = 100; };
const near = (a: number, b: number, e = 0.03) => assert.ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), `${a} is not ${b}`);
const lost = (e: number, of = 1000) => of - Health.hp[e]!;
const count = (g: Game, from: number, type: number, skill: number) => { let n = 0; for (let i = from; i < g.events.head; i++) if (g.events.type[i % 1024] === type && g.events.c[i % 1024] === skill) n++; return n; };
const hivesOf = (g: Game) => { const q = g.world.query(Transform, Model); let n = 0; for (let i = 0; i < q.count; i++) if (Model.id[q.ids[i]!] === ModelId.Skep) n++; return n; };
/** A wall at x 23..24, for z from `from` on. */
const wall = (g: Game, from = 0) => {
  const inWall = (x: number, z: number, r: number) => x + r > 23 && x - r < 24 && z + r > from;
  const clear = (x0: number, z0: number, x1: number, z1: number, r: number) => { for (let i = 0; i <= 80; i++) if (inWall(x0 + ((x1 - x0) * i) / 80, z0 + ((z1 - z0) * i) / 80, r)) return false; return true; };
  const free = g.nav.free; g.nav.free = (x, z, r) => free(x, z, r) && !inWall(x, z, r); g.nav.lineClear = clear; g.nav.sight = (a, b, c, d) => clear(a, b, c, d, 0);
};

test('Tell: one, one, three; the bees bend after him, and each leaves a little sting', () => {
  const { g, run } = room(); plain(g); g.ps.flame = 40;
  const e = post(g, 26, 20);
  tap(g, Button.Move, 26, 20, e); run(0.6); release(g, Button.Move);
  near(lost(e), TELL.damage[0]!); near(g.ps.flame, 40 + TELL.flame[0]!);
  run(1.2);
  // One, one, three, and what stung in between.
  const bees = 2 * TELL.damage[0]! + 3 * TELL.damage[2]!;
  assert.ok(lost(e) >= bees && lost(e) <= bees + BEE.sting * 2, `${lost(e)}`);
  const from = g.events.head; tap(g, Button.Move, 20, 34); run(3);
  assert.equal(count(g, from, Ev.Cast, SkillId.Tell), 0);
  const hp = Health.hp[e]!; run(1); assert.equal(Health.hp[e], hp, 'the sting ends');
});

test('Tell: a bee follows somebody who walks across', () => {
  const { s, g } = room(); plain(g);
  const e = post(g, 26, 18);
  press(g, Button.Stand | Button.Move, 26, 18, e); s.step(STEP); release(g, Button.Stand | Button.Move);
  for (let i = 0; i < 60; i++) { Transform.z[e] = Transform.z[e]! + 5 * STEP; s.step(STEP); }
  assert.ok(lost(e) >= TELL.damage[0]!, `${lost(e)}`);
});

test('the third knock goes to those beside him as well', () => {
  const { g, run } = room(); plain(g);
  const a = post(g, 25, 20), b = post(g, 25.6, 21.4), c = post(g, 25.6, 18.6), farOff = post(g, 25, 26);
  tap(g, Button.Move, 25, 20, a); run(1.9);
  assert.ok(lost(b) >= TELL.damage[2]! && lost(c) >= TELL.damage[2]!); assert.equal(Health.hp[farOff], 1000);
});

test('one click from across the room: she walks up until he is in reach, stops there and finishes him', () => {
  const { s, g, p, run } = room(1, []), e = spawnTallowed(g, 34, 20, 1, 0);
  Motion.mass[e] = 1e5;
  tap(g, Button.Move, 34, 20, e);
  let t = 0; while (!g.world.has(e, Corpse) && t++ < 900) s.step(STEP);
  assert.ok(g.world.has(e, Corpse));
  const gap = 34 - Transform.x[p]! - Motion.radius[e]!;
  assert.ok(gap <= TELL.start && gap > TELL.start - 0.6, `she stands ${gap} m off`);
  run(1); assert.equal(P.act, 0); assert.equal(P.target, 0); assert.ok(Math.abs(Motion.vx[p]!) < 1e-6);
});

test('held on a crowd that walks up to her with a hand that does not move: she stands and shoots, one after the other', () => {
  const { s, g, p } = room(4, [dummies]);
  for (let i = 0; i < 8; i++) spawnTallowed(g, 29 + (i % 3), 17 + i * 0.8, 1);
  const first = g.world.query(Fighter, Motion).ids[1]!, x = Transform.x[p]!;
  press(g, Button.Move, Transform.x[first]!, Transform.z[first]!, first);
  let moved = 0, idle = 0, begun = false;
  for (let i = 0; i < 60 * 25 && s.countEnemies() > 0; i++) {
    Health.hp[p] = Health.max[p]!; g.input.hover = 0; s.step(STEP);
    if (P.act !== 0) begun = true;
    if (begun) { moved = Math.max(moved, Transform.x[p]! - x); idle += P.act === 0 && Math.abs(Motion.vx[p]!) > 1 ? 1 : 0; }
  }
  assert.equal(s.countEnemies(), 0);
  assert.ok(moved < 3.5, `she went ${moved} m towards them`); assert.ok(idle < 40, `${idle} steps of walking in the middle of it`);
});

test('the hand goes to another one: the next knock is his; the hand goes away over the floor: she goes', () => {
  const { s, g, p, run } = room(1, []), a = post(g, 25, 18, 1e6), b = post(g, 25, 23, 1e6);
  press(g, Button.Move, 25, 18, a); run(1);
  assert.equal(g.world.deref(P.target), a);
  g.input.aimZ = 23; g.input.hover = g.world.ref(b); run(0.6);
  assert.equal(g.world.deref(P.target), b); assert.equal(Transform.x[p], 20);
  g.input.aimX = 10; g.input.hover = 0; run(1);
  assert.equal(P.target, 0); assert.ok(Transform.x[p]! < 17);
  // Walking with the button down, past somebody: no.
  g.input.aimX = 26; g.input.aimZ = 20.5; const from = g.events.head; run(0.3); g.input.aimX = 25; g.input.aimZ = 18; run(0.08); g.input.aimX = 26; g.input.aimZ = 12; run(0.3);
  assert.equal(count(g, from, Ev.Cast, SkillId.Tell), 0);
  // Resting on him: yes.
  g.input.aimX = 25; g.input.aimZ = 18; run(0.6);
  assert.ok(count(g, from, Ev.Cast, SkillId.Tell) >= 1); s.step(STEP);
});

test('shift: from where she stands, towards the pointer, and into nothing as well', () => {
  const { g, p, run } = room(), e = post(g, 20, 28), from = g.events.head;
  press(g, Button.Stand | Button.Move, 20, 27.5); run(1);
  assert.ok(count(g, from, Ev.Cast, SkillId.Tell) >= 2); assert.equal(Transform.z[p], 20); assert.equal(Transform.x[p], 20); assert.ok(lost(e) > 0);
  g.input.aimX = 8; g.input.aimZ = 20; run(BEE.stingFor + 1.5); const hp = Health.hp[e]!; run(1.2); release(g, Button.Stand | Button.Move); run(3);
  assert.equal(Health.hp[e], hp); assert.equal(g.world.query(Transform, Projectile).count, 0);
});

test('walls stop the bees, and she walks round to where she can see him', () => {
  const { s, g, p, run } = room(), e = post(g, 26, 20); plain(g); wall(g, 15);
  press(g, Button.Stand | Button.Move, 26, 20, e); run(0.8); release(g, Button.Stand | Button.Move); run(0.8);
  assert.equal(lost(e), 0);
  const path = g.nav.path(0); g.nav.requestPath = (_s, _x, _z, x1, z1) => { path.points.set([22, 14, 25, 14, x1, z1]); path.count = 3; path.version++; };
  tap(g, Button.Move, 26, 20, e); const from = g.events.head;
  let t = 0; while (count(g, from, Ev.Cast, SkillId.Tell) === 0 && t++ < 400) s.step(STEP);
  assert.ok(t < 400 && Transform.z[p]! < 17, `at ${Transform.x[p]}, ${Transform.z[p]}`); run(1); assert.ok(lost(e) > 0);
});

test('Smoke: slows, stays in their clothes for five seconds, and the bees hit those harder', () => {
  const { g, run } = room(); plain(g);
  const e = post(g, 26, 20), f = post(g, 26, 26);
  tap(g, Button.Second, 26, 20); run(0.4);
  near(g.ps.flame, 100 - SMOKE.cost); assert.ok(smoked(g, e) && !smoked(g, f)); near(Status.slow[e]!, SMOKE.slow);
  tap(g, Button.Move, 26, 20, e); run(0.55); tap(g, Button.Move, 20, 20.1); run(0.05);
  near(lost(e), TELL.damage[0]! * SMOKE.harder);
  run(SMOKE.life + SMOKE.marks - 1.2); assert.ok(smoked(g, e)); run(0.8); assert.ok(!smoked(g, e));
});

test('Skep: stands nine seconds, sends two bees a second, two at most; the smoked are visited first', () => {
  const { g, run } = room(); plain(g);
  const e = post(g, 22.5, 20), f = post(g, 20, 24);
  tap(g, Button.Q, 21, 20); run(1); assert.equal(hivesOf(g), 1); near(g.ps.flame, 100 - SKEP.cost);
  assert.ok(lost(e) > 0); assert.equal(lost(f), 0);
  tap(g, Button.Second, 20, 24); run(0.6); const was = lost(e); run(2);
  assert.ok(lost(f) > 2 * SKEP.damage); assert.ok(lost(e) - was < SKEP.damage * 2.2 + BEE.sting * BEE.stingFor);
  g.ps.cooldown.fill(0); g.ps.flame = 100; tap(g, Button.Q, 21, 20); run(0.6); assert.equal(hivesOf(g), 2);
  g.ps.cooldown.fill(0); tap(g, Button.Q, 21, 20); run(0.6); assert.equal(hivesOf(g), 2);
  run(SKEP.life + 0.5); assert.equal(hivesOf(g), 0);
});

test('Honey: slows whoever wades in it, and the smoked stick', () => {
  const { g, run } = room(); plain(g);
  const e = post(g, 26, 20), f = post(g, 26.5, 21.5), boss = post(g, 25, 19, 1000, ModelId.Osmer);
  tap(g, Button.W, 26, 20); run(1.3);
  near(g.ps.flame, 100 - HONEY.cost); near(lost(e), HONEY.damage);
  near(Status.slow[e]!, HONEY.slow); near(Status.slow[boss]!, HONEY.boss);
  tap(g, Button.Second, 26.4, 21.5); run(0.5); near(Status.slow[f]!, HONEY.stuck);
  run(HONEY.life + SMOKE.marks); assert.ok(Status.slowUntil[f]! < g.time); assert.equal(g.world.query(Zone).count, 0);
});

test('Black Ribbon: five seconds of it, and on to the next when he is finished', () => {
  const { g, run } = room(); plain(g);
  const e = post(g, 26, 20);
  tap(g, Button.E, 26, 20, e); run(7);
  near(lost(e), CRAPE.dps * CRAPE.life * (1 + 0.05 * 1.2), 0.12);
  g.ps.cooldown.fill(0); g.ps.flame = 100; Health.hp[e] = 10;
  const b = post(g, 28, 22, 10), c = post(g, 30, 20);
  tap(g, Button.E, 26, 20, e); run(3.5);
  assert.ok(g.world.has(e, Corpse) || !g.world.isAlive(e)); assert.ok(!g.world.isAlive(b) || g.world.has(b, Corpse)); assert.ok(lost(c) > 0);
  // Nobody there: it looks about, and finds whoever comes.
  const q = room(); plain(q.g); tap(q.g, Button.E, 27, 20); q.run(1); const late = post(q.g, 27, 23); q.run(2); assert.ok(lost(late) > CRAPE.dps);
});

test('The Queen: burns all of it, draws them in, stings harder and harder, and the hives send there', () => {
  const { g, run } = room(); plain(g);
  const e = post(g, 27, 20), light = post(g, 24, 23); Motion.mass[light] = 1;
  tap(g, Button.R, 27, 20); run(QUEEN.contact + 1.05);
  assert.ok(g.ps.flame < 10); const early = lost(e); run(1); const middle = lost(e) - early; run(1.4);
  const late = lost(e) - middle - early;
  assert.ok(late > middle && middle > early, `${early} ${middle} ${late}`);
  near(lost(e), 100 * QUEEN.damagePerFlame * 1.06, 0.05);
  assert.ok(Math.hypot(Transform.x[light]! - 27, Transform.z[light]! - 20) < 2, 'drawn in');
});

test('Drift: goes through them, stings each once, and three stay', () => {
  const { g, p, run } = room(); plain(g);
  const e = post(g, 22.5, 20.2), x = Transform.x[p]!;
  tap(g, Button.Step, 30, 20); run(DRIFT.time + 0.05);
  near(Transform.x[p]! - x, DRIFT.length, 0.05); assert.ok(lost(e) >= DRIFT.damage && lost(e) < DRIFT.damage * 2 + 3 * DRIFT.stayDamage);
  run(3); assert.ok(lost(e) >= DRIFT.damage + 3 * DRIFT.stayDamage && lost(e) < DRIFT.damage + 3 * DRIFT.stayDamage + BEE.sting * 3.1, `${lost(e)}`);
});

test('Hester Fenn\'s key sends one more; the bonnet leaves a hive; the ring mends her in her honey', () => {
  const { g, p, run } = room(); plain(g);
  g.ps.effects |= EffectBit.moreBees;
  const e = post(g, 26, 20); tap(g, Button.Move, 26, 20, e); run(0.6); tap(g, Button.Move, 20, 20.1); near(lost(e), TELL.damage[0]! * 2);
  run(BEE.stingFor + 1); g.ps.effects = EffectBit.newHive; Health.hp[e] = 2; tap(g, Button.E, 26, 20, e); run(1.2); assert.equal(hivesOf(g), 1); run(SKEP.smallLife + 0.5); assert.equal(hivesOf(g), 0);
  g.ps.effects = EffectBit.winterHoney; Health.hp[p] = 50; tap(g, Button.W, 20.2, 20); run(3);
  assert.ok(Health.hp[p]! > 50 + Health.max[p]! * HONEY.mends * 1.8 && Health.hp[p]! < 50 + Health.max[p]! * HONEY.mends * 3);
});

test('Hollis\'s gloves and Crewe\'s boots work on her left button', () => {
  const { g, p, run } = room(); plain(g);
  g.ps.effects = EffectBit.warmHands; Health.hp[p] = 50;
  const e = post(g, 25, 20); tap(g, Button.Move, 25, 20, e); run(1.7);
  near(Health.hp[p]! - 50, Health.max[p]! * EFFECT.warmHands.share * 3);
  tap(g, Button.Move, 20, 20.1); run(3); g.ps.effects = EffectBit.lateGuest; run(1.2); const hp = Health.hp[e]!; g.ps.flame = 40;
  tap(g, Button.Move, 25, 20, e); run(0.3); tap(g, Button.Move, 20, 20.1); run(0.3);
  near(hp - Health.hp[e]!, TELL.damage[0]! * 2, 0.05); near(g.ps.flame, 40 + TELL.flame[0]!);
});

test('getting up again takes everything back, and nothing of hers hurts a corpse', () => {
  const { g, run } = room(); plain(g); const e = post(g, 24, 20);
  tap(g, Button.Q, 21, 20); run(0.6); tap(g, Button.W, 24, 20); run(0.9); tap(g, Button.Second, 24, 20); run(0.5); g.ps.flame = 100; tap(g, Button.R, 24, 20); run(1);
  assert.ok(hivesOf(g) === 1 && g.world.query(Transform, Zone).count === 2);
  resetPlayerState(g); g.input.held = 0; run(0.05);
  assert.equal(hivesOf(g), 0); assert.equal(g.world.query(Transform, Zone).count, 0); assert.ok(!smoked(g, e));
  const hp = Health.hp[e]!; run(2); assert.equal(Health.hp[e], hp);
  die(g, e, g.player, 1, 0); run(1); assert.equal(Health.max[g.player], TELLER.hp + 5 * TELLER.hpPerLevel);
});

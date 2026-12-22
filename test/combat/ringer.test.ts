/** The Ringer: each skill, each cherished thing, and that nothing of him is left over. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Corpse, Fighter, Health, Model, Motion, Status, Transform } from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { EFFECT, EffectBit } from '../../src/game/data/items.ts';
import { BACKSTROKE, HUM, MUFFLE, NINE_TAILORS, PASSING_BELL, PEAL, RINGER, RINGER_EFFECT, SALLY, TOLL } from '../../src/game/data/ringer.ts';
import { Button, STEP } from '../../src/game/game.ts';
import { ClassId, ModelId, SkillId } from '../../src/game/ids.ts';
import { hangingBell, humsOn, muffled } from '../../src/game/player/kits/ringer.ts';
import { resetPlayerState } from '../../src/game/player/state.ts';
import { arena, post, press, release, tap } from './arena.ts';

const near = (a: number, b: number, e = 0.02) => assert.ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), `${a} is not ${b}`);
/** Him in the empty room, without luck, at power 1. */
function room(level = 6, effect = 0) {
  const r = arena(level, 7, [], ClassId.Ringer), { g, p } = r;
  g.rng.next = () => 0.5; g.rng.range = (a, b) => (a + b) / 2;
  Fighter.power[p] = 1; g.ps.effects |= effect; g.ps.flame = 100;
  return r;
}
/** Hums of his own making: walks no way, only strikes until there are `n`. */
function humming(r: ReturnType<typeof room>, e: number, n: number) {
  for (let i = 0; i < 600 && humsOn(r.g, e) < n; i++) { press(r.g, Button.Move | Button.Stand, Transform.x[e]!, Transform.z[e]!); r.run(STEP); }
  release(r.g, Button.Move | Button.Stand); r.run(1);
}
const lost = (e: number, full = 1000) => full - Health.hp[e]!;

test('Toll: two sweeps and a heavy one; each leaves a hum, three are the most, and they fade', () => {
  const r = room(1), { g, run } = r; g.ps.flame = 30;
  const a = post(g, 21.6, 20), behind = post(g, 18, 20), far = post(g, 24, 20);
  tap(g, Button.Move, 21.6, 20, a); run(0.3);
  near(lost(a), TOLL.damage[0]!); assert.equal(humsOn(g, a), 1); near(g.ps.flame, 30 + TOLL.flame);
  assert.equal(lost(behind), 0); assert.equal(humsOn(g, behind), 0); assert.equal(lost(far), 0);
  press(g, Button.Move | Button.Stand, 21.6, 20); run(1.75);
  near(lost(a), TOLL.damage[0]! + TOLL.damage[1]! + TOLL.damage[2]!); assert.equal(humsOn(g, a), 3);
  run(2); release(g, Button.Move | Button.Stand); assert.equal(humsOn(g, a), HUM.most);
  run(HUM.time - 0.7); assert.equal(humsOn(g, a), 3); run(1.4); assert.equal(humsOn(g, a), 0);
});

test('Peal: hurts everybody a little, bursts every hum, and those beside a burst feel it', () => {
  const r = room(1), { g, run } = r;
  const a = post(g, 21.6, 20), beside = post(g, 21.6, 21.2), quiet = post(g, 16, 20), out = post(g, 26, 20);
  humming(r, a, 3);
  const hums = humsOn(g, beside), hp = Health.hp[a]!, hp2 = Health.hp[beside]!;
  assert.equal(humsOn(g, a), 3); g.ps.flame = 50;
  tap(g, Button.Second, 22, 20); run(0.8);
  near(hp - Health.hp[a]!, PEAL.damage + PEAL.perHum * (3 + PEAL.splash * hums)); assert.equal(humsOn(g, a), 0);
  near(hp2 - Health.hp[beside]!, PEAL.damage + PEAL.perHum * (hums + PEAL.splash * 3));
  near(lost(quiet), PEAL.damage); assert.equal(lost(out), 0);
  near(g.ps.flame, 50 - PEAL.cost);
});

test('Passing Bell: hangs there, tolls by itself, marks whoever is near, and is gone after seven seconds', () => {
  const { g, p, run } = room(), a = post(g, 22.5, 20), far = post(g, 27, 20);
  tap(g, Button.Q, 21, 20); run(0.5);
  const b = hangingBell(g); assert.ok(b >= 0); assert.equal(Model.id[b], ModelId.BellFrame); assert.ok(Transform.x[b]! > 20.5);
  near(g.ps.flame, 100 - PASSING_BELL.cost);
  run(3); assert.equal(humsOn(g, a), 3); assert.equal(lost(far), 0);
  tap(g, Button.Move, 14, 20); run(1.2); assert.ok(Transform.x[p]! < 16); assert.ok(Math.abs(Transform.x[hangingBell(g)]! - 20.95) < 0.01, 'stays where it was hung');
  run(3); assert.equal(hangingBell(g), -1); assert.equal(g.world.isAlive(b), false);
  const strokes = lost(a) / PASSING_BELL.damage; assert.ok(strokes > 5.5 && strokes < 7.5, `${strokes}`);
});

test('Half-Muffled: most of a blow stays out, he does not budge, he can go on fighting, and it all goes back at the end', () => {
  const { g, p, run } = room(), a = post(g, 21.8, 20), own = Health.armor[p]!;
  tap(g, Button.W, 21, 20); run(0.2); assert.ok(muffled(g) > 0.8);
  const hp = Health.hp[p]!, x = Transform.x[p]!;
  damage(g, p, a, 40, 0, -1, 0, 12); run(0.2);
  near(hp - Health.hp[p]!, 40 * MUFFLE.lets); near(Transform.x[p]!, x, 0.002);
  run(0.1); tap(g, Button.Move | Button.Stand, 21.8, 20); run(0.4); near(lost(a), TOLL.damage[0]!);
  run(MUFFLE.time - 0.5);
  near(lost(a), TOLL.damage[0]! + 40 * (1 - MUFFLE.lets) * MUFFLE.gives); assert.equal(muffled(g), 0);
  assert.ok(Math.abs(Health.armor[p]! - own) < 1e-6); near(Motion.mass[p]!, RINGER.mass); assert.equal(humsOn(g, a), 2);
});

test('Half-Muffled with nobody striking still gives a decent blow; a new thing worn meanwhile is not lost', () => {
  const { g, p, run } = room(), a = post(g, 21.8, 20);
  tap(g, Button.W, 21, 20); run(0.5); Health.armor[p] = 0.2; run(0.1); near(1 - Health.armor[p]!, 0.8 * MUFFLE.lets);
  run(MUFFLE.time); near(lost(a), MUFFLE.least); near(Health.armor[p]!, 0.2);
});

test('Sally: takes along whoever is in the way, slams, stuns and marks', () => {
  const { g, p, run } = room(), a = post(g, 22, 20); Motion.mass[a] = 1;
  tap(g, Button.E, 30, 20); run(0.3); assert.ok(Transform.x[a]! > Transform.x[p]!, 'in front of him');
  run(0.25);
  assert.ok(Transform.x[p]! > 26.4 && Transform.x[p]! < 27.3, `${Transform.x[p]}`); assert.ok(Transform.x[a]! > 27, `${Transform.x[a]}`);
  near(lost(a), SALLY.touch + SALLY.damage); assert.equal(humsOn(g, a), 1); assert.ok(Status.stunUntil[a]! > g.time + 0.4);
  assert.equal(Motion.ghost[p], 0); near(g.ps.flame, 100 - SALLY.cost); run(0.5);
  // Only as far as he is told to.
  g.ps.cooldown.fill(0); const x = Transform.x[p]!; tap(g, Button.E, x - 4, 20); run(1); near(x - Transform.x[p]!, 4, 0.03);
});

test('Sally: a wall ends it, harder; so does Osmer, who is not carried', () => {
  const { g, p, run } = room(), a = post(g, 36.5, 20); Motion.mass[a] = 1;
  Transform.x[p] = 34; tap(g, Button.E, 39.5, 20); run(0.9);
  near(lost(a), SALLY.touch + SALLY.damage * SALLY.wall); assert.equal(Motion.ghost[p], 0);
  g.ps.cooldown.fill(0); g.ps.flame = 100; Transform.x[p] = 20;
  const boss = post(g, 24, 20, 1000, ModelId.Osmer, 1);
  tap(g, Button.E, 30, 20); run(0.8);
  near(Transform.x[boss]!, 24); assert.ok(Transform.x[p]! < 23.2); near(lost(boss), SALLY.damage * SALLY.wall); assert.ok(!(Status.stunUntil[boss]! > g.time));
});

test('Nine Tailors: nine, each wider, all of the Flame, and the ninth bursts them; he walks meanwhile', () => {
  const { s, g, p, run } = room(), a = post(g, 17.5, 21.5), mid = post(g, 14, 26.5), news = g.events.reader();
  tap(g, Button.R, 21, 20); g.input.held |= Button.Move; g.input.aimX = 10;
  const widths: number[] = []; let most = 0;
  for (let i = 0; i < 260; i++) { s.step(STEP); most = Math.max(most, humsOn(g, a)); while (news.next()) if (g.events.type[news.i] === Ev.Impact && g.events.c[news.i] === SkillId.NineTailors) widths.push(g.events.v[news.i]!); }
  assert.equal(widths.length, 9); assert.ok(widths.every((w, i) => i === 0 || w > widths[i - 1]!)); near(widths[8]!, NINE_TAILORS.to);
  assert.equal(most, 3); assert.equal(humsOn(g, a), 0);
  near(lost(a), 9 * 100 * NINE_TAILORS.damagePerFlame + 3 * PEAL.perHum, 0.12); assert.ok(lost(mid) > 0 && lost(mid) < lost(a));
  assert.ok(Transform.x[p]! < 14.5, 'he walked'); run(0.2); assert.ok(g.ps.lanternRadius < 4.5);
});

test('Backstroke: 3.4 m, whoever he goes through hums, two charges', () => {
  const { g, p, run } = room(), a = post(g, 21.5, 20), off = post(g, 21.5, 22);
  tap(g, Button.Step, 30, 20); run(0.4);
  near(Transform.x[p]!, 20 + BACKSTROKE.length, 0.01); assert.equal(humsOn(g, a), 1); near(lost(a), BACKSTROKE.damage); assert.equal(humsOn(g, off), 0);
  assert.equal(g.ps.stepCharges, 1); tap(g, Button.Step, 10, 20); run(0.4); assert.equal(humsOn(g, a), 2); assert.equal(g.ps.stepCharges, 0);
});

test('longHum: twice as long, and five of them', () => {
  const r = room(1, EffectBit.longHum), { g, run } = r, a = post(g, 21.6, 20);
  humming(r, a, 5); assert.equal(humsOn(g, a), 5); run(RINGER_EFFECT.longHum.time - 1.5); assert.equal(humsOn(g, a), 5);
  const hp = Health.hp[a]!; tap(g, Button.Second, 22, 20); run(0.6); near(hp - Health.hp[a]!, PEAL.damage + 5 * PEAL.perHum);
});

test('walkingBell: the bell comes along', () => {
  const { g, p, run } = room(6, EffectBit.walkingBell);
  tap(g, Button.Q, 21, 20); run(0.6); tap(g, Button.Move, 8, 20); run(3);
  const b = hangingBell(g); assert.ok(Transform.x[p]! < 9); near(Transform.x[b]! - Transform.x[p]!, RINGER_EFFECT.walkingBell.apart, 0.1);
});

test('lastToll: somebody finished while humming passes it on to the nearest two', () => {
  const r = room(1, EffectBit.lastToll), { g, run } = r, a = post(g, 21.6, 20), b = post(g, 25, 20), c = post(g, 25, 21.5), d = post(g, 27, 17.8);
  humming(r, a, 3); Health.hp[a] = 1; tap(g, Button.Second, 22, 20); run(0.32);
  // He is finished by the ring, and it catches the heirs on its way out.
  run(0.4); assert.ok(g.world.has(a, Corpse)); assert.ok(lost(b) + lost(c) > PEAL.damage * 2, `${lost(b)} ${lost(c)}`); assert.equal(lost(d), 0);
  const q = room(1, EffectBit.lastToll), e = post(q.g, 21.6, 20), f = post(q.g, 25, 20), h = post(q.g, 25, 21.5), k = post(q.g, 27, 20);
  humming(q, e, 2); damage(q.g, e, q.p, 5000, 0, 1, 0, 0); q.run(0.05);
  assert.deepEqual([humsOn(q.g, f), humsOn(q.g, h), humsOn(q.g, k)], [2, 2, 0]);
});

test('warmHands and lateGuest work on his left button', () => {
  const { g, p, run } = room(1, EffectBit.warmHands | EffectBit.lateGuest), a = post(g, 21.6, 20);
  run(1.2); tap(g, Button.Move | Button.Stand, 21.6, 20); run(0.45);
  near(lost(a), 2 * TOLL.damage[0]!); assert.equal(humsOn(g, a), 1); near(g.ps.flame, 100);
  Health.hp[p] = 50; press(g, Button.Move | Button.Stand, 21.6, 20); run(1.6); release(g, Button.Move | Button.Stand);
  near(Health.hp[p]!, 50 + Health.max[p]! * EFFECT.warmHands.share, 0.05);
});

test('a skill cut short before it lands costs nothing, and getting up again takes everything back', () => {
  const { g, p, run } = room(), a = post(g, 21.8, 20);
  tap(g, Button.R, 21, 20); run(0.1); tap(g, Button.Step, 10, 20); run(0.4);
  assert.equal(g.ps.flame, 100); assert.equal(g.ps.cooldown[SkillId.NineTailors], 0);
  tap(g, Button.Q, 21, 20); run(0.5); tap(g, Button.W, 21, 20); run(1); const b = hangingBell(g); assert.ok(b >= 0 && humsOn(g, a) >= 0);
  resetPlayerState(g);
  assert.equal(hangingBell(g), -1); assert.equal(g.world.isAlive(b), false); assert.equal(muffled(g), 0); assert.equal(Health.armor[p], 0); assert.equal(humsOn(g, a), 0);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Corpse, Health, Motion, Transform } from '../../src/game/components.ts';
import { stun } from '../../src/game/damage.ts';
import { PLAYER, REAP } from '../../src/game/data/skills.ts';
import { Button, STEP, type Game } from '../../src/game/game.ts';
import { SkillId } from '../../src/game/ids.ts';
import { P } from '../../src/game/player/state.ts';
import { arena, post, press, release, spawnTallowed, tap } from './arena.ts';

/** Steps until a hit on `e`, and says how many steps that took. */
function stepsUntilHurt(s: { step(dt: number): void }, e: number, most = 200) {
  const hp = Health.hp[e]!;
  for (let i = 1; i <= most; i++) { s.step(STEP); if (Health.hp[e]! < hp) return i; }
  return -1;
}
const count = (g: Game, from: number, type: number, skill = -1) => { let n = 0; for (let i = from; i < g.events.head; i++) if (g.events.type[i % 1024] === type && (skill < 0 || g.events.c[i % 1024] === skill)) n++; return n; };

test('a click moves her on the same step, at full speed, and she stops where it was', () => {
  const { s, g, p, run } = arena(), x = Transform.x[p]!;
  tap(g, Button.Move, 26, 20);
  s.step(STEP);
  assert.ok(Math.abs(Transform.x[p]! - x - PLAYER.speed * STEP) < 1e-4);
  run(1.5);
  assert.ok(Math.hypot(Transform.x[p]! - 26, Transform.z[p]! - 20) < 0.1);
  assert.equal(P.going, false); assert.equal(Motion.vx[p], 0);
});

test('holding steers, and turning right round takes under 0.2 s', () => {
  const { s, g, p, run } = arena();
  press(g, Button.Move, 30, 20); run(0.4);
  g.input.aimX = 5; s.step(STEP);
  assert.ok(Motion.vx[p]! < -5);
  run(0.18);
  assert.ok(Math.abs(Math.sin(Transform.rot[p]!) + 1) < 0.02);
});

test('round a corner: she sets off at once and takes the worker\'s path when it comes', () => {
  const { s, g, p, run } = arena();
  // A wall at x 22..23 that is open from z 26 on. The answer takes six steps.
  const inWall = (x: number, z: number, r: number) => x + r > 22 && x - r < 23 && z - r < 26;
  const free = g.nav.free, clear = (x0: number, z0: number, x1: number, z1: number, r: number) => { for (let i = 0; i <= 60; i++) if (inWall(x0 + ((x1 - x0) * i) / 60, z0 + ((z1 - z0) * i) / 60, r)) return false; return true; };
  g.nav.free = (x, z, r) => free(x, z, r) && !inWall(x, z, r); g.nav.lineClear = clear; g.nav.sight = (a, b, c, d) => clear(a, b, c, d, 0);
  const path = g.nav.path(0); let due = -1, gx = 0, gz = 0, asked = 0;
  g.nav.requestPath = (slot, _x, _z, x1, z1) => { assert.equal(slot, 0); asked++; due = g.tick + 6; gx = x1; gz = z1; };
  const answer = () => { if (due >= 0 && g.tick >= due) { path.points.set([21, 26.8, 24, 26.8, gx, gz]); path.count = 3; path.version++; due = -1; } };
  tap(g, Button.Move, 26, 20); s.step(STEP);
  assert.ok(Motion.vx[p]! > 5, 'towards it on the first step');
  for (let i = 0; i < 60 * 5; i++) { answer(); s.step(STEP); }
  assert.ok(Math.hypot(Transform.x[p]! - 26, Transform.z[p]! - 20) < 0.15, `ended at ${Transform.x[p]}, ${Transform.z[p]}`);
  assert.equal(asked, 1);
  run(0.1);
});

test('one click on an enemy: she walks up, finishes it in three or four swings and stays there', () => {
  for (const kind of [0, 1]) {
    const { s, g, p } = arena(1, 7 + kind, []), e = spawnTallowed(g, 26, 20, 1, kind), from = g.events.head;
    Motion.mass[e] = 1e5;
    tap(g, Button.Move, 26, 20, e);
    let t = 0;
    while (!g.world.has(e, Corpse) && t++ < 600) s.step(STEP);
    const swings = count(g, from, Ev.Cast, SkillId.Reap);
    assert.ok(swings >= 3 && swings <= (kind ? 5 : 4), `kind ${kind}: ${swings} swings`);
    for (let i = 0; i < 60; i++) s.step(STEP);
    assert.equal(P.act, 0); assert.equal(P.target, 0); assert.ok(Math.abs(Motion.vx[p]!) < 1e-6);
  }
});

test('dragging the held pointer away from an enemy that is still standing lets go of it', () => {
  const { g, p, run } = arena(1, 7, []), e = post(g, 22, 20, 1e6);
  press(g, Button.Move, 22, 20, e); run(1);
  assert.notEqual(P.target, 0);
  g.input.hover = 0; g.input.aimX = 23.2; run(0.5);
  assert.notEqual(P.target, 0, 'a hand that wobbles keeps it');
  g.input.aimX = 12; run(0.7);
  assert.equal(P.target, 0); assert.ok(Transform.x[p]! < 18.5, `still at ${Transform.x[p]}`);
});

test('she keeps to her target when another one comes nearer, and goes on to the next while the button is held', () => {
  const { s, g } = arena(1, 7, []), a = post(g, 21.8, 20, 30), b = post(g, 21.2, 21.6, 30);
  press(g, Button.Move, 21.8, 20, a); s.step(STEP);
  Transform.x[b] = 20.9; Transform.z[b] = 20.9;
  assert.equal(g.world.deref(P.target), a);
  let t = 0; while (!g.world.has(a, Corpse) && t++ < 400) { s.step(STEP); if (!g.world.has(a, Corpse)) assert.equal(g.world.deref(P.target), a); }
  g.input.hover = 0; g.input.aimX = 21.2; g.input.aimZ = 21;
  while (!g.world.has(b, Corpse) && t++ < 800) s.step(STEP);
  assert.ok(g.world.has(b, Corpse));
});

test('the blow lands when the clip shows it', () => {
  const { s, g, run } = arena(), e = post(g, 21.6, 20);
  tap(g, Button.Move, 21.6, 20, e);
  const times: number[] = [];
  let last = Health.hp[e]!, begun = g.time;
  const r = g.events.reader();
  while (times.length < 3) { s.step(STEP); while (r.next()) if (g.events.type[r.i] === Ev.Cast) begun = g.time - STEP; if (Health.hp[e]! < last) { last = Health.hp[e]!; times.push(g.time - begun); } }
  times.forEach((t, i) => assert.ok(Math.abs(t - REAP.contact[i]!) < 0.02, `swing ${i} at ${t}`));
  release(g, Button.Move); run(0.1);
});

test('shift: she swings on the spot towards the pointer', () => {
  const { s, g, p } = arena(), from = g.events.head, x = Transform.x[p]!;
  press(g, Button.Stand | Button.Move, 20, 30);
  for (let i = 0; i < 60; i++) s.step(STEP);
  assert.ok(count(g, from, Ev.Cast, SkillId.Reap) >= 2);
  assert.equal(Transform.x[p], x);
  assert.ok(Transform.z[p]! - 20 < 1, 'only the small step of the swing');
});

test('a skill pressed during a swing waits for the blow; pressed too early it is forgotten', () => {
  const { s, g, run } = arena(), e = post(g, 21.6, 20);
  tap(g, Button.Move, 21.6, 20, e); s.step(STEP); run(0.05);
  const hp = Health.hp[e]!;
  let from = g.events.head;
  tap(g, Button.Lance, 25, 20); s.step(STEP);
  assert.equal(P.act, SkillId.Reap);
  let n = 0; while (P.act === SkillId.Reap && n++ < 60) s.step(STEP);
  assert.equal(P.act, SkillId.Lance); assert.ok(Health.hp[e]! < hp); assert.ok(n * STEP < 0.2);
  assert.equal(count(g, from, Ev.Cast, SkillId.Lance), 1);

  // Dawnfall's wind-up is 0.6 s, longer than the buffer.
  const b = arena(6); b.g.ps.flame = 100;
  tap(b.g, Button.Dawnfall, 25, 20); b.s.step(STEP); b.run(0.1);
  from = b.g.events.head;
  tap(b.g, Button.Lance, 25, 20); b.run(1.4);
  assert.equal(count(b.g, from, Ev.Cast, SkillId.Lance), 0);
});

test('the step cancels a wind-up, which then costs nothing', () => {
  const { s, g, p, run } = arena(3); g.ps.flame = 60;
  const e = post(g, 21.6, 20);
  tap(g, Button.Snuff, 21.6, 20, e); s.step(STEP); run(0.2);
  assert.equal(P.act, SkillId.Snuff);
  const x = Transform.x[p]!;
  tap(g, Button.Wickstep, 10, 20); s.step(STEP);
  assert.equal(P.act, SkillId.Wickstep); assert.ok(Transform.x[p]! < x - 0.25);
  run(0.6);
  assert.equal(g.ps.flame, 60); assert.equal(g.ps.cooldown[SkillId.Snuff], 0); assert.ok(Health.hp[e]! > 980, 'only singed by the fire line');
});

test('walking cuts the end of a swing, never its blow, and does not make the next swing come sooner', () => {
  const { s, g, p } = arena(), e = post(g, 21.6, 20);
  tap(g, Button.Move, 21.6, 20, e); s.step(STEP);
  const start = g.time;
  tap(g, Button.Move, 10, 20);
  let n = 1; while (P.act === SkillId.Reap && n++ < 60) s.step(STEP);
  assert.ok(Health.hp[e]! < 1000, 'the blow landed'); assert.ok(g.time - start < 0.25);
  assert.ok(Motion.vx[p]! < -5, 'and she is running');
  const hp = Health.hp[e]!, from = g.events.head;
  tap(g, Button.Move, 21.6, 20, e);
  while (count(g, from, Ev.Cast) === 0) s.step(STEP);
  assert.ok(g.time - start >= REAP.total[0]! - 0.02);
  assert.ok(stepsUntilHurt(s, e) > 0); assert.ok(Health.hp[e]! < hp);
});

test('stunned she does nothing; dead she does nothing; getting up she is herself again', () => {
  const { s, g, p, run } = arena(), x = Transform.x[p]!;
  stun(g, p, 0.5); press(g, Button.Move, 30, 20); run(0.4);
  assert.equal(Transform.x[p], x);
  run(0.5); assert.ok(Transform.x[p]! > x + 1);
  g.ps.dead = true; const at = Transform.x[p]!; run(0.3); assert.equal(Transform.x[p], at);
  g.ps.dead = false; Health.hp[p] = 50; run(0.3); assert.ok(Transform.x[p]! > at + 1);
  s.step(STEP);
});

test('hit-stop slows the world for the promised time, and a crowd cannot freeze it', () => {
  const { s, g } = arena(), e = post(g, 21.6, 20);
  tap(g, Button.Move, 21.6, 20, e);
  let hp = Health.hp[e]!;
  while (Health.hp[e] === hp) s.step(STEP);
  let slow = 0, before = g.time;
  for (let i = 0; i < 20; i++) { s.step(STEP); if (g.time - before < STEP / 2) slow++; before = g.time; }
  assert.ok(slow >= 2 && slow <= 3, `${slow} steps for a light blow`);
  for (let i = 0; i < 12; i++) post(g, 20 + Math.sin(i / 2) * 1.8, 20 + Math.cos(i / 2) * 1.8, 1e6);
  press(g, Button.Stand | Button.Move, 21.6, 20);
  const t = g.time; for (let i = 0; i < 600; i++) s.step(STEP);
  const lost = 1 - (g.time - t) / 10;
  assert.ok(lost < 0.13, `${(lost * 100).toFixed(1)}% of the time stopped`);
  hp = 0;
});

/** The Sin-Eater's other ways: each does what it says, ends, and leaves nothing behind. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Corpse, Fighter, Health, Motion, Projectile, Status, Transform, Zone } from '../../src/game/components.ts';
import { damage, die } from '../../src/game/damage.ts';
import { CRUMBS, CRUST, POURED, SINS, SMALL, SWALLOWED, THEIRS } from '../../src/game/data/eater.ts';
import { Button, type Game } from '../../src/game/game.ts';
import { Bar, ClassId, SkillId } from '../../src/game/ids.ts';
import { owesFor } from '../../src/game/player/kits/eater.ts';
import { mouths, small, swelling, theirs } from '../../src/game/player/kits/eater2.ts';
import { sins } from '../../src/game/player/sins.ts';
import { resetPlayerState } from '../../src/game/player/state.ts';
import { takeWays } from '../../src/game/ways.ts';
import { arena, post, tap } from './arena.ts';

const room = (...places: number[]) => { const a = arena(6, 7, [], ClassId.Eater); takeWays(a.g, ...places); a.g.rng.next = () => 0.5; a.g.rng.range = (x, y) => (x + y) / 2; Fighter.power[a.g.player] = 1; a.g.ps.flame = 100; return a; };
const lost = (e: number) => Health.max[e]! - Health.hp[e]!;
const near = (a: number, b: number, e = 0.05) => assert.ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), `${a} is not ${b}`);
const carry = (n: number) => { sins.count = n; sins.deals = 1 + SINS.harder * n; };
const said = (g: Game, from: number, skill: number, what: number) => { let n = 0; for (let i = from; i < g.events.head; i++) { const k = i % 1024; if (g.events.type[k] === Ev.Impact && g.events.c[k] === skill && g.events.b[k] === what) n++; } return n; };
const crumbs = (g: Game) => { const q = g.world.query(Transform, Zone); let n = 0; for (let i = 0; i < q.count; i++) if (Zone.skill[q.ids[i]!] === SkillId.CrustWay) n++; return n; };

test('Crust, the other way: it lies on the ground, whoever comes to it stops once, and owes for it', () => {
  const { g, run, p } = room(Bar.Second), a = post(g, 25, 20), b = post(g, 25.8, 21), late = post(g, 25, 26); for (const e of [a, b]) Motion.mass[e] = 1;
  tap(g, Button.Second, 25, 20, a); run(0.9);
  assert.equal(crumbs(g), 1); near(lost(a), CRUMBS.damage, 0.1); near(lost(b), CRUMBS.damage, 0.1); assert.ok(Status.stunUntil[a]! > g.time - 0.2); assert.ok(owesFor(g, a) > 4 && owesFor(g, b) > 4); near(g.ps.flame, 100 - CRUMBS.cost, 0.05);
  const till = Status.stunUntil[a]!; run(1.5); assert.equal(Status.stunUntil[a], till, 'nobody stops twice');
  Transform.x[late] = 25.5; Transform.z[late] = 20; run(0.2); assert.ok(owesFor(g, late) > 5); assert.equal(lost(late), 0);
  const had = sins.count; Health.hp[a] = 0; die(g, a, p, 0, 0); run(0.1); assert.equal(sins.count, had + CRUST.eats);
  run(CRUMBS.life); assert.equal(crumbs(g), 0);
  for (let k = 0; k < 6; k++) { g.ps.flame = 100; tap(g, Button.Second, 24 + k, 24); run(0.5); } run(0.7); assert.ok(crumbs(g) <= CRUMBS.most);
});

test('Second Helping, the other way: everything goes out, by how much it was, and the bowl is empty', () => {
  const { g, run, p } = room(Bar.Q), a = post(g, 22, 20, 5000), b = post(g, 20, 27, 5000); Motion.mass[a] = 1;
  tap(g, Button.Q, 22, 20); run(0.4); near(lost(a), POURED.damage, 0.06); assert.ok(Transform.x[a]! > 22.3); assert.equal(lost(b), 0); assert.ok(owesFor(g, a) > 0);
  run(1); g.ps.cooldown.fill(0); g.ps.flame = 100; Transform.x[a] = 22; carry(8); const was = lost(a); tap(g, Button.Q, 22, 20); run(0.4);
  near(lost(a) - was, (POURED.damage + POURED.each * 8) * (1 + SINS.harder * 8), 0.06); assert.equal(sins.count, 0); void p;
});

test('Let It Lie, the other way: he takes it in among the others and goes off, or sooner when he is finished', () => {
  const { g, run, p } = room(Bar.W), a = post(g, 24, 20, 5000), b = post(g, 27, 20, 5000), far = post(g, 24, 32, 5000); Motion.mass[a] = 1;
  carry(8); tap(g, Button.W, 24, 20, a); run(0.4); assert.equal(sins.count, 4); assert.ok(swelling(g, a) > 0); assert.equal(swelling(g, b), -1);
  run(1.4); assert.ok(Transform.x[a]! > 25.4, `${Transform.x[a]}`); assert.equal(lost(b), 0);
  run(1.5); assert.equal(swelling(g, a), -1); const one = SWALLOWED.damage + SWALLOWED.each * 4; assert.ok(lost(b) >= one, `${lost(b)} ${one}`); assert.ok(lost(a) >= one * SWALLOWED.own); assert.equal(lost(far), 0); assert.equal(mouths.ref.every((r) => r === 0), true);
  g.ps.cooldown.fill(0); g.ps.flame = 100; carry(8); const was = lost(b); tap(g, Button.W, Transform.x[a]!, 20, a); run(0.4); Health.hp[a] = 0; die(g, a, p, 0, 0); run(0.1); assert.ok(lost(b) > was, 'he goes off at once');
});
test('Let It Lie, the other way: with nobody there it costs nothing', () => {
  const { g, run } = room(Bar.W); carry(6); tap(g, Button.W, 24, 20); run(0.6); assert.equal(sins.count, 6); assert.equal(g.ps.flame, 100); assert.equal(g.ps.cooldown[SkillId.LetLie], 0);
});

test('On My Head, the other way: what is meant for them falls on those in the light, and less of it on them', () => {
  const { g, run, p } = room(Bar.E), a = post(g, 21.5, 20), b = post(g, 23, 21), dark = post(g, 20, 38), at = g.events.head;
  tap(g, Button.E, 21, 20); run(0.3); assert.ok(theirs.until > g.time);
  const hp = Health.hp[p]!, own = g.ps.stats[3]! / 100, less = (1 - THEIRS.less) * (1 + SINS.worse * sins.count); damage(g, p, a, 20, 0, 1, 0, 0); near(hp - Health.hp[p]!, 20 * less * (1 - own), 0.03); run(0.1);
  assert.equal(sins.count, 1); assert.equal(said(g, at, SkillId.OnMyHeadWay, 1), 2); assert.ok(lost(a) >= THEIRS.damage + 20 * THEIRS.back * 0.9, `${lost(a)}`); assert.ok(lost(b) > THEIRS.damage); assert.equal(lost(dark), 0);
  run(THEIRS.life); assert.equal(theirs.until, 0); near(sins.takes, 1 + SINS.worse * sins.count, 0.001); const now = lost(a); damage(g, p, a, 5, 0, 1, 0, 0); run(0.1); assert.equal(lost(a), now); assert.ok(g.ps.cooldown[SkillId.OnMyHead]! > 0);
});

test('The Whole Table, the other way: it stays, and whoever is finished near it is eaten', () => {
  const { g, run, p } = room(Bar.R), a = post(g, 23, 20, 50), b = post(g, 22, 22, 5000), far = post(g, 20, 30, 50), at = g.events.head;
  tap(g, Button.R, 21, 20); run(1.1); assert.ok(small.until > g.time); assert.ok(g.ps.flame < 5); assert.ok(lost(b) > 0);
  Health.hp[p] = 50; const had = sins.count, was = lost(b); Health.hp[a] = 0; die(g, a, p, 0, 0); run(0.1);
  assert.equal(sins.count, had + 1); assert.ok(Health.hp[p]! > 50); assert.ok(lost(b) - was >= 100 * SMALL.eatenPerFlame * 0.9, `${lost(b) - was}`); assert.equal(said(g, at, SkillId.TableWay, 1), 1);
  Health.hp[far] = 0; die(g, far, p, 0, 0); run(0.1); assert.equal(sins.count, had + 1);
  run(SMALL.life); assert.equal(small.until, 0); const end = lost(b); run(2); assert.equal(lost(b), end);
});

test('everything of the other ways is gone when they get up again', () => {
  const { g, run, p } = room(Bar.Second, Bar.Q, Bar.W, Bar.E, Bar.R); const a = post(g, 24, 20, 5000); post(g, 26, 20, 5000);
  for (const b of [Button.R, Button.E, Button.Second, Button.W]) { g.ps.flame = 100; tap(g, b, 24, 20, a); run(b === Button.R ? 1.1 : 0.7); }
  assert.ok(small.until > 0 && theirs.until > 0 && crumbs(g) > 0 && swelling(g, a) > 0);
  resetPlayerState(g); run(1 / 60); assert.ok(small.until === 0 && theirs.until === 0 && swelling(g, a) === -1); assert.equal(crumbs(g), 0); assert.equal(sins.takes, 1); assert.equal(g.world.query(Transform, Projectile).count, 0); assert.ok(!g.world.has(p, Corpse));
});

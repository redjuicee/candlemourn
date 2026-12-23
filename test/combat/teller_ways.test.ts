/** The Teller's other ways: each does what it says, ends, and leaves nothing behind. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Corpse, Fighter, Health, Model, Motion, Projectile, Status, Transform, Zone } from '../../src/game/components.ts';
import { damage, die } from '../../src/game/damage.ts';
import { COURT, PACKED, SHROUD, SMEARED, TELL, TIED } from '../../src/game/data/teller.ts';
import { Button, type Game } from '../../src/game/game.ts';
import { Bar, ClassId, SkillId } from '../../src/game/ids.ts';
import { smoked } from '../../src/game/player/kits/teller.ts';
import { court, pack, shroud, smear, tie2 } from '../../src/game/player/kits/teller2.ts';
import { refreshStats, resetPlayerState } from '../../src/game/player/state.ts';
import { unseen } from '../../src/game/player/unseen.ts';
import { takeWays } from '../../src/game/ways.ts';
import { arena, post, release, spawnTallowed, tap } from './arena.ts';

const plain = (g: Game) => { g.rng.next = () => 0.5; g.rng.range = (a, b) => (a + b) / 2; Fighter.power[g.player] = 1; g.ps.flame = 100; };
const room = (...places: number[]) => { const a = arena(6, 7, [], ClassId.Teller); takeWays(a.g, ...places); plain(a.g); return a; };
const near = (a: number, b: number, e = 0.05) => assert.ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), `${a} is not ${b}`);
const lost = (e: number, of = 1000) => of - Health.hp[e]!;
const said = (g: Game, from: number, skill: number, what: number) => { let n = 0; for (let i = from; i < g.events.head; i++) { const k = i % 1024; if (g.events.type[k] === Ev.Impact && g.events.c[k] === skill && g.events.b[k] === what) n++; } return n; };
const shots = (g: Game) => { const q = g.world.query(Transform, Projectile); return q.count; }, zones = (g: Game) => g.world.query(Transform, Zone).count;

test('Smoke, the other way: nobody knows where she is, the bee that leaves it hits harder and carries it along, and then they do', () => {
  const { g, run } = room(Bar.Second), e = post(g, 26, 20), by = post(g, 27.5, 20), at = g.events.head;
  tap(g, Button.Second, 26, 20); run(0.4);
  assert.ok(shroud.until > g.time && unseen.until > g.time); near(g.ps.flame, 100 - SHROUD.cost);
  assert.equal(zones(g), 0);
  tap(g, Button.Move, 26, 20, e); run(0.3); release(g, Button.Move); run(0.4);
  near(lost(e), TELL.damage[0]! * SHROUD.first, 0.4);
  assert.ok(smoked(g, e) && smoked(g, by), 'both smell of it');
  assert.equal(shroud.until, 0); assert.equal(unseen.until, 0);
  assert.equal(said(g, at, SkillId.SmokeWay, 1), 1);
  // It ends by itself as well.
  run(SHROUD.rest); g.ps.flame = 100; tap(g, Button.Second, 20, 26); run(0.4); assert.ok(shroud.until > g.time); run(SHROUD.life + 0.1); assert.equal(shroud.until, 0); assert.ok(unseen.until <= g.time);
});

test('Skep, the other way: on her back, wherever she goes, and off again', () => {
  const { g, run, p } = room(Bar.Q), e = post(g, 25, 20);
  tap(g, Button.Q, 25, 20); run(0.35);
  assert.ok(pack.until > g.time); const was = lost(e);
  run(3); assert.ok(lost(e) - was > PACKED.damage * PACKED.bees * 4, `${lost(e)}`);
  // She walks away from him to another one: they come along.
  const far = post(g, 20, 34); Transform.x[p] = 20; Transform.z[p] = 30; run(2); assert.ok(lost(far) > PACKED.damage * 4);
  run(PACKED.life); assert.equal(pack.until, 0); run(2); assert.equal(shots(g), 0);
});

test('Honey, the other way: a blow is half of one, and whoever strikes her sticks and is stung', () => {
  const { g, run, p } = room(Bar.W), e = post(g, 21.2, 20);
  tap(g, Button.W, 25, 20); run(0.4);
  assert.ok(smear.until > g.time); assert.equal(zones(g), 0, 'none of it on the floor');
  const hp = Health.hp[p]!, armour = g.ps.stats[3]! / 100;
  damage(g, p, e, 20, 0, 1, 0, 0); near(hp - Health.hp[p]!, 20 * (1 - SMEARED.less) * (1 - armour), 0.02);
  run(0.1); assert.ok(lost(e) >= SMEARED.damage, `${lost(e)}`); assert.ok(Status.slow[e]! <= SMEARED.speed + 1e-6 && Status.slowUntil[e]! > g.time);
  run(SMEARED.life); assert.equal(smear.until, 0); near(Health.armor[p]!, armour, 0.001);
  refreshStats(g); plain(g); const now = Health.hp[p] = Health.max[p]!; damage(g, p, e, 20, 0, 1, 0, 0); near(now - Health.hp[p]!, 20 * (1 - armour), 0.02);
});

test('Black Ribbon, the other way: what one feels the other feels, once, and the free end goes to the next', () => {
  const { g, run, p } = room(Bar.E), a = post(g, 25, 20), b = post(g, 27, 20), c = post(g, 29, 20);
  tap(g, Button.E, 25, 20, a); run(0.35);
  assert.equal(tie2.n, 2); const before = lost(b);
  damage(g, a, p, 100, 0, 0, 0, 0); run(1 / 60 + 1e-3); run(0.02);
  near(lost(b) - before, 100 * TIED.share, 0.15); assert.equal(lost(c), 0);
  assert.ok(lost(a) < 100 + 100 * TIED.share * 0.5, 'it does not come back again');
  Health.hp[a] = 0; die(g, a, p, 0, 0); run(0.1);
  assert.equal(tie2.n, 2); assert.equal(tie2.ref[1], g.world.ref(c));
  run(TIED.life + TIED.more + 0.5); assert.equal(tie2.until, 0); assert.equal(tie2.n, 0);
});
test('Black Ribbon, the other way: with nobody to tie him to, he feels some of it twice; and it pulls', () => {
  const { g, run, p } = room(Bar.E), a = post(g, 25, 20);
  tap(g, Button.E, 25, 20, a); run(0.35); assert.equal(tie2.n, 1);
  const was = lost(a); damage(g, a, p, 100, 0, 0, 0, 0); run(0.05); near(lost(a) - was, 100 * (1 + TIED.alone), 0.1);
  resetPlayerState(g); assert.equal(tie2.n, 0);
  const x = spawnTallowed(g, 24, 20, 1, 0), y = spawnTallowed(g, 29.5, 20, 1, 0); for (const e of [x, y]) { Health.hp[e] = Health.max[e] = 9999; Motion.mass[e] = 1; } Health.hp[a] = 0; die(g, a, p, 0, 0); run(2.5);
  g.ps.flame = 100; g.ps.cooldown[SkillId.Crape] = 0; tap(g, Button.E, 24, 20, x); run(2);
  assert.ok(Transform.x[y]! - Transform.x[x]! < TIED.long + 0.6, `${Transform.x[y]! - Transform.x[x]!}`);
});

test('The Queen, the other way: she flies with her, goes where the hand is, and the last one is the big one', () => {
  const { g, run } = room(Bar.R), a = post(g, 26, 20), b = post(g, 20, 26), at = g.events.head;
  tap(g, Button.R, 26, 20, a); run(0.7);
  assert.ok(court.until > g.time); near(g.ps.flame, 0, 2);
  run(2); const first = lost(a); assert.ok(first > 100 * COURT.damagePerFlame * 3, `${first}`); assert.equal(lost(b), 0);
  g.input.aimX = 20; g.input.aimZ = 26; g.input.hover = g.world.ref(b); run(0.5); const then = lost(a); run(1); assert.equal(lost(a) - then < first / 2, true); assert.ok(lost(b) > 0);
  run(COURT.life); assert.equal(court.until, 0); assert.equal(said(g, at, SkillId.QueenWay, 2), 1); assert.equal(said(g, at, SkillId.QueenWay, 3), 1);
  const all = lost(b); run(3); near(lost(b), all, 0.02);
});

test('everything of the other ways is gone when she gets up again', () => {
  const { g, run, p } = room(Bar.Second, Bar.Q, Bar.W, Bar.E, Bar.R); const a = post(g, 24, 20); post(g, 26, 20);
  for (const b of [Button.Second, Button.Q, Button.W, Button.E, Button.R]) { g.ps.flame = 100; tap(g, b, 24, 20, a); run(1.3); }
  assert.ok(pack.until > 0 && smear.until > 0 && tie2.until > 0 && court.until > 0);
  resetPlayerState(g);
  assert.ok(pack.until === 0 && smear.until === 0 && tie2.until === 0 && court.until === 0 && shroud.until === 0 && unseen.until === 0);
  near(Health.armor[p]!, g.ps.stats[3]! / 100, 0.001); assert.ok(!g.world.has(a, Corpse) && Model.id[a] !== undefined);
});

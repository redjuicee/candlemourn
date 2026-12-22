/** Somebody else on her side: whom the dead go for, whom their blows hurt, and that nothing counts them among the dead. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Brain, Corpse, Fighter, Health, Model, Motion, Transform } from '../../src/game/components.ts';
import { damage, spawnFighter } from '../../src/game/damage.ts';
import { wake, spawnEnemy, wakePack } from '../../src/game/enemies/index.ts';
import { ctx, Mind, S } from '../../src/game/enemies/mind.ts';
import { ALLIES, CROWD } from '../../src/game/data/enemies.ts';
import { STEP, type Game } from '../../src/game/game.ts';
import { ModelId, Side } from '../../src/game/ids.ts';
import { loadRig } from '../bot/rig.ts';
import { arena, dist, horde, run } from './util.ts';

const ally = (g: Game, x: number, z: number, hp = 1e6, model: number = ModelId.Guest) => {
  const e = spawnFighter(g, model, Side.Mourner, x, z, 0, hp, 0.4, 1e6);
  Fighter.poise[e] = Fighter.poiseLeft[e] = 1e9;
  return e;
};
const lost = (e: number) => Health.max[e]! - Health.hp[e]!;

test('one who is nearer than she is gets the blows, and she does not', () => {
  const a = arena(), { g } = a, him = ally(g, 20, 12), e = spawnEnemy(g, ModelId.TallowedA, 20, 9, 0, -1, 'idle', 1);
  wake(g, e); run(a, 6);
  assert.equal(g.world.deref(Mind.ally[e]!), him);
  assert.ok(lost(him) > 0); assert.equal(lost(a.p), 0);
  assert.ok(dist(e, him) < 2 && Mind.ring[e] === -1);
  assert.equal(ctx.px, Transform.x[a.p]); assert.equal(ctx.target, a.p);
});

test('far from everybody of her company they come to her as ever', () => {
  const a = arena(), { g } = a, him = ally(g, 20, 28), all = horde(g, 8);
  wakePack(g, 1, 20, 14); run(a, 9);
  assert.ok(all.filter((e) => Mind.ally[e] === 0).length >= 6); assert.ok(lost(a.p) > 0); void him;
});

test('whoever hits one of them is gone for, for a while, and then she is again', () => {
  const a = arena(), { g } = a; Health.invuln[a.p] = Infinity;
  const e = spawnEnemy(g, ModelId.TallowedB, 20, 18.2, 0, -1, 'idle', 1), him = ally(g, 23, 17);
  wake(g, e); run(a, 1.5); assert.equal(Mind.ally[e], 0);
  damage(g, e, him, 1, 0, 0, 0, 0); let i = 0;
  while (Mind.ally[e] === 0 && i++ < 90) a.sim.step(STEP);
  assert.equal(g.world.deref(Mind.ally[e]!), him);
  Transform.x[him] = 34; Transform.z[him] = 34;
  i = 0; while (Mind.ally[e] !== 0 && i++ < 60 * (ALLIES.keep1 + 2)) a.sim.step(STEP);
  assert.equal(Mind.ally[e], 0);
});

test('a blow hurts everybody of her side in the shape, her as before, and nobody of the dead', () => {
  const hers = (company: boolean) => {
    const a = arena(3), { g } = a, him = company ? ally(g, 20.5, 20) : -1, e = spawnEnemy(g, ModelId.Tollman, 20, 16.4, 0, -1, 'idle', 1);
    Motion.mass[a.p] = 1e9; wake(g, e);
    let i = 0; while (lost(a.p) === 0 && i++ < 900) a.sim.step(STEP);
    return { a: lost(a.p), b: company ? lost(him) : 0, e: Health.max[e]! - Health.hp[e]! };
  };
  const alone = hers(false), two = hers(true);
  assert.ok(alone.a > 0); assert.equal(two.a, alone.a); assert.equal(two.b, two.a); assert.equal(two.e, 0);
});

test('a headstone draws them from around it; a broken one is forgotten', () => {
  const a = arena(4), { g } = a; Health.invuln[a.p] = Infinity;
  const all = horde(g, 8, 20, 13, 6); wakePack(g, 1, 20, 14); run(a, 4);
  const stone = ally(g, 20, 17.5, 400, ModelId.Headstone); run(a, 1.5);
  assert.ok(all.filter((e) => g.world.deref(Mind.ally[e]!) === stone).length >= 6);
  damage(g, stone, all[0]!, 1e6, 0, 0, 0, 0); run(a, 0.1);
  assert.ok(all.every((e) => Mind.ally[e] === 0 || Brain.state[e] === S.Attack)); assert.ok(g.world.has(stone, Corpse));
  run(a, 3); assert.ok(all.every((e) => Mind.ally[e] === 0));
});

test('company never means more blows in the air, and hounds and Chandlers manage with it too', () => {
  const a = arena(6), { g } = a, him = ally(g, 22, 18), her = ally(g, 18, 18); Health.invuln[a.p] = Infinity;
  const all = [...horde(g, 14), ...[0, 1, 2].map((i) => spawnEnemy(g, ModelId.Wickhound, 12 + i * 4, 8, 0, 1, 'idle', 1)), spawnEnemy(g, ModelId.Chandler, 20, 10, 0, 1, 'idle', 1), spawnEnemy(g, ModelId.Tollman, 26, 12, 0, 1, 'idle', 1)];
  wakePack(g, 1, 20, 14);
  let most = 0; run(a, 25, () => { most = Math.max(most, all.filter((e) => Brain.token[e]).length); });
  assert.equal(most, CROWD.tokens); assert.ok(lost(him) > 0 && lost(her) > 0);
  assert.ok(all.every((e) => Number.isFinite(Transform.x[e]!) && Number.isFinite(Transform.z[e]!)));
});

test('they are not among the dead: not counted, no pennies, no names, no lessons; she walks through them', () => {
  const rig = loadRig(), d = rig.dungeon(5), s = rig.make(5, { ...d, packs: [], spawns: [] }), { g } = s, p = g.player;
  s.step(STEP);
  const x = Transform.x[p]!, z = Transform.z[p]!, him = spawnFighter(g, ModelId.Guest, Side.Mourner, x + 0.1, z, 0, 50, 0.4, 1.2);
  for (let i = 0; i < 30; i++) s.step(STEP);
  assert.equal(s.countEnemies(), 0); assert.equal(s.countBodies(), 1);
  assert.ok(Math.abs(Transform.x[p]! - x) < 1e-4 && Math.abs(Transform.x[him]! - x - 0.1) < 1e-4);
  damage(g, him, -1, 999, 0, 1, 0, 1);
  for (let i = 0; i < 30; i++) s.step(STEP);
  assert.equal(g.level.kills, 0); assert.equal(g.level.finished.length, 0); assert.equal(g.home.tonight.pennies, 0); assert.equal(g.ps.xp, 0); assert.equal(g.ps.level, 1);
  assert.ok(g.world.has(him, Corpse)); assert.equal(Model.flame[him], 0);
});

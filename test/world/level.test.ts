import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_ENTITIES } from '../../src/core/ecs.ts';
import { Ev } from '../../src/core/events.ts';
import { Corpse, Health, Model, Motion, Status, Transform } from '../../src/game/components.ts';
import { damage, spawnFighter } from '../../src/game/damage.ts';
import { STEP } from '../../src/game/game.ts';
import { ModelId, Side } from '../../src/game/ids.ts';
import { Simulation } from '../../src/game/run.ts';
import { newGame } from '../../src/game/state.ts';
import { createLevelSystem } from '../../src/game/systems/level.ts';
import { movementSystem } from '../../src/game/systems/movement.ts';
import { FINISHED, related } from '../../src/game/text.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import type { DungeonData } from '../../src/world/types.ts';

interface Run { s: Simulation; loot: number[]; woken: number[]; spawned: { model: number; pack: number; level: number }[]; bodies: number[] }
function start(d: DungeonData, seed = 3): Run {
  for (let e = 0; e < MAX_ENTITIES; e++) for (const c of [Motion, Status, Transform, Health, Model]) c.clear(e);
  const loot: number[] = [], woken: number[] = [], spawned: Run['spawned'] = [], bodies: number[] = [];
  const system = createLevelSystem({
    spawnEnemy(g, model, x, z, rot, pack, _pose, level) { const e = spawnFighter(g, model, Side.Dead, x, z, rot, 30, model === ModelId.Tollman ? 0.85 : 0.42, 1); spawned.push({ model, pack, level }); bodies.push(e); return e; },
    spawnBoss(g, x, z) { return spawnFighter(g, ModelId.Osmer, Side.Dead, x, z, 0, 2400, 1.05, 60); },
    dropLoot(_g, x, z) { loot.push(x, z); return 1; },
    wakePack(_g, pack) { woken.push(pack); },
  });
  const s = new Simulation(newGame(d, createLocalNav(d), seed), [movementSystem, system]);
  s.g.player = spawnFighter(s.g, ModelId.Mourner, Side.Mourner, d.start.x, d.start.z, d.start.rot, 100, 0.4, 3);
  Motion.ghost[s.g.player] = 1;
  s.init();
  return { s, loot, woken, spawned, bodies };
}
/** Walks the player to a point by path, 5 m/s. Returns how close it came. */
function go(r: Run, x: number, z: number, near = 0.3, max = 60): number {
  const { g } = r.s, p = g.player, path = g.nav.path(0);
  g.nav.requestPath(0, Transform.x[p]!, Transform.z[p]!, x, z, 0.42);
  let k = 0;
  for (let i = 0; i < max * 60 && k < path.count; i++) {
    const dx = path.points[k * 2]! - Transform.x[p]!, dz = path.points[k * 2 + 1]! - Transform.z[p]!, d = Math.hypot(dx, dz);
    if (d < 0.15) { k++; continue; }
    if (Math.hypot(x - Transform.x[p]!, z - Transform.z[p]!) < near) break;
    Motion.vx[p] = dx / d * Math.min(5, d * 60); Motion.vz[p] = dz / d * Math.min(5, d * 60);
    r.s.step(STEP);
  }
  Motion.vx[p] = Motion.vz[p] = 0;
  return Math.hypot(x - Transform.x[p]!, z - Transform.z[p]!);
}
const wait = (r: Run, seconds: number) => { for (let i = 0; i < seconds * 60; i++) r.s.step(STEP); };

test('from the stair to Osmer in every order of the lamps', () => {
  const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  for (let seed = 1; seed <= 12; seed++) {
    const d = generate(seed), order = orders[seed % 6]!, r = start(d), { g } = r.s, reader = g.events.reader(), seen: string[] = [];
    let place = '', walked = 0;
    wait(r, 0.5);
    assert.equal(g.level.place, 'stair');
    assert.ok(r.spawned.length < 40, `${r.spawned.length} at the start`);
    order.forEach((i, n) => {
      const l = d.lamps[i]!;
      assert.equal(g.level.gatesOpen[0], 0);
      assert.ok(go(r, l.x, l.z, 1.9) < 2.2, `seed ${seed}: to ${l.place}`);
      assert.equal(g.level.place, l.place);
      wait(r, 0.6); assert.ok(!g.level.lamps[i]!.lit && g.level.lamps[i]!.progress > 0.3);
      const before = r.spawned.length;
      wait(r, 0.9); assert.ok(g.level.lamps[i]!.lit); assert.equal(g.level.lampsLit, n + 1);
      wait(r, 1.5);
      const wave = r.spawned.slice(before).filter((q) => d.packs![q.pack]!.wave === i).length;
      if (i === 2) assert.ok(wave >= [30, 45, 60][n]!, `${wave} got up as lamp ${n + 1}`); else assert.ok(wave >= 8, `${wave}`);
      assert.ok(r.woken.includes(d.packs!.find((k) => k.wave === i)!.id));
    });
    assert.equal(g.level.gatesOpen[0], 1); assert.equal(g.level.gatesOpen[1], 1);
    Health.hp[g.player] = 20;
    assert.ok(go(r, d.chrism.x, d.chrism.z, 1.4) < 1.8); wait(r, 0.1);
    assert.equal(Health.hp[g.player], 100); assert.ok(g.ps.chrism > g.ps.chrismMax);
    assert.ok(g.level.boss > 0, 'Osmer should be there by now');
    assert.ok(go(r, d.boss.x, d.boss.z, 6) < 6.5); wait(r, 0.1);
    assert.equal(g.level.place, 'keeping'); assert.equal(g.level.gatesOpen[1], 0, 'the door shuts');
    while (reader.next()) { const t = g.events.type[reader.i]!; if (t === Ev.GateClose) seen.push('shut'); }
    assert.deepEqual(seen, ['shut']);
    void place; void walked;
  }
});

test('nothing is made far away, and only a few a step', () => {
  const d = generate(9), r = start(d);
  let last = 0;
  for (let i = 0; i < 60; i++) { r.s.step(STEP); assert.ok(r.spawned.length - last <= 4); last = r.spawned.length; }
  for (const e of r.bodies) assert.ok(Math.hypot(Transform.x[e]! - d.start.x, Transform.z[e]! - d.start.z) < 45);
  assert.ok(r.spawned.every((q) => q.level === 1));
});

test('dying brings you back to the last lamp, and what is finished stays finished', () => {
  const d = generate(6), r = start(d), { g } = r.s, l = d.lamps[1]!;
  go(r, l.x, l.z, 1.9); wait(r, 3);
  const n = r.spawned.length, gone = r.bodies[0]!;
  damage(g, gone, g.player, 1000, 0, 0, 1, 0);
  go(r, d.start.x, d.start.z, 1);
  damage(g, g.player, gone, 1000, 0, 0, 1, 0); r.s.step(STEP);
  assert.equal(g.level.state, 'dead');
  wait(r, 1); g.commands.respawn(); r.s.step(STEP);
  assert.equal(g.level.state, 'playing'); assert.equal(g.ps.dead, false); assert.equal(Health.hp[g.player], 100);
  assert.ok(Math.hypot(Transform.x[g.player]! - l.x, Transform.z[g.player]! - l.z) < 3);
  assert.ok(g.world.has(gone, Corpse)); assert.equal(g.level.lampsLit, 1); assert.ok(r.spawned.length < n + 60);
});

test('dying in front of Osmer opens the door again', () => {
  const d = generate(7), r = start(d), { g } = r.s;
  for (const l of d.lamps) { go(r, l.x, l.z, 1.9); wait(r, 1.5); }
  go(r, d.boss.x, d.boss.z, 6); wait(r, 0.2);
  assert.equal(g.level.gatesOpen[1], 0);
  damage(g, g.player, -1, 1000, 0, 0, 1, 0); wait(r, 0.5); g.commands.respawn(); wait(r, 0.1);
  assert.equal(g.level.gatesOpen[1], 1); assert.equal(g.level.place === 'keeping', false);
  assert.ok(go(r, d.boss.x, d.boss.z, 6) < 6.5); assert.equal(g.level.gatesOpen[1], 0);
});

test('whoever has changed places with a candle outside finds the door open again, and it shuts behind her once more', () => {
  const d = generate(7), r = start(d), { g } = r.s, p = g.player, q = d.gates[1]!, l = Math.hypot(d.boss.x - q.x, d.boss.z - q.z), x = q.x - ((d.boss.x - q.x) / l) * 2.5, z = q.z - ((d.boss.z - q.z) / l) * 2.5;
  for (const l of d.lamps) { go(r, l.x, l.z, 1.9); wait(r, 1.5); }
  go(r, d.boss.x, d.boss.z, 6); wait(r, 0.2); assert.equal(g.level.gatesOpen[1], 0);
  Transform.x[p] = Transform.px[p] = x; Transform.z[p] = Transform.pz[p] = z; wait(r, 0.5);
  assert.notEqual(g.level.place, 'keeping'); assert.equal(g.level.gatesOpen[1], 1);
  assert.ok(go(r, d.boss.x, d.boss.z, 6) < 6.5); assert.equal(g.level.gatesOpen[1], 0);
});

test('chests open once and leave two keepsakes on free floor', () => {
  const d = generate(4), r = start(d);
  d.chests.forEach((c, i) => { assert.ok(go(r, c.x, c.z, 1.6) < 1.9, `chest ${i}: ${Math.hypot(Transform.x[r.s.g.player]! - c.x, Transform.z[r.s.g.player]! - c.z)}`); wait(r, 0.2); });
  assert.equal(r.loot.length, d.chests.length * 4); assert.ok(r.s.g.level.chestsOpen.every((v) => v === 1));
  for (let i = 0; i < r.loot.length; i += 2) assert.ok(r.s.g.nav.free(r.loot[i]!, r.loot[i + 1]!, 0.25));
});

test('names: the first kill, then now and then, never twice, and of the right kind', () => {
  const d = generate(8), r = start(d), { g } = r.s;
  go(r, d.lamps[2]!.x, d.lamps[2]!.z, 1.9); wait(r, 3);
  let kills = 0;
  for (const e of r.bodies) { if (g.world.has(e, Corpse)) continue; damage(g, e, g.player, 1000, 0, 0, 1, 0); kills++; wait(r, 0.5); if (kills === 1) assert.equal(g.level.finished.length, 1); }
  assert.equal(g.level.kills, kills); assert.ok(kills > 60);
  assert.equal(new Set(g.level.finished).size, g.level.finished.length);
  for (let i = 1; i < g.level.finished.length; i++) assert.ok(!related(g.level.finished[i - 1]!, g.level.finished[i]!), 'family straight after one another');
  assert.ok(g.level.finished.length > kills / 14 && g.level.finished.length < kills / 3, `${g.level.finished.length} of ${kills}`);
  assert.ok(g.level.finished.some((i) => FINISHED[i]!.kind !== 'tallowed'));
});

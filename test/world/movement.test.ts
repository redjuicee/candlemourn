import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ev } from '../../src/core/events.ts';
import { MAX_ENTITIES } from '../../src/core/ecs.ts';
import { Motion, Status, Transform } from '../../src/game/components.ts';
import { slow, spawnFighter, stun } from '../../src/game/damage.ts';
import { ModelId, Side } from '../../src/game/ids.ts';
import { Simulation } from '../../src/game/run.ts';
import { newGame } from '../../src/game/state.ts';
import { STEP } from '../../src/game/game.ts';
import { movementSystem } from '../../src/game/systems/movement.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { generate } from '../../src/world/gen.ts';
import type { DungeonData } from '../../src/world/types.ts';
import { flatDungeon } from '../harness.ts';

/** Components are shared by every world in the process, so wipe what the last test left. */
const start = (d: DungeonData) => { for (let e = 0; e < MAX_ENTITIES; e++) { Motion.clear(e); Status.clear(e); Transform.clear(e); } const s = new Simulation(newGame(d, createLocalNav(d), 5), [movementSystem]); s.init(); return s; };
const body = (s: Simulation, x: number, z: number, r = 0.45, m = 1) => spawnFighter(s.g, ModelId.TallowedA, Side.Dead, x, z, 0, 100, r, m);
/** Two rooms and a doorway 4 m wide between them. */
function doorway() { const d = flatDungeon(); for (let x = 0; x < 40; x++) for (let z = 19; z < 21; z++) if (x < 18 || x >= 22) { d.tile[z * 40 + x] = 2; d.blocked[z * 40 + x] = 1; d.opaque[z * 40 + x] = 1; } return d; }

test('walks at the speed asked for, slides along a wall, stops in a corner', () => {
  const s = start(flatDungeon()), e = body(s, 20, 20);
  for (let i = 0; i < 60; i++) { Motion.vx[e] = 4; s.step(STEP); }
  assert.ok(Math.abs(Transform.x[e]! - 24) < 0.05 && Motion.blocked[e] === 0);
  Transform.x[e] = 37; Transform.z[e] = 20;
  for (let i = 0; i < 60; i++) { Motion.vx[e] = 4; Motion.vz[e] = 3; s.step(STEP); }
  assert.ok(Math.abs(Transform.x[e]! - 38.55) < 0.05, `${Transform.x[e]}`); assert.ok(Math.abs(Transform.z[e]! - 23) < 0.1, `${Transform.z[e]}`); assert.equal(Motion.blocked[e], 0);
  for (let i = 0; i < 400; i++) { Motion.vx[e] = 4; Motion.vz[e] = 3; s.step(STEP); }
  assert.equal(Motion.blocked[e], 1); assert.ok(s.g.nav.free(Transform.x[e]!, Transform.z[e]!, 0.4));
});

test('a dash cannot cross a wall', () => {
  const s = start(doorway()), e = body(s, 10, 17);
  Motion.ghost[e] = 2;
  for (let i = 0; i < 40; i++) { Motion.vz[e] = 60; s.step(STEP); }
  assert.ok(Transform.z[e]! < 18.7);
});

test('knockback carries a body and dies down; stun and slow hold it', () => {
  const s = start(flatDungeon()), e = body(s, 10, 20), f = body(s, 10, 30), h = body(s, 10, 10);
  Motion.kx[e] = 9; stun(s.g, f, 10); slow(s.g, h, 0.5, 10);
  for (let i = 0; i < 90; i++) { Motion.vx[f] = 3; Motion.vx[h] = 3; s.step(STEP); }
  assert.ok(Math.abs(Transform.x[e]! - 11) < 0.12, `${Transform.x[e]}`); assert.equal(Motion.kx[e], 0);
  assert.equal(Transform.x[f], 10); assert.ok(Math.abs(Transform.x[h]! - 12.25) < 0.05);
});

test('the heavy push the light, ghosts push nobody', () => {
  const s = start(flatDungeon()), big = body(s, 20, 20, 1, 12), small = body(s, 21.6, 20.05), ghost = body(s, 20.3, 20.3);
  Motion.ghost[ghost] = 1;
  for (let i = 0; i < 90; i++) { Motion.vx[big] = 1.5; s.step(STEP); }
  assert.ok(Transform.x[big]! > 22 && Transform.x[small]! > Transform.x[big]! + 0.9 || Math.abs(Transform.z[small]! - Transform.z[big]!) > 1.2);
  assert.ok(Math.abs(Transform.x[ghost]! - 20.3) < 1e-5);
});

test('eighty in a doorway: they get through, nobody ends up in a wall, and a jam does not shiver', () => {
  const d = doorway(), s = start(d), out = new Float32Array(2), ids: number[] = [];
  for (let i = 0; i < 80; i++) ids.push(body(s, 12 + (i % 16), 5 + Math.floor(i / 16) * 1.1, i % 20 === 0 ? 1 : 0.45, i % 20 === 0 ? 8 : 1));
  const drive = (gx: number, gz: number, steps: number, check: boolean) => {
    let turns = 0, worst = 1;
    const lx = new Float32Array(1024), lz = new Float32Array(1024), vx = new Float32Array(1024), vz = new Float32Array(1024);
    for (let i = 0; i < steps; i++) {
      s.g.nav.setGoal(gx, gz);
      for (const e of ids) { const far = s.g.nav.flow(Transform.x[e]!, Transform.z[e]!, out); const v = far > 1.2 ? 3 : 0; Motion.vx[e] = out[0]! * v; Motion.vz[e] = out[1]! * v; lx[e] = Transform.x[e]!; lz[e] = Transform.z[e]!; }
      s.step(STEP);
      for (const e of ids) {
        const r = Motion.radius[e]!, X = Transform.x[e]!, Z = Transform.z[e]!, dx = X - lx[e]!, dz = Z - lz[e]!;
        assert.ok(Number.isFinite(X)); worst = Math.min(worst, s.g.nav.free(X, Z, r) ? 1 : 0);
        assert.ok(Math.hypot(dx, dz) < 0.13, `jump of ${Math.hypot(dx, dz)}`);
        // Shivering: turning right back at more than half a metre a second.
        if (check && dx * vx[e]! + dz * vz[e]! < 0 && Math.hypot(dx, dz) > 0.5 * STEP && Math.hypot(vx[e]!, vz[e]!) > 0.5 * STEP) turns++;
        vx[e] = dx; vz[e] = dz;
      }
    }
    assert.equal(worst, 1, 'somebody was in a wall');
    return turns / steps / ids.length;
  };
  drive(20, 34, 900, false);
  const through = ids.filter((e) => Transform.z[e]! > 21).length;
  assert.ok(through > 70, `${through} of 80 came through in 15 s`);
  const shiver = drive(20, 34, 600, true);
  let near = 0;
  for (const a of ids) for (const b of ids) if (a < b) { const need = Motion.radius[a]! + Motion.radius[b]!, dd = Math.hypot(Transform.x[a]! - Transform.x[b]!, Transform.z[a]! - Transform.z[b]!); if (dd < need * 0.6) near++; }
  console.log(`${through} of 80 through the door in 15 s; ${(shiver * 100).toFixed(2)}% of body steps turn back; ${near} pairs deep in each other`);
  assert.ok(shiver < 0.01); assert.ok(near < 8, `${near}`);
});

test('steps are heard by distance walked', () => {
  const s = start(flatDungeon()), r = s.g.events.reader(), e = body(s, 10, 20);
  for (let i = 0; i < 120; i++) { Motion.vx[e] = 4; s.step(STEP); }
  let n = 0, foot = -1;
  while (r.next()) if (s.g.events.type[r.i] === Ev.Step) { n++; assert.notEqual(s.g.events.c[r.i], foot); foot = s.g.events.c[r.i]!; }
  assert.ok(n >= 8 && n <= 11, `${n}`);
});

test('the eight steps lower whoever walks down them, and the sill lifts them again', () => {
  const d = generate(1), s = start(d), out = new Float32Array(2), e = body(s, d.chrism.x, d.chrism.z);
  s.g.nav.setGate(1, true); s.g.nav.nearestFree(d.chrism.x, d.chrism.z, 0.45, out); Transform.x[e] = out[0]!; Transform.z[e] = out[1]!;
  let low = 0;
  for (let i = 0; i < 1500; i++) { s.g.nav.setGoal(d.boss.x, d.boss.z); s.g.nav.flow(Transform.x[e]!, Transform.z[e]!, out); Motion.vx[e] = out[0]! * 4; Motion.vz[e] = out[1]! * 4; s.step(STEP); low = Math.min(low, Transform.y[e]!); }
  assert.ok(Math.hypot(Transform.x[e]! - d.boss.x, Transform.z[e]! - d.boss.z) < 1.5); assert.ok(low < -0.3 && low > -0.45, `${low}`); assert.ok(Math.abs(Transform.y[e]!) < 0.01);
});

test('a step with eighty bodies is cheap and allocates nothing', () => {
  const s = start(doorway());
  for (let i = 0; i < 80; i++) { const e = body(s, 14 + (i % 12), 5 + Math.floor(i / 12) * 1.1); Motion.vz[e] = 2; }
  for (let i = 0; i < 1500; i++) s.step(STEP);
  const before = process.memoryUsage().heapUsed, t = performance.now();
  for (let i = 0; i < 3000; i++) s.step(STEP);
  const ms = (performance.now() - t) / 3000, grown = (process.memoryUsage().heapUsed - before) / 3000;
  console.log(`movement: ${ms.toFixed(3)} ms a step, ${grown.toFixed(0)} bytes`);
  assert.ok(ms < 0.8); assert.ok(grown < 1000, `${grown}`);
});

test('a Monitor pushed into a gap between two coat racks, just a metre wide, comes out on her side', () => {
  const d = generate(206, 3), s = start(d), { nav } = s.g, e = body(s, 40.5439, 102.696, 0.7, 8), way = new Float32Array(2);
  nav.setGoal(33, 94.3);
  let left = nav.flow(Transform.x[e]!, Transform.z[e]!, way);
  for (let i = 0; i < 900 && left > 3; i++) {
    left = nav.flow(Transform.x[e]!, Transform.z[e]!, way);
    Motion.vx[e] = Motion.vx[e]! * 0.85 + way[0]! * 0.234; Motion.vz[e] = Motion.vz[e]! * 0.85 + way[1]! * 0.234; s.step(STEP);
  }
  assert.ok(left <= 3, `still ${left} m to go, at ${Transform.x[e]}, ${Transform.z[e]}`);
});

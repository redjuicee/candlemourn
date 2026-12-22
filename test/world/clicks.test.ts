import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_ENTITIES } from '../../src/core/ecs.ts';
import { Rng } from '../../src/core/math.ts';
import { Motion, Transform } from '../../src/game/components.ts';
import { PLAYER } from '../../src/game/data/skills.ts';
import { Button, STEP } from '../../src/game/game.ts';
import { playerSystem, spawnPlayer } from '../../src/game/player/player.ts';
import { resetPlayerState } from '../../src/game/player/state.ts';
import { Simulation } from '../../src/game/run.ts';
import { newGame } from '../../src/game/state.ts';
import { movementSystem } from '../../src/game/systems/movement.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { NavCore } from '../../src/world/navcore.ts';
import type { DungeonData } from '../../src/world/types.ts';

const r = PLAYER.radius;
/** Spots, `per` to a metre, that a body of her size can walk to from the start. */
function walkable(d: DungeonData, nav: { free(x: number, z: number, r: number): boolean }, per: number) {
  const W = d.w * per + 1, H = d.h * per + 1, seen = new Uint8Array(W * H), q = [Math.round(d.start.z * per) * W + Math.round(d.start.x * per)], out: number[] = [];
  seen[q[0]!] = 1;
  while (q.length) {
    const n = q.pop()!, a = n % W, b = Math.floor(n / W);
    out.push(a / per, b / per);
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const m = (b + j) * W + a + i; if (!seen[m] && nav.free((a + i) / per, (b + j) / per, r)) { seen[m] = 1; q.push(m); } }
  }
  return out;
}

test('one click anywhere on walkable floor, from anywhere, takes her there', () => {
  let clicks = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const d = generate(seed), nav = createLocalNav(d), rng = new Rng(seed);
    for (let i = 0; i < d.gates.length; i++) nav.setGate(i, true);
    for (const c of [Motion, Transform]) for (let e = 0; e < MAX_ENTITIES; e++) c.clear(e);
    const g = newGame(d, nav, seed), sim = new Simulation(g, [playerSystem, movementSystem]);
    sim.init(); const p = spawnPlayer(g), floor = walkable(d, nav, 4), n = floor.length / 2;
    assert.ok(n > 5000, `seed ${seed}: only ${n} spots`);
    for (let k = 0; k < 60; k++) {
      const a = rng.int(0, n) * 2, b = rng.int(0, n) * 2, x = floor[b]!, z = floor[b + 1]!;
      resetPlayerState();
      Transform.x[p] = floor[a]!; Transform.z[p] = floor[a + 1]!; Motion.vx[p] = Motion.vz[p] = 0;
      g.input.aimX = x; g.input.aimZ = z; g.input.pressed = Button.Move; g.input.held = 0;
      const first = Math.hypot(x - floor[a]!, z - floor[a + 1]!);
      if (first < 0.5) continue;
      for (let i = 0; i < 30; i++) sim.step(STEP);
      const from = `seed ${seed}: from ${floor[a]}, ${floor[a + 1]} to ${x}, ${z}`;
      assert.ok(Math.hypot(Transform.x[p]! - floor[a]!, Transform.z[p]! - floor[a + 1]!) > Math.min(0.4, first * 0.5), `${from}: she stands still`);
      let left = 60 * 60;
      while (left-- > 0 && Math.hypot(Transform.x[p]! - x, Transform.z[p]! - z) > 0.3) sim.step(STEP);
      assert.ok(left > 0, `${from}: stops at ${Transform.x[p]!.toFixed(2)}, ${Transform.z[p]!.toFixed(2)}`);
      clicks++;
    }
  }
  assert.ok(clicks > 1000, `${clicks}`);
});

test('a spot that was cut off from the rest of the path field', () => {
  // Beside the words on the wall of the Cloister Well: the nearest place on the field had no way on from it.
  const d = generate(7), nav = new NavCore(d);
  nav.setGate(0, true); nav.setGate(1, true);
  for (const [x, z] of [[72.6, 57.6], [72.5, 57.5], [72.7, 57.7]] as const) {
    if (!nav.free(x, z, 0.4)) continue;
    const n = nav.path(x, z, d.boss.x, d.boss.z, 0.4);
    assert.ok(n > 1 && Math.hypot(nav.points[n * 2 - 2]! - d.boss.x, nav.points[n * 2 - 1]! - d.boss.z) < 0.6, `${n} points from ${x}, ${z}`);
  }
});

test('nowhere she can stand is cut off from the path field, in 240 levels', () => {
  for (let seed = 1; seed <= 240; seed++) {
    const d = generate(seed), nav = new NavCore(d);
    for (let i = 0; i < d.gates.length; i++) nav.setGate(i, true);
    const at = walkable(d, nav, 4), field = new Set<number>(), half = walkable(d, nav, 2);
    for (let i = 0; i < half.length; i += 2) field.add(half[i + 1]! * 2 * 4096 + half[i]! * 2);
    for (let i = 0; i < at.length; i += 2) {
      const x = at[i]!, z = at[i + 1]!, a = Math.round(x * 2), b = Math.round(z * 2);
      let way = false;
      for (let j = -2; j <= 2 && !way; j++) for (let k = -2; k <= 2 && !way; k++) way = field.has((b + j) * 4096 + a + k) && nav.lineClear(x, z, (a + k) / 2, (b + j) / 2, r);
      assert.ok(way, `seed ${seed}: ${x}, ${z} is a pocket`);
    }
  }
});

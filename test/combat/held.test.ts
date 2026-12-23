/** The held left button when what it was pressed on can't be got at: it goes on meaning something, at once. In the empty room with walls of its own, and in the real abbey. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Health, Loot, Transform } from '../../src/game/components.ts';
import { Button, STEP, type Game } from '../../src/game/game.ts';
import { ClassId, Rarity } from '../../src/game/ids.ts';
import { P } from '../../src/game/player/state.ts';
import { dropLoot } from '../../src/game/systems/loot.ts';
import { newSave } from '../../src/game/save.ts';
import { night } from '../home/night.ts';
import { arena, post, press, release } from './arena.ts';

/** A wall across the room at x 22..23, without a way round, and a worker that answers after a few steps with the nearest place that can be reached. */
function walled(cls = 0) {
  const a = arena(1, 7, [], cls), { g, p } = a, inWall = (x: number, r: number) => x + r > 22 && x - r < 23, free = g.nav.free;
  const clear = (x0: number, z0: number, x1: number, z1: number, r: number) => { for (let i = 0; i <= 60; i++) if (inWall(x0 + ((x1 - x0) * i) / 60, r)) return false; return z0 === z0 && z1 === z1; };
  g.nav.free = (x, z, r) => free(x, z, r) && !inWall(x, r); g.nav.lineClear = clear; g.nav.sight = (x0, z0, x1, z1) => clear(x0, z0, x1, z1, 0);
  const path = g.nav.path(0); let due = -1, gz = 0;
  g.nav.requestPath = (_s, _x, _z, _x1, z1) => { due = g.tick + 4; gz = z1; };
  const run = (s: number, each?: () => void) => { for (let i = 0; i < Math.round(s / STEP); i++) { if (due >= 0 && g.tick >= due) { path.points.set([21.5, gz]); path.count = 1; path.version++; due = -1; } each?.(); a.s.step(STEP); } };
  return { g, p, run, x: () => Transform.x[p]!, z: () => Transform.z[p]! };
}
/** Holds on where the pointer is and says where she has gone after a drag to the left. */
function drags(a: ReturnType<typeof walled>, why: string) {
  const { g } = a, z = a.z(); g.input.aimX = a.x() - 4; g.input.aimZ = z; g.input.hover = 0;
  const x = a.x(); a.run(0.3); assert.ok(a.x() < x - 0.6, `${why}: ${(x - a.x()).toFixed(2)} m in 0.3 s`); release(g, Button.Move);
}

test('a keepsake behind a wall: she goes as near as she can, and the button steers all the while', () => {
  const a = walled(), { g } = a, e = dropLoot(g, 26, 20, 1, Rarity.Kept); Loot.age[e] = 1;
  press(g, Button.Move, 26, 20, e); a.run(0.2); assert.equal(P.loot, 0, 'given up as soon as the way is known'); a.run(1.5); assert.ok(Math.abs(a.x() - 21.5) < 0.3, `${a.x()}`); drags(a, 'after the keepsake');
});
test('somebody behind a wall: the same, near and far', () => {
  for (const cls of [ClassId.Mourner, ClassId.Ringer, ClassId.Sexton, ClassId.Teller, ClassId.Bidder, ClassId.Eater]) {
    const a = walled(cls), { g } = a, e = post(g, 26, 20); press(g, Button.Move, 26, 20, e); a.run(0.2); assert.equal(P.target, 0); a.run(1); drags(a, `class ${cls}`); assert.equal(Health.hp[e], 1000);
  }
});
test('somebody in the way of the one she was sent to: she fights that one', () => {
  const a = arena(), { g, p, run } = a, near = post(g, 22, 20, 1000), back = post(g, 23.6, 20, 1e6);
  // A narrow place: she can't slide past.
  const free = g.nav.free; g.nav.free = (x, z, r) => free(x, z, r) && Math.abs(z - 20) + r < 0.5;
  press(g, Button.Move, 23.6, 20, back); run(2.2); assert.ok(Health.hp[near]! < 1000 || Health.hp[back]! < 1e6, `stood at ${Transform.x[p]} and did nothing`);
});
test('dragged off a keepsake on the way there; but a hand that stays still while the floor goes by is no dragging', () => {
  for (const drag of [false, true]) {
    const a = arena(), { g, p, run } = a, e = dropLoot(g, 26, 20, 1, Rarity.Kept); Loot.age[e] = -9; press(g, Button.Move, 26, 20, e); run(0.2); assert.notEqual(P.loot, 0);
    if (drag) { g.input.aimX = 20; g.input.aimZ = 27; g.input.hover = 0; run(0.4); assert.equal(P.loot, 0); assert.ok(Transform.z[p]! > 21.5); continue; }
    // The camera goes with her, so the pointer runs ahead over the floor.
    const off = 26 - Transform.x[p]!; for (let i = 0; i < 60 && P.loot !== 0; i++) { g.input.aimX = Transform.x[p]! + off; a.s.step(STEP); }
    assert.equal(g.ps.floorItems.every((it) => it === null), true, 'picked up');
  }
});
test('two keepsakes side by side: the one under the pointer, and the button goes on when it is hers', () => {
  const { g, p, run } = arena(), one = dropLoot(g, 24, 20, 1, Rarity.Kept), two = dropLoot(g, 24, 20.6, 1, Rarity.Kept); Loot.age[one] = Loot.age[two] = -99;
  press(g, Button.Move, 24, 20, one); run(0.9); assert.ok(!g.world.isAlive(one) && g.world.isAlive(two)); g.input.aimX = 30; g.input.hover = 0; run(0.5); assert.ok(Transform.x[p]! > 25);
});

/** Presses on a place in the real abbey from a few metres off and holds. */
const from = (g: Game, x: number, z: number, r: number, turn: number, out: Float32Array) => g.nav.nearestFree(x + Math.sin(turn) * r, z + Math.cos(turn) * r, 0.45, out) && g.nav.sight(out[0]!, out[1]!, x, z);
test('every chest of six abbeys, clicked from all round, opens', () => {
  const out = new Float32Array(2), lost: string[] = []; let n = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const r = night(newSave(0), seed), { g, d } = r; g.ps.godMode = true;
    for (let c = 0; c < d.chests.length; c++) for (let k = 0; k < 8; k++) {
      const at = d.chests[c]!; if (!from(g, at.x, at.z, 5, (k / 8) * Math.PI * 2, out) || Math.hypot(out[0]! - at.x, out[1]! - at.z) < 2) continue;
      r.calm(); r.go(out[0]!, out[1]!); r.run(0.05); g.level.chestsOpen[c] = 0; n++;
      press(g, Button.Move, at.x, at.z); r.run(0.1, r.calm); release(g, Button.Move); r.run(2.4, r.calm);
      if (!g.level.chestsOpen[c]) lost.push(`seed ${seed} chest ${c} from ${k}: ${Math.hypot(Transform.x[r.p]! - at.x, Transform.z[r.p]! - at.z).toFixed(1)} m off`);
    }
  }
  assert.ok(n > 60, `${n}`); assert.deepEqual(lost, []);
});

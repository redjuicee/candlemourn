import test from 'node:test'; import assert from 'node:assert/strict';
import { Gaits, REEL } from '../../src/engine/gait.ts'; import { Wardrobe } from '../../src/engine/looks.ts';
import { Anim, Fighter, Model, Motion, Transform } from '../../src/game/components.ts'; import { Clip, ModelId } from '../../src/game/ids.ts'; import type { Game } from '../../src/game/game.ts';

/** As much of a game as a body on its feet needs. */
const world = () => ({ time: 0, player: 1, world: { has: () => false } }) as unknown as Game & { time: number };
function stand(e: number, x: number) { Model.id[e] = ModelId.TallowedA; Model.flash[e] = 0; Fighter.side[e] = 1; Motion.mass[e] = 1; Transform.x[e] = Transform.px[e] = x; Transform.z[e] = Transform.pz[e] = 0; Transform.rot[e] = 0; Anim.clip[e] = Clip.walk; Anim.rate[e] = 1; Anim.loop[e] = 1; }

for (const dt of [1 / 144, 1 / 60, 0.1, 0.24]) test(`a blow bends a body away from her and it comes to rest, at ${dt.toFixed(3)} s a picture`, () => {
  const g = world(), gait = new Gaits(new Wardrobe()), out = new Float32Array(2); stand(1, 0); stand(2, 1.5); gait.clear(2); gait.begin(g, 0);
  let most = 0; Model.flash[2] = 1;
  for (let t = 0; t < 3; t += dt) { g.time += dt; gait.begin(g, 0); gait.long[0] = 1.1, gait.step(g, 2); Model.flash[2] = Math.max(0, Model.flash[2]! - dt * 6); gait.hang(2, out, 0); assert.ok(Number.isFinite(out[0]!)); most = Math.max(most, out[0]!); }
  assert.ok(most > 0.005 && most <= 0.3, `${most}`); assert.ok(Math.abs(out[0]!) < 0.01, 'what hangs hangs still again'); assert.ok(REEL.most < 0.6);
});
test('two who walk are never in step, and a blow keeps the time of the world', () => {
  const g = world(), w = new Wardrobe(), gait = new Gaits(w), a = new Float64Array(2), b = new Float64Array(2), ids = Int32Array.of(2, 3); stand(1, 9); stand(2, 1); stand(3, 2);
  for (const e of ids) { w.dress(e, e + 50, ids, 2); gait.clear(e); }
  gait.begin(g, 0); for (let i = 0; i < 120; i++) { g.time += 1 / 60; gait.begin(g, 0); for (const e of ids) { gait.long[0] = 1.1; gait.step(g, e); }; }
  gait.clock(2, false, a); gait.clock(3, false, b); assert.notEqual(a[0], b[0]); assert.ok(a[0]! >= 0 && a[0]! < 1.1);
  Anim.clip[2] = Clip.attack; a[0] = 0.37; gait.long[0] = 0.9; gait.step(g, 2); gait.clock(2, false, a); assert.equal(a[0], 0.37);
});

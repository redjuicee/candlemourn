import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector2, Vector3 } from 'three/webgpu';
import { EAST, TURNS_AT, grainOf, moonLeft, morningOf, morningWindows, pools, sunUp } from '../../src/engine/dawn.ts';
import { Sky } from '../../src/engine/sky.ts';
import { generate } from '../../src/world/gen.ts';
import type { Game } from '../../src/game/game.ts';

const seeds = [1, 7, 1207, 4242];

test('the sun comes in through every hall of the abbey, always the same way, and off the vats', () => {
  for (const seed of seeds) {
    const d = generate(seed), a = morningWindows(d), vats = [...d.pieces.piece].flatMap((p, i) => (d.pieceNames[p] === 'vat' ? [[d.pieces.x[i]!, d.pieces.z[i]!]] : []));
    assert.deepEqual(a, morningWindows(generate(seed)));
    for (const place of ['well', 'pouring', 'belfry', 'names', 'keeping']) assert.ok(d.rooms.some((r) => r.place === place && a.some((h) => h.x > r.x && h.x < r.x + r.w && h.z > r.z && h.z < r.z + r.d)), `${place} of ${seed}`);
    assert.ok(!d.rooms.some((r) => r.place === 'house' && a.some((h) => h.x > r.x && h.x < r.x + r.w && h.z > r.z && h.z < r.z + r.d)), 'the Late House has its own fire');
    for (const h of a) for (const [x, z] of vats) assert.ok(Math.hypot(h.x - x!, h.z - z!) > 2.2, `${seed}: a window on a vat`);
    assert.ok(pools(a).length < 90, `${pools(a).length} pools`);
  }
});

test('openings lie the way one looks, so that beams stay apart', () => {
  const g = grainOf(EAST, new Vector2()), d = generate(1207);
  assert.ok(Math.abs(g.length() - 1) < 1e-6);
  for (const h of morningWindows(d)) if (h.shape === 5) assert.ok(Math.abs(Math.sin(h.rot) * g.x + Math.cos(h.rot) * g.y) > 0.999);
});

test('neither moon nor sun shines at the moment they change places, and nothing else of the night knows', () => {
  assert.equal(moonLeft(0), 1); assert.equal(moonLeft(TURNS_AT), 0); assert.equal(sunUp(TURNS_AT), 0); assert.equal(sunUp(1), 1);
  const at = (lamps: number, state = 'playing', more = {}) => morningOf({ run: { area: 0, job: null }, dungeon: { seed: 5 }, level: { lampsLit: lamps, state }, ...more } as unknown as Game);
  assert.ok(at(0) === 0 && at(1) < at(2) && at(2) < TURNS_AT && at(3) > TURNS_AT && at(3, 'ended') === 1);
  assert.equal(at(3, 'ended', { run: { area: 2, job: null } }), 0);
});

test('the sky turns over and back, and those who may throw a shadow with it', () => {
  const sky = new Sky(); sky.vault = true;
  const d = generate(1207); sky.paint(d.skyHoles, d);
  const count = () => { let n = 0; for (let z = 0; z < d.h; z++) for (let x = 0; x < d.w; x++) if (sky.shades(x, z)) n++; return n; }, moon = count(), was = (sky.direction.value as Vector3).clone();
  assert.ok(sky.turn(true)); assert.ok(!sky.turn(true));
  assert.ok((sky.direction.value as Vector3).distanceTo(EAST) < 1e-6);
  const sun = count(); assert.ok(moon > 50 && sun > 50 && moon !== sun, `${moon} ${sun}`);
  sky.turn(false); assert.equal(count(), moon); assert.ok((sky.direction.value as Vector3).distanceTo(was) < 1e-6);
});

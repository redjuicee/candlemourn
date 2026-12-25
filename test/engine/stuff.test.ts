import test from 'node:test'; import assert from 'node:assert/strict';
import { BufferAttribute, BufferGeometry } from 'three/webgpu';
import { make, SIDE, TILE, TILES, tilesAcross } from '../../src/engine/stuff.ts';

const d = make(), at = (l: number, x: number, y: number, k: number) => d[(l * SIDE * SIDE + y * SIDE + x) * 4 + k]!;
test('makes no body lighter, darker or slanted on the whole', () => {
  for (let l = 0; l < TILES; l++) for (let k = 0; k < 3; k++) {
    let sum = 0; for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) sum += at(l, x, y, k);
    assert.ok(Math.abs(sum / SIDE / SIDE - 127.5) < 3, `tile ${l}, channel ${k}`);
  }
});
test('has no edge: one tile runs on into the next', () => {
  for (let l = 0; l < TILES; l++) {
    let inside = 0, over = 0;
    for (let y = 0; y < SIDE; y++) { over += Math.abs(at(l, SIDE - 1, y, 2) - at(l, 0, y, 2)); for (let x = 32; x < 224; x += 32) inside += Math.abs(at(l, x - 1, y, 2) - at(l, x, y, 2)) / 6; }
    assert.ok(over < inside * 1.6 + SIDE, `tile ${l}: ${over} against ${inside}`);
  }
});
test('is the same every time', () => { assert.deepEqual(make(), d); });
test('lies as large on a body as it is', () => {
  // A square of two metres (its file counts in half metres) on half of the picture: four metres to the whole of it.
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 4, 0, 0, 4, 4, 0, 0, 4, 0]), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 0.5, 0, 0.5, 0.5, 0, 0.5]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
  assert.ok(Math.abs(tilesAcross(g, 0.5) - 4 / TILE) < 1e-4);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import { undercroft } from '../../src/engine/undercroft.ts';
import { generate } from '../../src/world/gen.ts';

const material = new MeshBasicNodeMaterial();
test('what lies below the abbey is under every floor, light to draw, and the same for the same night', () => {
  for (const seed of [1207, 3, 88]) {
    const d = generate(seed), m = undercroft(d, material)!, again = undercroft(generate(seed), material)!, p = m.geometry.getAttribute('position'), n = m.geometry.index!.count / 3;
    assert.ok(n > 300 && n < 9000, `${n} triangles`);
    assert.deepEqual(p.array, again.geometry.getAttribute('position').array);
    for (let i = 0; i < p.count; i++) assert.ok(Number.isFinite(p.getX(i)) && p.getY(i) <= 0.011, `corner ${i} at ${p.getY(i)}`);
    const q = m.geometry.getAttribute('normal'); for (let i = 0; i < q.count; i++) assert.ok(Math.abs(Math.hypot(q.getX(i), q.getY(i), q.getZ(i)) - 1) < 0.02);
  }
});

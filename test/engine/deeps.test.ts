import assert from 'node:assert/strict';
import test from 'node:test';
import { DEEP, facesOf } from '../../src/engine/deeps.ts';
import { generate } from '../../src/world/gen.ts';
import { Tile } from '../../src/world/types.ts';

test('under the abbey: every near edge that ends in the dark has a wall under it, and no floor is behind one', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const d = generate(seed), f = facesOf(d); assert.ok(f.length / 5 > 10 && f.length / 5 < 200, `${f.length / 5} faces`);
    const floor = (x: number, z: number) => x >= 0 && z >= 0 && x < d.w && z < d.h && d.tile[Math.floor(z) * d.w + Math.floor(x)] === Tile.Floor;
    let metres = 0;
    for (let i = 0; i < f.length; i += 5) {
      const [x0, z0, x1, z1, s] = f.slice(i, i + 5) as [number, number, number, number, number]; metres += Math.abs(x1 - x0) + Math.abs(z1 - z0) - 2 * DEEP.out;
      if (s) assert.ok(x0 === x1 && z0 > z1); else assert.ok(z0 === z1 && x1 > x0);
      // Half a metre behind it is a room, and a metre and a half before it is none.
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; assert.ok(floor(mx - (s ? 1 : 0), mz - (s ? 0 : 1)), 'a room behind'); assert.ok(!floor(mx + (s ? 1.2 : 0), mz + (s ? 0 : 1.2)), 'none before');
    }
    assert.ok(metres > 150, `${metres} m`);
  }
});

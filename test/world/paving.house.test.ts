import assert from 'node:assert/strict';
import test from 'node:test';
import { generate } from '../../src/world/gen.ts';
import { HOUSE } from '../../src/world/home.ts';
import { panes } from '../../src/engine/housefloor.ts';
import { PACK } from '../../src/world/paving.ts';
import { FLAGS, OAK, paveHouse } from '../../src/world/paving_house.ts';

test('the floor of the Late House: the same in every place, never above the floor of the rules, no hole in it, and one square', () => {
  let first: Uint16Array | null = null;
  for (const area of [0, 1, 2, 3, 4]) {
    const d = generate(1207, area), was = Array.from(d.pieces.x), p = paveHouse(d)!, q = p.square; assert.ok(p, `place ${area}`); assert.deepEqual(Array.from(d.pieces.x), was);
    const corners = q.position.length / 3, tris = q.index.length / 3; assert.ok(corners < 65536 && tris > 4000 && tris < 16000, `${tris} triangles`); for (const c of q.index) if (c >= corners) assert.fail(`corner ${c} of ${corners}`);
    assert.equal(p.sheet.length, p.w * p.h * 4);
    let high = -9; const seen = new Set<number>(); for (let c = 0; c < corners; c++) { high = Math.max(high, q.position[c * 3 + 1]! / 32767 * PACK.reach); seen.add(q.stone[c * 4]!); for (const k of [0, 2]) assert.ok(Math.abs(q.position[c * 3 + k]!) <= 32767 * (k ? HOUSE.d : HOUSE.w) / 2 / PACK.reach + 2); }
    assert.ok(high <= 0.0005, `${high}`); assert.ok(seen.has(OAK) && seen.has(FLAGS));
    // Every place of the room has something laid on it that looks up, but for the joints.
    const at = (i: number) => [q.position[i * 3]! / 32767 * PACK.reach + HOUSE.w / 2, q.position[i * 3 + 2]! / 32767 * PACK.reach + HOUSE.d / 2] as const, N = 10, covered = new Uint8Array(HOUSE.w * HOUSE.d * N * N);
    for (let t = 6; t < q.index.length; t += 3) {
      const [a, b, c] = [at(q.index[t]!), at(q.index[t + 1]!), at(q.index[t + 2]!)], s = (p0: readonly [number, number], p1: readonly [number, number], x: number, z: number) => (p1[0] - p0[0]) * (z - p0[1]) - (p1[1] - p0[1]) * (x - p0[0]);
      for (let z = Math.floor(Math.min(a[1], b[1], c[1]) * N); z <= Math.max(a[1], b[1], c[1]) * N; z++) for (let x = Math.floor(Math.min(a[0], b[0], c[0]) * N); x <= Math.max(a[0], b[0], c[0]) * N; x++) {
        const X = (x + 0.5) / N, Z = (z + 0.5) / N, u = s(a, b, X, Z), v = s(b, c, X, Z), w = s(c, a, X, Z); if (x >= 0 && z >= 0 && x < HOUSE.w * N && z < HOUSE.d * N && ((u >= 0 && v >= 0 && w >= 0) || (u <= 0 && v <= 0 && w <= 0))) covered[z * HOUSE.w * N + x] = 1;
      }
    }
    const bare = covered.reduce((n, k) => n + (k ? 0 : 1), 0) / covered.length; assert.ok(bare < 0.03, `${(bare * 100).toFixed(1)}% bare`);
    if (first) assert.deepEqual(q.index, first); first = q.index;
  }
});

test('the three windows of the Late House throw panes on the boards, in every place, and the plan does not change for it', () => {
  for (const area of [0, 1, 2, 3, 4]) for (const seed of [3, 1207]) {
    const d = generate(seed, area), was = structuredClone(d.skyHoles), got = panes(d.skyHoles, d), other = got.filter((h, i) => h !== d.skyHoles[i]);
    assert.deepEqual(d.skyHoles, was); assert.equal(other.length, 3, `place ${area}, seed ${seed}`); assert.ok(other.every((h) => h.shape === 6));
  }
});

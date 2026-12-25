import assert from 'node:assert/strict';
import test from 'node:test';
import { REACH, YARD, groundAt, makeYard, type Yard } from '../../src/world/yard.ts';
import { LEAVES, drawLeaves } from '../../src/world/yardleaves.ts';

const sum = (y: Yard, at: number, x0: number, z0: number, x1: number, z1: number) => { let all = 0, n = 0; for (let z = z0; z < z1; z += 0.1) for (let x = x0; x < x1; x += 0.1) { all += y.sheet[(Math.floor((z - y.z) * y.per) * y.w + Math.floor((x - y.x) * y.per)) * 4 + at]!; n++; } return all / n; };

test('the yard of the Late House: the same every time, small enough, whole, and nothing of it stands up through the floor of the house', () => {
  const y = makeYard({ white: false, garden: 3 }), again = makeYard({ white: false, garden: 3 }); assert.deepEqual(y.solid.position, again.solid.position); assert.deepEqual(y.sheet, again.sheet);
  for (const [m, most] of [[y.solid, 92000], [y.leaves, 11500]] as const) {
    const corners = m.position.length / 4; assert.ok(corners < 65536, `${corners} corners`); assert.ok(m.index.length / 3 < most, `${m.index.length / 3} triangles`); assert.equal(m.normal.length, corners * 4); assert.equal(m.uv.length, corners * 2); assert.equal(m.light.length, corners * 4); for (const c of m.index) if (c >= corners) assert.fail(`corner ${c}`);
  }
  const P = y.solid.position; for (let i = 0; i < P.length; i += 4) { const x = P[i]! / 32767 * REACH, h = P[i + 1]! / 32767 * REACH, z = P[i + 2]! / 32767 * REACH; if (x > 0.3 && x < 11.7 && z > 0.3 && z < 9.7) assert.ok(h < -0.05, `${h.toFixed(2)} at ${x.toFixed(1)}, ${z.toFixed(1)}`); }
  assert.equal(y.sheet.length, y.w * y.h * 4); assert.ok(groundAt(14, 8) < 0 && groundAt(14, 8) > -0.3);
});
test('the light of the windows lies before them, and the moon does not get behind the house', () => {
  const y = makeYard({ white: false, garden: 0 }); assert.ok(sum(y, 1, 15.2, 7.4, 16, 9.2) > 60, 'before the window on Maud\'s side'); assert.ok(sum(y, 1, 20, -8, 23, -6) < 8, 'far off');
  assert.ok(sum(y, 0, 12.8, 2, 13.4, 5) < sum(y, 0, 5, 12.6, 8, 13.4) * 0.5, 'the shadow of the house'); assert.ok(sum(y, 2, YARD.x0, YARD.z0, YARD.x0 + 2, YARD.z1) < 1, 'no water on the grass');
});
test('the beds: nothing is grown before they are paid for, and every height has more than the last; no leaves on the tree in the snow', () => {
  const n = [1, 2, 3].map((garden) => makeYard({ white: false, garden }).leaves.index.length); assert.ok(n[0]! < n[1]! && n[1]! < n[2]!, String(n)); assert.ok(makeYard({ white: true, garden: 3 }).leaves.index.length < n[2]! * 0.8);
});
test('the leaves are cut out of one small picture with an edge all round', () => {
  const px = drawLeaves(); assert.equal(px.length, LEAVES * LEAVES * 4); for (let c = 0; c < 4; c++) { let inside = 0; for (let y = 0; y < LEAVES / 2; y++) for (let x = 0; x < LEAVES / 2; x++) if (px[(((c >> 1) * LEAVES / 2 + y) * LEAVES + (c & 1) * LEAVES / 2 + x) * 4 + 3]! > 128) inside++; assert.ok(inside > 1500 && inside < 12000, `cell ${c}: ${inside}`); }
});

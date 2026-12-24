import assert from 'node:assert/strict';
import test from 'node:test';
import { generate } from '../../src/world/gen.ts';
import { PACK, paveAll } from '../../src/world/paving.ts';
import { SCHOOL_SKY } from '../../src/engine/dawn_school.ts';

const SCHOOL = 3;
test('the floors of the Ferry School: whole numbers, never above the floor of the rules, a sheet to each room, and not too many corners', () => {
  for (const seed of [1207, 3, 8, 21]) {
    const d = generate(seed, SCHOOL), ground = d.ground, all = paveAll(d); assert.ok(all.length >= 6, `${seed}: ${all.length}`); let high = -9;
    for (const p of all) {
      let n = 0; assert.equal(p.sheet.length, p.sheetW * p.sheetH * 4);
      for (const q of p.parts) {
        n += q.index.length / 3; assert.equal(q.index.length % 3, 0); const corners = q.position.length / 3; for (const c of q.index) if (c >= corners) assert.fail(`${p.place}: corner ${c} of ${corners}`);
        for (let i = 0; i < q.index.length; i += 3) { const u = [0, 1, 2].map((k) => q.uv[q.index[i + k]! * 2]! / 65535 * PACK.uv); if (Math.max(...u) - Math.min(...u) > 6) assert.fail(`${seed} ${p.place}: a board whose grain wraps in its middle`); }
        for (let c = 0; c < corners; c++) {
          const y = q.position[c * 3 + 1]! / 32767 * PACK.reach, x = Math.floor(q.x + q.position[c * 3]! / 32767 * PACK.reach), z = Math.floor(q.z + q.position[c * 3 + 2]! / 32767 * PACK.reach), g = ground?.[z * d.w + x] ?? 0;
          if (q.stone[c * 4] !== 13 && g >= 0) high = Math.max(high, y - g);          // pages may curl a finger high
        }
      }
      assert.ok(n > 300 && n < 80000, `${seed} ${p.place}: ${n} triangles`);
    }
    assert.ok(high <= 0.001, `${seed}: ${high}`);
  }
});
test('the same school twice is the same floor, and its plan is left alone', () => {
  const d = generate(1207, SCHOOL), was = Array.from(d.pieces.x), a = paveAll(d), b = paveAll(d);
  a.forEach((p, i) => { assert.deepEqual(p.parts[0]!.index.subarray(0, 900), b[i]!.parts[0]!.index.subarray(0, 900)); assert.deepEqual(p.sheet.subarray(0, 9000), b[i]!.sheet.subarray(0, 9000)); }); assert.deepEqual(Array.from(d.pieces.x), was);
});
test('its sun comes in through its windows: high and white first, low and gold later, and there is some of both', () => {
  const d = generate(1207, SCHOOL), early = SCHOOL_SKY.early(d, []), late = SCHOOL_SKY.late(d); assert.ok(early.length > 30 && late.length > 30, `${early.length} ${late.length}`); assert.ok(SCHOOL_SKY.first.y > SCHOOL_SKY.second.y);
  for (const h of [...early, ...late]) assert.ok([h.x, h.z, h.w, h.d, h.rot].every(Number.isFinite) && h.w > 0 && h.d > 0); assert.ok(early.some((h) => h.shape === 6)); assert.deepEqual(SCHOOL_SKY.early(d, []), early);
});

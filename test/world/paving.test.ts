import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { generate } from '../../src/world/gen.ts';
import { PACK, PLACES, paveAll } from '../../src/world/paving.ts';
import { clutter } from '../../src/world/clutter.ts';
import { lighterFloors } from '../../src/engine/lighter.ts';

const SEEDS = [1207, 2, 3, 5, 8, 13, 21, 34, 55, 99];
test('every floor of the abbey: whole numbers, nothing above the floor of the rules, every square within its reach, and a sheet to each', () => {
  for (const s of SEEDS) {
    const d = generate(s), all = paveAll(d); assert.equal(all.length, PLACES.length, `${s}`); let triangles = 0; const seen = new Uint8Array(d.pieces.count);
    for (const p of all) {
      const say = `seed ${s}, ${p.place}`; let some = 0;
      for (const q of p.parts) {
        assert.equal(q.position.length / 3, q.normal.length / 3); assert.equal(q.position.length / 3, q.stone.length / 4); assert.ok(q.position.length / 3 <= 65535, say);
        for (let i = 0; i < q.position.length; i++) if (i % 3 === 1) assert.ok(q.position[i]! / 32767 * PACK.reach <= 0.004, say); else assert.ok(Math.abs(q.position[i]!) < 32767, `${say}: past the reach of its square`);
        for (let i = 0; i < q.index.length; i += 31) assert.ok(q.index[i]! < q.position.length / 3, say);
        some += q.index.length / 3;
      }
      assert.ok(some > 5000 && some < (p.place === 'pouring' ? 400000 : 260000), `${say}: ${some}`); triangles += some;
      assert.equal(p.sheet.length, p.sheetW * p.sheetH * 4); assert.equal(p.sheetW % 2 + p.sheetH % 2, 0); assert.equal(p.near.length, p.sheetW * p.sheetH / 4);
      p.instead.forEach((v, i) => { if (v) { assert.equal(seen[i], 0, `${say}: two floors in one place`); seen[i] = 1; } });
    }
    assert.ok(triangles < 1150000, `seed ${s}: ${triangles}`);
    // Nothing of the old floor is left over but for the steps of the Ninth Stair, which are half as large.
    let left = 0; for (let i = 0; i < d.pieces.count; i++) if (/^floor_[abc]$/.test(d.pieceNames[d.pieces.piece[i]!]!) && d.pieces.scale[i] === 1 && !seen[i]) left++; assert.ok(left === 0, `seed ${s}: ${left} old floors left`);
  }
});
test('the same seed lays the same floors, and the plan is left as it was', () => {
  const d = generate(1207), was = Array.from(d.pieces.x), n = d.pieces.count, a = paveAll(d), b = paveAll(d); clutter(d);
  a.forEach((p, i) => { assert.deepEqual(p.parts[0]!.index.subarray(0, 900), b[i]!.parts[0]!.index.subarray(0, 900)); assert.deepEqual(p.sheet.subarray(0, 9000), b[i]!.sheet.subarray(0, 9000)); }); assert.deepEqual(Array.from(d.pieces.x), was); assert.equal(d.pieces.count, n);
});
test('clutter is made of what there is, on the floor of its hall, out of doorways and off the lamp, and not too much of it burns', () => {
  const names = new Set(['kit', 'kit_abbey'].flatMap((f) => { const b = fs.readFileSync(`public/assets/${f}.glb`), j = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))) as { nodes: { name: string }[] }; return j.nodes.map((q) => q.name); }));
  for (const s of SEEDS) {
    const d = generate(s), c = clutter(d), P = c.pieces; let lit = 0;
    for (let i = 0; i < P.count; i++) {
      const n = c.pieceNames[P.piece[i]!]!, x = P.x[i]!, z = P.z[i]!; assert.ok(names.has(n), n); if (i < d.pieces.count) continue;
      if (P.lit![i] && /^(heap|skirt|hoop|cap)/.test(n)) lit++;
      if (n.startsWith('drip') || n === 'cap_wax' || n === 'hoop') continue;
      const l = d.lamps.find((q) => q.place === 'pouring')!; assert.ok(Math.hypot(x - l.x, z - l.z) > 1 || n.startsWith('litter'), `${s} ${n}`);
      // Tall or broad things stand by a wall or a pillar, not where people fight.
      if (!/^(litter|skirt|masonry_b)/.test(n)) { let near = 9; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (!d.roomOf[(Math.floor(z) + b) * d.w + Math.floor(x) + a]) { const X = Math.floor(x) + a, Z = Math.floor(z) + b; near = Math.min(near, Math.hypot(Math.max(X - x, 0, x - X - 1), Math.max(Z - z, 0, Z ? z - Z - 1 : 0))); } assert.ok(near < 0.75, `${s} ${n} ${near}`); }
    }
    assert.ok(lit <= 18, `${lit}`);
  }
});
test('the floors of the low tier: at most two thirds of the triangles, over the same corners, no hole at the rim of a square', async () => {
  const p = paveAll(generate(1207)), was = p.map((f) => f.parts.map((q) => q.index)), count = (l: Uint16Array[][]) => l.flat().reduce((n, x) => n + x.length / 3, 0);
  await lighterFloors(p); const now = p.map((f) => f.parts.map((q) => q.index)); assert.ok(count(now) < count(was) * 0.67 && count(now) > count(was) * 0.3, `${count(was)} to ${count(now)}`);
  const alone = (x: Uint16Array) => { const n = new Map<number, number>(); for (let t = 0; t < x.length; t += 3) for (let k = 0; k < 3; k++) { const a = x[t + k]!, b = x[t + (k + 1) % 3]!, e = Math.min(a, b) * 65536 + Math.max(a, b); n.set(e, (n.get(e) ?? 0) + 1); } return [...n.values()].filter((v) => v === 1).length; };
  p.forEach((f, i) => f.parts.forEach((q, k) => { for (const c of q.index) assert.ok(c < q.position.length / 3); assert.ok(alone(q.index) <= alone(was[i]![k]!) , `${f.place}, square ${k}`); }));
});

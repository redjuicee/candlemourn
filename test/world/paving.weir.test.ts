import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { generate } from '../../src/world/gen.ts';
import { PACK, paveAll } from '../../src/world/paving.ts';
import { WEIR_FLOORS, weirPaved } from '../../src/world/paving_weir.ts';
import { weirClutter } from '../../src/world/clutter_weir.ts';
import { AreaId } from '../../src/game/ids.ts';

const SEEDS = [1207, 3, 8, 21, 55];
test('every floor of the Weir: whole numbers, nothing above the floor of the rules, every square within its reach, a sheet and a list of its own to each', () => {
  for (const s of SEEDS) {
    const d = generate(s, AreaId.Weir); assert.ok(weirPaved(d, AreaId.Weir)); const all = paveAll(d); let triangles = 0; const seen = new Uint8Array(d.pieces.count);
    assert.deepEqual(all.map((p) => p.place).sort(), [...WEIR_FLOORS].filter((p) => d.rooms.some((r) => r.place === p)).sort());
    // Two floors with one buffer between them cannot be handed over by the worker.
    assert.equal(new Set(all.map((p) => p.instead.buffer)).size, all.length);
    for (const p of all) {
      const say = `seed ${s}, ${p.place}`; let some = 0;
      for (const q of p.parts) {
        assert.equal(q.position.length / 3, q.normal.length / 3); assert.equal(q.position.length / 3, q.stone.length / 4); assert.ok(q.position.length / 3 <= 65535, say);
        for (let i = 0; i < q.position.length; i++) if (i % 3 === 1) assert.ok(q.position[i]! / 32767 * PACK.reach <= 0.11, `${say}: ${q.position[i]! / 32767 * PACK.reach}`); else assert.ok(Math.abs(q.position[i]!) < 32767, `${say}: past the reach of its square`);
        for (let i = 0; i < q.index.length; i += 31) assert.ok(q.index[i]! < q.position.length / 3, say);
        some += q.index.length / 3;
      }
      assert.ok(some > 3000 && some < 260000, `${say}: ${some}`); triangles += some; assert.equal(p.sheet.length, p.sheetW * p.sheetH * 4);
    }
    assert.ok(triangles < 900000, `seed ${s}: ${triangles}`); void seen;
  }
});
test('the same seed lays the same floors, and the plan is left as it was', () => {
  const d = generate(1207, AreaId.Weir), was = Array.from(d.pieces.x), n = d.pieces.count, a = paveAll(d), b = paveAll(d); weirClutter(d);
  a.forEach((p, i) => { assert.deepEqual(p.parts[0]!.index.subarray(0, 900), b[i]!.parts[0]!.index.subarray(0, 900)); assert.deepEqual(p.sheet.subarray(0, 9000), b[i]!.sheet.subarray(0, 9000)); }); assert.deepEqual(Array.from(d.pieces.x), was); assert.equal(d.pieces.count, n);
});
test('what stands about at the river is made of what there is, on a floor, by a wall or in water, and does not burn', () => {
  const names = new Set(['kit', 'kit_elder', 'kit_weir'].flatMap((f) => { const b = fs.readFileSync(`public/assets/${f}.glb`), j = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))) as { nodes: { name: string }[] }; return j.nodes.map((q) => q.name); }));
  for (const s of SEEDS) {
    const d = generate(s, AreaId.Weir), c = weirClutter(d), P = c.pieces; assert.ok(P.count > d.pieces.count + 20 && P.count < d.pieces.count + 220, `${s}: ${P.count - d.pieces.count}`);
    for (let i = d.pieces.count; i < P.count; i++) {
      const n = c.pieceNames[P.piece[i]!]!, x = P.x[i]!, z = P.z[i]!, at = Math.floor(z) * d.w + Math.floor(x); assert.ok(names.has(n), n); assert.equal(P.lit![i], 0); assert.ok(d.roomOf[at], `${s} ${n}: off the floor`);
      if (/^reeds/.test(n)) continue;
      let near = 9; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const X = Math.floor(x) + a, Z = Math.floor(z) + b; if (!d.roomOf[Z * d.w + X]) near = Math.min(near, Math.hypot(Math.max(X - x, 0, x - X - 1), Math.max(Z - z, 0, z - Z - 1))); } assert.ok(near < 1.3, `${s} ${n} stands ${near} from a wall`);
    }
  }
});

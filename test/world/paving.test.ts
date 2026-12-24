import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { generate } from '../../src/world/gen.ts';
import { pave, TILE } from '../../src/world/paving.ts';
import { clutter } from '../../src/world/clutter.ts';

const SEEDS = [1207, 2, 3, 5, 8, 13, 21, 34, 55, 99];
test('the floor of the Pouring Hall: whole numbers, nothing above the floor of the rules, every triangle in one square', () => {
  for (const s of SEEDS) {
    const d = generate(s), p = pave(d)!; assert.ok(p, `${s}`);
    let top = -9; for (let i = 0; i < p.position.length; i++) { assert.ok(Number.isFinite(p.position[i]!) && Number.isFinite(p.normal[i]!)); if (i % 3 === 1) top = Math.max(top, p.position[i]!); }
    assert.ok(top <= 0.004, `seed ${s}: ${top}`);
    assert.equal(p.parts.reduce((n, q) => n + q.count, 0), p.index.length); assert.ok(p.index.length / 3 < 650000, `${p.index.length / 3}`);
    for (const q of p.parts) for (let i = q.from; i < q.from + q.count; i += 31) { const k = p.index[i]! * 3; assert.ok(Math.abs(p.position[k]! - q.x) < TILE * 0.85 && Math.abs(p.position[k + 2]! - q.z) < TILE * 0.85); }
    assert.ok(p.instead.reduce((a, b) => a + b, 0) > 60); assert.equal(p.sheet.length, p.sheetW * p.sheetH * 4);
  }
});
test('the same seed lays the same floor, and the plan is left as it was', () => {
  const d = generate(1207), was = Array.from(d.pieces.x), n = d.pieces.count, a = pave(d)!, b = pave(d)!; clutter(d);
  assert.deepEqual(a.index.subarray(0, 900), b.index.subarray(0, 900)); assert.deepEqual(a.sheet.subarray(0, 9000), b.sheet.subarray(0, 9000)); assert.deepEqual(Array.from(d.pieces.x), was); assert.equal(d.pieces.count, n);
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

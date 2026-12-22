import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate } from '../../src/world/gen.ts';
import { HOUSE } from '../../src/world/home.ts';
import { NavCore } from '../../src/world/navcore.ts';
import { Tile } from '../../src/world/types.ts';

const SEEDS = 400;

test(`the house and its doors, ${SEEDS} seeds`, () => {
  let least = 99, close = 0, floods = 0, far = 0, shape = '', grown = 0, slowest = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const d = generate(seed), nav = new NavCore(d), h = d.home!, id = h.room + 1, say = (s: string) => `seed ${seed}: ${s}`;
    assert.ok(d.w <= 128 && d.h <= 128, say('too large'));
    // Clear of the abbey.
    const r = d.rooms[h.room]!;
    assert.equal(r.place, 'house');
    let gap = 99, x0 = 999, z0 = 999, x1 = 0, z1 = 0;
    for (let z = 0; z < d.h; z++) for (let x = 0; x < d.w; x++) {
      const c = z * d.w + x;
      if (d.roomOf[c] === id) assert.equal(d.tile[c], Tile.Floor, say('the house is whole'));
      if (d.roomOf[c] === id || (d.tile[c] !== Tile.Floor && d.tile[c] !== Tile.Gate)) continue;
      x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x + 1); z1 = Math.max(z1, z + 1);
      gap = Math.min(gap, Math.max(r.x - x - 1, x - r.x - r.w, r.z - z - 1, z - r.z - r.d));
    }
    least = Math.min(least, gap); if (gap < HOUSE.apart) close++; grown += d.w * d.h / ((x1 - x0 + 4) * (z1 - z0 + 4));
    // Always the same way round, thing for thing.
    const mine: string[] = [];
    for (let i = 0; i < d.pieces.count; i++) { const px = d.pieces.x[i]! - r.x, pz = d.pieces.z[i]! - r.z; if (px >= -1 && pz >= -1 && px <= r.w + 1 && pz <= r.d + 1) mine.push(`${d.pieces.piece[i]} ${px.toFixed(2)} ${pz.toFixed(2)} ${d.pieces.rot[i]!.toFixed(2)}`); }
    mine.push(...[h.mat, h.door, h.hearth, h.pegs, h.coats, ...h.people, ...h.stand].map((p) => `${(p.x - r.x).toFixed(2)} ${(p.z - r.z).toFixed(2)} ${p.rot.toFixed(2)}`));
    if (shape) assert.equal(mine.join('\n'), shape, say('the house differs')); else shape = mine.join('\n');
    // Not reachable on foot, not even with every gate open, and nobody of the dead lives there.
    nav.setGate(0, true); nav.setGate(1, true);
    let t = performance.now();
    nav.flood(d.start.x, d.start.z);
    t = performance.now() - t; slowest = Math.max(slowest, t); floods += t;
    const out = new Float32Array(2), from = (x: number, z: number) => nav.follow(x, z, out);
    assert.equal(from(h.mat.x, h.mat.z), -1, say('one can walk home'));
    for (const s of d.spawns) assert.ok(d.roomOf[Math.floor(s.z) * d.w + Math.floor(s.x)] !== id);
    // The doors: near the lamp, a clear way in, seen from the front.
    h.doors.forEach((q, i) => {
      const l = d.lamps[i]!, fx = Math.sin(q.rot), fz = Math.cos(q.rot);
      far = Math.max(far, Math.hypot(q.x - l.x, q.z - l.z));
      assert.ok(Math.abs(fx - 1) < 1e-6 || Math.abs(fz - 1) < 1e-6, say('a door turns its back'));
      for (const v of [0.8, 1.7]) { assert.ok(nav.free(q.x + fx * v, q.z + fz * v, 0.45), say(`door ${i} blocked at ${v}`)); assert.ok(from(q.x + fx * v, q.z + fz * v) > 0, say(`door ${i} out of reach`)); }
      assert.ok(from(l.x + Math.sin(l.rot) * 1.7, l.z + Math.cos(l.rot) * 1.7) > 0, say(`lamp ${i}`));
      for (const s of d.spawns) assert.ok(Math.hypot(s.x - q.x, s.z - q.z) > 0.6, say('somebody stands in a door'));
    });
    // Inside: everybody can be reached from the mat, by a body with room to spare.
    nav.flood(h.mat.x, h.mat.z);
    assert.ok(nav.free(h.mat.x, h.mat.z, 0.5), say('mat'));
    assert.ok(nav.free(h.coats.x, h.coats.z, 0.4), say('no room before the coats')); assert.ok(from(h.coats.x, h.coats.z) > 0, say('the coats are out of reach'));
    for (let n = 1; n <= 4; n++) {
      const s = h.stand[n]!, p = h.people[n]!;
      assert.ok(nav.free(s.x, s.z, 0.45), say(`stand ${n}`)); assert.ok(from(s.x, s.z) > 0, say(`${n} out of reach`));
      const near = Math.hypot(s.x - p.x, s.z - p.z); assert.ok(near > 0.9 && near < 2.3, say(`${n} stands ${near} off`));
    }
  }
  console.log(`least gap ${least} m, doors at most ${far.toFixed(1)} m from their lamp, level area x ${(grown / SEEDS).toFixed(3)}, flood ${(floods / SEEDS).toFixed(2)} ms, slowest ${slowest.toFixed(1)} ms, ${close} closer than ${HOUSE.apart} m`);
  assert.ok(least >= HOUSE.least); assert.ok(close <= SEEDS / 50, `${close} houses closer than ${HOUSE.apart} m`);
});

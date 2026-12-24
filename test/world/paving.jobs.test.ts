import assert from 'node:assert/strict';
import test from 'node:test';
import { soil } from '../../src/engine/ground.ts';
import { jobSky } from '../../src/engine/jobsky.ts';
import { JobId } from '../../src/game/data/jobs.ts';
import { jobClutter } from '../../src/world/clutter_jobs.ts';
import { generate } from '../../src/world/gen.ts';
import { isPaved, PACK, paveAll, type Paving } from '../../src/world/paving.ts';
import { hillAt } from '../../src/world/paving_jobs.ts';
import { isWhite } from '../../src/world/paving_snow.ts';
import { isTilled, LIE, till } from '../../src/world/tillage.ts';
import type { DungeonData } from '../../src/world/types.ts';

/** Job, area, and how many triangles its floor may have in all its squares. */
const LAID = [[JobId.Quarry, 0, 110_000], [JobId.Gate, 1, 190_000], [JobId.Notice, 0, 460_000], [JobId.Home, 0, 1_600_000], [JobId.Home, 1, 1_000_000], [JobId.Home, 3, 800_000]] as const;
// At school pages curl, and a board on the hill lies as its middle does.
const plan = (d: DungeonData) => JSON.stringify([Array.from(d.pieces.x), Array.from(d.pieces.piece), Array.from(d.roomOf), d.solids && Array.from(d.solids)]);
function check(d: DungeonData, all: Paving[], most: number, name: string) {
  let n = 0, high = -9; const hill = hillAt(d);
  for (const p of all) {
    assert.equal(p.sheet.length, p.sheetW * p.sheetH * 4, name);
    for (const q of p.parts) {
      n += q.index.length / 3; const corners = q.position.length / 3; for (const c of q.index) if (c >= corners) assert.fail(`${name} ${p.place}: corner ${c} of ${corners}`);
      if (q.stone.some((v) => Number.isNaN(v))) assert.fail(name);
      for (let c = 0; c < corners; c++) high = Math.max(high, q.position[c * 3 + 1]! / 32767 * PACK.reach - (hill?.(q.x + q.position[c * 3]! / 32767 * PACK.reach, q.z + q.position[c * 3 + 2]! / 32767 * PACK.reach) ?? 0));
    }
  }
  assert.ok(n > 5000 && n < most, `${name}: ${n} triangles`); assert.ok(high <= (d.area === 3 ? 0.14 : 0.012), `${name}: something stands ${high} m over the floor`);
}
test('the floors of the jobs: whole numbers, never above the floor of the rules, not too many triangles, and the plan is left alone', () => {
  for (const [job, area, most] of LAID) for (const seed of job === JobId.Home ? [3] : [3, 12]) {
    const d = generate(seed, area, job), was = plan(d), name = `job ${job} in ${area}, ${seed}`; assert.ok(isPaved(d, area), name);
    const all = paveAll(d); check(d, all, most, name); jobClutter(d); assert.equal(plan(d), was, name);
    // The hill is as high as the rules have it, but for the worn edges of its steps.
    const hill = hillAt(d); assert.equal(hill !== null, !!d.road); if (hill) for (let z = 0; z < d.h; z++) for (let x = 0; x < d.w; x++) if (d.roomOf[z * d.w + x] === d.road!.hill.room + 1) assert.ok(Math.abs(hill(x + 0.5, z + 0.5) - d.ground![z * d.w + x]!) < 0.02, `${name}: ${x}, ${z}`);
  }
});
test('the jobs in a field have its ground, with a road where there is one and grass where there is none, and it stays under the floor', () => {
  for (const job of [JobId.Toll, JobId.Orchard, JobId.Wake] as const) {
    const d = generate(3, 2, job); assert.ok(isTilled(d, 2)); const s = soil(d), t = till(d, s); assert.ok(LIE.low + LIE.span <= 0.016); assert.equal(t.data.length % 4, 0);
    const at = (x: number, z: number, k: number) => s[(Math.floor(z) * d.w + Math.floor(x)) * 3 + k]!, m = d.job!;
    if (job === JobId.Orchard) { let boards = 0; for (let i = 2; i < t.data.length; i += 4) if (t.data[i]! > 0.7 * 255) boards++; assert.equal(boards, 0, 'boards in an orchard'); assert.ok(at(m.x + 5, m.z - 9, 1) > 90); }
    if (job === JobId.Wake) assert.ok(m.marks.slice(1, 5).every((q) => at((q.x * 2 + m.x) / 3, (q.z * 2 + m.z) / 3, 0) > 120), 'four roads');
  }
  assert.ok(isWhite(generate(3, 4, JobId.Home)));
});
test('what stands about on a job keeps off its marks, its gates and its way in', () => {
  for (const [job, area] of [[1, 2], [2, 0], [3, 2], [4, 1], [5, 2], [7, 0], [6, 0], [6, 1], [6, 2], [6, 3], [6, 4]] as const) for (const seed of [3, 7, 12]) {
    const d = generate(seed, area, job), c = jobClutter(d), P = c.pieces; assert.ok(P.count > d.pieces.count, `job ${job} in ${area}`);
    for (let i = d.pieces.count; i < P.count; i++) for (const m of [...d.job!.marks, ...d.gates, d.start]) assert.ok(Math.hypot(P.x[i]! - m.x, P.z[i]! - m.z) > 2.3, `job ${job} in ${area}: ${c.pieceNames[P.piece[i]!]} in the way`);
  }
});
test('the skies of the jobs have holes, and all of them are numbers', () => {
  for (const [job, area] of [[JobId.Quarry, 0], [JobId.Notice, 0], [JobId.Home, 0], [JobId.Home, 3]] as const) {
    const d = generate(5, area, job), holes = jobSky(job, area)!.early(d, d.skyHoles); assert.ok(holes.length > 8, `${job}: ${holes.length}`);
    for (const h of holes) for (const v of [h.x, h.z, h.w, h.d, h.rot, h.strength]) assert.ok(Number.isFinite(v)); assert.ok(holes.every((h) => h.w > 0 && h.d > 0));
  }
  assert.equal(jobSky(JobId.Toll, 2), null);
});

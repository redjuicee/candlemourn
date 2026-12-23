/** The abbey on the Night of the Notice (world/notice.ts): that it can be walked to its end, that everybody can stand where they are to stand, and that it is what docs/NOTICE.md says. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JobId } from '../../src/game/data/jobs.ts';
import { hall, hallRoomAt, NAMES_MOST } from '../../src/game/notice/hall.ts';
import { generate } from '../../src/world/gen.ts';
import { HALL_EDGE, HALL_ROOMS, HallRoom, STRIDE } from '../../src/world/hallnet.ts';
import { createLocalNav } from '../../src/world/localnav.ts';

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
for (const seed of SEEDS) test(`seed ${seed}: six rooms and a road, one after another, and doors between them`, () => {
  const d = generate(seed, 0, JobId.Notice), N = d.notice!, nav = createLocalNav(d), at = new Float32Array(2);
  assert.ok(Math.max(d.w, d.h) <= HALL_EDGE, `${d.w} x ${d.h}`);
  assert.equal(N.rooms.length, HALL_ROOMS.length); assert.equal(d.gates.length, 6); assert.equal(d.spawns.length, 0);
  const reach = (x: number, z: number) => { nav.setGoal(x, z); return nav.flow(d.start.x, d.start.z, at); };
  for (let i = 0; i < 6; i++) {
    const r = N.rooms[i]!, next = N.rooms[i + 1]!;
    assert.equal(r.out, i); assert.equal(next.in, i); assert.equal(hallRoomAt(d, r.x, r.z), i);
    assert.ok(nav.free(r.enter.x, r.enter.z, 0.45) && nav.free(r.leave.x, r.leave.z, 0.45), `${i}: in and out`);
    assert.ok(reach(r.leave.x, r.leave.z) > 0, `${i}: to its end`); assert.ok(reach(next.enter.x, next.enter.z) < 0, `${i}: the door is shut`);
    nav.setGate(i, true); assert.ok(reach(next.enter.x, next.enter.z) > 0, `${i}: and open`);
  }
  assert.ok(reach(N.out.end.x, N.out.end.z) > 0, 'down the road');
  const s = N.spots; for (const list of [s.five, s.sit, s.rise, s.osmer]) assert.equal(list.length, HALL_ROOMS.length);
  for (let i = 0; i < 6; i++) {
    assert.equal(s.five[i]!.length, 5); assert.equal(s.sit[i]!.length, 5);
    for (const [k, p] of s.five[i]!.entries()) assert.ok(nav.free(p.x, p.z, 0.45) && reach(p.x, p.z) > 0, `${i}: one of the five, ${k}`);
    for (const [k, p] of s.sit[i]!.entries()) { assert.ok(hallRoomAt(d, p.x, p.z) >= 0 && nav.nearestFree(p.x, p.z, 0.4, at) && Math.hypot(at[0]! - p.x, at[1]! - p.z) < 0.5, `${i}: sits, ${k}`); }
    if (i) assert.ok(s.rise[i]!.length >= (i === HallRoom.Pouring ? 40 : 24), `${i}: ${s.rise[i]!.length} can sit up`);
    for (const p of s.rise[i]!) assert.ok(nav.free(p.x, p.z, 0.5), `${i}: sits up in something`);
  }
  for (const p of [...s.monks, s.nun, ...s.walk, ...s.osmer]) if (p) assert.ok(nav.free(p.x, p.z, 0.35), 'monks, nun and Osmer');
  assert.ok(N.niches.length >= 48 && N.niches.length <= NAMES_MOST); assert.equal(N.bells.length, 3);
  const last = N.rooms[2]!.leave, off = (p: { x: number; z: number }) => Math.hypot(p.x - last.x, p.z - last.z);
  assert.ok(off(N.niches[0]!) < off(N.niches.at(-1)!), 'from the far end');
  assert.ok(N.candles.length / STRIDE > 500 && N.candles.length % STRIDE === 0, `${N.candles.length / STRIDE} candles`);
  assert.ok(Math.hypot(N.candles[N.taken * STRIDE]! - N.shelves[0]!.x, N.candles[N.taken * STRIDE + 2]! - N.shelves[0]!.z) < 2.2, 'the one he takes stands on the row');
  for (let i = 0; i < N.candles.length; i += STRIDE) assert.ok(N.candles[i]! > 0 && N.candles[i]! < d.w && N.candles[i + 2]! > 0 && N.candles[i + 2]! < d.h && N.candles[i + 4]! < 7);
});
test('the same seed gives the same abbey', () => assert.deepEqual(generate(5, 0, JobId.Notice), generate(5, 0, JobId.Notice)));
test('names go out one by one, and all come back', () => { hall.reset(); hall.out(3); hall.out(3); hall.out(-1); assert.equal(hall.gone, 1); assert.equal(hall.names[3], 0); hall.reset(); assert.equal(hall.gone, 0); assert.equal(hall.light.length, HALL_ROOMS.length); });

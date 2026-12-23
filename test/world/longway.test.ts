/** The road of the Long Way Home: the net of rooms, what stands in them, and that all of it can be walked. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '../../src/core/math.ts';
import { jobArea, JobId } from '../../src/game/data/jobs.ts';
import { generate } from '../../src/world/gen.ts';
import { dealRoad, NET, ROAD_KINDS } from '../../src/world/longway.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { ROAD_EDGE } from '../../src/world/roadnet.ts';
import { Tile, type DungeonData } from '../../src/world/types.ts';

const road = (seed: number, area = seed % 5) => generate(seed, area, JobId.Home);
/** Cells one can get to from the start with every gate in `shut` closed. */
function reach(d: DungeonData, x: number, z: number, shut: ReadonlySet<number>): Uint8Array {
  const { w, h, tile, blocked } = d, no = new Uint8Array(w * h), seen = new Uint8Array(w * h);
  d.gates.forEach((g, i) => { if (shut.has(i)) for (const c of g.cells) no[c] = 1; });
  const at = Math.floor(z) * w + Math.floor(x), list = [at]; seen[at] = 1;
  for (let i = 0; i < list.length; i++) { const c = list[i]!; for (const o of [1, -1, w, -w]) { const e = c + o; if (e >= 0 && e < w * h && !seen[e] && !no[e] && (tile[e] === Tile.Gate || (tile[e] === Tile.Floor && !blocked[e]))) { seen[e] = 1; list.push(e); } } }
  return seen;
}
const on = (d: DungeonData, seen: Uint8Array, p: { x: number; z: number }) => { for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (seen[Math.floor(p.z + v) * d.w + Math.floor(p.x + u)]) return true; return false; };

test('two hundred nets: never the same twice in a row, a bench and a cart once in the middle, somebody to walk early', () => {
  const all = new Set<string>();
  for (let seed = 1; seed <= 200; seed++) {
    const net = dealRoad(new Rng(seed * 977)), flat = net.flat(), n = (k: string) => flat.filter((q) => q === k).length;
    assert.deepEqual(net.map((r) => r.length), NET, `${seed}`);
    net.forEach((r, i) => { assert.equal(new Set(r).size, r.length); if (i) for (const k of r) assert.ok(!net[i - 1]!.includes(k), `${seed}: ${k} at ${i}`); });
    assert.equal(n('bench'), 1); assert.equal(n('cart'), 1); assert.ok(n('walker') >= 4); assert.ok(net[2]!.includes('walker')); assert.ok(n('narrow') >= 1 && n('unknown') >= 1 && n('named') >= 2);
    for (const i of [1, 2, 7]) assert.ok(!net[i]!.includes('bench') && !net[i]!.includes('cart'));
    flat.forEach((k) => all.add(k));
  }
  assert.equal(all.size, ROAD_KINDS.length);
});
test('two hundred roads: every arm leads where it says, and no gate leads anywhere else', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const d = road(seed), r = d.road!, every = new Set(d.gates.map((_, i) => i)), say = (s: string) => `${seed}, area ${seed % 5}: ${s}`;
    assert.ok(Math.max(d.w, d.h) <= ROAD_EDGE, say(`${d.w} by ${d.h}`)); assert.equal(d.area ?? 0, seed % 5); assert.equal(d.home, undefined); assert.equal(d.seed, seed);
    assert.equal(r.rooms.length, 18); assert.equal(r.lanes.length, 8); assert.ok(d.lights.length < 200, say(`${d.lights.length} lights`));
    assert.ok(on(d, reach(d, d.start.x, d.start.z, every), r.rooms[0]!));
    for (const [i, a] of r.rooms.entries()) {
      const next = a.row < 8 ? NET[a.row + 1]! : 0, info = d.rooms[a.room]!;
      assert.equal(a.arms.length, next); assert.equal(a.gates.length, next); assert.ok(a.x > info.x && a.x < info.x + info.w && a.z > info.z && a.z < info.z + info.d);
      // With everything shut nobody gets out of a room, and all that is in it can be got to.
      const shut = reach(d, a.enter.x, a.enter.z, every);
      for (const p of [a.wait, a, ...a.from, ...(a.narrow?.safe ?? [])]) assert.ok(on(d, shut, p), say(`room ${i} ${a.kind}`));
      r.rooms.forEach((o, j) => { if (j !== i) assert.ok(!on(d, shut, o), say(`${i} is open to ${j}`)); });
      // Out by its own gate and in by one arm: that room, and no other.
      a.gates.forEach((g, k) => {
        const to = r.rooms[a.arms[k]!]!; assert.equal(to.row, a.row + 1); assert.equal(to.in, g);
        const seen = reach(d, a.enter.x, a.enter.z, new Set([...every].filter((q) => q !== a.out && q !== g)));
        r.rooms.forEach((o, j) => { if (j !== i) assert.equal(on(d, seen, o), j === a.arms[k], say(`${i} by ${g} to ${j}`)); });
        assert.ok(on(d, seen, r.lanes[a.lane]!.post)); assert.ok(Math.hypot(r.lanes[a.lane]!.to[k]!.x - d.gates[g]!.x, r.lanes[a.lane]!.to[k]!.z - d.gates[g]!.z) < 0.1);
      });
    }
    const last = r.rooms.at(-1)!, up = reach(d, last.enter.x, last.enter.z, new Set([...every].filter((q) => q !== last.out)));
    assert.equal(last.kind, 'last'); assert.ok(on(d, up, r.hill)); for (const p of r.hill.homes) assert.ok(on(d, up, p), say('a door'));
  }
});
test('a body gets all the way up, the same seed gives the same road, and it is quick', () => {
  for (const [seed, area] of [[3, 0], [4, 1], [7, 2], [8, 3], [9, 4]] as const) {
    const t = performance.now(), d = road(seed, area); assert.ok(performance.now() - t < 1500);
    assert.deepEqual(road(seed, area).pieces, d.pieces);
    const nav = createLocalNav(d); for (let i = 0; i < d.gates.length; i++) nav.setGate(i, true);
    assert.ok(nav.free(d.start.x, d.start.z, 0.45)); nav.setGoal(d.road!.hill.x, d.road!.hill.z);
    const out = new Float32Array(2), far = nav.flow(d.start.x, d.start.z, out); assert.ok(far > 200 && far < 420, `${far} m`);
    for (const r of d.road!.rooms) assert.ok(nav.flow(r.x, r.z, out) >= 0);
  }
});
test('it runs only where a light is out, and everywhere before that', () => {
  const seen = new Set<number>(); for (let s = 1; s < 60; s++) { seen.add(jobArea(JobId.Home, s)); assert.ok([0, 2, 4].includes(jobArea(JobId.Home, s, [1, 0, 3, 0, 1]))); assert.equal(jobArea(JobId.Toll, s), 2); }
  assert.equal(seen.size, 5);
});

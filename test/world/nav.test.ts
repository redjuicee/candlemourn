import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rng } from '../../src/core/math.ts';
import { clearOf } from '../../src/world/build.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { NavCore } from '../../src/world/navcore.ts';
import { Tile } from '../../src/world/types.ts';
import { flatDungeon } from '../harness.ts';

const out = new Float32Array(2);
/** The middle one: the machine that runs the tests may be busy with something else. */
const median = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1]!;
const spots = (d: ReturnType<typeof generate>, nav: NavCore, n: number, r: number, rng: Rng) => {
  const a: number[] = [];
  while (a.length < n * 2) { const x = rng.range(2, d.w - 2), z = rng.range(2, d.h - 2); const c = Math.floor(z) * d.w + Math.floor(x);
    // The Late House is an island: nobody walks there from the abbey.
    if (d.tile[c] === Tile.Floor && d.roomOf[c] !== (d.home?.room ?? -1) + 1 && nav.free(x, z, r)) a.push(x, z); }
  return a;
};

/** A gap between two crates that this body fits in but could never have got into: a click there rightly leads to its edge. */
const sealed = (nav: NavCore, x: number, z: number, r: number) => {
  const seen = new Set(['0,0']), next: [number, number][] = [[0, 0]], CELL = 0.05;
  for (let at = next.pop(); at; at = next.pop()) {
    if (Math.hypot(at[0], at[1]) * CELL > 1.5) return false;
    for (const [i, k] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const a = at[0] + i, b = at[1] + k, key = `${a},${b}`;
      if (!seen.has(key) && nav.dist(x + a * CELL, z + b * CELL) >= r - 0.03) { seen.add(key); next.push([a, b]); }
    }
  }
  return true;
};

test('distances are true to the plan', () => {
  const d = flatDungeon(), nav = new NavCore(d);
  assert.ok(Math.abs(nav.dist(1.6, 20) - 0.6) < 0.01 && nav.dist(20, 20) === 2 && nav.dist(0.5, 20) < 0);
  d.solids = Float32Array.from([20, 20, 1, 0, 0, 30, 20, 1, 0.25, Math.PI / 2]);
  const with2 = new NavCore(d);
  assert.ok(Math.abs(with2.dist(22, 20) - 1) < 0.03 && Math.abs(with2.dist(30, 22) - 1) < 0.05 && Math.abs(with2.dist(31, 20) - 0.75) < 0.05);
  assert.ok(!with2.lineClear(15, 20, 25, 20, 0.4) && with2.lineClear(15, 23, 25, 23, 0.4));
  assert.equal(with2.resolve(20.2, 20.1, 0.5, out), true);
  assert.ok(Math.hypot(out[0]! - 20, out[1]! - 20) > 1.45);
});

test('paths: every leg can be walked by that body, they arrive, and they are quick', () => {
  const took: number[] = [];
  for (let s = 1; s <= 40; s++) {
    const d = generate(s), nav = new NavCore(d), rng = new Rng(s);
    nav.setGate(0, true); nav.setGate(1, true);
    for (const r of [0.45, 1.1]) {
      const p = spots(d, nav, 24, r + 0.05, rng);
      for (let i = 0; i + 3 < p.length; i += 4) {
        const t = performance.now(), c = nav.path(p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!, r), ms = performance.now() - t;
        if (s > 5) took.push(ms);
        assert.ok(c > 0, `seed ${s}: no path`);
        let x = p[i]!, z = p[i + 1]!;
        for (let k = 0; k < c; k++) { const X = nav.points[k * 2]!, Z = nav.points[k * 2 + 1]!; assert.ok(nav.lineClear(x, z, X, Z, r - 0.1), `seed ${s}: leg ${k} of ${c} at r ${r} from ${x},${z} to ${X},${Z}`); x = X; z = Z; }
        if (r < 1 && !sealed(nav, p[i + 2]!, p[i + 3]!, r)) assert.ok(Math.hypot(x - p[i + 2]!, z - p[i + 3]!) < 0.6, `seed ${s}: stops short by ${Math.hypot(x - p[i + 2]!, z - p[i + 3]!)}`);
      }
    }
  }
  const ms = median(took);
  console.log(`path across the whole level: ${ms.toFixed(2)} ms, ${took[Math.floor(took.length * 0.95)]!.toFixed(2)} for the slowest twentieth`);
  assert.ok(ms < 2);
});

test('a click into the dark leads to its edge, a click behind a shut gate leads up to the gate', () => {
  const d = generate(3), nav = new NavCore(d), g = d.gates[0]!;
  assert.ok(nav.path(d.start.x, d.start.z, d.chrism.x, d.chrism.z, 0.45) > 0);
  const n = nav.count, x = nav.points[n * 2 - 2]!, z = nav.points[n * 2 - 1]!;
  assert.ok(Math.hypot(x - g.x, z - g.z) < 14, `${Math.hypot(x - g.x, z - g.z)} m from the gate`);
  assert.ok(nav.path(d.start.x, d.start.z, d.start.x + 3, d.start.z + 9, 0.45) > 0);
});

test('flow: leads everybody to the goal by a walkable way, quickly', () => {
  const took: number[] = [];
  for (let s = 1; s <= 30; s++) {
    const d = generate(s), nav = new NavCore(d), rng = new Rng(s), p = spots(d, nav, 12, 0.5, rng);
    for (let i = 0; i < 4; i++) { const t = performance.now(); nav.flood(p[0]!, p[1]!); if (s > 5) took.push(performance.now() - t); }
    for (let i = 2; i < p.length; i += 2) {
      let x = p[i]!, z = p[i + 1]!, steps = 0;
      const first = nav.follow(x, z, out);
      if (first < 0) { const g = nav.path(p[0]!, p[1]!, x, z, 0.45); assert.ok(g === 0 || Math.hypot(nav.points[g * 2 - 2]! - x, nav.points[g * 2 - 1]! - z) > 0.6, 'reachable, but not by the field'); continue; }
      while (Math.hypot(x - p[0]!, z - p[1]!) > 0.7 && steps++ < 4000) { nav.follow(x, z, out); x += out[0]! * 0.08; z += out[1]! * 0.08; nav.resolve(x, z, 0.45, out); x = out[0]!; z = out[1]!; }
      assert.ok(steps < 4000, `seed ${s}: stuck at ${x}, ${z}`);
      assert.ok(steps * 0.08 < first * 1.25 + 2 && first < steps * 0.08 * 1.45 + 3, `seed ${s}: said ${first}, walked ${steps * 0.08}`);
    }
  }
  console.log(`flow field: ${median(took).toFixed(2)} ms`);
  assert.ok(median(took) < 3);
});

test('gates shut and open for bodies and for the flow', () => {
  const d = generate(5), nav = createLocalNav(d), g = d.gates[0]!;
  nav.setGoal(d.chrism.x, d.chrism.z);
  assert.equal(nav.flow(d.start.x, d.start.z, out), -1);
  assert.equal(nav.free(g.x, g.z, 0.4), false);
  nav.setGate(0, true); nav.setGoal(d.chrism.x, d.chrism.z);
  assert.ok(nav.flow(d.start.x, d.start.z, out) > 20);
  nav.setGate(0, false); nav.setGoal(d.chrism.x, d.chrism.z);
  assert.equal(nav.flow(d.start.x, d.start.z, out), -1);
});

test('sight stops at full walls and passes over props', () => {
  const d = generate(2), nav = new NavCore(d), l = d.lamps[1]!;
  assert.ok(nav.sight(l.x, l.z, l.x + 5, l.z)); assert.ok(!nav.sight(l.x, l.z, d.start.x, d.start.z));
});

test('nothing here allocates once it is set up', () => {
  const d = generate(4), nav = new NavCore(d), a = d.lamps[0]!, b = d.lamps[2]!;
  const work = (n: number) => { for (let i = 0; i < n; i++) { nav.path(a.x, a.z + 1.6, b.x, b.z + 1.6, 0.45); nav.flood(a.x + i % 3, a.z + 2); nav.follow(b.x, b.z + 2, out); nav.resolve(a.x + 0.3, a.z, 0.5, out); nav.nearestFree(a.x, a.z, 0.5, out); nav.lineClear(a.x, a.z + 2, b.x, b.z, 0.4); } };
  work(300);
  const before = process.memoryUsage(); work(200);
  const after = process.memoryUsage();
  assert.ok(after.heapUsed - before.heapUsed < 1.5e6 && after.arrayBuffers - before.arrayBuffers < 1e5, `${(after.heapUsed - before.heapUsed) / 200} bytes a round`);
});

test('the widest hole that leaves no lamp or desk standing on nothing', () => {
  // A round one 3 m off, a bench turned by a quarter 2 m off: its near side counts.
  const lamp = [3, 0, 0.45, 0, 0], bench = [0, 2, 0.8, 0.2, Math.PI / 2];
  assert.equal(clearOf(undefined, 0, 0, 4.5), 4.5); assert.ok(Math.abs(clearOf(lamp, 0, 0, 4.5) - 2.43) < 1e-6); assert.ok(Math.abs(clearOf([...lamp, ...bench], 0, 0, 4.5) - 1.08) < 1e-6); assert.equal(clearOf(bench, 0, 2, 4.5), 0); assert.equal(clearOf(lamp, -9, 0, 4.5), 4.5);
});

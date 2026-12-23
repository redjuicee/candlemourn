/** The Weir, held to the same promises as the abbey (gen.test.ts), and the abbey, held to what it was before there was a Weir. */
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate, buffersOf } from '../../src/world/gen.ts';
import { NavCore } from '../../src/world/navcore.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { SUNK } from '../../src/world/kit.ts';
import { WEIR_CAST } from '../../src/world/weir.ts';
import { AREA_PLACES, AreaId, ModelId, WEIR_DEAD, roleOf } from '../../src/game/ids.ts';
import { INSCRIPTIONS } from '../../src/game/text.ts';
import { Tile, type DungeonData } from '../../src/world/types.ts';

const SEEDS = 60, TOLL = WEIR_DEAD ? WEIR_CAST[ModelId.Tollman]! : ModelId.Tollman;
const levels: { d: DungeonData; nav: NavCore; abbey: DungeonData }[] = [];
for (let s = 1; s <= SEEDS; s++) { const d = generate(s, AreaId.Weir); levels.push({ d, nav: new NavCore(d), abbey: generate(s) }); }
const each = (fn: (d: DungeonData, nav: NavCore, abbey: DungeonData) => void) => { for (const { d, nav, abbey } of levels) { try { fn(d, nav, abbey); } catch (e) { throw new Error(`seed ${d.seed}: ${(e as Error).message}`); } } };

function reach(d: DungeonData, nav: NavCore, x: number, z: number, radius: number): (x: number, z: number, within?: number) => boolean {
  const W = d.w * 2 + 1, H = d.h * 2 + 1, seen = new Uint8Array(W * H), q = [Math.round(z * 2) * W + Math.round(x * 2)];
  seen[q[0]!] = 1;
  while (q.length) {
    const n = q.pop()!, a = n % W, b = Math.floor(n / W);
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const c = a + i, e = b + j, m = e * W + c;
      if (c < 0 || e < 0 || c >= W || e >= H || seen[m] || !nav.free(c / 2, e / 2, radius)) continue;
      seen[m] = 1; q.push(m);
    }
  }
  return (px, pz, within = 0.8) => {
    for (let j = Math.floor((pz - within) * 2); j <= Math.ceil((pz + within) * 2); j++) for (let i = Math.floor((px - within) * 2); i <= Math.ceil((px + within) * 2); i++) if (seen[j * W + i] && Math.hypot(i / 2 - px, j / 2 - pz) <= within + 0.01) return true;
    return false;
  };
}

test('the abbey is the one it was before the Weir, to the byte', () => {
  const h = createHash('sha256');
  for (const { abbey } of levels) h.update(JSON.stringify(abbey, (_k, v: unknown) => (ArrayBuffer.isView(v) ? Array.from(v as Uint8Array) : v)));
  // Three times since then something was added on purpose: the register's lectern in the Late House, the board by its door, and the vestry and the side table in the abbey.
  assert.equal(h.digest('hex'), '7cdc6a598077404290a20c3d000375e90baf3316612fbd1b2a1f4001a613e109');
});

test('the same seed gives the same bytes, another seed another level', () => {
  for (const s of [1, 77, 4021]) {
    const a = generate(s, 1), b = generate(s, 1), A = buffersOf(a), B = buffersOf(b);
    A.forEach((x, i) => assert.ok(Buffer.from(x as ArrayBuffer).equals(Buffer.from(B[i] as ArrayBuffer))));
    assert.deepEqual(a, b);
  }
  assert.ok(new Set(levels.map(({ d }) => `${d.w} ${d.h} ${d.pieces.count} ${d.lights.length}`)).size > SEEDS * 0.5);
});

test('budgets: pieces, lights, size', () => {
  let most = 0, lights = 0, crowd = 0;
  each((d) => {
    most = Math.max(most, d.pieces.count); lights = Math.max(lights, d.lights.length);
    assert.equal(d.area, AreaId.Weir);
    assert.ok(d.pieces.count < 2500 && d.lights.length <= 95 && d.w <= 128 && d.h <= 128, `${d.pieces.count} pieces, ${d.lights.length} lights, ${d.w} x ${d.h}`);
    for (let z = 0.5; z < d.h; z += 1) for (let x = 0.5; x < d.w; x += 1) {
      if (d.tile[Math.floor(z) * d.w + Math.floor(x)] !== Tile.Floor) continue;
      let n = 0;
      for (const l of d.lights) if ((l.x - x) ** 2 + (l.z - z) ** 2 < l.radius ** 2) n++;
      crowd = Math.max(crowd, n);
    }
  });
  console.log(`at most ${most} pieces, ${lights} lights, ${crowd} of them on one spot`);
  assert.ok(crowd <= 8);
});

test('the order holds: gates block, three lamps in any order open the way, everything can be reached', () => {
  each((d, nav) => {
    assert.deepEqual(d.lamps.map((l) => l.place), ['nets', 'eels', 'lane']);
    assert.equal(d.arenaLamps.length, 4); assert.equal(d.gates[0]!.lamps, 3); assert.equal(d.gates[1]!.lamps, -1);
    const shut = reach(d, nav, d.start.x, d.start.z, 0.5);
    for (const l of d.lamps) assert.ok(shut(l.x, l.z, 1.4), `${l.place} lamp`);
    assert.ok(!shut(d.chrism.x, d.chrism.z, 2) && !shut(d.boss.x, d.boss.z, 2), 'the last door leaks');
    for (const c of d.chests) assert.ok(shut(c.x, c.z, 1.6), `chest in ${c.place}`);
    for (const p of d.spawns) assert.ok(shut(p.x, p.z), `one of the dead at ${p.x}, ${p.z}`);
    for (const i of d.inscriptions) if (roleOf(i.place) !== 'way' && roleOf(i.place) !== 'keep') assert.ok(shut(i.x, i.z, 1.6), `inscription ${i.place} ${i.index}`);
    for (const a of d.lamps) for (const b of d.lamps) if (a !== b) { const n = nav.path(a.x, a.z + 1.6, b.x, b.z + 1.6, 0.45); assert.ok(n > 0 && Math.hypot(nav.points[n * 2 - 2]! - b.x, nav.points[n * 2 - 1]! - b.z) < 3, `${a.place} to ${b.place}`); }
    nav.setGate(0, true);
    const mid = reach(d, nav, d.start.x, d.start.z, 0.5);
    assert.ok(mid(d.chrism.x, d.chrism.z, 1.5) && !mid(d.boss.x, d.boss.z, 2), 'the Chrism');
    nav.setGate(1, true);
    const open = reach(d, nav, d.start.x, d.start.z, 0.5);
    assert.ok(open(d.boss.x, d.boss.z));
    for (const l of d.arenaLamps) assert.ok(open(l.x, l.z, 1.4));
    for (const i of d.inscriptions) assert.ok(open(i.x, i.z, 1.6), `inscription ${i.place} ${i.index}`);
    nav.setGate(0, false); nav.setGate(1, false);
    assert.ok(!reach(d, nav, d.start.x, d.start.z, 0.5)(d.chrism.x, d.chrism.z, 2), 'a gate that was opened shuts again');
  });
});

test('no floor is cut off, and the big ones can get about', () => {
  each((d, nav) => {
    nav.setGate(0, true); nav.setGate(1, true);
    const small = reach(d, nav, d.start.x, d.start.z, 0.5), big = reach(d, nav, d.start.x, d.start.z, 1.2);
    let lost = 0;
    for (let z = 0.5; z < d.h; z++) for (let x = 0.5; x < d.w; x++) { const c = Math.floor(z) * d.w + Math.floor(x); if (d.tile[c] === Tile.Floor && d.roomOf[c] !== d.home!.room + 1 && nav.free(x, z, 0.5) && !small(x, z, 1.1)) lost++; }
    assert.ok(lost <= 2, `${lost} m2 cut off`);
    const hester = reach(d, nav, d.boss.x, d.boss.z, 1.2);
    for (const l of d.lamps) assert.ok(big(l.x, l.z, 2.4), `${l.place} lamp`);
    for (const l of d.arenaLamps) assert.ok(hester(l.x, l.z, 2.4), 'arena lamp');
    for (const s of d.spawns) if (s.model === TOLL) assert.ok(big(s.x, s.z), 'a big one is stuck');
    assert.ok(hester(d.gates[1]!.x, d.gates[1]!.z, 3), 'the way in');
    nav.setGate(0, false); nav.setGate(1, false);
  });
});

test('nobody stands in a wall, a prop or a scene that wants to be alone', () => {
  each((d, nav) => {
    for (const s of d.spawns) assert.ok(nav.free(s.x, s.z, s.model === TOLL ? 1.15 : 0.45), `model ${s.model} at ${s.x.toFixed(2)}, ${s.z.toFixed(2)}: ${nav.dist(s.x, s.z).toFixed(2)}`);
    assert.ok(nav.free(d.start.x, d.start.z, 0.6));
    assert.ok(nav.dist(d.boss.x, d.boss.z) >= 1.5, `boss ${nav.dist(d.boss.x, d.boss.z)}`);
    for (const s of d.spawns) assert.ok(!['way', 'keep'].includes(roleOf(d.rooms[s.room]!.place)));
  });
});

test('packs: whole, and as strong as the abbey’s', () => {
  const by = (d: DungeonData, wave: number) => d.packs!.filter((p) => p.wave === wave).reduce((n, p) => n + p.count, 0);
  let here = 0, there = 0;
  each((d, _nav, abbey) => {
    let n = 0;
    for (const p of d.packs!) { assert.equal(p.first, n); n += p.count; for (let i = p.first; i < n; i++) assert.equal(d.spawns[i]!.pack, p.id); }
    assert.equal(n, d.spawns.length);
    for (const w of [0, 1, 2]) { assert.equal(d.packs!.filter((p) => p.wave === w).length, 1); assert.ok(Math.abs(by(d, w) - by(abbey, w)) <= 2, `wave ${w}: ${by(d, w)}, the abbey ${by(abbey, w)}`); }
    assert.ok(by(d, 2) >= 80);
    here += d.spawns.length; there += abbey.spawns.length;
  });
  console.log(`${(here / SEEDS).toFixed(0)} of the dead, the abbey ${(there / SEEDS).toFixed(0)}`);
  assert.ok(Math.abs(here / there - 1) < 0.05);
});

test('every scene that must be there is there, whole', () => {
  const count = (d: DungeonData, name: string) => { let n = 0; for (let i = 0; i < d.pieces.count; i++) if (d.pieceNames[d.pieces.piece[i]!] === name) n++; return n; };
  const read = new Set<string>();
  each((d) => {
    assert.equal(count(d, 'vigil_lamp'), 3); assert.equal(count(d, 'sluice_gate'), 2); assert.equal(count(d, 'great_wheel'), 2); assert.equal(count(d, 'boy_cap'), 3); assert.equal(count(d, 'coat_pegs'), 2);
    for (const not of ['shoes', 'great_candle', 'wall_a', 'floor_a', 'arch', 'gate', 'pillar']) assert.equal(count(d, not), 0, not);
    assert.equal(count(d, 'chest'), d.chests.length); assert.equal(d.gateBraziers!.length, 3);
    for (const p of [...AREA_PLACES[1]!, 'house']) assert.ok(d.rooms.some((r) => r.place === p), p);
    for (const r of d.rooms) assert.ok(r.place === 'house' || AREA_PLACES[1]!.includes(r.place), r.place);
    assert.equal(new Set(d.inscriptions.map((i) => i.place)).size, 7);
    for (const i of d.inscriptions) read.add(INSCRIPTIONS[i.place][i.index]!.id);
  });
  for (const p of AREA_PLACES[1]!) for (const i of INSCRIPTIONS[p]) assert.ok(read.has(i.id), `nobody ever reads ${i.id}`);
});

test('water lies in every hall, lower than the floor, never at the start and never under a lamp', () => {
  let least = 1;
  each((d) => {
    const at = (x: number, z: number) => d.water![Math.floor(z) * d.w + Math.floor(x)]!, n = [0, 0, 0, 0, 0, 0];
    let floor = 0;
    for (let i = 0; i < d.water!.length; i++) { const w = d.water![i]!; if (d.tile[i]) floor++; n[w]!++; if (w) { assert.equal(d.tile[i], Tile.Floor); assert.ok(Math.abs(d.ground![i]! + SUNK) < 1e-6); } }
    for (let z = 1; z <= 5; z++) assert.ok(n[z]! > 20, `water ${z}: ${n[z]} m2`);
    least = Math.min(least, 1 - n[0]! / d.water!.length);
    for (const p of [d.start, ...d.lamps, ...d.home!.doors, d.boss]) assert.equal(at(p.x, p.z), 0, p.place);
  });
  assert.ok(least > 0);
});

test('nets: nobody is noticed through one, and every blow goes through', () => {
  let nets = 0;
  each((d) => {
    const nav = createLocalNav(d);
    for (let i = 0; i < d.pieces.count; i++) {
      if (d.pieceNames[d.pieces.piece[i]!] !== 'net_curtain') continue;
      nets++;
      const x = d.pieces.x[i]!, z = d.pieces.z[i]!, r = d.pieces.rot[i]!, dx = Math.round(Math.sin(r)) * 1.4, dz = Math.round(Math.cos(r)) * 1.4;
      assert.ok(nav.sight(x - dx, z - dz, x + dx, z + dz)); assert.ok(!nav.spies(x - dx, z - dz, x + dx, z + dz));
      assert.ok(nav.spies(x, z, x + dx, z + dz), 'from inside the net itself one is seen');
    }
  });
  assert.ok(nets > SEEDS * 5, `${nets} nets`);
});

test('the eel man’s hut and the school porch: there every time, dry, to be walked up to, and nobody stands in them', () => {
  for (let seed = 1; seed <= 240; seed++) {
    const d = seed <= SEEDS ? levels[seed - 1]!.d : generate(seed, AreaId.Weir), nav = seed <= SEEDS ? levels[seed - 1]!.nav : new NavCore(d), go = reach(d, nav, d.start.x, d.start.z, 0.5);
    for (const [place, id] of [['eels', 'eels_hut'], ['lane', 'lane_cap']] as const) {
      const at = d.inscriptions.filter((i) => i.place === place && INSCRIPTIONS[place][i.index]!.id === id);
      assert.equal(at.length, 1, `seed ${seed}: ${id}`);
      const { x, z } = at[0]!, c = Math.floor(z) * d.w + Math.floor(x);
      assert.ok(d.tile[c] === Tile.Floor && d.water![c] === 0 && d.rooms[d.roomOf[c]! - 1]!.place === place, `seed ${seed}: ${id} is not on its own floor`);
      assert.ok(go(x, z, 0.8), `seed ${seed}: no way to ${id}`);
      for (const s of d.spawns) assert.ok(Math.hypot(s.x - x, s.z - z) > 0.8, `seed ${seed}: somebody stands in ${id}`);
    }
    assert.ok(d.lights.length <= 95 && d.w <= 128 && d.h <= 128, `seed ${seed}: ${d.lights.length} lights, ${d.w} x ${d.h}`);
  }
});

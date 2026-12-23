import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate, buffersOf } from '../../src/world/gen.ts';
import { NavCore } from '../../src/world/navcore.ts';
import { VIGNETTES } from '../../src/game/data/vignettes.ts';
import { AREA_PLACES, ModelId } from '../../src/game/ids.ts';
import { INSCRIPTIONS } from '../../src/game/text.ts';
import { Tile, type DungeonData } from '../../src/world/types.ts';

const SEEDS = 240;
const levels: { d: DungeonData; nav: NavCore }[] = [];
const took: number[] = [];
for (let i = 0; i < 20; i++) generate(9000 + i);
for (let s = 1; s <= SEEDS; s++) { const t = performance.now(), d = generate(s); took.push(performance.now() - t); levels.push({ d, nav: new NavCore(d) }); }
const each = (fn: (d: DungeonData, nav: NavCore) => void) => { for (const { d, nav } of levels) { try { fn(d, nav); } catch (e) { throw new Error(`seed ${d.seed}: ${(e as Error).message}`); } } };

/** Marks every half metre a body of this size can walk to from a point. */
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

test('generation is quick', () => { const ms = took.sort((a, b) => a - b)[SEEDS >> 1]!; console.log(`generation ${ms.toFixed(1)} ms`); assert.ok(ms < 150); });

test('the same seed gives the same bytes, another seed another level', () => {
  for (const s of [1, 77, 4021]) {
    const a = generate(s), b = generate(s), A = buffersOf(a), B = buffersOf(b);
    assert.equal(A.length, B.length);
    A.forEach((x, i) => assert.ok(Buffer.from(x as ArrayBuffer).equals(Buffer.from(B[i] as ArrayBuffer))));
    assert.deepEqual(a, b);
  }
  assert.ok(new Set(levels.map(({ d }) => `${d.w} ${d.h} ${d.pieces.count} ${d.lights.length}`)).size > SEEDS * 0.5);
});

test('budgets: pieces, lights, size', () => {
  let most = 0, lights = 0, crowd = 0;
  each((d) => {
    most = Math.max(most, d.pieces.count); lights = Math.max(lights, d.lights.length);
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
    assert.equal(d.lamps.length, 3); assert.deepEqual(d.lamps.map((l) => l.place), ['pouring', 'belfry', 'names']);
    assert.equal(d.arenaLamps.length, 4); assert.equal(d.gates[0]!.lamps, 3); assert.equal(d.gates[1]!.lamps, -1);
    const shut = reach(d, nav, d.start.x, d.start.z, 0.5);
    for (const l of d.lamps) assert.ok(shut(l.x, l.z, 1.4), `${l.place} lamp`);
    assert.ok(!shut(d.chrism.x, d.chrism.z, 2) && !shut(d.boss.x, d.boss.z, 2), 'the last door leaks');
    for (const c of d.chests) assert.ok(shut(c.x, c.z, 1.6), `chest in ${c.place}`);
    for (const p of d.spawns) assert.ok(shut(p.x, p.z), `one of the dead at ${p.x}, ${p.z}`);
    for (const i of d.inscriptions) if (i.place !== 'ninth' && i.place !== 'keeping') assert.ok(shut(i.x, i.z, 1.6), `inscription ${i.place} ${i.index}`);
    // From each lamp to each other lamp with the door still shut, so any order works.
    for (const a of d.lamps) for (const b of d.lamps) if (a !== b) { const n = nav.path(a.x, a.z + 1.6, b.x, b.z + 1.6, 0.45); assert.ok(n > 0 && Math.hypot(nav.points[n * 2 - 2]! - b.x, nav.points[n * 2 - 1]! - b.z) < 3, `${a.place} to ${b.place}`); }
    nav.setGate(0, true);
    const mid = reach(d, nav, d.start.x, d.start.z, 0.5);
    assert.ok(mid(d.chrism.x, d.chrism.z, 1.5) && !mid(d.boss.x, d.boss.z, 2));
    nav.setGate(1, true);
    const open = reach(d, nav, d.start.x, d.start.z, 0.5);
    assert.ok(open(d.boss.x, d.boss.z));
    for (const l of d.arenaLamps) assert.ok(open(l.x, l.z, 1.4));
    for (const i of d.inscriptions) assert.ok(open(i.x, i.z, 1.6));
    nav.setGate(0, false); nav.setGate(1, false);
    assert.ok(!reach(d, nav, d.start.x, d.start.z, 0.5)(d.chrism.x, d.chrism.z, 2), 'a gate that was opened shuts again');
  });
});

test('no floor is cut off, and the big ones can get about', () => {
  each((d, nav) => {
    nav.setGate(0, true); nav.setGate(1, true);
    const small = reach(d, nav, d.start.x, d.start.z, 0.5), big = reach(d, nav, d.start.x, d.start.z, 1.2);
    let lost = 0;
    // The Late House is an island on purpose: test/home/house.layout.test.ts looks after it.
    for (let z = 0.5; z < d.h; z++) for (let x = 0.5; x < d.w; x++) if (d.tile[Math.floor(z) * d.w + Math.floor(x)] === Tile.Floor && d.roomOf[Math.floor(z) * d.w + Math.floor(x)] !== d.home!.room + 1 && nav.free(x, z, 0.5) && !small(x, z, 1.1)) lost++;
    // A corner behind a bench may be out of reach. A room may not.
    assert.ok(lost <= 2, `${lost} m2 cut off`);
    // Tollmen live before the last door, Osmer behind it.
    const osmer = reach(d, nav, d.boss.x, d.boss.z, 1.2);
    for (const l of d.lamps) assert.ok(big(l.x, l.z, 2.4), `${l.place} lamp`);
    for (const l of d.arenaLamps) assert.ok(osmer(l.x, l.z, 2.4), 'arena lamp');
    for (const s of d.spawns) if (s.model === ModelId.Tollman) assert.ok(big(s.x, s.z), 'a Tollman is stuck');
    assert.ok(osmer(d.gates[1]!.x, d.gates[1]!.z, 3), 'the way in');
    nav.setGate(0, false); nav.setGate(1, false);
  });
});

test('nobody stands in a wall, a prop or a scene that wants to be alone', () => {
  each((d, nav) => {
    const r = [0.45, 0.45, 0.45, 0.45, 0.45, 1.15];
    for (const s of d.spawns) assert.ok(nav.free(s.x, s.z, r[s.model]!), `model ${s.model} at ${s.x.toFixed(2)}, ${s.z.toFixed(2)}: ${nav.dist(s.x, s.z).toFixed(2)}`);
    for (const p of [d.start]) assert.ok(nav.free(p.x, p.z, 0.6));
    assert.ok(nav.dist(d.boss.x, d.boss.z) >= 1.5, `boss ${nav.dist(d.boss.x, d.boss.z)}`);
    for (const s of d.spawns) assert.ok(!['ninth', 'keeping'].includes(d.rooms[s.room]!.place));
  });
});

test('packs: whole, growing, and enough for sixty in the picture at the last lamp', () => {
  each((d) => {
    let n = 0;
    for (const p of d.packs!) { assert.equal(p.first, n); n += p.count; for (let i = p.first; i < n; i++) assert.equal(d.spawns[i]!.pack, p.id); }
    assert.equal(n, d.spawns.length);
    const wave = d.packs!.filter((p) => p.wave === 2);
    assert.equal(wave.length, 1); assert.ok(wave[0]!.count >= 80, `${wave[0]!.count} for the big fight`);
    for (const w of [0, 1]) assert.equal(d.packs!.filter((p) => p.wave === w).length, 1);
    const size = (place: string) => Math.max(...d.packs!.filter((p) => d.rooms[p.room]!.place === place && p.wave < 0).map((p) => p.count));
    assert.ok(size('stair') < size('well') + 1 && size('well') < size('pouring'));
  });
});

test('every scene that must be there is there, whole', () => {
  const count = (d: DungeonData, name: string) => { let n = 0; for (let i = 0; i < d.pieces.count; i++) if (d.pieceNames[d.pieces.piece[i]!] === name) n++; return n; };
  each((d) => {
    assert.equal(count(d, 'shoes'), 1); assert.equal(count(d, 'great_candle'), 1); assert.equal(count(d, 'vigil_lamp'), 3); assert.equal(count(d, 'gate'), 2);
    assert.equal(count(d, 'chest'), d.chests.length); assert.equal(d.gateBraziers!.length, 3);
    for (const p of [...AREA_PLACES[0]!, 'house']) assert.ok(d.rooms.some((r) => r.place === p));
    const ids = new Set(d.inscriptions.map((i) => i.place));
    assert.equal(ids.size, 7);
    // Scenes that belong to the story bring their pieces: eleven candles burn round the clock, one does not.
    const lamp = d.lamps[1]!;
    let lit = 0, out = 0;
    for (let i = 0; i < d.pieces.count; i++) { const dd = Math.hypot(d.pieces.x[i]! - lamp.x, d.pieces.z[i]! - lamp.z); if (dd > 2.8 && dd < 3.2 && d.pieceNames[d.pieces.piece[i]!]!.startsWith('candles')) { if (d.pieces.lit![i]) lit++; else out++; } }
    assert.deepEqual([lit, out], [11, 1]);
  });
  assert.ok(VIGNETTES.filter((v) => v.required).length > 15);
});

test('the vestry and the side table are in every abbey, open to walk up to, and nobody has got up in them', () => {
  each((d, nav) => {
    const walk = reach(d, nav, d.start.x, d.start.z, 0.5);
    for (const [place, id, name] of [['names', 'names_coats', 'coat_pegs'], ['pouring', 'pouring_kept', 'table_laid']] as const) {
      const at = d.inscriptions.filter((i) => i.place === place && INSCRIPTIONS[place][i.index]!.id === id);
      assert.equal(at.length, 1, id);
      const s = at[0]!;
      assert.ok(walk(s.x, s.z, 0.6), `${id} cannot be read`);
      let near = false;
      for (let i = 0; i < d.pieces.count; i++) if (d.pieceNames[d.pieces.piece[i]!] === name && Math.hypot(d.pieces.x[i]! - s.x, d.pieces.z[i]! - s.z) < 4) near = true;
      assert.ok(near, `${id}: no ${name}`);
      assert.equal(d.rooms[d.roomOf[Math.floor(s.z) * d.w + Math.floor(s.x)]! - 1]!.place, place);
      for (const p of d.spawns) assert.ok(Math.hypot(p.x - s.x, p.z - s.z) > 1, `somebody stands at ${id}`);
    }
  });
});

/** The Ferry School, held to the same promises as the other places (gen.weir.test.ts). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate, buffersOf } from '../../src/world/gen.ts';
import { NavCore } from '../../src/world/navcore.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { PIECES, SCHOOL_PIECES, SUNK } from '../../src/world/kit.ts';
import { School } from '../../src/world/school.ts';
import { SCHOOL_VIGNETTES } from '../../src/game/data/vignettes_school.ts';
import { AREA_PLACES, AreaId, ModelId, roleOf } from '../../src/game/ids.ts';
import { INSCRIPTIONS } from '../../src/game/text.ts';
import { Tile, type DungeonData } from '../../src/world/types.ts';

const SEEDS = 60, TOLL = ModelId.Tollman;
const levels: { d: DungeonData; nav: NavCore; abbey: DungeonData }[] = [];
for (let s = 1; s <= SEEDS; s++) { const d = generate(s, AreaId.School); levels.push({ d, nav: new NavCore(d), abbey: generate(s) }); }
/** What can be read, by id. */
const readsOf = (d: DungeonData) => d.inscriptions.map((i) => ({ id: INSCRIPTIONS[i.place][i.index]!.id, place: i.place, x: i.x, z: i.z }));
const each = (fn: (d: DungeonData, nav: NavCore, abbey: DungeonData, reads: ReturnType<typeof readsOf>) => void) => { for (const { d, nav, abbey } of levels) { try { fn(d, nav, abbey, readsOf(d)); } catch (e) { throw new Error(`seed ${d.seed}: ${(e as Error).message}`); } } };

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

test('the same seed gives the same bytes, another seed another level', () => {
  for (const s of [1, 77, 4021]) {
    const a = new School(s).build(), b = new School(s).build(), A = buffersOf(a), B = buffersOf(b);
    A.forEach((x, i) => assert.ok(Buffer.from(x as ArrayBuffer).equals(Buffer.from(B[i] as ArrayBuffer))));
    assert.deepEqual(a, b);
  }
  assert.ok(new Set(levels.map(({ d }) => `${d.w} ${d.h} ${d.pieces.count} ${d.lights.length}`)).size > SEEDS * 0.5);
});

test('budgets: pieces, lights, size', () => {
  let most = 0, lights = 0, crowd = 0;
  each((d) => {
    most = Math.max(most, d.pieces.count); lights = Math.max(lights, d.lights.length);
    assert.equal(d.area, AreaId.School);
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
  each((d, nav, _abbey, reads) => {
    assert.deepEqual(d.lamps.map((l) => l.place), ['infants', 'cloaks', 'longroom']);
    assert.equal(d.arenaLamps.length, 4); assert.equal(d.gates[0]!.lamps, 3); assert.equal(d.gates[1]!.lamps, -1);
    const shut = reach(d, nav, d.start.x, d.start.z, 0.5);
    for (const l of d.lamps) assert.ok(shut(l.x, l.z, 1.4), `${l.place} lamp`);
    assert.ok(!shut(d.chrism.x, d.chrism.z, 2) && !shut(d.boss.x, d.boss.z, 2), 'the last door leaks');
    for (const c of d.chests) assert.ok(shut(c.x, c.z, 1.6), `chest in ${c.place}`);
    for (const p of d.spawns) assert.ok(shut(p.x, p.z), `one of the dead at ${p.x}, ${p.z}`);
    for (const i of reads) if (roleOf(i.place) !== 'way' && roleOf(i.place) !== 'keep') assert.ok(shut(i.x, i.z, 1.6), `inscription ${i.id}`);
    for (const a of d.lamps) for (const b of d.lamps) if (a !== b) { const n = nav.path(a.x, a.z + 1.6, b.x, b.z + 1.6, 0.45); assert.ok(n > 0 && Math.hypot(nav.points[n * 2 - 2]! - b.x, nav.points[n * 2 - 1]! - b.z) < 3, `${a.place} to ${b.place}`); }
    nav.setGate(0, true);
    const mid = reach(d, nav, d.start.x, d.start.z, 0.5);
    assert.ok(mid(d.chrism.x, d.chrism.z, 1.5) && !mid(d.boss.x, d.boss.z, 2), 'the Chrism');
    nav.setGate(1, true);
    const open = reach(d, nav, d.start.x, d.start.z, 0.5);
    assert.ok(open(d.boss.x, d.boss.z));
    for (const l of d.arenaLamps) assert.ok(open(l.x, l.z, 1.4));
    for (const i of reads) assert.ok(open(i.x, i.z, 1.6), `inscription ${i.id}`);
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

test('every scene that must be there is there, whole, and nothing from an abbey', () => {
  const count = (d: DungeonData, name: string) => { let n = 0; for (let i = 0; i < d.pieces.count; i++) if (d.pieceNames[d.pieces.piece[i]!] === name) n++; return n; };
  const read = new Set<string>();
  each((d, _nav, _abbey, reads) => {
    assert.equal(count(d, 'vigil_lamp'), 3); assert.equal(count(d, 'school_gate'), 2); assert.equal(count(d, 'ferry_boat'), 1); assert.equal(count(d, 'bell_post'), 4); assert.equal(count(d, 'lamp_post'), 1); assert.equal(count(d, 'far_window'), 10); assert.equal(count(d, 'stage_new'), 1); assert.ok(count(d, 'far_bank') >= 1);
    assert.ok(d.pieces.piece.every((p) => p < PIECES.length || (SCHOOL_PIECES as readonly string[]).includes(d.pieceNames[p]!)), 'a piece out of another place\'s kit, which is not loaded here');
    for (const not of ['shoes', 'great_candle', 'wall_a', 'floor_a', 'arch', 'gate', 'pillar', 'sluice_gate']) assert.equal(count(d, not), 0, not);
    assert.equal(count(d, 'chest'), d.chests.length); assert.equal(d.gateBraziers!.length, 3);
    for (const p of AREA_PLACES[AreaId.School]!) assert.ok(d.rooms.some((r) => r.place === p), p);
    for (const i of reads) read.add(i.id);
    for (const v of SCHOOL_VIGNETTES) if (v.required && v.inscription) assert.ok(reads.some((r) => r.id === v.inscription), v.id);
  });
  for (const v of SCHOOL_VIGNETTES) if (v.inscription) assert.ok(read.has(v.inscription), `nobody ever comes to ${v.id}`);
  for (const p of AREA_PLACES[AreaId.School]!) for (const i of INSCRIPTIONS[p]) assert.ok(read.has(i.id), `nobody ever reads ${i.id}`);
});

test('benches stand in rows before the desk, with an aisle up the middle a big one can walk', () => {
  let least = Infinity;
  each((d, nav) => {
    const big = d.rooms.filter((r) => r.place === 'longroom').sort((a, b) => b.w * b.d - a.w * a.d)[0]!, rows = new Map<number, number>();
    const along = big.w > big.d;
    for (let i = 0; i < d.pieces.count; i++) {
      const x = d.pieces.x[i]!, z = d.pieces.z[i]!;
      if (d.pieceNames[d.pieces.piece[i]!] !== 'form_desk' || x < big.x || z < big.z || x > big.x + big.w || z > big.z + big.d) continue;
      const across = along ? z - big.z - big.d / 2 : x - big.x - big.w / 2, at = Math.round((along ? x : z) * 2);
      if (Math.abs(across) < 6) { rows.set(at, (rows.get(at) ?? 0) + 1); assert.ok(Math.abs(across) > 2.2, 'a bench in the aisle'); }
    }
    least = Math.min(least, [...rows.values()].filter((n) => n >= 3).length);
    const l = d.lamps[2]!, n = nav.path(along ? big.x + big.w - 2 : l.x, along ? l.z : big.z + big.d - 2, along ? l.x + 3 : l.x, along ? l.z : l.z + 3, 1.15);
    assert.ok(n > 0, 'the aisle');
  });
  assert.ok(least >= 6, `${least} whole rows`);
});

test('a bell rope by the way into each hall, and coats that hide and do not stop anybody', () => {
  let coats = Infinity;
  for (const { d, nav } of levels) {
    const at = reach(d, nav, d.start.x, d.start.z, 0.5), sight = createLocalNav(d), ropes = d.ropes!;
    assert.deepEqual(ropes.map((r) => r.place), d.lamps.map((l) => l.place));
    for (const r of ropes) assert.ok(at(r.x, r.z, 1.4), `seed ${d.seed}: the rope of ${r.place}`);
    let n = 0;
    for (let i = 0; i < d.pieces.count; i++) {
      if (!d.pieceNames[d.pieces.piece[i]!]!.startsWith('coat_row')) continue;
      n++;
      const x = d.pieces.x[i]!, z = d.pieces.z[i]!, r = d.pieces.rot[i]!, dx = Math.round(Math.sin(r)) * 1.4, dz = Math.round(Math.cos(r)) * 1.4;
      assert.ok(!sight.spies(x - dx, z - dz, x + dx, z + dz), `seed ${d.seed}: seen through a coat`);
    }
    coats = Math.min(coats, n);
  }
  console.log(`at least ${coats} rows of coats`);
  assert.ok(coats >= 2, `${coats} rows of coats`);
});

test('water: in every room, round the stage for good, and never at the start or under a lamp', () => {
  each((d) => {
    const n = [0, 0, 0, 0, 0, 0], at = (x: number, z: number) => d.water![Math.floor(z) * d.w + Math.floor(x)]!;
    for (let i = 0; i < d.water!.length; i++) { const w = d.water![i]!; n[w]!++; if (w) { assert.equal(d.tile[i], Tile.Floor); assert.ok(Math.abs(d.ground![i]! + SUNK) < 1e-6); } }
    for (let z = 1; z <= 5; z++) assert.ok(n[z]! > 8, `water ${z}: ${n[z]} m2`);
    for (const p of [d.start, ...d.lamps, ...d.home!.doors, d.boss]) assert.equal(at(p.x, p.z), 0, p.place);
  });
});

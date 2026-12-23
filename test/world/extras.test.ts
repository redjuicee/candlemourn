/** The rooms that are only there on some nights: that they are there, that everybody can walk into them and out again, and that what is done in them does something. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STEP } from '../../src/game/game.ts';
import { Simulation } from '../../src/game/run.ts';
import { newGame } from '../../src/game/state.ts';
import { systems } from '../../src/game/systems.ts';
import { Brain, Corpse, Fighter, Health, Status, Transform } from '../../src/game/components.ts';
import { EVERY, EXTRA, EXTRA_AT, EXTRA_OPEN, EXTRA_COUNT, EXTRA_FROM, EXTRA_SCENES, Extra, extrasOf, MARKS, PER_PLACE, ROOMY, roomySeed } from '../../src/game/data/extras.ts';
import { EXTRA_VIGNETTES } from '../../src/game/data/vignettes_extras.ts';
import { EXTRA_IN, EXTRA_UI, MARK_NAMES } from '../../src/game/words/extras.ts';
import { extras as X } from '../../src/game/systems/extras.ts';
import { AREA_COUNT, Side } from '../../src/game/ids.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { NavCore } from '../../src/world/navcore.ts';
import { Tile, type DungeonData } from '../../src/world/types.ts';

const SEEDS = 60, ALL = EVERY + ROOMY;
function reach(d: DungeonData, nav: NavCore, radius: number) {
  const W = d.w * 2 + 1, H = d.h * 2 + 1, seen = new Uint8Array(W * H), q = [Math.round(d.start.z * 2) * W + Math.round(d.start.x * 2)];
  seen[q[0]!] = 1;
  while (q.length) {
    const n = q.pop()!, a = n % W, b = Math.floor(n / W);
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const c = a + i, e = b + j, m = e * W + c; if (c < 0 || e < 0 || c >= W || e >= H || seen[m] || !nav.free(c / 2, e / 2, radius)) continue; seen[m] = 1; q.push(m); }
  }
  return (x: number, z: number, within = 0.8) => { for (let j = Math.floor((z - within) * 2); j <= Math.ceil((z + within) * 2); j++) for (let i = Math.floor((x - within) * 2); i <= Math.ceil((x + within) * 2); i++) if (seen[j * W + i] && Math.hypot(i / 2 - x, j / 2 - z) <= within) return true; return false; };
}

test('every list has as many entries as there are rooms', () => {
  assert.equal(EXTRA_COUNT, AREA_COUNT * PER_PLACE);
  for (const l of [EXTRA_OPEN, EXTRA_SCENES, EXTRA_AT, EXTRA_UI, EXTRA_IN]) assert.equal(l.length, EXTRA_COUNT);
  assert.equal(MARKS.length, AREA_COUNT); assert.equal(MARK_NAMES.length, AREA_COUNT);
  for (const id of EXTRA_SCENES) assert.ok(EXTRA_VIGNETTES.some((v) => v.id === id && v.w === 8 && v.d === 8), id);
  for (const u of EXTRA_UI) for (const s of Object.values(u)) assert.ok(s.length > 2 && !s.includes('\u2014'));
});
test('never before the third night, and a seed that has them stays what it is', () => {
  for (let n = 0; n < EXTRA_FROM; n++) assert.equal(roomySeed(77, n), 77);
  assert.equal(roomySeed(77, EXTRA_FROM), 77 + ROOMY); assert.equal(roomySeed(77 + ROOMY, 9), 77 + ROOMY);
  for (let s = 1; s < 500; s++) assert.equal(extrasOf(s, 0), 0);
  const n = [0, 0, 0, 0]; for (let s = 1; s <= 4000; s++) n[extrasOf(ALL + s, 1)]!++;
  for (let area = 0; area < AREA_COUNT; area++) for (let s = 1; s <= 200; s++) for (let k = 0; k < PER_PLACE; k++) if (!EXTRA_OPEN[area * PER_PLACE + k]) assert.equal(extrasOf(ROOMY + s, area) & (1 << k), 0);
  assert.ok(n[0]! > 200 && n[1]! > 900 && n[2]! > 900 && n[3]! > 700, String(n));
});
for (let area = 0; area < AREA_COUNT; area++) test(`area ${area}: one walks in and out, thin or stout, and the rest of the plan is what it was`, () => {
  let want = 0, got = 0; const both = new Set<number>();
  for (let s = 1; s <= SEEDS; s++) {
    const d = generate(ALL + s, area), old = generate(s, area), nav = new NavCore(d), at = `area ${area} seed ${s}`;
    want += (extrasOf(ALL + s, area) & 1) + (extrasOf(ALL + s, area) >> 1); got += d.extras?.length ?? 0;
    assert.ok(d.w <= 128 && d.h <= 128 && d.lights.length <= 110 && d.pieces.count < 2700, `${at}: ${d.w} x ${d.h}, ${d.lights.length} lights`);
    const dx = d.start.x - old.start.x, dz = d.start.z - old.start.z;
    d.lamps.forEach((l, i) => assert.ok(Math.abs(l.x - old.lamps[i]!.x - dx) < 0.01 && Math.abs(l.z - old.lamps[i]!.z - dz) < 0.01, at));
    const thin = reach(d, nav, 0.5), stout = reach(d, nav, 1.2);
    for (const e of d.extras ?? []) {
      both.add(e.kind);
      const ux = e.t, uz = 1 - e.t, sx = 1 - e.t, sz = e.t;
      assert.equal(e.kind >> 1, area); assert.equal(d.roomOf[Math.floor(e.z) * d.w + Math.floor(e.x)], e.room + 1);
      assert.ok(thin(e.at.x, e.at.z, EXTRA.reach - 0.5), `${at}: cannot get to what is done in ${EXTRA_SCENES[e.kind]}`);
      // As far as the big ones get in the hall itself, that is.
      assert.ok(stout(e.x + ux * 3, e.z + uz * 3, 1) || !stout(e.x + ux * 10, e.z + uz * 10, 1), `${at}: the big ones cannot get into ${EXTRA_SCENES[e.kind]}`);
      if (e.kind === Extra.Maps) for (const m of MARKS) assert.ok(thin(e.x + sx * m[0] + ux * m[1], e.z + sz * m[0] + uz * m[1], 0.5), `${at}: a place on the map`);
      assert.ok(d.spawns.filter((p) => p.room === e.room).length >= 3, `${at}: nobody in ${EXTRA_SCENES[e.kind]}`);
      let lost = 0;
      for (let z = 0.5; z < d.h; z++) for (let x = 0.5; x < d.w; x++) { const c = Math.floor(z) * d.w + Math.floor(x); if (d.tile[c] === Tile.Floor && d.roomOf[c] === e.room + 1 && nav.free(x, z, 0.5) && !thin(x, z, 1)) lost++; }
      assert.ok(lost <= 1, `${at}: ${lost} m2 cut off in ${EXTRA_SCENES[e.kind]}`);
    }
    for (const p of d.spawns) assert.ok(thin(p.x, p.z), `${at}: one of the dead cannot get out at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
  }
  assert.equal(both.size, PER_PLACE); assert.ok(got >= want * 0.75, `${got} of ${want} found a place`);
});

let last: { reset(): void } | null = null;
function inRoom(kind: number) {
  const area = kind >> 1;
  for (let s = 1; s < 60; s++) {
    if (!(extrasOf(ALL + s, area) & (1 << (kind & 1)))) continue;
    const d = generate(ALL + s, area), i = d.extras?.findIndex((e) => e.kind === kind) ?? -1;
    if (i < 0) continue;
    last?.reset(); const g = newGame(d, createLocalNav(d), d.seed), sim = new Simulation(g, systems), e = d.extras![i]!; last = g.world; g.run.area = area;
    sim.init(); const p = g.player; sim.step(STEP); g.home.inside = false; g.ps.godMode = true; Transform.x[p] = Transform.px[p] = e.x + e.t * 7; Transform.z[p] = Transform.pz[p] = e.z + (1 - e.t) * 7; Health.max[p] = Health.hp[p] = 1000;
    for (let k = 0; k < 90; k++) sim.step(STEP);
    const foes: number[] = [], q = g.world.query(Brain, Fighter);
    for (let k = 0; k < q.count; k++) if (Math.hypot(Transform.x[q.ids[k]!]! - e.x, Transform.z[q.ids[k]!]! - e.z) < 5 && Fighter.side[q.ids[k]!] === Side.Dead) { foes.push(q.ids[k]!); Health.max[q.ids[k]!] = Health.hp[q.ids[k]!] = 1e5; }
    return { g, sim, p, e, i, foes, run: (t: number) => { for (let k = 0; k < t / STEP; k++) sim.step(STEP); }, put: (x: number, z: number) => { Transform.x[p] = Transform.px[p] = x; Transform.z[p] = Transform.pz[p] = z; } };
  }
  throw new Error('no such room');
}
for (let kind = 0; kind < EXTRA_COUNT; kind++) test(`${EXTRA_SCENES[kind]}: it does something, once`, () => {
  const { g, p, e, i, foes, run, put } = inRoom(kind), hurt = () => foes.filter((f) => Health.hp[f]! < 1e5 - 1 || g.world.has(f, Corpse)).length;
  assert.ok(foes.length >= 3);
  if (kind === Extra.Maps) {
    const pennies = g.ps.pennies;
    for (const m of MARKS) { put(e.x + (1 - e.t) * m[0] + e.t * m[1], e.z + e.t * m[0] + (1 - e.t) * m[1]); run(0.1); }
    assert.ok(X.at[i]! >= 0 && g.ps.pennies > pennies); return;
  }
  put(e.at.x, e.at.z); g.ps.godMode = false; Health.hp[p] = 400;
  if (kind === Extra.Infirmary) { let f = 0, least = 1e9; for (let k = 0; k < 60; k++) { f = g.ps.flame = Math.max(g.ps.flame, g.ps.flameMax); put(e.at.x, e.at.z); run(0.2); least = Math.min(least, g.ps.flame); } assert.ok(least < f - 5, 'the draught has some of her flame'); put(e.at.x, e.at.z); }
  const life = Health.hp[p]!;
  g.commands.doExtra(); run(0.05);
  assert.ok(X.at[i]! >= 0, 'done');
  if (kind === Extra.Infirmary || kind === Extra.Well || kind === Extra.Font) assert.ok(Health.hp[p]! > life + 50);
  run(1.9);
  if (kind === Extra.Loft || kind === Extra.Lock || kind === Extra.Chaff || kind === Extra.Logs) assert.ok(hurt() >= 2, `${hurt()} of ${foes.length}`);
  const was = X.at[i]!; g.commands.doExtra(); run(0.05); assert.equal(X.at[i], was);
  void Status;
});

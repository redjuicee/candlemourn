/** The three dead of the Ferry School: each blow is announced and can be walked out of, the bell hurries the others and can be stopped, a Slate moves only while nobody looks, three hands and she is out, the dog hurts nobody and has nothing of hers, and who stands where. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { Ev } from '../../src/core/events.ts';
import { clipLength } from '../../src/game/anim.ts';
import { Brain, Corpse, Fighter, Health, Motion, Status, Transform } from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { ENEMIES } from '../../src/game/data/enemies.ts';
import { FERRYDOG, MONITOR, SLATE } from '../../src/game/data/schooldead.ts';
import { inShape, spawnEnemy, wake } from '../../src/game/enemies/index.ts';
import { watched } from '../../src/game/enemies/crowman.ts';
import { Mind, S } from '../../src/game/enemies/mind.ts';
import { hurried, leave, mouths } from '../../src/game/enemies/school.ts';
import type { Game } from '../../src/game/game.ts';
import { AREA_COUNT, AreaId, Clip, MODEL_FILES, ModelId, modelsFor, SkillId } from '../../src/game/ids.ts';
import { generate } from '../../src/world/gen.ts';
import { arena, dist, run } from './util.ts';

const { Monitor, Slate, FerryDog } = ModelId, { TallowedA } = ModelId, THREE: number[] = [Monitor, Slate, FerryDog];
for (const m of THREE) { const c = clipLength[m]!; c[Clip.walk] = 1.1; c[Clip.attack] = 1.1; c[Clip.attack2] = 1.6; c[Clip.alert] = 0.6; c[Clip.hit] = 0.3; }
const SPEED = 5.4;
function foe(g: Game, model: number, d: number, side = 0) { const p = g.player, e = spawnEnemy(g, model, Transform.x[p]! + side, Transform.z[p]! + d, Math.PI, 1, 'idle', 1); Health.hp[e] = Health.max[e] = 1e6; wake(g, e, 0); Brain.cd0[e] = Brain.cd1[e] = 0; return e; }
/** She turns her back on it. */
const away = (p: number, e: number) => { Transform.rot[p] = Math.atan2(Transform.x[p]! - Transform.x[e]!, Transform.z[p]! - Transform.z[e]!); };
const to = (p: number, e: number) => { Transform.rot[p] = Math.atan2(Transform.x[e]! - Transform.x[p]!, Transform.z[e]! - Transform.z[p]!); };
function until(a: ReturnType<typeof arena>, yes: () => boolean, most = 20, each?: () => void) { let t = 0; while (!yes()) { assert.ok(t < most, 'it never came to that'); run(a, 1 / 60, each); t += 1 / 60; } }

test('every blow of theirs is on the floor for long enough, and a walk gets her out of it', () => {
  for (const [model, skill] of [[Monitor, SkillId.MonitorSwing], [Slate, SkillId.SlateHand]] as const) for (const walks of [true, false]) {
    const a = arena(5), { g, p } = a, r = g.events.reader(), open: number[][] = [], e = foe(g, model, model === Monitor ? 2.2 : 6);
    let hurt = 0, seen = 0;
    run(a, 90, () => {
      Fighter.poiseLeft[e] = 1e9; away(p, e);
      // The Monitor would keep away from her: she is always beside him again.
      if (model === Monitor && Brain.state[e] === S.Hunt) { Transform.x[e] = Transform.x[p]!; Transform.z[e] = Transform.z[p]! + 2.2; }
      while (r.next()) {
        const i = r.i, ev = g.events;
        if (ev.type[i] === Ev.Telegraph) { assert.equal(ev.b[i], skill); assert.ok(ev.w[i]! >= 0.5); seen++; open.push([ev.c[i]!, ev.x[i]!, ev.z[i]!, ev.dx[i]!, ev.dz[i]!, ev.v[i]!, ev.y[i]!, g.time + ev.w[i]!, g.time + 0.25]); }
        if (ev.type[i] === Ev.Hit && ev.a[i] === p) { hurt++; if (walks) assert.fail(`${ENEMIES[model]!.name} hit somebody who walked out of the way`); }
      }
      for (let k = open.length - 1; k >= 0; k--) if (open[k]![7]! < g.time) open.splice(k, 1);
      Motion.vx[p] = Motion.vz[p] = 0;
      const t = walks ? open.find((q) => g.time >= q[8]! && inShape(q[0]!, q[1]!, q[2]!, q[3]!, q[4]!, q[5]!, q[6]!, Transform.x[p]!, Transform.z[p]!)) : undefined;
      if (!t) return;
      let best = 1e9, bx = 0, bz = 0;
      for (let k = 0; k < 24; k++) { const s = Math.sin(k / 24 * Math.PI * 2), c = Math.cos(k / 24 * Math.PI * 2); for (let d = 0.1; d < Math.min(8, best); d += 0.1) if (g.nav.free(Transform.x[p]! + s * d, Transform.z[p]! + c * d, 0.4) && !inShape(t[0]!, t[1]!, t[2]!, t[3]!, t[4]!, t[5]!, t[6]!, Transform.x[p]! + s * d, Transform.z[p]! + c * d)) { best = d; bx = s; bz = c; } }
      Motion.vx[p] = bx * SPEED * 0.75; Motion.vz[p] = bz * SPEED * 0.75;
    });
    assert.ok(seen > 3, `${ENEMIES[model]!.name} never tried`);
    if (!walks) assert.ok(hurt > 3, `${ENEMIES[model]!.name} never hits anybody`);
  }
});

test('the bell hurries the others for a while, never past her, and then they are as slow as they were', () => {
  const a = arena(6), { g, p } = a, r = g.events.reader(), m = foe(g, Monitor, 6), t = [foe(g, TallowedA, 7, 2), foe(g, TallowedA, 7, -2)], d = foe(g, FerryDog, 7, 4);
  Mind.quick[t[1]!] = 1.2;
  let up = -1, rung = -1, n = 0;
  const listen = () => { to(p, m); for (const e of [m, ...t, d]) Fighter.poiseLeft[e] = 1e9; while (r.next()) if (g.events.type[r.i] === Ev.HandBell) { if (g.events.c[r.i] === 0) { if (up < 0) up = g.time; } else if (rung < 0) { rung = g.time; n = g.events.b[r.i]!; } } };
  until(a, () => rung >= 0, 20, listen);
  assert.ok(rung - up >= 0.85, 'she has time to stop it'); assert.equal(n, 2);
  assert.ok(Math.abs(Mind.quick[t[0]!]! - MONITOR.times) < 1e-5); assert.equal(Mind.quick[d], 1); assert.equal(Mind.quick[m], 1);
  for (const e of t) { assert.ok(Mind.quick[e]! > 1.2); assert.ok(ENEMIES[TallowedA]!.run * Mind.quick[e]! <= MONITOR.top + 1e-4); }
  assert.ok(MONITOR.top < SPEED && MONITOR.peace > MONITOR.lasts);
  run(a, MONITOR.lasts + 0.1, listen);
  assert.equal(Mind.quick[t[0]!], 1); assert.ok(Math.abs(Mind.quick[t[1]!]! - 1.2) < 1e-6); assert.ok(hurried.who.every((w) => w === 0));
});

test('a stagger or a blow from behind him stops the bell, a small blow in his face does not, and one alone has nobody to ring for', () => {
  for (const how of ['stagger', 'behind', 'face'] as const) {
    const a = arena(8), { g, p } = a, r = g.events.reader(), m = foe(g, Monitor, 6); foe(g, TallowedA, 7, 2); foe(g, TallowedA, 7, -2);
    until(a, () => Brain.state[m] === S.Attack && Mind.skill[m] === SkillId.MonitorBell, 20, () => to(p, m));
    run(a, 0.3);
    if (how === 'behind') { Transform.x[p] = Transform.x[m]! - Math.sin(Transform.rot[m]!) * 1.6; Transform.z[p] = Transform.z[m]! - Math.cos(Transform.rot[m]!) * 1.6; run(a, 1 / 60); }
    if (how === 'stagger') Fighter.poiseLeft[m] = -10; else damage(g, m, p, 5, 0, 0, 1, 0);
    run(a, 1.2);
    let rang = 0; while (r.next()) if (g.events.type[r.i] === Ev.HandBell && g.events.c[r.i] === 1) rang++;
    assert.equal(rang, how === 'face' ? 1 : 0, how);
  }
  const b = arena(8), q = b.g.events.reader(); foe(b.g, Monitor, 6); run(b, 20);
  while (q.next()) assert.notEqual(b.g.events.type[q.i], Ev.HandBell);
});

test('the Slates move only while she does not look, whoever she looks at, and never more than two threes of them', () => {
  const a = arena(9), { g, p } = a, three = [0, 1, 2].map((i) => foe(g, Slate, Math.cos(i * 2.094) * 6, Math.sin(i * 2.094) * 6)), seen = [0, 0, 0];
  let stood = 0, went = 0;
  run(a, 1.2);
  // She turns slowly on the spot. Looked at for two steps together, it does not move.
  run(a, 40, () => {
    for (const [i, e] of three.entries()) {
      seen[i] = Brain.state[e] === S.Hunt && watched(e) ? seen[i]! + 1 : 0;
      const v = Math.hypot(Motion.vx[e]!, Motion.vz[e]!);
      if (seen[i]! > 1) { stood++; assert.equal(v, 0, 'it moved, and she was looking'); } else if (Brain.state[e] === S.Hunt && v > 1) went++;
    }
    Transform.rot[p] = g.time * 0.5;
  });
  assert.ok(stood > 100 && went > 60, `${stood} ${went}`);
  const b = arena(10), e = foe(b.g, Slate, 6), l = () => to(b.p, e);
  run(b, 1.5, l); const x = Transform.x[e]!, z = Transform.z[e]!;
  run(b, 6, l); assert.equal(Transform.x[e], x); assert.equal(Transform.z[e], z); assert.ok(watched(e));
  run(b, 1, () => away(b.p, e)); const moved = Math.hypot(Transform.x[e]! - x, Transform.z[e]! - z); assert.ok(moved > 1.5, `${moved} m`);
  run(b, 1 / 30, l); const y = Transform.z[e]!; run(b, 2, l); assert.equal(Transform.z[e], y);
  const c = arena(11), many = Array.from({ length: 12 }, (_, i) => foe(c.g, Slate, 5 + (i % 3), i - 6));
  run(c, 1); run(c, 10, () => { Transform.rot[c.p] = c.g.time; const about = many.filter((q) => Mind.count[q]! > 0); assert.ok(about.length <= SLATE.awake); });
  assert.equal(many.filter((q) => Mind.count[q]! > 0).length, SLATE.awake);
});

test('three hands on somebody who keeps turning, and she is out: slow for a second, and they go back and count', () => {
  const a = arena(15), { g, p } = a, r = g.events.reader(), three = [0, 1, 2].map((i) => foe(g, Slate, 6, i * 2 - 2)), hp = Health.hp[p]!;
  let out = 0;
  until(a, () => out > 0, 60, () => { Transform.rot[p] = g.time * 1.5; while (r.next()) if (g.events.type[r.i] === Ev.Out) out = g.time; });
  assert.ok(Math.abs(Status.slow[p]! - SLATE.slow) < 1e-6 && Status.slowUntil[p]! > g.time + 0.8); assert.ok(hp - Health.hp[p]! < 100, `${hp - Health.hp[p]!} after ${out} s`);
  assert.ok(three.every((e) => Brain.state[e] === S.Flee)); run(a, SLATE.backFor + 0.2);
  assert.ok(three.every((e) => dist(e, p) > SLATE.back - 0.6), three.map((e) => dist(e, p).toFixed(1)).join(' '));
  const was = three.map((e) => Transform.z[e]!); run(a, SLATE.count - 0.6); assert.deepEqual(three.map((e) => Transform.z[e]!), was);
  // Two of them never can.
  const b = arena(15), q = b.g.events.reader(), two = [foe(b.g, Slate, 6, 1), foe(b.g, Slate, 6, -1)];
  run(b, 30, () => away(b.p, two[0]!)); while (q.next()) assert.notEqual(b.g.events.type[q.i], Ev.Out);
});

test('Farthing hurts nobody, runs off with a penny or a dish, and nothing of hers is gone', () => {
  for (const how of ['hit', 'end', 'come', 'leave'] as const) {
    const a = arena(12), { g, p } = a, r = g.events.reader(), e = foe(g, FerryDog, 6); g.ps.pennies = 100;
    run(a, 1.2); leave(g, Transform.x[p]! + 5, Transform.z[p]! + 5);
    until(a, () => Brain.state[e] === S.MakeOff, 8); run(a, 0.8);
    const v = Math.hypot(Motion.vx[e]!, Motion.vz[e]!); assert.ok(v > 3 && v < SPEED, `${v}`); assert.equal(g.ps.pennies, 100);
    if (how === 'hit') damage(g, e, p, 5, 0, 0, 1, 0); else if (how === 'end') damage(g, e, p, 1e9, 0, 0, 1, 0);
    else { until(a, () => Brain.state[e] === S.Sit, FERRYDOG.runs + 1); run(a, 3); assert.equal(Brain.state[e], S.Sit); assert.equal(g.ps.pennies, 100); if (how === 'come') { Transform.x[p] = Transform.x[e]! + 1.2; Transform.z[p] = Transform.z[e]!; } }
    run(a, 0.1);
    const c: number[] = []; while (r.next()) { if (g.events.type[r.i] === Ev.Fetched) c.push(g.events.c[r.i]!); assert.ok(g.events.type[r.i] !== Ev.Hit || g.events.a[r.i] !== p); }
    assert.deepEqual(c, { hit: [0, 1], end: [0, 1], come: [0, 2, 1], leave: [0, 2] }[how]);
    assert.equal(g.ps.pennies, how === 'leave' ? 100 : 100 + FERRYDOG.worth);
    assert.ok(mouths.who.every((w) => w === 0) || how === 'leave'); assert.ok(how !== 'end' || !g.world.isAlive(e) || g.world.has(e, Corpse));
  }
  // He cannot be milked: so many times in a night, and that is all. And he goes for what the finished leave without being told.
  const a = arena(13), { g, p } = a, e = foe(g, FerryDog, 6); g.ps.pennies = 0;
  run(a, 240, () => { if (g.tick % 60 === 0) leave(g, 24, 24); if (Brain.state[e] === S.MakeOff) damage(g, e, p, 5, 0, 0, 1, 0); });
  assert.equal(g.ps.pennies, FERRYDOG.most * FERRYDOG.worth);
  const b = arena(16), d = foe(b.g, FerryDog, 6); let off = false; run(b, 1.2);
  for (let i = 0; i < 12 && !off; i++) { const t = spawnEnemy(b.g, TallowedA, 25, 25, 0, 2, 'idle', 1); damage(b.g, t, b.p, 1e9, 0, 0, 1, 0); run(b, 2.5, () => { off ||= Brain.state[d] === S.MakeOff; }); }
  assert.ok(off);
});

test('thirty of them allocate nothing', () => {
  setFlagsFromString('--expose_gc'); const gc = runInNewContext('gc') as () => void;
  const a = arena(14), { g, p } = a;
  for (let i = 0; i < 30; i++) foe(g, THREE[i % 3]!, Math.cos(i) * (5 + i % 7), Math.sin(i) * (5 + i % 7));
  const turn = () => { Transform.rot[p] = g.time; if (g.tick % 90 === 0) leave(g, 26, 24); };
  run(a, 40, turn); gc(); gc(); const before = process.memoryUsage().heapUsed; run(a, 30, turn); gc(); gc();
  const grown = process.memoryUsage().heapUsed - before; assert.ok(grown < 200 * 1024, `${(grown / 1024).toFixed(0)} KB in 30 s`);
});

test('a hand that is out is drawn back when she turns round in time, and not while a bell still has it on its feet', () => {
  for (const rung of [false, true]) {
    const a = arena(21), { g, p } = a, r = g.events.reader(), e = foe(g, Slate, 5);
    until(a, () => Brain.state[e] === S.Attack, 20, () => away(p, e));
    if (rung) Mind.turnAt[e] = g.time + 4;
    to(p, e); run(a, 0.1, () => to(p, e));
    assert.equal(Brain.state[e], rung ? S.Attack : S.Hunt);
    let ends = 0, stares = 0; while (r.next()) { if (g.events.type[r.i] === Ev.TelegraphEnd) ends++; if (g.events.type[r.i] === Ev.Stare && g.events.c[r.i] === 0) stares++; }
    assert.equal(ends, rung ? 0 : 1); assert.equal(stares > 0, !rung);
  }
  // With the bell in its ears it comes on though she looks, slower than when she doesn't, and only for as long as that lasts.
  const a = arena(22), { g, p } = a, e = foe(g, Slate, 8), look = () => to(p, e); run(a, 1.5, look);
  const z = Transform.z[e]!; Mind.turnAt[e] = g.time + 1; run(a, 1, look); const y = Transform.z[e]!; assert.ok(z - y > 1 && z - y < ENEMIES[Slate]!.run * 0.7, `${z - y}`);
  run(a, 0.2, look); const x = Transform.z[e]!; run(a, 1, look); assert.equal(Transform.z[e], x);
});

test('an Inkwell throws though she looks, where it says, and never moves while she does', () => {
  const a = arena(23), { g, p } = a, r = g.events.reader(), e = spawnEnemy(g, Slate, Transform.x[p]!, Transform.z[p]! + 7, Math.PI, 1, 'idle', 1, 'ink');
  Health.hp[e] = Health.max[e] = 1e6; wake(g, e, 0); run(a, 1.5, () => to(p, e));
  const x = Transform.x[e]!, z = Transform.z[e]!; let thrown = 0, landed = 0;
  run(a, 20, () => { to(p, e); while (r.next()) { const i = r.i; if (g.events.type[i] === Ev.Telegraph) { thrown++; assert.equal(g.events.b[i], SkillId.InkThrow); assert.ok(g.events.w[i]! > 0.7); } if (g.events.type[i] === Ev.Impact && g.events.c[i] === SkillId.InkThrow) landed++; } });
  assert.ok(thrown >= 3 && landed >= 3, `${thrown} ${landed}`); assert.equal(Transform.x[e], x); assert.equal(Transform.z[e], z);
});

test('they stand in the school and nowhere else: a dog to a hall at most, and somebody with a bell at every lamp', () => {
  assert.deepEqual(THREE.map((m) => ENEMIES[m]!.name), ['Monitor', 'Slate', 'Farthing']); assert.equal(MODEL_FILES[Slate], 'slate');
  for (let area = 0; area < AREA_COUNT; area++) { assert.equal(modelsFor(area).filter((m) => THREE.includes(m)).length, area === AreaId.School ? 3 : 0); for (const seed of [1, 2]) assert.equal(generate(seed, area).spawns.some((s) => THREE.includes(s.model)), area === AreaId.School); }
  for (let seed = 1; seed <= 12; seed++) {
    const d = generate(seed, AreaId.School), may = [...THREE, ModelId.Wickhound], dogs = new Map<string, number>();
    for (const s of d.spawns) { assert.ok(may.includes(s.model as 3), `${s.model}`); assert.ok(s.model !== Slate || s.pose !== 'wander', 'a Slate does not walk about where one can see it'); if (s.model === FerryDog) { const at = d.rooms[s.room]!.place; dogs.set(at, (dogs.get(at) ?? 0) + 1); } }
    assert.ok([...dogs.values()].every((n) => n === 1)); assert.ok(dogs.size >= 2, `${dogs.size} dogs`);
    const waves = d.packs!.filter((k) => k.wave >= 0); assert.equal(waves.length, 3); for (const k of waves) assert.ok(d.spawns.slice(k.first, k.first + k.count).some((s) => s.model === Monitor));
  }
});

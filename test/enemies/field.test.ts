/** The three dead of the Long Field: each blow is announced and can be walked out of, nothing is lost to a Gleaner, a Crowman moves only while nobody looks, and what is said of them in docs/PLACES.md is so. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { Ev, HitFlag } from '../../src/core/events.ts';
import { MAX_ENTITIES } from '../../src/core/ecs.ts';
import { clipLength } from '../../src/game/anim.ts';
import { birds } from '../../src/game/birds.ts';
import * as components from '../../src/game/components.ts';
import { Anim, Brain, Corpse, Fighter, Health, Loot, Model, Motion, Transform } from '../../src/game/components.ts';
import { cornAt, fell } from '../../src/game/corn.ts';
import { damage, stun } from '../../src/game/damage.ts';
import { ENEMIES } from '../../src/game/data/enemies.ts';
import { CROWMAN, GLEANER, MOWER } from '../../src/game/data/fielddead.ts';
import { PENNIES } from '../../src/game/data/home.ts';
import { DROPS } from '../../src/game/data/items.ts';
import { Trait, TRAIT_IDS } from '../../src/game/data/nights.ts';
import { FLAME } from '../../src/game/data/skills.ts';
import { watched } from '../../src/game/enemies/crowman.ts';
import { thieves } from '../../src/game/enemies/field.ts';
import { inShape, spawnEnemy, wake, wakePack } from '../../src/game/enemies/index.ts';
import { Mind, S } from '../../src/game/enemies/mind.ts';
import { isBig } from '../../src/game/foes.ts';
import { Button, type Game, type Item } from '../../src/game/game.ts';
import { ClassId, Clip, ModelId, modelsFor, AreaId, Rarity, Side, SkillId, TelegraphShape } from '../../src/game/ids.ts';
import { arenaSystems } from '../../src/game/systems.ts';
import { crown, suits } from '../../src/game/systems/elites.ts';
import { dropLoot } from '../../src/game/systems/loot.ts';
import { DEAD_NAMES, dealFinished, FINISHED } from '../../src/game/text.ts';
import { generate } from '../../src/world/gen.ts';
import { flatSim } from '../harness.ts';
import { arena, dist, run } from './util.ts';

const { Gleaner, Crowman, Mower } = ModelId, THREE = [Gleaner, Crowman, Mower];
for (const m of THREE) { const c = clipLength[m]!; c[Clip.walk] = 1.1; c[Clip.attack] = 1.1; c[Clip.attack2] = 1.2; c[Clip.reach] = 2.1; c[Clip.rise] = 1.2; c[Clip.alert] = 0.6; c[Clip.hit] = 0.3; }
const SPEED = 5.4;

/** The real game round her, in the flat room. `corn`: all of it stands. */
function fight(seed = 7, o: { corn?: boolean; cls?: number } = {}) {
  for (const c of Object.values(components)) if (typeof c === 'object' && 'clear' in c) for (let e = 0; e < MAX_ENTITIES; e++) c.clear(e);
  const sim = flatSim(arenaSystems([]), seed), g = sim.g;
  g.ps.cls = (o.cls ?? ClassId.Mourner) as typeof g.ps.cls; g.ps.level = 5;
  if (o.corn) { const n = g.dungeon.w * g.dungeon.h; g.dungeon.corn = new Uint8Array(n).fill(1); g.level.mown = new Uint8Array(n); }
  sim.init();
  const p = g.player;
  Health.max[p] = Health.hp[p] = 1e6;
  return { sim, g, p, events: g.events.reader(), step(seconds: number, each?: () => void) { for (let i = Math.round(seconds * 60); i > 0; i--) { each?.(); sim.step(1 / 60); g.input.pressed = 0; } } };
}
/** One of them awake, `d` metres in front of her. */
function foe(g: Game, model: number, d: number, side = 0) { const p = g.player, e = spawnEnemy(g, model, Transform.x[p]! + side, Transform.z[p]! + d, Math.PI, 1, 'idle', 1); Health.hp[e] = Health.max[e] = 1e6; wake(g, e, 0); Brain.cd0[e] = Brain.cd1[e] = 0; Brain.cd2[e] = 1e6; return e; }
function until(f: ReturnType<typeof fight>, yes: () => boolean, most = 12, each?: () => void) { let t = 0; while (!yes()) { assert.ok(t < most, 'it never came to that'); f.step(1 / 60, each); t += 1 / 60; } return t; }

test('every blow of theirs is on the floor for long enough, and a walk gets her out of it', () => {
  for (const [model, skills] of [[Gleaner, [SkillId.GleanerSnatch, SkillId.GleanerClod]], [Crowman, [SkillId.CrowmanStrike, SkillId.CrowmanBirds]], [Mower, [SkillId.MowerOne, SkillId.MowerTwo, SkillId.MowerThree]]] as const) for (const walks of [true, false]) {
    const a = arena(5), { g, p } = a, r = g.events.reader(), seen = new Set<number>(), hits = new Set<number>(), open: number[][] = [];
    const e = foe(g, model, 6); let hurt = 0, by = -1;
    run(a, 120, () => {
      Fighter.poiseLeft[e] = 1e9;
      // It is behind her back, where it may move.
      Transform.rot[p] = Math.atan2(Transform.x[p]! - Transform.x[e]!, Transform.z[p]! - Transform.z[e]!);
      while (r.next()) {
        const i = r.i, ev = g.events;
        if (ev.type[i] === Ev.Telegraph) { seen.add(ev.b[i]!); assert.ok(ev.w[i]! >= 0.5, `skill ${ev.b[i]} is announced ${ev.w[i]} s before`); open.push([ev.c[i]!, ev.x[i]!, ev.z[i]!, ev.dx[i]!, ev.dz[i]!, ev.v[i]!, ev.y[i]!, g.time + ev.w[i]!, g.time + 0.25]); }
        if (ev.type[i] === Ev.TelegraphEnd) open.length = 0;
        if (ev.type[i] === Ev.Impact) { hits.add(ev.c[i]!); by = ev.c[i]!; }
        if (ev.type[i] === Ev.Hit && ev.a[i] === p) { hurt++; if (walks) assert.fail(`${ENEMIES[model]!.name} hit somebody who walked out of the way (${by})`); }
      }
      for (let k = open.length - 1; k >= 0; k--) if (open[k]![7]! < g.time) open.splice(k, 1);
      // She sees it, a quarter of a second later she walks, at three quarters of her speed, and never steps.
      Motion.vx[p] = Motion.vz[p] = 0;
      const t = walks ? open.find((q) => g.time >= q[8]! && inShape(q[0]!, q[1]!, q[2]!, q[3]!, q[4]!, q[5]!, q[6]!, Transform.x[p]!, Transform.z[p]!)) : undefined;
      if (!t) return;
      let best = 1e9, bx = 0, bz = 0;
      for (let k = 0; k < 24; k++) { const s = Math.sin(k / 24 * Math.PI * 2), c = Math.cos(k / 24 * Math.PI * 2); for (let d = 0.1; d < Math.min(8, best); d += 0.1) if (g.nav.free(Transform.x[p]! + s * d, Transform.z[p]! + c * d, 0.4) && !inShape(t[0]!, t[1]!, t[2]!, t[3]!, t[4]!, t[5]!, t[6]!, Transform.x[p]! + s * d, Transform.z[p]! + c * d)) { best = d; bx = s; bz = c; } }
      Motion.vx[p] = bx * SPEED * 0.75; Motion.vz[p] = bz * SPEED * 0.75;
    });
    for (const s of skills) assert.ok(seen.has(s) && (hits.has(s) || walks), `skill ${s} was never seen (${walks ? 'walking' : 'standing'})`);
    if (!walks) assert.ok(hurt > 3, `${ENEMIES[model]!.name} never hits anybody`);
  }
});

const plain = (g: Game): Item => ({ ...g.ps.floorItems.find((i) => i !== null)! });
test('a Gleaner makes off with something plain, a hit makes her drop it, and it is the same thing', () => {
  for (const how of ['hit', 'end', 'stun', 'far', 'grab'] as const) {
    const f = fight(3), { g, p } = f, e = foe(g, Gleaner, 7);
    Transform.z[p] = 17; Transform.x[p] = 20; Brain.cd1[e] = 1e6;
    const t = dropLoot(g, 20, 22, 1, Rarity.Plain); assert.ok(t >= 0); Loot.rarity[t] = Rarity.Plain; Loot.age[t] = 1.3; Transform.x[t] = Transform.x[e]! + 2; Transform.z[t] = Transform.z[e]!;
    const item = plain(g), ref = g.world.ref(t);
    until(f, () => Brain.state[e] === S.MakeOff); f.step(0.4);
    assert.ok(dist(e, t) < 0.6 && Transform.y[t]! > 0, 'it goes where she goes'); assert.equal(g.world.deref(ref), t); assert.equal(thieves.doing.filter((d) => d > 0).length, 1);
    if (how === 'hit') damage(g, e, p, 1, 0, 0, 1, 0);
    if (how === 'end') damage(g, e, p, 1e9, 0, 0, 1, 0);
    if (how === 'stun') stun(g, e, 0.4);
    if (how === 'grab') { Transform.x[p] = Transform.x[t]!; Transform.z[p] = Transform.z[t]!; }
    if (how === 'far') { const x = Transform.x[t]!, z = Transform.z[t]!; until(f, () => Transform.y[t] === 0, GLEANER.runs + 0.2); assert.ok(Math.hypot(Transform.x[t]! - x, Transform.z[t]! - z) > 4, 'she never ran'); }
    f.step(0.1);
    if (how === 'grab') { damage(g, e, p, 1, 0, 0, 1, 0); f.step(0.8); assert.ok(!g.world.isAlive(t) && [...g.ps.equipped, ...g.ps.bag].some((i) => i?.base === item.base), 'knocked out of her hands and picked up'); continue; }
    assert.equal(g.world.deref(ref), t); assert.equal(Transform.y[t], 0); assert.ok(g.nav.free(Transform.x[t]!, Transform.z[t]!, 0.3)); assert.equal(g.ps.floorItems[Loot.item[t]!]!.uid, item.uid);
    assert.equal(thieves.doing.filter((d) => d > 0).length, 0); assert.ok(how === 'end' || Brain.state[e] !== S.MakeOff);
  }
});

test('nothing kept or cherished is ever touched, and never more than two of them have something', () => {
  const f = fight(5), { g, p } = f; let most = 0;
  Transform.x[p] = 6; Transform.z[p] = 6;
  for (let i = 0; i < 12; i++) foe(g, Gleaner, 14 + (i % 3), 10 + i);
  const good = dropLoot(g, 18, 18, 1, Rarity.Kept), better = dropLoot(g, 22, 18, 1, Rarity.Cherished), at = [Transform.x[good]!, Transform.z[good]!, Transform.x[better]!, Transform.z[better]!];
  for (let i = 0; i < 5; i++) { const t = dropLoot(g, 14 + i * 3, 20, 1, Rarity.Plain); Loot.rarity[t] = Rarity.Plain; }
  let taken = 0;
  f.step(40, () => { most = Math.max(most, thieves.doing.filter((d) => d > 0).length); while (f.events.next()) if (g.events.type[f.events.i] === Ev.Gleaned && g.events.c[f.events.i] === 0) taken++; });
  assert.ok(taken > 1, `${taken} times`); assert.ok(most >= 1 && most <= GLEANER.thieves);
  assert.deepEqual([Transform.x[good]!, Transform.z[good]!, Transform.x[better]!, Transform.z[better]!], at); assert.equal(g.ps.floorItems.filter((i) => i !== null).length, 7);
});

test('pennies\' worth from the finished: only for whoever knocks it out of her apron, and only so often', () => {
  const f = fight(6), { g, p } = f; let paid = 0, worth = 0;
  Transform.x[p] = 8; Transform.z[p] = 8; g.ps.godMode = true;
  const all = Array.from({ length: 6 }, (_, i) => foe(g, Gleaner, 12, 8 + i * 2));
  for (let k = 0; k < 90; k++) {
    const d = spawnEnemy(g, Gleaner, 10 + (k % 5), 13, 0, 2, 'idle', 1); damage(g, d, -1, 1e9, 0, 0, 1, 0);
    f.step(1.2, () => { while (f.events.next()) { const i = f.events.i; if (g.events.type[i] === Ev.Gleaned && g.events.b[i] === -1 && g.events.c[i] === 1) paid++; } });
    for (const e of all) if (Brain.state[e] === S.MakeOff) { const was = g.ps.pennies; damage(g, e, p, 1, 0, 0, 1, 0); f.step(1 / 60); worth += g.ps.pennies - was; }
  }
  assert.ok(paid >= 2 && paid <= GLEANER.most, `${paid} times`); assert.ok(worth >= paid * GLEANER.worth, `${worth}`);
});

test('in the corn nobody sees them and no noise wakes them; they are up in a moment when she comes near, and when the corn is gone', () => {
  const f = fight(8, { corn: true }), { g, p } = f;
  const e = spawnEnemy(g, Gleaner, 20, 29, 0, 1, 'lying', 1), loud = spawnEnemy(g, Gleaner, 20, 14, 0, 1, 'idle', 1), o = spawnEnemy(g, Gleaner, 32, 32, 0, 3, 'lying', 1);
  assert.ok(cornAt(g, 20, 29) === 1);
  f.step(0.2); assert.equal(Model.hidden[e], 1); assert.equal(Model.flame[e], 0);
  damage(g, loud, p, 1, 0, 0, 1, 0); f.step(2); assert.ok(Brain.state[loud]! >= S.Alert); assert.equal(Model.hidden[e], 1);
  Transform.x[p] = 20; Transform.z[p] = 25; let up = false; f.step(0.4, () => { while (f.events.next()) if (g.events.type[f.events.i] === Ev.Splash && g.events.a[f.events.i] === e) { up = true; assert.equal(g.events.c[f.events.i], 2); } });
  assert.ok(up); assert.equal(Model.hidden[e], 0); f.step(1); assert.ok(Brain.state[e]! >= S.Hunt);
  assert.equal(Model.hidden[o], 1); fell(g, 32, 32, 2); f.step(0.4); assert.equal(Model.hidden[o], 0);
});

test('a Crowman stands stock still while she faces it, comes when she does not, and strikes from near whether she looks or not', () => {
  const f = fight(9), { g, p } = f, e = foe(g, Crowman, 6.5); Brain.cd0[e] = 1e6;
  const turn = (to: number) => { Transform.rot[p] = Transform.prot[p] = Math.atan2(Transform.x[e]! - Transform.x[p]!, Transform.z[e]! - Transform.z[p]!) + to; };
  f.step(0.6, () => turn(0)); assert.equal(Model.flame[e], 0); assert.equal(Brain.state[e], S.Hunt);
  let x = Transform.x[e]!, z = Transform.z[e]!; f.step(2, () => { turn(0.9); assert.ok(watched(e)); }); assert.ok(Math.hypot(Transform.x[e]! - x, Transform.z[e]! - z) < 0.01, 'it moved while she looked'); assert.equal(Anim.clip[e], Clip.idle);
  const was = dist(p, e); f.step(0.7, () => turn(Math.PI)); const came = was - dist(p, e); assert.ok(came > 1.8, `it came ${came} m`);
  // Caught out: whatever it was doing, it is a scarecrow again, and in one of the other poses.
  f.step(0.1, () => turn(0)); x = Transform.x[e]!; z = Transform.z[e]!; f.step(1, () => turn(0)); assert.ok(Math.hypot(Transform.x[e]! - x, Transform.z[e]! - z) < 0.01); assert.ok([Clip.speak, Clip.circle, Clip.snuffout].includes(Anim.clip[e]!)); assert.equal(Model.flame[e], 0);
  Brain.cd0[e] = 0; Transform.x[p] = x; Transform.z[p] = z - 2.4; let struck = 0, soon = 9;
  f.step(1, () => { turn(0); while (f.events.next()) if (g.events.type[f.events.i] === Ev.Telegraph && g.events.a[f.events.i] === e) { struck++; soon = g.events.w[f.events.i]!; } });
  assert.ok(struck > 0 && soon >= 0.5); assert.equal(Model.flame[e], 1);
  // Corn between them is as good as her back.
  const h = fight(9, { corn: true }), c = foe(h.g, Crowman, 8); (h.g.nav as unknown as { spies: () => boolean }).spies = () => false; h.step(1.6, () => { Transform.rot[h.p] = 0; }); assert.ok(dist(h.p, c) < 6);
});

test('of many Crowmen three are about at most, the nearest; and it is easy to finish while it is bent over', () => {
  const f = fight(10), { g, p } = f, all = Array.from({ length: 8 }, (_, i) => foe(g, Crowman, 9, i * 1.5 - 5)); let most = 0;
  for (const e of all) Brain.cd0[e] = 1e6;
  const from = all.map((e) => [Transform.x[e]!, Transform.z[e]!] as const);
  f.step(0.5); f.step(1.2, () => { Transform.rot[p] = Math.PI; most = Math.max(most, all.filter((e) => Mind.count[e] === 1).length); });
  assert.equal(most, CROWMAN.awake); assert.ok(all.filter((e, i) => Math.hypot(Transform.x[e]! - from[i]![0], Transform.z[e]! - from[i]![1]) > 1).length <= CROWMAN.awake + 1);
  const e = all[0]!, hurt = () => { const was = Health.hp[e]!; damage(g, e, p, 100, 0, 0, 1, 0); return was - Health.hp[e]!; };
  Anim.clip[e] = Clip.idle; const usual = hurt(); Anim.clip[e] = Clip.attack; Anim.time[e] = 0.7; assert.ok(Math.abs(hurt() / usual - CROWMAN.open) < 0.01);
});

test('the birds: a little hurt, half her light for three seconds, and then it is back', () => {
  const f = fight(11), { g, p } = f, e = foe(g, Crowman, 2.2); Mind.t0[e] = 1; g.ps.flame = g.ps.flameMax;
  f.step(0.3); const light = g.ps.lanternRadius, hp = Health.hp[p]!;
  until(f, () => birds.until > g.time, 8, () => { if (Brain.state[e] === S.Hunt) Mind.t0[e] = 1; }); assert.ok(hp - Health.hp[p]! < 40);
  assert.ok(Math.abs(birds.until - g.time - CROWMAN.darkFor) < 0.05); Transform.x[e] = 5; Brain.cd0[e] = 1e6;
  f.step(1.5, () => { g.ps.flame = g.ps.flameMax; }); assert.ok(g.ps.lanternRadius < light * 0.65, `${g.ps.lanternRadius} of ${light}`);
  f.step(4.5, () => { g.ps.flame = g.ps.flameMax; }); assert.ok(g.ps.lanternRadius > light * 0.9, `${g.ps.lanternRadius} of ${light}`);
});

test('one, two, and the wide one, always in the same time; then the point is in the ground', () => {
  const f = fight(12), { g, p } = f, e = foe(g, Mower, 3), beats: number[][] = [];
  let last = 0, stuck = 0;
  f.step(30, () => { Fighter.poiseLeft[e] = 1e9; if (Brain.state[e] === S.Stuck) { stuck++; assert.equal(Health.armor[e], MOWER.stuckArmor); } while (f.events.next()) { const i = f.events.i; if (g.events.type[i] === Ev.Impact && g.events.a[i] === e) { beats.push([g.events.c[i]!, g.time - last]); last = g.time; } } });
  assert.ok(beats.length >= 9 && stuck > 60); void p;
  for (let i = 0; i < beats.length; i++) { assert.equal(beats[i]![0], SkillId.MowerOne + i % 3); if (i % 3 > 0 && i > 3) assert.ok(Math.abs(beats[i]![1]! - beats[i - 3]![1]!) < 0.03, 'he hurried'); }
  const hurt = (z: number) => { Transform.rot[e] = 0; Anim.clip[e] = Clip.idle; const was = Health.hp[e]!; damage(g, e, f.p, 100, HitFlag.Heavy, 0, z, 0); return was - Health.hp[e]!; };
  assert.ok(Math.abs(hurt(1) / hurt(-1) - MOWER.back) < 0.01);
});

test('the Mower cuts the corn he swings through', () => {
  const f = fight(13, { corn: true }), { g } = f, e = foe(g, Mower, 2.6); const was = g.level.felled;
  until(f, () => Brain.state[e] === S.Stuck); assert.ok(g.level.felled - was > 30, `${g.level.felled - was} m2`); assert.equal(cornAt(g, Transform.x[e]!, Transform.z[e]! + 2.5), 0);
});

test('what the rest of the game asks about them has an answer', () => {
  const decks = dealFinished(Math.random);
  for (const [i, kind] of (['gleaner', 'crowman', 'mower'] as const).entries()) {
    assert.ok(PENNIES.dead[THREE[i]!]! > 0); assert.ok(FLAME.finish[THREE[i]!]! > 0); assert.ok(DROPS.worth[THREE[i]!]! > 0); assert.ok(DEAD_NAMES[kind].length > 0); assert.ok(decks[kind].length >= 6);
  }
  assert.ok(FINISHED.filter((f) => f.kind === 'gleaner' || f.kind === 'crowman' || f.kind === 'mower').length >= 30);
  assert.ok(isBig(Mower) && !isBig(Crowman)); assert.ok(modelsFor(AreaId.Field).includes(Gleaner) && !modelsFor(AreaId.Weir).includes(Gleaner));
  for (const m of THREE) for (let t = 1; t < TRAIT_IDS.length; t++) if (suits(m, t)) {
    const f = fight(10 + t), { g } = f, e = spawnEnemy(g, m, 20, 26, Math.PI, 1, 'idle', 1);
    crown(g, e, t); wake(g, e, 0); Brain.cd0[e] = Brain.cd1[e] = 0;
    f.step(6, () => { Transform.rot[f.p] = Math.PI; }); if (t === Trait.twins) damage(g, e, f.p, Health.hp[e]! * 0.6 / (1 - Health.armor[e]!), 0, 0, -1, 0);
    f.step(4); damage(g, e, f.p, 1e9, 0, 0, 1, 0); f.step(1.5); assert.ok(!g.world.isAlive(e) || g.world.has(e, Corpse) || Fighter.side[e] === Side.Dead);
  }
  assert.equal(TelegraphShape.Circle, 0);
});

test('sixty of them, with everything they do, allocate nothing', () => {
  setFlagsFromString('--expose_gc'); const gc = runInNewContext('gc') as () => void;
  const f = fight(11, { corn: true }), { g } = f, at = (i: number, r: number) => [20 + Math.sin(i) * r, 20 + Math.cos(i) * r] as const;
  for (let i = 0; i < 60; i++) { const [x, z] = at(i, 5 + (i % 11)); const e = spawnEnemy(g, i % 15 === 7 ? Mower : i % 8 === 3 ? Crowman : Gleaner, x, z, 0, 1, i % 3 ? 'idle' : 'lying', 1); Health.hp[e] = Health.max[e] = 1e6; }
  for (let i = 0; i < 4; i++) { const t = dropLoot(g, 14 + i * 4, 28, 1, Rarity.Plain); Loot.rarity[t] = Rarity.Plain; }
  wakePack(g, 1, 20, 20);
  const move = () => { g.input.held = g.tick % 400 < 120 ? Button.Move : 0; g.input.aimX = 20 + Math.sin(g.time) * 6; g.input.aimZ = 20 + Math.cos(g.time) * 6; g.input.pressed = g.tick % 200 === 0 ? Button.Step : 0; };
  f.step(45, move); gc(); gc(); const before = process.memoryUsage().heapUsed; f.step(30, move); gc(); gc();
  const grown = process.memoryUsage().heapUsed - before; assert.ok(grown < 200 * 1024, `${(grown / 1024).toFixed(0)} KB in 30 s`);
});

test('the scarecrows that are only scarecrows stand where one can walk round them, and nothing of the game can touch them', () => {
  for (const seed of [1, 2, 3, 4]) {
    const d = generate(seed, AreaId.Field); assert.ok(d.scarecrows!.length >= 5, `${d.scarecrows!.length}`);
    for (const s of d.scarecrows!) { const i = Math.floor(s.z) * d.w + Math.floor(s.x); assert.ok(d.roomOf[i]! > 0); assert.ok(d.spawns.every((q) => Math.hypot(q.x - s.x, q.z - s.z) > 0.7)); }
  }
  for (const c of Object.values(components)) if (typeof c === 'object' && 'clear' in c) for (let e = 0; e < MAX_ENTITIES; e++) c.clear(e);
  const sim = flatSim(arenaSystems([]), 3); sim.g.dungeon.scarecrows = [{ x: 14, z: 14, rot: 0, place: 'corn' }]; sim.init();
  const all = sim.g.world.query(Model); let e = -1; for (let i = 0; i < all.count; i++) if (Model.id[all.ids[i]!] === Crowman) e = all.ids[i]!;
  assert.ok(e >= 0 && !sim.g.world.has(e, Fighter)); for (let i = 0; i < 60; i++) sim.step(1 / 60); assert.equal(Transform.x[e], 14); assert.equal(Model.flame[e], 0);
});

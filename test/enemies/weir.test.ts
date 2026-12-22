/** The three dead of the Weir: each blow is announced and can be walked out of, what holds her lets go, and what is said of them in docs/PLACES.md is so. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { Ev, HitFlag } from '../../src/core/events.ts';
import { MAX_ENTITIES } from '../../src/core/ecs.ts';
import { clipLength } from '../../src/game/anim.ts';
import * as components from '../../src/game/components.ts';
import { Brain, Corpse, Fighter, Health, Model, Motion, Transform } from '../../src/game/components.ts';
import { damage, stun } from '../../src/game/damage.ts';
import { ENEMIES } from '../../src/game/data/enemies.ts';
import { PENNIES } from '../../src/game/data/home.ts';
import { Trait, TRAIT_IDS } from '../../src/game/data/nights.ts';
import { FLAME } from '../../src/game/data/skills.ts';
import { EELWIFE, HOLD, LOCKMAN } from '../../src/game/data/weir.ts';
import { inShape, spawnEnemy, wake, wakePack } from '../../src/game/enemies/index.ts';
import { Mind, S } from '../../src/game/enemies/mind.ts';
import { isBig } from '../../src/game/foes.ts';
import { Button, type Game } from '../../src/game/game.ts';
import { held, hook, net, NetIs } from '../../src/game/held.ts';
import { AREA_KEYS, ClassId, Clip, ModelId, Side, SkillId } from '../../src/game/ids.ts';
import { arenaSystems } from '../../src/game/systems.ts';
import { crown, suits } from '../../src/game/systems/elites.ts';
import { DEAD_NAMES, dealFinished, FINISHED } from '../../src/game/text.ts';
import { WATER } from '../../src/game/water.ts';
import { flatSim } from '../harness.ts';
import { arena, dist, run } from './util.ts';

const { Drowned, Eelwife, Lockman } = ModelId, THREE = [Drowned, Eelwife, Lockman];
for (const m of THREE) { const c = clipLength[m]!; c[Clip.walk] = 1.1; c[Clip.attack] = 1.2; c[Clip.attack2] = 1.2; c[Clip.rise] = 1.2; c[Clip.alert] = 0.6; c[Clip.hit] = 0.3; }
const SPEED = 5.4;

/** The real game round her, in the flat room. `wet`: all of it a hand deep. */
function fight(seed = 7, o: { wet?: boolean; cls?: number } = {}) {
  for (const c of Object.values(components)) if (typeof c === 'object' && 'clear' in c) for (let e = 0; e < MAX_ENTITIES; e++) c.clear(e);
  const sim = flatSim(arenaSystems([]), seed), g = sim.g;
  g.ps.cls = (o.cls ?? ClassId.Mourner) as typeof g.ps.cls; g.ps.level = 5;
  if (o.wet) { g.dungeon.water = new Uint8Array(g.dungeon.w * g.dungeon.h).fill(1); g.dungeon.ground = new Float32Array(g.dungeon.w * g.dungeon.h); g.level.water.fill(1); }
  sim.init();
  const p = g.player;
  Health.max[p] = Health.hp[p] = 1e6;
  return { sim, g, p, events: g.events.reader(), step(seconds: number, each?: () => void) { for (let i = Math.round(seconds * 60); i > 0; i--) { each?.(); sim.step(1 / 60); g.input.pressed = 0; } } };
}
/** One of them awake, `d` metres in front of her. */
function foe(g: Game, model: number, d: number, side = 0) { const p = g.player, e = spawnEnemy(g, model, Transform.x[p]! + side, Transform.z[p]! + d, Math.PI, 1, 'idle', 1); Health.hp[e] = Health.max[e] = 1e6; wake(g, e, 0); Brain.cd0[e] = Brain.cd1[e] = 0; Brain.cd2[e] = 1e6; return e; }
/** Steps until `yes`, or fails. Says how long it took. */
function until(f: ReturnType<typeof fight>, yes: () => boolean, most = 12, each?: () => void) { let t = 0; while (!yes()) { assert.ok(t < most, 'it never came to that'); f.step(1 / 60, each); t += 1 / 60; } return t; }

test('every blow of theirs is on the floor for long enough, and a walk gets her out of it, in water too', () => {
  for (const [model, skills] of [[Drowned, [SkillId.DrownedSlap, SkillId.DrownedHold]], [Eelwife, [SkillId.NetThrow]], [Lockman, [SkillId.HookSweep, SkillId.HookPull]]] as const) for (const walks of [true, false]) {
    const a = arena(5), { g, p } = a, r = g.events.reader(), seen = new Set<number>(), hits = new Set<number>(), open: number[][] = [];
    const e = foe(g, model, 6); let far = 0, hurt = 0;
    run(a, 90, () => {
      Fighter.poiseLeft[e] = 1e9;
      while (r.next()) {
        const i = r.i, ev = g.events;
        if (ev.type[i] === Ev.Telegraph) { seen.add(ev.b[i]!); assert.ok(ev.w[i]! >= 0.5, `skill ${ev.b[i]} is announced ${ev.w[i]} s before`); if (ev.b[i] === SkillId.NetThrow) assert.ok(ev.w[i]! >= 0.6); open.push([ev.c[i]!, ev.x[i]!, ev.z[i]!, ev.dx[i]!, ev.dz[i]!, ev.v[i]!, ev.y[i]!, g.time + ev.w[i]!, g.time + 0.25]); }
        if (ev.type[i] === Ev.TelegraphEnd) open.length = 0;
        if (ev.type[i] === Ev.Impact) hits.add(ev.c[i]!);
        if (ev.type[i] === Ev.Hit && ev.a[i] === p) hurt++;
      }
      for (let k = open.length - 1; k >= 0; k--) if (open[k]![7]! < g.time) open.splice(k, 1);
      // She sees it, a quarter of a second later she walks, at three quarters of her speed, and never steps.
      Motion.vx[p] = Motion.vz[p] = 0;
      const t = walks ? open.find((q) => g.time >= q[8]! && inShape(q[0]!, q[1]!, q[2]!, q[3]!, q[4]!, q[5]!, q[6]!, Transform.x[p]!, Transform.z[p]!)) : undefined;
      if (!t) return;
      let best = 1e9, bx = 0, bz = 0;
      for (let k = 0; k < 24; k++) { const s = Math.sin(k / 24 * Math.PI * 2), c = Math.cos(k / 24 * Math.PI * 2); for (let d = 0.1; d < Math.min(8, best); d += 0.1) if (g.nav.free(Transform.x[p]! + s * d, Transform.z[p]! + c * d, 0.4) && !inShape(t[0]!, t[1]!, t[2]!, t[3]!, t[4]!, t[5]!, t[6]!, Transform.x[p]! + s * d, Transform.z[p]! + c * d)) { best = d; bx = s; bz = c; } }
      Motion.vx[p] = bx * SPEED * WATER.slow; Motion.vz[p] = bz * SPEED * WATER.slow; far = Math.max(far, best);
    });
    for (const s of skills) assert.ok(seen.has(s) && hits.has(s), `skill ${s} was never seen (${walks ? 'walking' : 'standing'})`);
    if (walks) assert.equal(hurt, 0, `${ENEMIES[model]!.name} hit somebody who walked out of the way`); else assert.ok(hurt > 3, `${ENEMIES[model]!.name} never hits anybody`);
  }
});

test('the arms: half her speed, over by themselves, never more than three', () => {
  const f = fight(), { g, p } = f;
  for (let i = 0; i < 6; i++) foe(g, Drowned, 1.4 * Math.cos(i), 1.4 * Math.sin(i));
  let most = 0, longest = 0, since = -1, speed = 0, times = 0;
  f.step(40, () => {
    // She stands until somebody has her, and then walks; they come along as they can.
    g.input.held = held.count > 0 ? Button.Move : 0;
    g.input.aimX = 20 + Math.sin(g.time * 0.5) * 8; g.input.aimZ = 20 + Math.cos(g.time * 0.5) * 8; g.input.pressed = held.count > 0 && g.tick % 20 === 0 ? Button.Move : 0;
    most = Math.max(most, held.count);
    if (held.count > 0 && since < 0) { since = g.time; times++; }
    if (held.count === 0 && since >= 0) { longest = Math.max(longest, g.time - since); since = -1; }
    if (held.count > 0) speed = Math.max(speed, Math.hypot(Motion.vx[p]!, Motion.vz[p]!));
  });
  assert.ok(times >= 3, `${times} holds`); assert.ok(most <= HOLD.most); assert.ok(longest <= HOLD.join + HOLD.seconds + 0.05, `held for ${longest}`);
  assert.ok(speed > 1 && speed <= SPEED * 1.1 * HOLD.slow + 0.01, `she went at ${speed} with somebody on her`);
});

test('her step undoes the arms, and so does the end of whoever holds on, or a stun', () => {
  for (const how of ['step', 'end', 'stun', 'time'] as const) {
    const f = fight(3), { g, p } = f, e = foe(g, Drowned, 1.3);
    until(f, () => held.count === 1);
    assert.equal(Brain.state[e], S.Hold);
    if (how === 'step') { g.input.aimX = 20; g.input.aimZ = 10; g.input.pressed = Button.Step; }
    if (how === 'end') damage(g, e, p, 1e9, 0, 0, 1, 0);
    if (how === 'stun') stun(g, e, 0.5);
    const t = until(f, () => held.count === 0);
    if (how === 'time') assert.ok(Math.abs(t - HOLD.seconds) < 0.05, `${t}`); else assert.ok(t < 0.06, `${how}: ${t}`);
    f.step(0.1); assert.notEqual(Brain.state[e], S.Hold);
  }
});

test('the net: nobody walks or steps under it, two blows or 1.2 s undo it, and it is hauled in twice', () => {
  for (const cuts of [false, true]) for (const cls of [ClassId.Mourner, ClassId.Teller]) {
    const f = fight(4, { cls }), { g, p } = f, e = foe(g, Eelwife, 8.5);
    until(f, () => net.state === NetIs.Shown); assert.ok(net.lands - g.time > 0.6);
    until(f, () => net.state === NetIs.Flying); until(f, () => net.state === NetIs.Over);
    const x = Transform.x[p]!, z = Transform.z[p]!, near = dist(p, e), charges = g.ps.stepCharges; let t = 0, swings = 0;
    while (net.state === NetIs.Over) {
      g.input.aimX = x + 9; g.input.aimZ = z; g.input.held = cuts ? Button.Move : 0; g.input.pressed = t === 0 ? Button.Step | g.input.held : 0;
      f.step(1 / 60); t += 1 / 60;
      while (f.events.next()) if (g.events.type[f.events.i] === Ev.Net && g.events.c[f.events.i] === 4) swings++;
      assert.ok(Math.abs(Transform.x[p]! - x) < 0.05, 'she got away sideways'); assert.ok(t < 2);
    }
    assert.equal(g.ps.stepCharges, charges, 'she stepped');
    if (cuts) { assert.ok(swings === EELWIFE.blows && t < EELWIFE.under - 0.1, `${swings} blows, ${t} s`); }
    else { assert.ok(Math.abs(t - EELWIFE.under) < 0.05, `${t} s`); const came = near - dist(p, e); assert.ok(came > EELWIFE.pull * 1.7 && came < EELWIFE.pull * 2.3, `hauled ${came} m`); }
    // And then she is as free as ever.
    g.input.held = 0; g.input.pressed = Button.Step; f.step(0.3); assert.equal(g.ps.stepCharges, charges - 1);
  }
});

test('an Eelwife who is knocked over does not throw, one who is finished does not haul, and one who is come at backs off once', () => {
  let f = fight(4), g = f.g, e = foe(g, Eelwife, 8);
  until(f, () => net.state === NetIs.Shown); stun(g, e, 0.3); f.step(0.1); assert.equal(net.state, NetIs.Nowhere);
  f = fight(4); g = f.g; e = foe(g, Eelwife, 8);
  until(f, () => net.state === NetIs.Flying); damage(g, e, f.p, 1e9, 0, 0, 1, 0);
  until(f, () => net.state === NetIs.Over); const z = Transform.z[f.p]!; until(f, () => net.state === NetIs.Nowhere, 1.4); assert.ok(Math.abs(Transform.z[f.p]! - z) < 0.3);
  f = fight(4); g = f.g; e = foe(g, Eelwife, 2.4); Brain.cd2[e] = 0; Brain.cd0[e] = 1e6; Health.hp[f.p] = Health.max[f.p] = 1e6;
  let runs = 0, was = 0;
  f.step(6, () => { Transform.x[f.p] = Transform.x[e]!; Transform.z[f.p] = Math.max(3, Transform.z[e]! - 2.2); if (Brain.state[e] === S.Flee && was !== S.Flee) runs++; was = Brain.state[e]!; });
  assert.equal(runs, 1);
});

test('never arms and a net at once, whatever comes; and every one of both ends', () => {
  for (const seed of [1, 2]) {
    const f = fight(seed), { g, p } = f; let nets = 0, holds = 0, over = 0, long = 0, r = 0;
    for (let i = 0; i < 12; i++) foe(g, Drowned, 3 + (i % 4), i - 6);
    for (let i = 0; i < 3; i++) foe(g, Eelwife, 8, i * 3 - 3);
    foe(g, Lockman, 6);
    f.step(90, () => {
      g.input.held = g.time % 6 < 2 ? Button.Move : 0; g.input.aimX = 20 + Math.sin(g.time) * 6; g.input.aimZ = 20 + Math.cos(g.time) * 6; g.input.pressed = g.tick % 200 === 0 ? Button.Step : 0;
      assert.ok(!(held.count > 0 && net.state !== NetIs.Nowhere), 'both at once'); assert.ok(held.count <= HOLD.most);
      assert.ok(!(hook.by !== 0 && (held.count > 0 || net.state !== NetIs.Nowhere)), 'and a hook');
      if (net.state === NetIs.Over) { over++; long = Math.max(long, g.time - net.since); }
      while (f.events.next()) { const i = f.events.i, ev = g.events; if (ev.type[i] === Ev.Net && ev.c[i] === 0) nets++; if (ev.type[i] === Ev.Held && ev.c[i] === 1) holds++; if (ev.type[i] === Ev.Held && ev.c[i] === 0) r++; }
    });
    assert.ok(nets > 5 && holds > 5 && over > 0, `${nets} nets, ${holds} holds, ${over} under`); assert.ok(long <= EELWIFE.under + 0.02);
    g.ps.dead = true; f.step(0.1); assert.equal(held.count, 0); assert.equal(net.state, NetIs.Nowhere);
    while (f.events.next()) { const i = f.events.i; if (g.events.type[i] === Ev.Held && g.events.c[i] === 0) r++; else if (g.events.type[i] === Ev.Held) holds++; }
    assert.equal(r, holds); void p;
  }
});

test('the hook brings her to him and no nearer, then comes the short one; her step takes her off it; he is weak from behind', () => {
  let f = fight(6), g = f.g, e = foe(g, Lockman, 6);
  until(f, () => hook.by !== 0);
  until(f, () => hook.by === 0, 0.7); assert.ok(dist(f.p, e) < LOCKMAN.stop + 0.5 && dist(f.p, e) > 1.1, `${dist(f.p, e)} m`);
  assert.equal(Mind.skill[e], SkillId.HookBlow); assert.ok(Mind.hitAt[e]! - g.time > 0.5);
  f = fight(6); g = f.g; e = foe(g, Lockman, 6.2);
  until(f, () => hook.by !== 0); g.input.aimX = 32; g.input.aimZ = 14; g.input.pressed = Button.Step; f.step(0.12);
  assert.equal(hook.by, 0); assert.ok(dist(f.p, e) > 3);
  const hurt = (z: number) => { Transform.rot[e] = 0; const was = Health.hp[e]!; damage(g, e, f.p, 100, HitFlag.Heavy, 0, z, 0); return was - Health.hp[e]!; };
  assert.ok(Math.abs(hurt(1) / hurt(-1) - LOCKMAN.back) < 0.01);
});

test('under water nobody sees them, no noise wakes them, and they are up in a moment when she comes near', () => {
  const f = fight(8, { wet: true }), { g, p } = f;
  const e = spawnEnemy(g, Drowned, 20, 28, 0, 1, 'lying', 1), loud = spawnEnemy(g, Drowned, 20, 14, 0, 1, 'idle', 1);
  f.step(0.2); assert.equal(Model.hidden[e], 1); assert.equal(Model.flame[e], 0);
  wake(g, loud, 0); damage(g, loud, p, 1, 0, 0, 1, 0); f.step(2); assert.equal(Model.hidden[e], 1); assert.ok(Brain.state[loud]! >= S.Alert);
  Transform.z[p] = 25; f.events.next(); let up = false;
  f.step(0.4); assert.equal(Model.hidden[e], 0); while (f.events.next()) if (g.events.type[f.events.i] === Ev.Splash && g.events.a[f.events.i] === e) up = true;
  assert.ok(up); f.step(1.2); assert.ok(Brain.state[e]! >= S.Hunt);
  // A lamp calls everybody, and nobody is finished without being seen.
  const o = spawnEnemy(g, Drowned, 30, 30, 0, 2, 'lying', 1), q = spawnEnemy(g, Drowned, 32, 30, 0, 3, 'lying', 1);
  damage(g, q, p, 1e6, 0, 0, 1, 0); wakePack(g, 2, 20, 20); f.step(0.7); assert.equal(Model.hidden[o], 0); assert.equal(Model.hidden[q], 0); assert.ok(g.world.has(q, Corpse));
});

test('one that is stunned or knocked over while still under water is to be seen from then on', () => {
  for (const how of ['stun', 'heavy'] as const) {
    const f = fight(), { g, p } = f, e = spawnEnemy(g, Drowned, 20, 28, 0, 1, 'lying', 1);
    f.step(0.2); assert.equal(Model.hidden[e], 1);
    Health.max[e] = Health.hp[e] = 1e5; Fighter.poise[e] = Fighter.poiseLeft[e] = 1;
    damage(g, e, p, 5, 0, 0, 1, 0); if (how === 'stun') stun(g, e, 0.5);
    f.step(2); assert.ok(Brain.state[e]! >= S.Alert); assert.equal(Model.hidden[e], 0, how);
  }
});
test('all but the Drowned wade', () => {
  const way = (model: number, wet: boolean) => { const f = fight(9, { wet }), e = foe(f.g, model, 15); f.step(1.2); const z = Transform.z[e]!; f.step(1); return z - Transform.z[e]!; };
  assert.ok(Math.abs(way(Drowned, true) / way(Drowned, false) - 1) < 0.02);
  for (const m of [Eelwife, Lockman, ModelId.Wickhound]) { const k = way(m, true) / way(m, false); assert.ok(Math.abs(k - WATER.slow) < 0.08, `${ENEMIES[m]!.name}: ${k}`); }
});

test('what the rest of the game asks about them has an answer', () => {
  const decks = dealFinished(Math.random);
  for (const [i, kind] of (['drowned', 'eelwife', 'lockman'] as const).entries()) {
    assert.ok(PENNIES.dead[THREE[i]!]! > 0); assert.ok(FLAME.finish[THREE[i]!]! > 0); assert.ok(DEAD_NAMES[kind].length > 0); assert.ok(decks[kind].length >= 6);
  }
  assert.ok(FINISHED.filter((f) => f.kind === 'drowned' || f.kind === 'eelwife' || f.kind === 'lockman').length >= 24);
  assert.ok(isBig(Lockman) && !isBig(Eelwife)); assert.equal(AREA_KEYS[1], 'weir');
  // Every trait that suits one of them does what it does, for a while, and nothing breaks.
  for (const m of THREE) for (let t = 1; t < TRAIT_IDS.length; t++) if (suits(m, t)) {
    const f = fight(10 + t), { g } = f, e = spawnEnemy(g, m, 20, 26, Math.PI, 1, 'idle', 1);
    crown(g, e, t); wake(g, e, 0); Brain.cd0[e] = Brain.cd1[e] = 0;
    f.step(6); if (t === Trait.twins) damage(g, e, f.p, Health.hp[e]! * 0.6 / (1 - Health.armor[e]!), 0, 0, -1, 0);
    f.step(4); damage(g, e, f.p, 1e9, 0, 0, 1, 0); f.step(1.5); assert.ok(!g.world.isAlive(e) || g.world.has(e, Corpse) || Fighter.side[e] === Side.Dead);
  }
});

test('sixty of them, with everything they do, allocate nothing', () => {
  setFlagsFromString('--expose_gc'); const gc = runInNewContext('gc') as () => void;
  const f = fight(11, { wet: true }), { g } = f, at = (i: number, r: number) => [20 + Math.sin(i) * r, 20 + Math.cos(i) * r] as const;
  for (let i = 0; i < 60; i++) { const [x, z] = at(i, 5 + (i % 11)); const e = spawnEnemy(g, i % 15 === 7 ? Lockman : i % 8 === 3 ? Eelwife : Drowned, x, z, 0, 1, i % 3 ? 'idle' : 'lying', 1); Health.hp[e] = Health.max[e] = 1e6; }
  wakePack(g, 1, 20, 20);
  const move = () => { g.input.held = g.tick % 400 < 120 ? Button.Move : 0; g.input.aimX = 20 + Math.sin(g.time) * 6; g.input.aimZ = 20 + Math.cos(g.time) * 6; g.input.pressed = g.tick % 200 === 0 ? Button.Step : 0; };
  f.step(20, move); gc(); gc(); const before = process.memoryUsage().heapUsed; f.step(30, move); gc(); gc();
  const grown = process.memoryUsage().heapUsed - before; assert.ok(grown < 200 * 1024, `${(grown / 1024).toFixed(0)} KB in 30 s`);
});

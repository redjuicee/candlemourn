/** The four dead of the Round: every blow is announced and can be walked out of; three walk as one until the middle one is hit hard; the sack is empty in the end; the geese go through and are upset when one is finished. And its snow, its ice and who stands where. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { clipLength } from '../../src/game/anim.ts';
import { Brain, Corpse, Fighter, Health, Motion, Transform } from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { ENEMIES } from '../../src/game/data/enemies.ts';
import { COALMAN, DOOR, GEESE, LAMPLIGHTER, NEIGHBOUR, SNOW } from '../../src/game/data/snowdead.ts';
import { inShape, spawnEnemy, wake } from '../../src/game/enemies/index.ts';
import { inDark, wicks } from '../../src/game/enemies/dark.ts';
import { Mind, S } from '../../src/game/enemies/mind.ts';
import { move } from '../../src/game/enemies/move.ts';
import { lostTill, rows, Wedge, wedges } from '../../src/game/enemies/snow.ts';
import { DROPS } from '../../src/game/data/items.ts';
import { PENNIES } from '../../src/game/data/home.ts';
import { FLAME } from '../../src/game/data/skills.ts';
import { Button, STEP, type Game } from '../../src/game/game.ts';
import { brick } from '../../src/game/systems/brick.ts';
import { doors, willOpen } from '../../src/game/systems/knock.ts';
import { movementSystem } from '../../src/game/systems/movement.ts';
import { laySnow, melt, snow, snowAt, snowSystem } from '../../src/game/systems/snow.ts';
import { DEAD_NAMES, dealFinished } from '../../src/game/text.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { loadRig } from '../bot/rig.ts';
import { AreaId, Clip, ModelId, SkillId } from '../../src/game/ids.ts';
import { arena, dist, run } from './util.ts';

const { Neighbour, Lamplighter, Coalman, Goose } = ModelId;
for (const m of [Neighbour, Lamplighter, Coalman, Goose]) { const c = clipLength[m]!; c[Clip.walk] = 1.1; c[Clip.attack] = 1.1; c[Clip.attack2] = 1.6; c[Clip.alert] = 0.6; c[Clip.hit] = 0.3; }
const SPEED = 5.4;
function foe(g: Game, model: number, d: number, side = 0) { const p = g.player, e = spawnEnemy(g, model, Transform.x[p]! + side, Transform.z[p]! + d, Math.PI, 1, 'idle', 1); Health.hp[e] = Health.max[e] = 1e6; wake(g, e, 0); Brain.cd0[e] = Brain.cd1[e] = 0; return e; }
function until(a: ReturnType<typeof arena>, yes: () => boolean, most = 20, each?: () => void) { let t = 0; while (!yes()) { assert.ok(t < most, 'it never came to that'); run(a, 1 / 60, each); t += 1 / 60; } }
const three = (g: Game, d = 7) => [foe(g, Neighbour, d, -0.8), foe(g, Neighbour, d, 0), foe(g, Neighbour, d, 0.8)];
const linked = (n: number) => rows.n.some((k) => k === n);

test('every blow of theirs is on the floor for long enough, and a walk gets her out of it', () => {
  const casts: [number[], number[]][] = [[[Neighbour, Neighbour, Neighbour], [SkillId.NeighbourSweep]], [[Neighbour], [SkillId.NeighbourHold]], [[Lamplighter], [SkillId.LampLight, SkillId.LampPoke]], [[Coalman], [SkillId.CoalSack, SkillId.CoalEmber]], [[Goose, Goose, Goose, Goose], [SkillId.GeeseRun]]];
  // Once on ice as well: she stops when she is out, goes on sliding, and is never carried into a blow she could not have walked out of.
  for (const [who, skills] of casts) for (const walks of [true, false, 'ice'] as const) {
    const icy = walks === 'ice', a = icy ? arena(5, [], [], movementSystem) : arena(5), { g, p } = a; if (icy) g.dungeon.ice = new Uint8Array(g.dungeon.w * g.dungeon.h).fill(1);
    const r = g.events.reader(), open: number[][] = [], name = ENEMIES[who[0]!]!.name, them = who.map((m, i) => foe(g, m, 6, i * 0.8 - 1));
    let hurt = 0; const seen = new Map<number, number>();
    run(a, 80, () => {
      while (r.next()) {
        const i = r.i, ev = g.events;
        if (ev.type[i] === Ev.Telegraph) { assert.ok(skills.includes(ev.b[i]!), `${name} ${ev.b[i]}`); assert.ok(ev.w[i]! >= 0.5); seen.set(ev.b[i]!, (seen.get(ev.b[i]!) ?? 0) + 1); open.push([ev.c[i]!, ev.x[i]!, ev.z[i]!, ev.dx[i]!, ev.dz[i]!, ev.v[i]!, ev.y[i]!, g.time + ev.w[i]!, g.time + 0.25]); }
        if (ev.type[i] === Ev.Hit && ev.a[i] === p && !(ev.c[i]! & 2)) { hurt++; if (walks) assert.fail(`${name} hit somebody who walked out of the way ${JSON.stringify(open.map((q) => q.map((v) => +v.toFixed(2))))} at ${Transform.x[p]},${Transform.z[p]} t ${g.time}`); }
      }
      for (let k = open.length - 1; k >= 0; k--) if (open[k]![7]! < g.time) open.splice(k, 1);
      // He keeps away from her: now she has caught up with him.
      if (who[0] === Lamplighter && g.time > 40 && Brain.state[them[0]!] === S.Hunt) { Transform.x[them[0]!] = Transform.x[p]!; Transform.z[them[0]!] = Transform.z[p]! + 2.4; }
      Motion.vx[p] = Motion.vz[p] = 0;
      if (!walks) return;
      const inside = (x: number, z: number) => open.some((q) => g.time >= q[8]! && inShape(q[0]!, q[1]!, q[2]!, q[3]!, q[4]!, q[5]!, q[6]!, x, z));
      if (!inside(Transform.x[p]!, Transform.z[p]!)) return;
      let best = 1e9, bx = 0, bz = 0;
      for (let k = 0; k < 24; k++) { const s = Math.sin(k / 24 * Math.PI * 2), c = Math.cos(k / 24 * Math.PI * 2); for (let d = 0.1; d < Math.min(8, best); d += 0.1) if (!g.nav.free(Transform.x[p]! + s * d, Transform.z[p]! + c * d, 0.4) || them.some((o) => Motion.ghost[o] === 0 && Math.hypot(Transform.x[p]! + s * d - Transform.x[o]!, Transform.z[p]! + c * d - Transform.z[o]!) < 0.4 + Motion.radius[o]! && d > 0.15)) break; else if (!inside(Transform.x[p]! + s * d, Transform.z[p]! + c * d)) { best = d; bx = s; bz = c; } }
      // Even in deep snow.
      Motion.vx[p] = bx * SPEED * (icy ? 1 : SNOW.slow); Motion.vz[p] = bz * SPEED * (icy ? 1 : SNOW.slow);
    });
    for (const s of skills) assert.ok((seen.get(s) ?? 0) > 2, `${name} never tried ${s}: ${JSON.stringify([...seen])}`);
    if (!walks) assert.ok(hurt > 3, `${name} never hits anybody`);
  }
});

test('three walk arm in arm, in a row before her, and take whoever is caught in the middle by the arm', () => {
  const a = arena(6), { g, p } = a, e = three(g), news = g.events.reader(); let held = 0;
  until(a, () => linked(3), 4); run(a, 1);
  const r = Mind.count[e[0]!]! - 1; assert.ok(r >= 0 && e.every((o) => Mind.count[o] === r + 1));
  const [l, m, s] = [0, 1, 2].map((i) => g.world.deref(rows.who[r * 3 + i]!)) as [number, number, number];
  assert.ok(Math.abs(dist(l, m) - NEIGHBOUR.apart) < 0.25 && Math.abs(dist(m, s) - NEIGHBOUR.apart) < 0.25 && dist(l, s) > 1.2, `${dist(l, m)} ${dist(m, s)} ${dist(l, s)}`);
  run(a, 14, () => { while (news.next()) if (g.events.type[news.i] === Ev.Held && g.events.c[news.i] === 1) held++; });
  assert.ok(held > 0, 'nobody ever took her by the arm'); assert.ok(linked(3)); void p;
});

test('hit in the middle, or one finished, they let go, are lost, and find each other again', () => {
  for (const how of ['hard', 'light', 'end', 'finished'] as const) {
    const a = arena(7), { g, p } = a, e = three(g, 9); until(a, () => linked(3), 4); run(a, 0.5);
    const r = Mind.count[e[0]!]! - 1, at = (i: number) => g.world.deref(rows.who[r * 3 + i]!), mid = at(1), end = at(0);
    if (how === 'light') { damage(g, mid, p, 5, 0, 0, 1, 0); run(a, 0.3); assert.ok(linked(3), 'they hold on through a light one'); continue; }
    if (how === 'end') { damage(g, end, p, 30, 0, 0, 1, 0); run(a, 0.1); assert.ok(linked(3), 'an end does not matter'); continue; }
    if (how === 'hard') damage(g, mid, p, 1e6 * (NEIGHBOUR.hard + 0.05), 0, 0, 1, 0); else damage(g, end, p, 1e9, 0, 0, 1, 0);
    run(a, 0.1); assert.ok(!linked(3) && !linked(2)); const left = e.filter((o) => !g.world.has(o, Corpse)); assert.ok(left.every((o) => lostTill[o]! > g.time + 2 && Brain.state[o] !== S.Attack));
    run(a, NEIGHBOUR.lost - 0.5, () => { for (const o of left) assert.notEqual(Brain.state[o], S.Attack); });
    until(a, () => linked(how === 'hard' ? 3 : 2), 12);
  }
});

test('the sack is lighter each time, empty after three, and then he is open', () => {
  const a = arena(8), { g, p } = a, e = foe(g, Coalman, 3); let stuck = 0, was = 0;
  until(a, () => Brain.state[e] === S.Stuck, 40, () => { if (Brain.combo[e]! > was) was = Brain.combo[e]!; }); assert.equal(was + (Brain.combo[e] === COALMAN.swings && was < COALMAN.swings ? 1 : 0), COALMAN.swings); assert.equal(Health.armor[e], 0);
  until(a, () => Brain.state[e] !== S.Stuck, 4, () => { stuck += 1 / 60; }); assert.ok(Math.abs(stuck - COALMAN.empty) < 0.1); until(a, () => Brain.state[e] === S.Hunt, 3); assert.equal(Brain.combo[e], 0); assert.ok(Health.armor[e]! > 0); void p;
});

test('the geese go through in one run and form up on the other side; with one finished the rest run in circles', () => {
  const a = arena(9), { g, p } = a, e = [0, 1, 2, 3, 4].map((i) => foe(g, Goose, 6, i * 0.7 - 1.4)); Fighter.poise[p] = 1e9;
  until(a, () => wedges.phase[0] === Wedge.Hiss, 12); assert.equal(wedges.n[0], 5);
  const z = Transform.z[g.world.deref(wedges.who[0]!)]!; until(a, () => wedges.phase[0] === Wedge.Form, 4); assert.ok(z - Transform.z[g.world.deref(wedges.who[0]!)]! > 5, 'they went through');
  until(a, () => wedges.phase[0] === Wedge.Hiss, 14); damage(g, e[4]!, p, 1e9, 0, 0, 1, 0); run(a, 0.05); assert.equal(wedges.phase[0], Wedge.Upset); assert.equal(wedges.n[0], 4);
  run(a, GEESE.upset - 0.2, () => { for (const o of e.slice(0, 4)) { assert.notEqual(Brain.state[o], S.Attack); assert.equal(Motion.ghost[o], 0); } });
  until(a, () => wedges.phase[0] === Wedge.Hiss, 14);
});

/** She stands three metres before the door of hall `i`, with nobody about but those who are put there: `far` metres out in its light, or `side` of it. */
function step(i: number, who: readonly [model: number, far: number, side: number][], seed = 2) {
  const rig = loadRig(false, AreaId.Snow), d = rig.dungeon(seed); d.packs = []; d.spawns = [];
  const sim = rig.make(seed, d), g = sim.g, p = g.player, q = d.doors5![i]!, ux = Math.sin(q.rot), uz = Math.cos(q.rot);
  const put = (e: number, far: number, side: number) => { Transform.x[e] = Transform.px[e] = q.x + ux * far + uz * side; Transform.z[e] = Transform.pz[e] = q.z + uz * far - ux * side; };
  put(p, 1.2, 0); g.ps.godMode = true; g.level.place = q.place;
  const foes = who.map(([m, far, side]) => { const e = spawnEnemy(g, m, 1, 1, 0, -1, 'idle', 1); put(e, far, side); Health.hp[e] = Health.max[e] = 1e6; wake(g, e, 0); return e; });
  return { sim, g, p, q, foes, put, news: g.events.reader(), run: (s: number, each?: () => void) => { for (let t = 0; t < s; t += STEP) { each?.(); sim.step(STEP); } } };
}

test('a knock, and somebody opens: hats off in the light, a hot brick, and once more when the lamp burns', () => {
  const h = step(0, [[Neighbour, 3, 0.4], [Neighbour, 4, -0.4], [Lamplighter, 5, 0], [Goose, 3.5, 0], [Coalman, 4.5, 0]]), { g, foes, p } = h;
  h.run(0.8); foes.forEach((e, k) => h.put(e, 3 + (k % 3) * 0.8, (k % 2) * 0.9 - 0.45)); g.input.aimX = h.q.x; g.input.aimZ = h.q.z; g.input.hover = 0; g.input.pressed |= Button.Move;
  let n = -1, shut = 0; const listen = () => { while (h.news.next()) if (g.events.type[h.news.i] === Ev.Knock) { if (g.events.c[h.news.i] === 0) n = g.events.v[h.news.i]!; else shut = g.time; } };
  for (let t = 0; t < 4 && n < 0; t += STEP) h.run(STEP, listen);
  assert.ok(n >= 3 && n <= 4, `${n} took a hat off`); const from = g.time, open = foes.filter((e) => Brain.state[e] === S.Seated); assert.ok(!open.includes(foes[4]!), 'he only looks up');
  const was = Health.hp[open[0]!]!; damage(g, open[0]!, p, 100, 0, 0, 1, 0); assert.ok(Math.abs(was - Health.hp[open[0]!]! - 100 * DOOR.open) < 1);
  // The first blow is a third less, the second is not.
  g.ps.godMode = false; Health.max[p] = Health.hp[p] = 1e4; damage(g, p, foes[4]!, 90, 0, 0, 1, 0); const one = 1e4 - Health.hp[p]!; Health.invuln[p] = 0; damage(g, p, foes[4]!, 90, 0, 0, 1, 0); const two = 1e4 - one - Health.hp[p]!; assert.ok(Math.abs(one / two - 2 / 3) < 0.02, `${one} ${two}`); g.ps.godMode = true;
  h.run(DOOR.lasts - 0.6, () => { listen(); for (const e of open) assert.equal(Brain.state[e], S.Seated); });
  h.run(2, listen); assert.ok(Math.abs(shut - from - DOOR.lasts) < 0.1); assert.ok(open.every((e) => Brain.state[e] !== S.Seated));
  assert.ok(!willOpen(g, 0)); h.put(p, 1, 0); n = -1; g.commands.knock(); h.run(0.2, listen); assert.equal(n, -1);
  g.level.lamps[0]!.lit = true; assert.ok(willOpen(g, 0)); h.put(p, 1, 0); g.commands.knock(); h.run(0.1, listen); assert.ok(n >= 0); assert.equal(doors.knocked[0], 3);
});

test('deep snow slows her and the small ones, feet tread it down, it snows over again in about a minute, and a brick is worth having', () => {
  // Beside the door: before it somebody has trodden a way.
  const h = step(0, []), { g, p } = h; h.put(p, 2, 1.6); const x = Transform.x[p]!, z = Transform.z[p]!; assert.ok(snow.on);
  const walk = () => { h.put(p, 1.2, 0); h.run(0.1); const far = () => Math.hypot(Transform.x[p]! - x, Transform.z[p]! - z), a = far(); void a; Transform.x[p] = x; Transform.z[p] = z; let t = 0; const ux = Math.sin(h.q.rot), uz = Math.cos(h.q.rot); for (let i = 0; i < 40; i++) { Motion.vx[p] = ux * 5; Motion.vz[p] = uz * 5; movementSystem.step(g, STEP); snowSystem.step(g, STEP); t += STEP; g.tick++; } return far() / t; };
  laySnow(g.dungeon); assert.ok(snowAt(x, z) > 200); const deep = walk(); assert.ok(snowAt(x + Math.sin(h.q.rot) * 1.5, z + Math.cos(h.q.rot) * 1.5) < 100, 'a path'); const path = walk();
  assert.ok(deep < path - 0.2 && deep > 5 * SNOW.slow - 0.2 && path <= 5.05, `${deep} ${path}`);
  laySnow(g.dungeon); brick.till = g.time + 5; assert.ok(walk() > 4.8); brick.till = 0;
  const far = [x + Math.sin(h.q.rot) * 2.2, z + Math.cos(h.q.rot) * 2.2] as const; melt(far[0], far[1], 1.5); assert.equal(snowAt(...far), 0); h.put(p, 1.2, 3); let t = 0; while (snowAt(...far) < 240) { snowSystem.step(g, STEP); g.tick++; t += STEP; assert.ok(t < 90); } assert.ok(t > 40, `${t}`);
  melt(far[0], far[1], 1.5, true); for (let i = 0; i < 6000; i++) { snowSystem.step(g, STEP); g.tick++; } assert.equal(snowAt(...far), 0, 'a lamp keeps it clear');
  // It is nowhere else, and never in a small job.
  for (let area = 0; area < 4; area++) { const s = loadRig(false, area).make(1); assert.equal(snow.on, false); assert.equal(doors.count, 0); s.step(STEP); }
});

test('on ice she goes on for a moment, turns nearly as well as ever, and a push goes far', () => {
  const h = step(0, []), { g, p } = h, d = g.dungeon;
  const ice = d.ice!, long = (i: number) => { for (let k = -1; k < 4; k++) if (ice[i + k * d.w] !== 1) return false; const x = i % d.w + 0.5, z = Math.floor(i / d.w) + 0.5; return g.nav.lineClear(x, z - 0.5, x, z + 3.4, 0.45); };
  let at = 0; while (at < ice.length && !(ice[at] === 1 && long(at))) at++; assert.ok(at < ice.length, 'a pond worth the name'); const cx = at % d.w + 1.5, cz = Math.floor(at / d.w) + 0.5;
  const go = (icy: boolean, how: 'stop' | 'turn' | 'push') => {
    d.ice = icy ? ice : new Uint8Array(ice.length); const out = new Float32Array(2); g.nav.nearestFree(cx - 1, cz, 0.5, out); Transform.x[p] = out[0]!; Transform.z[p] = out[1]!; Motion.vx[p] = Motion.vz[p] = Motion.kx[p] = Motion.kz[p] = 0; for (let i = 0; i < 30; i++) movementSystem.step(g, STEP);
    let far = 0;
    if (how === 'push') Motion.kz[p] = 8; else for (let i = 0; i < 12; i++) { Motion.vz[p] = 5.4; movementSystem.step(g, STEP); }
    const z = Transform.z[p]!; Motion.vz[p] = how === 'turn' ? -5.4 : 0; let back = 0; for (let i = 0; i < 90 && !(how === 'turn' && Transform.z[p]! < z); i++) { movementSystem.step(g, STEP); back = i; far = Math.max(far, Transform.z[p]! - z); } Motion.vz[p] = 0; d.ice = ice; return [far, back] as const;
  };
  const [slid] = go(true, 'stop'), [stood] = go(false, 'stop'); assert.ok(stood < 0.02 && slid > 0.6 && slid < 1.8, `${slid} ${stood}`);
  const [, turns] = go(true, 'turn'); assert.ok(turns < 24, `${turns} steps to be back where she turned`);
  assert.ok(go(true, 'push')[0] > go(false, 'push')[0] * 1.5);
});

test('who is out: always by threes, a big one where the big one was, a name for everybody, and nobody of theirs anywhere else', () => {
  const kinds = ['neighbour', 'lamplighter', 'coalman', 'goose'] as const, decks = dealFinished(Math.random);
  for (const [i, m] of [Neighbour, Lamplighter, Coalman, Goose].entries()) { assert.ok(PENNIES.dead[m]! > 0 && FLAME.finish[m]! > 0 && DROPS.worth[m]! > 0); assert.ok(DEAD_NAMES[kinds[i]!].length > 0 && decks[kinds[i]!].length >= 6); }
  for (let seed = 1; seed <= 12; seed++) {
    const d = generate(seed, AreaId.Snow), may: number[] = [Neighbour, Lamplighter, Coalman, Goose]; const all = new Map<number, number>();
    for (const s of d.spawns) { assert.ok(may.includes(s.model)); all.set(s.model, (all.get(s.model) ?? 0) + 1); }
    const nav = createLocalNav(d); for (const s of d.spawns) assert.ok(nav.free(s.x, s.z, 0.34), `seed ${seed}: somebody stands in something at ${s.x}, ${s.z}`);
    for (const k of d.packs!) assert.equal(d.spawns.slice(k.first, k.first + k.count).filter((s) => s.model === Neighbour).length % 3, 0);
    assert.ok(may.every((m) => (all.get(m) ?? 0) > 4), JSON.stringify([...all]));
    for (let area = 0; area < 4; area++) assert.ok(generate(seed, area).spawns.every((s) => !may.includes(s.model)));
  }
});

test('the Lamplighter puts the small lights out as he comes by, the others are quicker in the dark round them, and the lamp of the hall lights them again', () => {
  const g = loadRig(false, AreaId.Snow).make(1).g, sim = loadRig(false, AreaId.Snow).make(1), G = sim.g;
  assert.ok(g && wicks.on && wicks.count > 12 && wicks.dark === 0);
  G.ps.godMode = true;
  const k = Array.from({ length: wicks.count }, (_, i) => i).find((i) => wicks.hall[i]! >= 0 && G.nav.free(wicks.x[i]! + 1, wicks.z[i]! + 1, 0.5))!, x = wicks.x[k]! + 1, z = wicks.z[k]! + 1;
  for (let e = 0; e < 4096; e++) if (G.world.has(e, Brain)) Transform.x[e] = -50;
  Transform.x[G.player] = Transform.px[G.player] = x + 1; Transform.z[G.player] = Transform.pz[G.player] = z + 1;
  const m = spawnEnemy(G, Neighbour, x, z, 0, 1, 'idle', 1); wake(G, m, 0);
  for (let i = 0; i < 20; i++) sim.step(STEP);
  assert.equal(wicks.out[k], 0, 'not by itself'); assert.equal(inDark[m], 1);
  const e = spawnEnemy(G, Lamplighter, x, z, 0, 1, 'idle', 1); wake(G, e, 0);
  for (let i = 0; i < 60 && !wicks.out[k]; i++) sim.step(STEP);
  assert.equal(wicks.out[k], 1); assert.ok(wicks.dark >= 1);
  for (let i = 0; i < 12; i++) sim.step(STEP);
  assert.equal(inDark[m], Math.fround(LAMPLIGHTER.quick), 'a little quicker'); assert.equal(inDark[e], 1, 'he is not');
  G.level.lamps[wicks.hall[k]!]!.lit = true;
  for (let i = 0; i < 12; i++) sim.step(STEP);
  assert.equal(wicks.out[k], 0); assert.equal(inDark[m], 1);
});

test('two who stand in each other are pushed apart and not out of the world', () => {
  // Whoever goes to a friend keeps no distance, and with that the push had no end: no number, and she stood there unseen for the rest of the night.
  const a = arena(5), { g } = a, e = foe(g, Neighbour, 6), o = foe(g, Neighbour, 6);
  run(a, 1 / 60); Transform.x[o] = Transform.x[e]! + 0.2; Transform.z[o] = Transform.z[e]!;
  run(a, 1 / 60);
  for (const air of [0, 0.05, 0.28]) { move(g, e, 1, 0, 3, 12, air); assert.ok(Number.isFinite(Motion.vx[e]!) && Number.isFinite(Motion.vz[e]!) && Number.isFinite(Mind.vx[e]!), `air ${air}`); }
});

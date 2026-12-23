/** The four dead of the Round: every blow is announced and can be walked out of; three walk as one until the middle one is hit hard; the sack is empty in the end; the geese go through and are upset when one is finished. And its snow, its ice and who stands where. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { clipLength } from '../../src/game/anim.ts';
import { Brain, Corpse, Fighter, Health, Motion, Transform } from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { ENEMIES } from '../../src/game/data/enemies.ts';
import { COALMAN, GEESE, NEIGHBOUR, SNOW } from '../../src/game/data/snowdead.ts';
import { inShape, spawnEnemy, wake } from '../../src/game/enemies/index.ts';
import { Mind, S } from '../../src/game/enemies/mind.ts';
import { lostTill, rows, Wedge, wedges } from '../../src/game/enemies/snow.ts';
import type { Game } from '../../src/game/game.ts';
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
  for (const [who, skills] of casts) for (const walks of [true, false]) {
    const a = arena(5), { g, p } = a, r = g.events.reader(), open: number[][] = [], name = ENEMIES[who[0]!]!.name; who.forEach((m, i) => foe(g, m, 6, i * 0.8 - 1));
    let hurt = 0; const seen = new Map<number, number>();
    run(a, 80, () => {
      while (r.next()) {
        const i = r.i, ev = g.events;
        if (ev.type[i] === Ev.Telegraph) { assert.ok(skills.includes(ev.b[i]!), `${name} ${ev.b[i]}`); assert.ok(ev.w[i]! >= 0.5); seen.set(ev.b[i]!, (seen.get(ev.b[i]!) ?? 0) + 1); open.push([ev.c[i]!, ev.x[i]!, ev.z[i]!, ev.dx[i]!, ev.dz[i]!, ev.v[i]!, ev.y[i]!, g.time + ev.w[i]!, g.time + 0.25]); }
        if (ev.type[i] === Ev.Hit && ev.a[i] === p && !(ev.c[i]! & 2)) { hurt++; if (walks) assert.fail(`${name} hit somebody who walked out of the way`); }
      }
      for (let k = open.length - 1; k >= 0; k--) if (open[k]![7]! < g.time) open.splice(k, 1);
      Motion.vx[p] = Motion.vz[p] = 0;
      if (!walks) return;
      const inside = (x: number, z: number) => open.some((q) => g.time >= q[8]! && inShape(q[0]!, q[1]!, q[2]!, q[3]!, q[4]!, q[5]!, q[6]!, x, z));
      if (!inside(Transform.x[p]!, Transform.z[p]!)) return;
      let best = 1e9, bx = 0, bz = 0;
      for (let k = 0; k < 24; k++) { const s = Math.sin(k / 24 * Math.PI * 2), c = Math.cos(k / 24 * Math.PI * 2); for (let d = 0.1; d < Math.min(8, best); d += 0.1) if (g.nav.free(Transform.x[p]! + s * d, Transform.z[p]! + c * d, 0.4) && !inside(Transform.x[p]! + s * d, Transform.z[p]! + c * d)) { best = d; bx = s; bz = c; } }
      // Even in deep snow.
      Motion.vx[p] = bx * SPEED * SNOW.slow; Motion.vz[p] = bz * SPEED * SNOW.slow;
    });
    for (const s of skills) if (s !== SkillId.LampPoke || !walks) assert.ok((seen.get(s) ?? 0) > 2, `${name} never tried ${s}: ${JSON.stringify([...seen])}`);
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
void AreaId;

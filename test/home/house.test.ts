import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_ENTITIES } from '../../src/core/ecs.ts';
import { Ev } from '../../src/core/events.ts';
import * as C from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { S } from '../../src/game/enemies/mind.ts';
import { spawnEnemy, wake } from '../../src/game/enemies/index.ts';
import { Button, STEP } from '../../src/game/game.ts';
import { ModelId, NpcId, SkillId } from '../../src/game/ids.ts';
import { Simulation } from '../../src/game/run.ts';
import { newGame } from '../../src/game/state.ts';
import { systems } from '../../src/game/systems.ts';
import { BOOK, bookAt, bookStand } from '../../src/game/systems/home.ts';
import { fireProjectile } from '../../src/game/systems/combat.ts';
import { onLevelFloor } from '../../src/game/systems/movement.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';

const { Transform: T, Health: H, Brain, Folk, Doorway, Fighter, Corpse } = C;
function start(seed: number, night = 1) {
  for (const c of Object.values(C)) if (typeof c === 'object' && 'clear' in c) for (let e = 0; e < MAX_ENTITIES; e++) c.clear(e);
  const d = generate(seed), g = newGame(d, createLocalNav(d), seed), sim = new Simulation(g, systems), folk = g.world.query(Folk), doors = g.world.query(Doorway), foes = g.world.query(Brain);
  g.home.night = night;
  sim.init();
  const run = (s: number, each?: () => void) => { for (let i = 0; i < s * 60; i++) { each?.(); sim.step(STEP); } };
  const go = (x: number, z: number) => { const p = g.player; T.x[p] = T.px[p] = x; T.z[p] = T.pz[p] = z; onLevelFloor(p); };
  const at = (q: { x: number; z: number }) => Math.hypot(T.x[g.player]! - q.x, T.z[g.player]! - q.z);
  const click = (x: number, z: number, hover = 0) => { g.input.aimX = x; g.input.aimZ = z; g.input.hover = hover; g.input.pressed = Button.Move; g.input.held = 0; };
  const door = (i: number) => { for (let k = 0; k < doors.count; k++) if (Doorway.index[doors.ids[k]!] === i) return g.world.ref(doors.ids[k]!); throw new Error('no door'); };
  const who = (n: number) => { for (let k = 0; k < folk.count; k++) if (Folk.npc[folk.ids[k]!] === n) return folk.ids[k]!; throw new Error('nobody'); };
  /** Finishes everybody who is there, without a word. */
  const calm = () => { for (let i = foes.count - 1; i >= 0; i--) { const e = foes.ids[i]!; if (!g.world.has(e, Corpse)) damage(g, e, g.player, 1e6, 0, 0, 1, 0); } };
  const light = (i: number) => { const l = d.lamps[i]!, q = d.home!.doors[i]!; go(l.x + Math.sin(l.rot) * 1.7, l.z + Math.cos(l.rot) * 1.7); g.ps.godMode = true; run(1.6, calm); assert.ok(g.level.lamps[i]!.lit, `lamp ${i}`); run(6, calm); return q; };
  const pass = (i: number) => { const q = i === 3 ? d.home!.door : d.home!.doors[i]!; click(q.x, q.z, door(i)); run(4); };
  return { d, g, sim, run, go, at, click, door, who, calm, light, pass, foes };
}

test('there and back by every door, in a few abbeys', () => {
  for (const seed of [1, 2, 3, 8, 21]) {
    const r = start(seed), { g, d } = r, h = d.home!, reader = g.events.reader(), said: string[] = [];
    for (let i = 0; i < 3; i++) {
      // A shut door is a piece of furniture.
      const q = h.doors[i]!;
      r.go(q.x + Math.sin(q.rot) * 0.8, q.z + Math.cos(q.rot) * 0.8); g.ps.godMode = true; r.run(0.2);
      r.click(q.x, q.z, r.door(i)); r.run(0.8, r.calm);
      assert.ok(!g.home.inside && g.home.passing === 0, `seed ${seed}: door ${i} was open before its lamp`);
      r.light(i);
      H.hp[g.player] = 5; g.ps.chrism = 0; g.ps.godMode = false;
      const clock = g.level.seconds;
      r.pass(i);
      assert.ok(g.home.inside && g.home.cameBy === i && g.level.place === 'house', `seed ${seed}: through door ${i}`);
      assert.ok(r.at(h.mat) < 0.3); assert.equal(H.hp[g.player], H.max[g.player]); assert.equal(g.ps.chrism, g.ps.chrismMax);
      const inHouse = g.level.seconds; r.run(5); assert.equal(g.level.seconds, inHouse, 'the clock stands still'); assert.ok(inHouse - clock < 4);
      r.pass(3);
      const l = d.lamps[i]!;
      assert.ok(!g.home.inside && r.at(q) < 2 && g.level.place === l.place, `seed ${seed}: back at door ${i}, ${r.at(q)}`);
      r.run(1); assert.ok(!g.home.inside && g.home.passing === 0, 'she does not fall back through it');
    }
    while (reader.next()) if (g.events.type[reader.i] === Ev.Door) said.push(`${g.events.a[reader.i]}:${g.events.c[reader.i]}`);
    assert.deepEqual(said.slice(-15), ['0:0', '0:1', '3:2', '3:1', '0:2', '1:0', '1:1', '3:2', '3:1', '1:2', '2:0', '2:1', '3:2', '3:1', '2:2']);
  }
});

test('walking into a door is enough, walking past it is not', () => {
  const r = start(5), { g } = r, q = r.light(0), s = Math.sin(q.rot), c = Math.cos(q.rot);
  r.go(q.x + s * 2, q.z + c * 2);
  r.run(1.5, () => { g.input.held = Button.Move; g.input.aimX = q.x; g.input.aimZ = q.z; g.input.hover = r.door(0); });
  g.input.held = 0; r.run(0.6);
  assert.ok(g.home.inside);
  // She comes out facing away and the held button does not send her back in.
  r.pass(3); assert.ok(!g.home.inside);
  r.go(q.x + s * 0.8, q.z + c * 0.8); r.run(1);
  assert.ok(!g.home.inside && g.home.passing === 0);
});

test('a door that was clicked holds nobody once the button goes down anew, even within the same step', () => {
  const r = start(5), { g } = r, q = r.light(0), s = Math.sin(q.rot), c = Math.cos(q.rot), x = q.x + s * 2, z = q.z + c * 2, far = g.dungeon.start;
  r.go(x, z);
  g.input.held = g.input.pressed = Button.Move; g.input.aimX = q.x; g.input.aimZ = q.z; g.input.hover = r.door(0); r.run(STEP);
  // The hand means the floor now, and goes on moving while the button stays down.
  g.input.pressed = Button.Move; g.input.hover = 0; g.input.aimX = x + s; g.input.aimZ = z + c; r.run(STEP);
  g.input.pressed = 0; g.input.aimX = far.x; g.input.aimZ = far.z; r.run(1.5);
  assert.ok(!g.home.inside && r.at({ x, z }) > 3, `${r.at({ x, z })} m`);
});

test('not while one of the dead is awake near by, and they give up when she is gone', () => {
  const r = start(4), { g } = r, q = r.light(1), s = Math.sin(q.rot), c = Math.cos(q.rot);
  g.ps.godMode = true;
  r.go(q.x + s * 1.7, q.z + c * 1.7);
  const e = spawnEnemy(g, ModelId.TallowedA, q.x + s * 6, q.z + c * 6, 0, -1, 'idle', 3); wake(g, e);
  r.run(1.5); assert.ok(Brain.state[e]! >= S.Alert);
  const reader = g.events.reader(); let no = 0;
  r.pass(1);
  while (reader.next()) if (g.events.type[reader.i] === Ev.Door && g.events.c[reader.i] === 3) no++;
  assert.ok(!g.home.inside && no >= 1 && no < 5, `${no} refusals`);
  // It is asleep for the length of a step: she slips through with a pack at her heels and shots in the air.
  Brain.state[e] = S.Return; r.click(q.x, q.z, r.door(1));
  T.x[e] = q.x + s * 11.5; T.z[e] = q.z + c * 11.5;
  for (let i = 0; i < 240 && g.home.passing === 0; i++) { Brain.state[e] = S.Return; r.sim.step(STEP); }
  assert.ok(g.home.passing > 0);
  const hunters: number[] = []; for (let k = 0; k < 6; k++) { const f = spawnEnemy(g, ModelId.TallowedB, q.x + s * 4 + k * 0.1, q.z + c * 4, 0, -1, 'idle', 3); wake(g, f); hunters.push(f); }
  g.ps.godMode = false; const hp = (H.hp[g.player] = 20);
  fireProjectile(g, SkillId.WaxLob, 1, e, q.x + s * 3, 1, q.z + c * 3, -s * 9, 0, -c * 9, 0.4, 3, 30, 0);
  r.run(1);
  assert.ok(g.home.inside && H.hp[g.player]! >= hp);
  const max = H.hp[g.player]!; r.run(12);
  assert.equal(H.hp[g.player], max, 'nothing hurts at home');
  for (const f of hunters) if (g.world.isAlive(f)) assert.ok(Brain.state[f]! < S.Alert || Brain.state[f] === S.Return, `one still hunts, state ${Brain.state[f]}`);
  for (let i = 0; i < r.foes.count; i++) { const f = r.foes.ids[i]!; assert.ok(g.dungeon.roomOf[Math.floor(T.z[f]!) * g.dungeon.w + Math.floor(T.x[f]!)] !== g.dungeon.home!.room + 1, 'one of the dead in the house'); }
  r.pass(3); assert.ok(!g.home.inside);
});

test('dying right after, and the room that was about to turn round', () => {
  const r = start(6), { g, d } = r, l = d.lamps[2]!;
  r.light(0); r.pass(0); r.pass(3);
  g.ps.godMode = false; H.invuln[g.player] = 0;
  damage(g, g.player, -1, 1e6, 0, 0, 1, 0); r.run(1);
  assert.ok(g.ps.dead && !g.home.inside);
  g.commands.respawn(); r.run(0.5);
  assert.ok(!g.ps.dead && !g.home.inside && r.at(d.lamps[0]!) < 3);
  r.run(3, r.calm); r.pass(0); assert.ok(g.home.inside, 'the door still works');
  r.pass(3);
  // Lights a lamp and is gone within the hush: the wave waits for her.
  g.ps.godMode = true;
  r.go(l.x + Math.sin(l.rot) * 1.7, l.z + Math.cos(l.rot) * 1.7); for (let i = 0; i < 120 && !g.level.lamps[2]!.lit; i++) { r.calm(); r.sim.step(STEP); }
  assert.ok(g.level.lamps[2]!.lit);
  const q = d.home!.doors[2]!; r.go(q.x + Math.sin(q.rot) * 0.8, q.z + Math.cos(q.rot) * 0.8); r.click(q.x, q.z, r.door(2)); r.run(0.7);
  { assert.ok(g.home.inside); const n = r.foes.count; r.run(8); assert.ok(r.foes.count <= n, 'nobody comes in while she is away'); r.pass(3); r.run(3); assert.ok(!g.home.inside && r.foes.count > 0); }
});

test('a later night begins on the mat, and the house door leads to the first stair', () => {
  const r = start(9, 3), { g, d } = r;
  r.run(1);
  assert.ok(g.home.inside && r.at(d.home!.mat) < 0.3 && g.level.place === 'house' && g.level.seconds === 0 && r.foes.count === 0);
  r.pass(3);
  assert.ok(!g.home.inside && r.at(d.start) < 0.3 && (g.level.place as string) === 'stair');
  r.run(2); assert.ok(g.level.seconds > 1 && r.foes.count > 0);
});

test('talking: a click walks to each of them, walking off ends it, no skill does anything', () => {
  const r = start(9, 2), { g, d } = r, h = d.home!, reader = g.events.reader(), said: number[] = [];
  r.run(0.5);
  for (const n of [NpcId.Ida, NpcId.Bess, NpcId.Tobit, NpcId.Maud, NpcId.Ida]) {
    const e = r.who(n), p = h.people[n]!;
    r.click(p.x, p.z, g.world.ref(e));
    // The button may stay down on the way.
    if (n !== NpcId.Bess) g.input.held = Button.Move;
    r.run(5); g.input.held = 0; r.run(0.2);
    assert.equal(g.home.talking, n, `${n}: at ${(T.x[g.player]! - h.mat.x).toFixed(2)} ${(T.z[g.player]! - h.mat.z).toFixed(2)}, stands at ${(h.stand[n]!.x - h.mat.x).toFixed(2)} ${(h.stand[n]!.z - h.mat.z).toFixed(2)}`); assert.ok(r.at(h.stand[n]!) < 0.6, `${n}: ${r.at(h.stand[n]!)}`);
    const look = Math.atan2(p.x - T.x[g.player]!, p.z - T.z[g.player]!);
    assert.ok(Math.cos(look - T.rot[g.player]!) > 0.98, 'she looks at them');
    assert.ok(Math.cos(look + Math.PI - T.rot[e]!) > (n === NpcId.Ida ? 0.6 : n === NpcId.Maud ? 0.7 : 0.95), `${n} looks at her`);
  }
  r.click(h.mat.x, h.mat.z); r.run(1.5); assert.equal(g.home.talking, 0);
  r.click(h.people[1]!.x, h.people[1]!.z, g.world.ref(r.who(1))); r.run(4); assert.equal(g.home.talking, 1);
  g.commands.leave(); r.run(0.1); assert.equal(g.home.talking, 0); assert.ok(r.at(h.stand[1]!) < 0.6);
  while (reader.next()) if (g.events.type[reader.i] === Ev.Talk) said.push(g.events.c[reader.i]! * 10 + g.events.v[reader.i]!);
  assert.deepEqual(said, [11, 10, 21, 20, 31, 30, 41, 40, 11, 10, 11, 10]);
  const casts = g.events.reader(); g.ps.level = 8; g.ps.unlocked.fill(1); g.ps.flame = 100;
  for (const b of [Button.Second, Button.Q, Button.E, Button.W, Button.R, Button.Step, Button.Drink, Button.Stand | Button.Move]) { g.input.pressed = b; g.input.held = b; r.run(0.4); }
  g.input.held = 0;
  while (casts.next()) assert.notEqual(g.events.type[casts.i], Ev.Cast);
  assert.ok(Fighter.side[r.who(2)] === 0 && !g.world.has(r.who(2), H));
});

test('a finished night is counted once, with its time', () => {
  const r = start(9, 2), { g } = r;
  r.run(0.3); r.pass(3); g.ps.godMode = true; r.run(3);
  const v = g.home.saveVersion; g.level.state = 'ended'; r.run(1);
  assert.equal(g.home.nightsDone, 2); assert.ok(g.home.best > 1 && g.home.best < 9); assert.equal(g.home.saveVersion, v + 1);
});

test('the five coats: she walks up to them, they are there until she turns away or puts the page down', () => {
  const r = start(3, 2), { g, d } = r, h = d.home!;
  r.run(0.2); assert.ok(g.home.inside && !g.home.coats);
  r.click(h.pegs.x, h.pegs.z, r.door(4)); r.run(6);
  assert.ok(g.home.coats, `at the coats, ${r.at(h.coats)} off`); assert.ok(r.at(h.coats) < 0.6); assert.equal(g.home.talking, 0);
  g.commands.leave(); r.run(0.1); assert.ok(!g.home.coats, 'put down');
  r.click(h.pegs.x, h.pegs.z, r.door(4)); r.run(0.5); assert.ok(g.home.coats, 'and taken up again from where she stands');
  r.click(h.stand[2]!.x, h.stand[2]!.z, g.world.ref(r.who(2))); r.run(6); assert.ok(!g.home.coats); assert.equal(g.home.talking, 2, 'or somebody else is spoken to');
  r.click(h.pegs.x, h.pegs.z, r.door(4)); r.run(6); assert.ok(g.home.coats); assert.equal(g.home.talking, 0);
  r.pass(3); assert.ok(!g.home.inside && !g.home.coats, 'and nobody takes them along');
});

test('the register on its lectern: walked up to like the board, one of the three at a time', () => {
  const r = start(3, 2), { g, d } = r, h = d.home!, at = bookAt(h);
  r.run(0.2); assert.ok(!g.home.booking); assert.equal(d.pieces.piece.filter((p, i) => d.pieceNames[p] === 'lectern' && Math.hypot(d.pieces.x[i]! - at.x, d.pieces.z[i]! - at.z) < 0.01).length, 1, 'it lies on something');
  r.click(at.x, at.z, r.door(BOOK)); r.run(6); assert.ok(g.home.booking, `${r.at(bookStand(h))} off`); assert.ok(r.at(bookStand(h)) < 0.6); assert.ok(!g.home.reading && !g.home.coats && g.home.talking === 0);
  g.commands.leave(); r.run(0.1); assert.ok(!g.home.booking);
  r.click(at.x, at.z, r.door(BOOK)); r.run(0.5); assert.ok(g.home.booking); r.click(h.pegs.x, h.pegs.z, r.door(4)); r.run(7); assert.ok(g.home.coats && !g.home.booking);
});

test('Farthing by the door, with what he has fetched, does not keep it shut; one of the others does', () => {
  for (const [model, state, opens] of [[ModelId.FerryDog, S.Sit, true], [ModelId.FerryDog, S.Hunt, true], [ModelId.TallowedA, S.Hunt, false]] as const) {
    const r = start(5), { g } = r, q = r.light(0), s = Math.sin(q.rot), c = Math.cos(q.rot);
    r.go(q.x + s * 2, q.z + c * 2);
    const e = spawnEnemy(g, model, q.x + s * 6, q.z + c * 6, 0, 0, 'idle', 1); g.world.flush();
    r.click(q.x, q.z, r.door(0)); r.run(4, () => { Brain.state[e] = state; });
    assert.equal(g.home.inside, opens, `${model} ${state}`);
  }
});

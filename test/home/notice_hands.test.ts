/** The Night of the Notice under somebody who presses everything at once: all six, both ways of every skill, everything on that turns one. What is gone is not done any more by any road. */
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { five, along } from '../../src/game/along.ts';
import { Corpse, Fighter, Health, Transform } from '../../src/game/components.ts';
import { die } from '../../src/game/damage.ts';
import { JobId } from '../../src/game/data/jobs.ts';
import { Held, HELD_COUNT, Room, SKILLS_HELD } from '../../src/game/data/notice.ts';
import { placeOnBar } from '../../src/game/data/skills.ts';
import { Button } from '../../src/game/game.ts';
import { Bar, CLASS_COUNT, Rarity, Side, SLOT_COUNT } from '../../src/game/ids.ts';
import { rollItem, treasuresOf } from '../../src/game/keepsakes.ts';
import { notice, Stage } from '../../src/game/notice/state.ts';
import { P, refreshStats } from '../../src/game/player/state.ts';
import { Simulation } from '../../src/game/run.ts';
import { newSave, readSave, toSave } from '../../src/game/save.ts';
import { newGame } from '../../src/game/state.ts';
import { jobSystems } from '../../src/game/systems.ts';
import { takeWays } from '../../src/game/ways.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';

after(() => { notice.on = false; five.any = false; along.ref = 0; });
const ALL = Button.Move | Button.Second | Button.Q | Button.W | Button.E | Button.R | Button.Step | Button.Drink, STEP = 1 / 60;

function evening(cls: number, ways: boolean, from: number) {
  const save = readSave(JSON.stringify({ ...newSave(cls), job: { id: JobId.Notice, round: 1, seed: 3 } }))!, d = generate(3, 0, JobId.Notice), g = newGame(d, createLocalNav(d), 3, save), sim = new Simulation(g, jobSystems);
  sim.init(); if (ways) takeWays(g, 0, 1, 2, 3, 4, 5, 6);
  // As many of the things that turn a skill as she can put on, from one end of the list or the other.
  const things = treasuresOf(cls).filter((b) => b.effect); for (let i = 0; i < things.length; i++) { const it = rollItem(g.rng, things[(i * (from ? -1 : 1) + things.length) % things.length]!, Rarity.Cherished, 8); if (it.slot >= 0 && it.slot < SLOT_COUNT && !g.ps.equipped[it.slot]) g.ps.equipped[it.slot] = it; }
  refreshStats(g); const p = g.player, put = (x: number, z: number) => { Transform.x[p] = Transform.px[p] = x; Transform.z[p] = Transform.pz[p] = z; };
  const reader = g.events.reader(), wrong: string[] = []; let casts = 0, pressedGone = 0;
  for (let t = 0; t < 420 * 60 && notice.stage < Stage.Out; t++) {
    g.ps.flame = g.ps.flameMax; Health.hp[p] = Health.max[p]!; g.ps.godMode = notice.stage < Stage.Keeping;
    if (notice.stage === Stage.Walk) { const s = g.dungeon.notice!; if (notice.room === Room.Stair && notice.gone < 5) { const q = g.dungeon.gates[s.rooms[4]!.out]!; put(q.x, q.z + 1.5); } else { const n = s.rooms[notice.room + 1]!.enter; put(n.x + Math.sin(n.rot) * 1.5, n.z + Math.cos(n.rot) * 1.5); } }
    if (notice.stage === Stage.Fight) { const q = g.world.query(Fighter, Health); for (let i = q.count - 1; i >= 0; i--) { const e = q.ids[i]!; if (Fighter.side[e] === Side.Dead && !g.world.has(e, Corpse)) die(g, e, p, 0, 1); } }
    if (notice.stage === Stage.Down) { const { end } = g.dungeon.notice!.out; put(end.x, end.z); }
    // Everything, at every other step, somewhere about her.
    g.input.pressed = t & 1 ? ALL : 0; g.input.held = t % 90 < 70 ? ALL : 0; const a = t * 0.13; g.input.aimX = Transform.x[p]! + Math.sin(a) * 3; g.input.aimZ = Transform.z[p]! + Math.cos(a) * 3;
    const had = notice.held.slice(0, SKILLS_HELD); sim.step(STEP);
    while (reader.next()) { const i = reader.i; if (g.events.type[i] !== Ev.Cast || g.events.a[i] !== p) continue; casts++; const c = g.events.c[i]!, at = placeOnBar(c), h = at < 0 || at === Bar.Drink ? -1 : at; if (h >= 0 && h < SKILLS_HELD && !had[h] && P.free === 0) wrong.push(`${c} at ${h}, after ${notice.beats} beats`); }
    if (had.includes(0)) pressedGone++;
    assert.ok(Number.isFinite(Transform.x[p]!) && Number.isFinite(Health.hp[p]!), 'she is somewhere');
  }
  return { g, wrong, casts, pressedGone };
}
for (const ways of [false, true]) test(`all six press everything, ${ways ? 'the second way of every skill' : 'the first way'}`, () => {
  for (let cls = 0; cls < CLASS_COUNT; cls++) {
    const r = evening(cls, ways, ways ? 1 : 0); assert.deepEqual([...new Set(r.wrong)], [], `class ${cls}`); assert.equal(notice.stage, Stage.Out, `class ${cls} came out`); assert.ok(r.casts > 40 && r.pressedGone > 600, `class ${cls}: ${r.casts} blows`);
    assert.equal(notice.held.slice(0, SKILLS_HELD).reduce((n, v) => n + v, 0), 0, 'all of it had gone'); for (let h = Held.Numbers; h < HELD_COUNT; h++) if (h < Held.Gift) assert.equal(notice.held[h], 1);
    // The night she left has all of it: nothing half forgotten is written down.
    const s = toSave(r.g); assert.equal(s.job, null); assert.equal(s.run.over, false); notice.on = false; five.any = false; r.g.world.reset();
  }
});

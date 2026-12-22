/** What the review of the longer nights found lost: things on the floor, the number of a night played again, the second kindness at a lamp. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rng } from '../../src/core/math.ts';
import { STEP } from '../../src/game/game.ts';
import { rollItem } from '../../src/game/keepsakes.ts';
import { Simulation } from '../../src/game/run.ts';
import { deeper, newSave, nextNight, readSave, toSave, type Save } from '../../src/game/save.ts';
import { newGame } from '../../src/game/state.ts';
import { systems } from '../../src/game/systems.ts';
import { offer } from '../../src/game/systems/kindness.ts';
import { findItem } from '../../src/game/text.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';

const start = (save: Save | null) => { const d = generate(save?.seed || 3), g = newGame(d, createLocalNav(d), d.seed, save), s = new Simulation(g, systems); s.init(); return { g, s }; };
const again = (s: Save) => readSave(JSON.stringify(s))!;

test('a cherished thing on the floor comes along, into the next night and down the stair', () => {
  const { g } = start(null), ring = rollItem(new Rng(7), findItem('orr_ring')!, 2, 2), hat = rollItem(new Rng(7), findItem('rain_hood')!, 1, 2);
  g.ps.floorItems[0] = ring; g.ps.floorItems[1] = hat;
  for (const s of [toSave(g), nextNight(toSave(g)), deeper(toSave(g), 0, 4, 10)]) assert.deepEqual(again(s).bundle.map((i) => i.b), ['orr_ring']);
});
test('a finished night played again and lost is still finished', () => {
  const s = newSave(0); s.night = s.nightsDone = 5; s.run.over = true;
  assert.equal(nextNight(s).night, 6); s.nightsDone = 4; assert.equal(nextNight(s).night, 5);
});
test('two kindnesses at a stair: the page closed after the first leaves the second', () => {
  const { g, s: sim } = start(null), at = g.dungeon.start;
  offer(g, at.x, at.z, -1, 3, 2); assert.equal(g.run.offers.length, 3);
  g.commands.takeKindness(0); sim.step(STEP); sim.step(STEP); const s = again(toSave(g));
  assert.equal(s.run.owed[0], 1); assert.equal(s.run.offered & 8, 0); assert.equal(s.run.gifts.length, 1);
});

/** The hum of the Long Way Home (kits/longway.ts): five lines that go together, as many voices as there are lights, none in a fight. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { ROUND, longwayRoom } from '../../src/audio/kits/longway.ts';
import type { Mixer } from '../../src/audio/mixer.ts';
import { SOUND_NAMES } from '../../src/audio/sounds.ts';
import type { Game } from '../../src/game/game.ts';
import { road, Stage } from '../../src/game/jobs/road.ts';

test('any line of the round goes with any other: two at a time on a chord of the bar', () => {
  assert.equal(ROUND.length, 5); const CHORDS = [[2, 6, 9], [7, 11, 2], [9, 1, 4], [2, 6, 9]];
  for (const line of ROUND) { assert.equal(line.length, 8); line.forEach((n, i) => { if (n) assert.ok(CHORDS[i >> 1]!.includes(n % 12), `${n} in bar half ${i >> 1}`); }); }
});
test('as many voices as there are lights, and nobody hums in a fight', () => {
  const heard = new Map<number, number>(), g = { time: 0, ps: { dead: false }, level: {} } as unknown as Game, w = road.walkers;
  const m = { playAt(id: number, x: number) { if (/^walkHum/.test(SOUND_NAMES[id]!)) heard.set(x, (heard.get(x) ?? 0) + 1); } } as unknown as Mixer;
  const go = (seconds: number) => { heard.clear(); for (let i = 0; i < seconds * 60; i++) { g.time += 1 / 60; longwayRoom(m, g, 1 / 60); } return heard.size; };
  road.on = true; road.stage = Stage.Choose; [0, 3, 5, 8, 9].forEach((who, i) => { w.who[i] = who; w.lit[i] = 1; w.x[i] = i; w.pace[i] = 0; });
  go(6); assert.equal(go(24), 5); w.lit[2] = 0; w.lit[4] = 0; assert.equal(go(24), 3); road.stage = Stage.Fight; go(3); assert.equal(go(10), 0);
  road.on = false; w.who.fill(-1); w.lit.fill(0);
});

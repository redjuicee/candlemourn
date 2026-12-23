/** The hum of the Long Way Home (kits/longway.ts): five lines that go together, as many voices as there are lights, none in a fight. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { ROUND, longwayRoom } from '../../src/audio/kits/longway.ts';
import type { Mixer } from '../../src/audio/mixer.ts';
import { needs, SOUND_NAMES } from '../../src/audio/sounds.ts';
import { jobHeard } from '../../src/audio/kits/jobs.ts';
import { Ev } from '../../src/core/events.ts';
import { JobId } from '../../src/game/data/jobs.ts';
import { RoadNews } from '../../src/game/jobs/longway.ts';
import { walk } from '../bot/longway.ts';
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
test('everything that happens on a whole road is heard with a sound that was made for it', () => {
  const night = { area: 0, abbeys: true, cls: 0, job: JobId.Home, all: true }, played = new Set<string>(), news = new Set<number>();
  const note = (id: number, _x = 0, _z = 0, gain = 1, rate = 1) => { const n = SOUND_NAMES[id]; assert.ok(n, `sound ${id} exists`); assert.ok(needs(id, night), `${n} is baked for the road`); assert.ok(Number.isFinite(gain) && Number.isFinite(rate) && rate > 0.4 && rate < 2.2, `${n} at ${rate}`); played.add(n); return null; };
  const m = { x: 0, z: 0, ctx: { currentTime: 0 }, play: (id: number, gain = 1, rate = 1) => note(id, 0, 0, gain, rate), playAt: note, duck() {}, heed() {} } as unknown as Mixer;
  for (const seed of [1, 2]) walk(seed, 1, 'good', 0, 5, 0, false, {}, (g) => {
    // An event is whole once the next one comes: some of its numbers are written after it was sent.
    const emit = g.events.emit.bind(g.events); let before = -1;
    g.events.emit = ((...a: Parameters<typeof emit>) => { if (before >= 0 && g.events.type[before] === Ev.Job) { assert.ok(jobHeard(m, g, before)); news.add(g.events.c[before]!); } if (road.on) longwayRoom(m, g, 1 / 60); return (before = emit(...a)); }) as typeof emit;
  });
  assert.ok(news.has(RoadNews.Joined) && news.has(RoadNews.Gate) && news.has(RoadNews.NextStretch), [...news].join());
  for (const n of ['walkJoins', 'postCreaks', 'walkFoot', 'walkHumHigh', 'walkHumLow']) assert.ok(played.has(n), n);
});

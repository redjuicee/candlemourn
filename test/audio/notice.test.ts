/** The Night of the Notice, heard (kits/notice.ts): six voices and a whole song, one fewer with each who forgets, and in the Keeping nothing but a candle and a lantern. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { EIGHTH, LINE, noticeHeard, noticeRoom, TUNE } from '../../src/audio/kits/notice.ts';
import { NOTICE_SOUNDS } from '../../src/audio/kits/notice.sounds.ts';
import type { Mixer } from '../../src/audio/mixer.ts';
import { Bench } from '../../src/audio/dsp.ts';
import { needs, SOUND_NAMES } from '../../src/audio/sounds.ts';
import { Ev, EventBus } from '../../src/core/events.ts';
import { JobId } from '../../src/game/data/jobs.ts';
import type { Game } from '../../src/game/game.ts';
import { Is, notice, NoticeNews, OsmerDoes, Stage } from '../../src/game/notice/state.ts';

const night = { area: 0, abbeys: true, cls: 0, job: JobId.Notice };
const events = new EventBus(), g = { time: 0, tick: 0, ps: { dead: false }, events } as unknown as Game, heard = new Map<string, { n: number; rate: Set<string> }>(), ctx = { currentTime: 0 };
const note = (id: number, rate: number, gain: number) => { const n = SOUND_NAMES[id]!; assert.ok(n && needs(id, night), n); assert.ok(Number.isFinite(gain) && gain > 0 && rate > 0.3 && rate < 2.6, `${n} at ${rate}`); const h = heard.get(n) ?? { n: 0, rate: new Set() }; h.n++; h.rate.add(rate.toFixed(3)); heard.set(n, h); };
const m = { ctx, strain: (id: number, _t: number, gain: number, rate = 1) => note(id, rate, gain), play: (id: number, gain = 1, rate = 1) => note(id, rate, gain), playAt: (id: number, _x: number, _z: number, gain = 1, rate = 1) => note(id, rate, gain), duck() {}, heed() {} } as unknown as Mixer;
const go = (seconds: number) => { heard.clear(); for (let i = 0; i < seconds * 60; i++) { g.time += 1 / 60; g.tick++; ctx.currentTime += 1 / 60; noticeRoom(m, g, 1 / 60); } return [...heard.keys()].sort(); };
const begin = (cls: number) => { notice.on = false; noticeRoom(m, g, 1 / 60); Object.assign(notice, { on: true, cls, stage: Stage.Walk, room: 1, hushed: false, gone: 0 }); [0, 1, 2, 3, 4, 5].filter((c) => c !== cls).forEach((c, i) => { notice.five.cls[i] = c; notice.five.is[i] = Is.Beside; }); go(6); };
const SONGS = ['songBell', 'songDeep', 'songHum', 'songPluck', 'songSpade', 'songStaff'], whole = 4 * LINE * EIGHTH;

test('all six play, whoever is played, and the tune has every one of its notes', () => {
  for (let cls = 0; cls < 6; cls++) { begin(cls); const all = go(whole + 1); for (const n of SONGS) assert.ok(all.includes(n), `${n} with ${cls}`); assert.ok(all.includes('towerBell')); assert.ok(heard.get('songPluck')!.n >= 36, 'four lines of nine'); }
});
test('the bells stop when they are asked to, and each voice goes with whoever forgets', () => {
  begin(1); notice.hushed = true; assert.ok(!go(whole).includes('towerBell'));
  for (let i = 0; i < 5; i++) { notice.five.is[i] = Is.Goes; go(4); assert.equal(go(whole).filter((n) => SONGS.includes(n)).length, 5 - i); }
  assert.ok(heard.get('songBell')!.n >= 36, 'and whoever is left has the tune'); assert.equal(TUNE.length, 6);
});
test('in the Keeping there is the candle and the lantern, and afterwards nothing of it', () => {
  begin(2); notice.stage = Stage.Keeping; notice.room = 5; go(4); assert.deepEqual(go(20), ['candleBeats', 'lanternTurns']);
  notice.stage = Stage.Down; go(2); assert.deepEqual(go(10), ['lanternTurns']); notice.on = false; assert.deepEqual(go(5), []);
});
test('everything that happens has its sound', () => {
  begin(0); heard.clear();
  for (const c of Object.values(NoticeNews)) for (const b of c === NoticeNews.Osmer ? Object.values(OsmerDoes) : c === NoticeNews.Step ? [0, 1, 2, 3, 4, 5, 6, 7] : [0]) { events.emit(Ev.Notice, -1, b, c); assert.ok(noticeHeard(m, g, (events.head - 1) % events.type.length)); }
  for (const n of ['rowTaken', 'rowMelts', 'nameOut', 'sitsByWall', 'comesOver', 'heldOut', 'offTheWall', 'allGone', 'stepDown', 'kettleOn', 'songPluck']) assert.ok(heard.has(n), n);
  assert.equal(heard.get('songPluck')!.rate.size, 6, 'eight steps and the ninth: 62 65 67 69 72 64'); notice.on = false;
});
test('each of them can be made, and has an end', () => {
  for (const [name, s] of Object.entries(NOTICE_SOUNDS)) for (let k = 0; k < s.takes; k++) {
    const b = new Bench(22050, s.len, 5 + k); (s.make as (b: Bench, k: number) => void)(b, k); let top = 0, end = 0; b.out.forEach((v, i) => { assert.ok(Number.isFinite(v), name); top = Math.max(top, Math.abs(v)); if (i > b.n - 400) end = Math.max(end, Math.abs(v)); });
    assert.ok(top > 0.01, `${name} is silent`); assert.ok(end < top * 0.12, `${name} is cut off: ${(end / top).toFixed(2)}`);
  }
});

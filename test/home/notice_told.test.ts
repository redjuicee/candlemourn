/** One whole Night of the Notice by the test player, for what is seen, said and heard of it: every event has its words and its sound, and afterwards nothing is missing from the bar. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tell } from '../bot/notice.ts';
import { noticeHeard, noticeRoom } from '../../src/audio/kits/notice.ts';
import type { Mixer } from '../../src/audio/mixer.ts';
import { needs, SOUND_NAMES } from '../../src/audio/sounds.ts';
import { Ev } from '../../src/core/events.ts';
import { Held, HELD_COUNT, isGift, isSkill } from '../../src/game/data/notice.ts';
import { JobId } from '../../src/game/data/jobs.ts';
import type { Game } from '../../src/game/game.ts';
import { has, notice, NoticeNews as News } from '../../src/game/notice/state.ts';
import { GIFTS, PARTS, ROOMS, SIX, WAS_FOR } from '../../src/game/words/notice.ts';

test('every turn of it has its words and its sound', () => {
  const seen = new Map<number, number>(), played = new Set<string>(), night = { area: 0, abbeys: true, cls: 2, job: JobId.Notice };
  const note = (id: number, gain: number, rate: number) => { const n = SOUND_NAMES[id]!; assert.ok(n && needs(id, night), n); assert.ok(Number.isFinite(gain) && rate > 0.3 && rate < 2.6, n); played.add(n); };
  const ctx = { currentTime: 0 }, m = { ctx, strain: (id: number, _t: number, g = 1, r = 1) => note(id, g, r), play: (id: number, g = 1, r = 1) => note(id, g, r), playAt: (id: number, _x: number, _z: number, g = 1, r = 1) => note(id, g, r), duck() {}, heed() {} } as unknown as Mixer;
  const word = (h: number) => (isSkill(h) ? WAS_FOR[notice.cls]![h] : isGift(h) ? GIFTS[h - Held.Gift]!.gone : PARTS[h - Held.Numbers]?.was);
  let g0: Game | null = null, done = 0;
  const look = (g: Game) => {
    const e = g.events; for (; done < e.head; done++) {
      const i = done % e.type.length; if (e.type[i] !== Ev.Notice) continue; const c = e.c[i]!, b = e.b[i]!; seen.set(c, (seen.get(c) ?? 0) + 1); assert.ok(noticeHeard(m, g, i));
      if (c === News.Comes || c === News.Asks || c === News.Forgets) assert.ok(SIX[b] && b !== notice.cls, `somebody else: ${b}`); if (c === News.Gift) assert.ok(GIFTS[b]); if (c === News.Enters) assert.ok(ROOMS[b], `room ${b}`);
      if (c === News.Beat) assert.ok(word(b), `what ${b} was`); if (c === News.Offer) { assert.ok(word(b)); if (e.v[i]! >= 0) assert.ok(word(e.v[i]!)); }
    }
    ctx.currentTime = g.time; noticeRoom(m, g, 1 / 60);
  };
  const r = tell(3, 'average', 2, 10, false, {}, (g) => { g0 = g; done = g.events.head; const emit = g.events.emit.bind(g.events); g.events.emit = ((...a: Parameters<typeof emit>) => { look(g); return emit(...a); }) as typeof emit; });
  assert.ok(r.over, r.why); look(g0!);
  for (const c of [News.Comes, News.Bells, News.Name, News.Asks, News.Forgets, News.Gift, News.Offer, News.Beat, News.Last, News.Dark, News.Step, News.Out]) assert.ok(seen.has(c), `news ${c}`);
  for (const n of ['songPluck', 'songSpade', 'towerBell', 'candleBeats', 'offTheWall', 'stepDown', 'kettleOn']) assert.ok(played.has(n), n);
  assert.ok(notice.lost >= 5, 'a good deal had gone');
  // And then that night is over.
  notice.on = false; for (let h = 0; h < HELD_COUNT; h++) assert.ok(has(h), `${h} is back`);
});

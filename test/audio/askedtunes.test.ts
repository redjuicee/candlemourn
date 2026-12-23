/** Whoever is asked after is heard: a tune of their own each, now and then and only until they have seen her, and another once they are found. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { ASKED } from '../../src/game/data/asked.ts';
import { OUT, placeOf } from '../../src/game/askedafter.ts';
import { tonightsOne as ONE } from '../../src/game/systems/asked.ts';
import { damage } from '../../src/game/damage.ts';
import { Brain, Health, Transform as T } from '../../src/game/components.ts';
import { S } from '../../src/game/enemies/mind.ts';
import { wake } from '../../src/game/enemies/index.ts';
import { AskedTunes, HUM, TUNES } from '../../src/audio/kits/askedtunes.ts';
import { NightSounds } from '../../src/audio/kits/nights.ts';
import type { Mixer } from '../../src/audio/mixer.ts';
import { needs, SOUND_NAMES } from '../../src/audio/sounds.ts';
import { night, savedNight } from '../home/night.ts';

test('a tune each, three to five notes to be found by and as many for when they are, and no two alike', () => {
  assert.equal(TUNES.length, ASKED.length); const all = new Set<string>();
  for (const t of TUNES) {
    for (const [notes, lasts] of [[t.near, t.nearFor], [t.found, t.foundFor]] as const) { assert.ok(notes.length >= 3 && notes.length <= 5); assert.equal(notes.length, lasts.length); assert.ok(notes.every((n) => n >= -12 && n <= 16)); all.add(notes.join()); }
    const s = (l: readonly number[]) => l.reduce((a, b) => a + b, 0) * t.beat; assert.ok(s(t.nearFor) < 3 && s(t.nearFor) + 1 < HUM.every); assert.ok(s(t.foundFor) * 1.3 < 6);
  }
  assert.equal(all.size, 2 * ASKED.length);
});

test('heard from near and not from far, every so often, not once they have seen her, and told apart when found', () => {
  for (const who of [0, 4, 6, 9, 13]) {
    const save = savedNight(8), area = placeOf(who); save.candles = [2, 1, 1, 1, 1]; save.run.area = area; save.register.counts[OUT[0]!] = who + 1;
    const h = night(save, 5, area), { g } = h; h.leave(); g.ps.godMode = true;
    const heard: { at: number; rate: number }[] = [], sounds = new NightSounds(), tunes = new AskedTunes();
    const play = (id: number, rate: number, at: number) => { const n = SOUND_NAMES[id]!; assert.ok(needs(id, { area, abbeys: false, cls: 0 }), `${n} is baked in ${area}`); if (n.startsWith('tune')) heard.push({ at, rate }); return null; };
    const m = { x: 0, z: 0, ctx: { currentTime: 0 }, play: (id: number, _g = 1, r = 1, _p = 0, _c = 0, at = 0) => play(id, r, at), playAt: (id: number, _x: number, _z: number, _g = 1, r = 1, at = 0) => play(id, r, at), duck() {}, heed() {} } as unknown as Mixer;
    const hear = () => { (m.ctx as { currentTime: number }).currentTime = g.time; tunes.frame(m, g); };
    hear(); assert.equal(heard.length, 0, 'far off');
    // Somewhere on the way there, with a wall or two in between: she is heard before she is seen.
    h.go(ONE.x, ONE.z); h.run(0.3); const e = g.world.deref(ONE.e); Brain.state[e] = S.Idle; /* not yet: she walked in on top of them */ assert.ok(e >= 0);
    T.x[h.p] = T.px[h.p] = T.x[e]! + 15; hear(); assert.equal(heard.length, TUNES[who]!.near.length, `who ${who}`); assert.ok(heard.every((n, i) => !i || n.at > heard[i - 1]!.at)); hear(); assert.equal(heard.length, TUNES[who]!.near.length, 'not all the time');
    (m.ctx as { currentTime: number }).currentTime = g.time + HUM.every + 1; tunes.frame(m, g); assert.equal(heard.length, 2 * TUNES[who]!.near.length);
    wake(g, e, 0); h.go(T.x[e]!, T.z[e]! + 2); h.run(0.3); (m.ctx as { currentTime: number }).currentTime += 30; tunes.frame(m, g); assert.equal(heard.length, 2 * TUNES[who]!.near.length, 'she has been seen');
    heard.length = 0; sounds.begin(g); const news = g.events.reader(); (m.ctx as { currentTime: number }).currentTime = 100;
    for (let t = 0; t < 12 && !ONE.over; t += 0.1) { const b = ONE.e ? g.world.deref(ONE.e) : -1; if (b >= 0) { Health.invuln[b] = 0; damage(g, b, h.p, 1e6, 0, 0, 0, 0); } h.run(0.1); while (news.next()) sounds.event(m, g, news.i); }
    assert.ok(ONE.over); assert.equal(heard.length, TUNES[who]!.found.length + 1); assert.ok(heard.every((n) => n.at > 100 + HUM.after - 0.01));
  }
});

/** The weather of a night: three to a place, the place's own face first, the same night the same weather, and nothing else asked of it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { LIGHTNING, WEATHERS } from '../../src/game/data/weather.ts';
import { rowOf, settle, sky, skyAt, tonight, weatherFor, weatherNow } from '../../src/game/weather.ts';
import { AREA_COUNT, AreaId } from '../../src/game/ids.ts';
import { SKIES } from '../../src/engine/weather.ts';

const some = Array.from({ length: AREA_COUNT }, () => 2), fresh = Array.from({ length: AREA_COUNT }, () => 0);

test('every place has two weathers besides its own, each with a word and a look', () => {
  assert.equal(WEATHERS.length, AREA_COUNT); assert.equal(SKIES.length, AREA_COUNT);
  for (let a = 0; a < AREA_COUNT; a++) {
    assert.equal(WEATHERS[a]!.length, 2); assert.equal(SKIES[a]!.length, 2);
    for (const w of WEATHERS[a]!) { assert.match(w.word, /^[A-Z][^\u2014]*\.$/); assert.ok(w.word.length < 24 && w.rain <= 0.42 && w.wind <= 2); }
    // The Field stays golden, whatever goes over it.
    for (const s of SKIES[a]!) assert.equal(s === null, a === AreaId.Field);
  }
});
test('they come by turns, each about as often', () => {
  for (let a = 0; a < AREA_COUNT; a++) { const n = [0, 0, 0]; for (let s = 1; s <= 3000; s++) n[weatherFor(s, a)]!++; for (let i = 1; i < 3; i++) if (!rowOf(a, i)!.on) assert.equal(n[i], 0); else assert.ok(n[i]! > 850 && n[i]! < 1150, `${a}: ${n}`); }
});
test('the first night in a place is as the place is, to its last page; so are jobs and nights that change the air', () => {
  for (let a = 0; a < AREA_COUNT; a++) for (let s = 1; s < 60; s++) {
    settle(s, a, { candles: fresh, done: false, busy: false }); assert.equal(tonight.id, 0);
    const once = fresh.slice(); once[a] = 1; settle(s, a, { candles: once, done: true, busy: false }); assert.equal(tonight.id, 0);
    settle(s, a, { candles: some, done: false, busy: true }); assert.equal(tonight.id, 0); assert.equal(weatherNow(), null);
    settle(s, a, { candles: some, done: false, busy: false }); const was = tonight.id; settle(s, a, { candles: some, done: true, busy: false }); assert.equal(tonight.id, was);
  }
  settle(3, 1, { candles: [], done: false, busy: true }, 2); assert.equal(tonight.id, 2);
});
test('lightning is soft, seldom, and not there at all when less flashing is asked for', () => {
  settle(3, AreaId.Abbey, { candles: some, done: false, busy: false }, 1);
  let last = 0, steepest = 0, risen = -99, up = false, on = 0; const N = 60 * 600;
  for (let i = 0; i < N; i++) {
    const t = i / 60; skyAt(t, false); steepest = Math.max(steepest, sky.flash - last);
    if (sky.flash > last + 1e-6 && !up) { up = true; assert.ok(t - risen >= 0.5, `twice within ${t - risen} s`); risen = t; } else if (sky.flash < last) up = false;
    if (sky.flash > 0.02) on++; last = sky.flash; assert.ok(sky.flash >= 0 && sky.flash <= 1);
  }
  assert.ok(steepest < 0.2, `a step of ${steepest}`); assert.ok(sky.strikes >= 600 / LIGHTNING.to && sky.strikes <= 600 / LIGHTNING.from + 2); assert.ok(on / N < 0.06);
  settle(3, AreaId.Abbey, { candles: some, done: false, busy: false }, 1);
  for (let i = 0; i < N; i++) { skyAt(i / 60, true); assert.equal(sky.flash, 0); }
  assert.ok(sky.strikes > 5, 'the thunder still comes');
  settle(3, 0, { candles: some, done: false, busy: false }, 2); const n = sky.strikes; for (let i = 0; i < 6000; i++) skyAt(i / 60, false); assert.equal(sky.strikes, n);
});

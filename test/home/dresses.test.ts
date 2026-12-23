/** The second coat of each of the six: when there is one, that it is kept, and that only cloth changes colour. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { swapped, SWAPS } from '../../src/engine/dresses.ts';
import { otherCoat, wearsSecond } from '../../src/game/coats.ts';
import { CLASS_COUNT, ClassId } from '../../src/game/ids.ts';
import { readSave, toSave } from '../../src/game/save.ts';
import { newGame } from '../../src/game/state.ts';
import { DRESSES } from '../../src/game/words/dresses.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';

const d = generate(3), nav = createLocalNav(d);
test('ten candles, wherever they were, and there is a second coat; it is kept, for each of the six on their own', () => {
  const g = newGame(d, nav, d.seed, null), v = g.home.saveVersion;
  g.home.candles[0] = 6; g.home.candles[1] = 3;
  assert.equal(otherCoat(g, ClassId.Eater), false); assert.equal(wearsSecond(g, ClassId.Eater), false); assert.equal(g.home.saveVersion, v);
  g.home.candles[2] = 1;
  assert.equal(otherCoat(g, ClassId.Eater), true); assert.ok(g.home.saveVersion > v);
  const back = newGame(d, nav, d.seed, readSave(JSON.stringify(toSave(g)))!);
  for (let c = 0; c < CLASS_COUNT; c++) assert.equal(wearsSecond(back, c), c === ClassId.Eater);
  assert.equal(otherCoat(back, ClassId.Eater), true); assert.equal(wearsSecond(back, ClassId.Eater), false);
});
test('only cloth changes: skin, iron, wood, bone and flame stay what they are, and black stays black', () => {
  assert.equal(SWAPS.length, CLASS_COUNT); assert.equal(DRESSES.length, CLASS_COUNT);
  const out = [0, 0, 0], same = [[0.30, 0.165, 0.105], [0.52, 0.52, 0.54], [0.10, 0.06, 0.038], [0.46, 0.40, 0.31], [0.62, 0.38, 0.12], [0, 0, 0]];
  for (let c = 0; c < CLASS_COUNT; c++) {
    for (const q of same) { swapped(c, q[0]!, q[1]!, q[2]!, out); q.forEach((x, i) => assert.ok(Math.abs(out[i]! - x) < 0.012, `${DRESSES[c]!.name}: ${q} became ${out}`)); }
    // The cloth itself does change, and a fold half as bright is half as bright afterwards.
    for (const s of SWAPS[c]!) for (const k of [0.5, 1, 1.6]) { swapped(c, s[0]! * k, s[1]! * k, s[2]! * k, out); for (let i = 0; i < 3; i++) assert.ok(Math.abs(out[i]! - s[3 + i]! * k) < 1e-6, DRESSES[c]!.name); }
  }
});
test('the words are the house\'s: short, and no long dashes', () => { for (const w of DRESSES) { assert.ok(w.name.length <= 16 && w.line.length <= 72, w.name); assert.doesNotMatch(w.name + w.line, /[—–]/); } });

/** What is worn shows on whoever wears it (engine/worn.ts): every thing worth keeping has a colour, and no part of a face, a hand's tool or a flame takes one. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DYED, DYES, GLASS, GLAZED, PARTS, colourOf, lightOf, lookOf, lovedLook, partOf } from '../../src/engine/worn.ts';
import type { Item } from '../../src/game/game.ts';
import { CLASS_COUNT, Rarity, Slot } from '../../src/game/ids.ts';
import { CHERISHED } from '../../src/game/text.ts';
import { BELONGINGS } from '../../src/game/words/finds.ts';

const SLOTS: Record<string, number> = { hood: Slot.Hood, shroud: Slot.Shroud, lantern: Slot.Lantern, gloves: Slot.Gloves, boots: Slot.Boots };
const thing = (base: string, slot: number, rarity: number) => ({ base, slot, rarity, of: null }) as unknown as Item;
test('every cherished thing and every belonging for the five slots that show has its colour, once, and nothing else has', () => {
  const all = [...CHERISHED, ...BELONGINGS].filter((i) => i.slot in SLOTS), ids = new Set(all.map((i) => i.id));
  for (const i of all) {
    const lamp = i.slot === 'lantern';
    assert.ok((lamp ? GLAZED : DYED).has(i.id), `${i.id} has no colour`); assert.ok(!(lamp ? DYED : GLAZED).has(i.id), `${i.id} is in the other list`);
    const look = lookOf(thing(i.id, SLOTS[i.slot]!, Rarity.Cherished)), loved = lookOf(thing(i.id, SLOTS[i.slot]!, Rarity.Beloved));
    assert.ok(look > 0 && !lovedLook(look) && loved > 0 && lovedLook(loved), i.id);
    assert.equal(colourOf(SLOTS[i.slot]!, look), colourOf(SLOTS[i.slot]!, loved)); assert.ok(loved < 256);
  }
  for (const id of [...DYED.keys(), ...GLAZED.keys()]) assert.ok(ids.has(id), `${id} is not a thing`);
});
test('plain things and empty slots leave her as she was made', () => { assert.equal(lookOf(null), 0); assert.equal(lookOf(thing('rain_hood', Slot.Hood, Rarity.Kept)), 0); assert.deepEqual([...lightOf(0)], [1, 1, 1]); });
test('colours keep to what lantern light can carry, and a lamp changes the light only a little', () => {
  for (const [k, c] of Object.entries(DYES)) assert.ok(Math.max(...c) <= 0.42 && Math.min(...c) > 0, k);
  for (const [k, [, l]] of Object.entries(GLASS)) { const lum = (60 * l[0] * 0.21 + 28 * l[1] * 0.72 + 9 * l[2] * 0.07) / (60 * 0.21 + 28 * 0.72 + 9 * 0.07); assert.ok(lum > 0.84 && lum < 1.16, `${k} is ${lum} as bright`); }
});
test('faces, tools, panes and chests stay what they are', () => {
  const w = new Float32Array(1);
  for (let c = 0; c < CLASS_COUNT; c++) {
    assert.equal(partOf(c, 'head', 0, 1.62, 0.12, 0.30, 0.165, 0.105, 0, w), -1, `the face of ${c}`);
    for (const b of ['weapon', 'spine', 'hips', 'chain', 'skep', 'bell', 'bowl']) assert.equal(partOf(c, b, 0.1, 1.1, 0.1, 0.2, 0.2, 0.2, 0, w), -1, b);
    assert.equal(partOf(c, 'lantern', 0, 0.5, 0, 0.9, 0.5, 0.2, 0.9, w), -1); assert.equal(PARTS[partOf(c, 'lantern', 0, 0.8, 0, 0.2, 0.2, 0.2, 0, w)], Slot.Lantern);
    assert.equal(PARTS[partOf(c, 'handL', 0, 1, 0, 0.3, 0.16, 0.1, 0, w)], Slot.Gloves); assert.equal(PARTS[partOf(c, 'footR', 0, 0.05, 0, 0.1, 0.1, 0.1, 0, w)], Slot.Boots);
  }
});

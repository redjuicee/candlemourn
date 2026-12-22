/** Which hint comes next: what costs something first, and one that has had its say makes room for the others. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLASS_COUNT } from '../../src/game/ids.ts';
import { CLASSES } from '../../src/game/text.ts';
import { DEED_AT, DEEDS } from '../../src/game/data/deeds.ts';
import { KINDNESSES } from '../../src/game/words/nights.ts';
import { DeedLines, deedLine } from '../../src/ui/register/lines.ts';
import { ENOUGH, HINT_IDS, hintText, keysOf, nextHint, type HintId } from '../../src/ui/say.ts';

const none = <T>(v: T) => Object.fromEntries(HINT_IDS.map((id) => [id, v])) as Record<HintId, T>;
const want = (...ids: HintId[]) => ({ ...none(false), ...Object.fromEntries(ids.map((id) => [id, true])) }) as Record<HintId, boolean>;

test('"press I" no longer stands before the door home and the bag that falls', () => {
  const known = none(false), times = none(0), told: HintId[] = [];
  // Picking things up asks for the keepsakes again and again, and nobody ever presses I.
  for (let i = 0; i < 8; i++) { const id = nextHint(want('panel', 'loose', 'doorUse', 'pennies'), known, times); assert.ok(id); times[id]++; told.push(id); }
  assert.deepEqual(told.slice(0, 2), ['loose', 'loose']); assert.ok(told.indexOf('doorUse') < told.indexOf('panel'));
  for (const id of ['loose', 'doorUse', 'panel', 'pennies'] as const) assert.equal(told.filter((t) => t === id).length, 2, id);
});
test('shown twice, it steps back; what is urgent never does', () => {
  const times = none(0); times.panel = ENOUGH; times.chrism = 9;
  assert.equal(nextHint(want('panel', 'coats'), none(false), times), 'coats');
  assert.equal(nextHint(want('panel', 'chrism', 'loose'), none(false), times), 'chrism');
  assert.equal(nextHint(want('panel'), none(false), times), 'panel');
  assert.equal(nextHint(want('panel'), { ...none(false), panel: true }, times), '');
});
test('hints and keys speak of the skills of whoever is out', () => {
  for (let c = 0; c < CLASS_COUNT; c++) {
    for (const id of HINT_IDS) assert.ok(hintText(id, c).length > 5, `${c} ${id}`);
    const said = keysOf(c).map((k) => k[1]).join('|'); for (const s of CLASSES[c]!.skills) assert.ok(said.includes(s.name), s.name);
  }
  assert.match(hintText('reap', 1), /Toll/); assert.match(hintText('lance', 2), /Spadeful/); assert.match(hintText('reap', 0), /Reap/);
});
test('deeds that come together are one line: how many, the first of them, and what they were worth', () => {
  const at = (...ids: string[]) => ids.map((id) => DEEDS[DEED_AT.get(id)!]!);
  assert.deepEqual(deedLine(at('tallowed')), ['Sit Down, All of You', 'It is in the register. 40 pennies.']);
  assert.deepEqual(deedLine(at('abbey')), ['It Keeps Coming Back', 'It is in the register. A point for your trade.']);
  const [head, under] = deedLine(at('tallowed', 'lamps', 'abbey', 'hounds', 'bought')); assert.equal(head, '5 lines in the register');
  assert.equal(under, 'Sit Down, All of You. Somebody Is In, and 3 more. 165 pennies. A point for your trade. Somebody has started leaving out A Good Dog.'.replace('A Good Dog', KINDNESSES.dog.name));
  assert.match(deedLine(at('tallowed', 'lamps', 'bought'))[1], /^Sit Down, All of You\. Somebody Is In\. Bess Had Your Size\. 165 pennies\.$/);
  assert.ok(!/[\u2013\u2014#~]/.test(DEEDS.map((_, i) => deedLine(DEEDS.slice(i, i + 4)).join()).join()));
});
test('they wait for the end of the fight, and for each other', () => {
  const lines = new DeedLines(), said: string[] = [], n = { say: (h: string) => { said.push(h); } }, run = (s: number, fight: boolean) => { for (let i = 0; i < s * 60; i++) lines.frame(1 / 60, fight, n); };
  lines.put(0); run(3, true); lines.put(5); run(5, true); assert.deepEqual(said, []); run(0.5, false); lines.put(9); run(2, false); assert.deepEqual(said, []); run(1, false); assert.deepEqual(said, ['3 lines in the register']);
  run(9, false); lines.put(3); run(3, false); assert.equal(said.length, 2); lines.put(4); run(60, true); assert.equal(said.length, 3, 'not for ever');
});

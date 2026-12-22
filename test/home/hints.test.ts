/** Which hint comes next: what costs something first, and one that has had its say makes room for the others. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLASS_COUNT } from '../../src/game/ids.ts';
import { CLASSES } from '../../src/game/text.ts';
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

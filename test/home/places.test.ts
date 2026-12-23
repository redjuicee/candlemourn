/** Whatever there is one of for each place, there is one of for every place that is open: words, marks, keepers, files. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { BUILT } from '../../src/game/areas.ts';
import { filesFor, filesWith, kitFiles, ownTextures } from '../../src/engine/files.ts';
import { AREA_COUNT, AREA_KEYS, AREA_PLACES, CLASS_COUNT } from '../../src/game/ids.ts';
import { savedNight, night } from './night.ts';
import { INSCRIPTIONS, KEEPERS, PLACES } from '../../src/game/text.ts';
import { AGAIN_SAYS } from '../../src/game/words/again.ts';
import { HAPPENINGS, THERE } from '../../src/game/words/happenings.ts';
import { NIGHTS_UI } from '../../src/game/words/nights.ts';
import { AREA_MARK } from '../../src/ui/nights/marks.ts';

test('one for every place that is open', () => {
  assert.equal(BUILT.length, AREA_COUNT); assert.equal(AREA_KEYS.length, AREA_COUNT);
  for (const [name, list] of Object.entries({ AREA_MARK, KEEPERS, AGAIN_SAYS, AREA_PLACES, areas: NIGHTS_UI.areas, wayOpen: NIGHTS_UI.wayOpen, boot: THERE.boot })) assert.equal(list.length, AREA_COUNT, name);
  for (const [id, t] of Object.entries(HAPPENINGS)) for (const said of Object.values(t)) if (Array.isArray(said)) assert.equal(said.length, AREA_COUNT, id);
  for (const list of AREA_PLACES) for (const p of list) { assert.ok(PLACES[p]?.title, p); assert.ok(INSCRIPTIONS[p], p); }
});

test('the files of every place and of everybody are there', () => {
  const there = (f: string) => assert.ok(fs.existsSync(new URL(`../../public/assets/${f}`, import.meta.url)), f);
  for (let a = 0; a < AREA_COUNT; a++) { assert.ok(kitFiles(a).length); assert.ok(a === 0 || ownTextures(a)); filesFor(a, true).forEach(there); } for (let c = 0; c < CLASS_COUNT; c++) filesWith(c).forEach(there);
  // Whoever is not going up the lane fetches nothing of it.
  for (let a = 0; a < 4; a++) assert.ok(!filesFor(a).some((f) => /snow|neighbour|lamplighter|coalman|goose|perrin/.test(f)));
});

test('every place, and the Round by all six: the three lamps are lit, and the night can be kept', () => {
  for (let a = 0; a < AREA_COUNT; a++) for (let c = 0; c < CLASS_COUNT; c += a === 4 ? 1 : 5) {
    const s = savedNight(6 + c, null, c); s.candles = [2, 1, 1, 1, a === 4 ? 1 : 0]; s.run.area = a; const n = night(s, 3, a), { g } = n; n.leave(); n.run(2); for (let l = 0; l < 3; l++) { n.light(l); n.run(1); }
    assert.equal(g.level.lampsLit, 3, `${a} ${c}`); assert.equal(g.dungeon.area ?? 0, a); assert.ok(Number.isFinite(g.ps.pennies)); assert.ok(n.kept());
  }
});

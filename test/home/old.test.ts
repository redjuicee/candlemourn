/** Saves as earlier versions of the game wrote them, on a seventh night with somebody else three nights in: opened now, nothing is lost and the first minute makes sense. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { areaOpen, BUILT } from '../../src/game/areas.ts';
import { DEEDS } from '../../src/game/data/deeds.ts';
import { AreaId } from '../../src/game/ids.ts';
import { nextNight, opened, readSave, SAVE_VERSION, type Save, type SavedItem } from '../../src/game/save.ts';
import { points } from '../../src/game/trade.ts';
import { deedLine } from '../../src/ui/register/lines.ts';
import { night } from './night.ts';

const things = (s: Save) => [...s.worn, ...s.bag, ...s.stash].filter((it): it is SavedItem => it !== null).map((it) => [it.b, it.l, it.s]);
for (const v of [2, 3, 4, 5, 6, 7, 8, 9]) test(`a save of version ${v}`, () => {
  const text = fs.readFileSync(new URL(`./old/v${v}.json`, import.meta.url), 'utf8'), was = JSON.parse(text) as Save, s = readSave(text)!;
  assert.equal(was.v, v); assert.equal(s.v, SAVE_VERSION);
  assert.deepEqual(things(s), things(was)); assert.deepEqual([s.pennies, s.night, s.nightsDone, s.seed, s.told], [was.pennies, was.night, was.nightsDone, was.seed, was.told]);
  assert.ok(s.others[1]); assert.equal(s.others[1]!.night, 3); assert.equal(s.others[1]!.bag.length, was.others[1]!.bag.length);
  assert.ok(areaOpen(s.candles, AreaId.Weir), 'the way to the Weir is open to whoever has finished the abbey');
  // The first minute: what was done before there was a register is written into it, once, and it all goes into one line.
  const n = night(opened(s), s.seed || 5), { g } = n; n.run(8);
  const done = g.home.register.deeds.slice(); assert.ok(done.length > 0); const [head, line] = deedLine(done.map((id) => DEEDS.find((d) => d.id === id)!)); assert.ok(head.length < 60 && line.length < 200, `${head}: ${line}`);
  assert.ok(points(g).free > 0, 'a year gives a point'); n.run(20); assert.deepEqual(g.home.register.deeds, done, 'and then it is quiet');
  // Opened again it is not told twice, and the board speaks of a place nobody has been to.
  const m = night(n.kept(), s.seed || 5); m.run(8); assert.deepEqual(m.g.home.register.deeds, done);
  const fresh = v < 4 ? AreaId.Weir : v < 6 ? AreaId.Field : AreaId.School; if (v < 6 || BUILT.includes(fresh)) { assert.ok(m.g.home.board.some((b) => b.area === fresh)); assert.ok(nextNight(n.kept(), m.g.home.board.find((b) => b.area === fresh)!).run.area === fresh); }
});

test('opened on its last page, all of it is in the register before the page has been read', () => {
  for (const v of [2, 3, 4, 5, 6, 7, 8, 9]) {
    const s = readSave(fs.readFileSync(new URL(`./old/v${v}.json`, import.meta.url), 'utf8'))!; s.nightsDone = s.night;
    const n = night(opened(s), s.seed || 5), { g } = n; assert.equal(g.level.state, 'ended'); n.run(0.2); const at = g.home.register.deeds.length; assert.ok(at > 7, String(at)); n.run(8); assert.equal(g.home.register.deeds.length, at);
  }
});

/** What Tobit has heard (game/rumours.ts): from the fifth night, one thing she has not got, at a place she can go to, and there it may turn up once. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { RUMOUR, TURNS } from '../../src/game/data/finds.ts';
import { Loot } from '../../src/game/components.ts';
import type { Game } from '../../src/game/game.ts';
import { AREA_COUNT, Rarity } from '../../src/game/ids.ts';
import { classOf } from '../../src/game/keepsakes.ts';
import { hearSay, heardOf } from '../../src/game/rumours.ts';
import { readSave, toSave } from '../../src/game/save.ts';
import { dropLoot, owns } from '../../src/game/systems/loot.ts';
import { findItem } from '../../src/game/text.ts';
import { RUMOUR_UI } from '../../src/game/words/finds.ts';
import { home } from './util.ts';

const on = (night: number, seed = 4) => { const h = home(seed), { g } = h; g.home.night = night; h.step(60); return h; };
/** So many things fall, one after the other. How many of them were the one. */
function fall(g: Game, n: number) { let hits = 0; const news = g.events.reader(); for (let i = 0; i < n; i++) { const e = dropLoot(g, 20, 20, 8, Rarity.Plain); assert.ok(e >= 0); while (news.next()) if (g.events.type[news.i] === Ev.HeardRight) hits++; const at = Loot.item[e]!, it = g.ps.floorItems[at]!; g.ps.floorItems[at] = null; g.world.kill(e); if (hits && it.base === heardOf(g)?.thing.id) found = it.name; } return hits; }
let found = '';

test('nothing before the fifth night; then one thing she can use and has not got, the same all night', () => {
  assert.equal(heardOf(on(4).g), null);
  const turns = new Set<string>(), all = new Set<string>();
  for (let night = RUMOUR.from; night < 60; night++) {
    const { g, step } = on(night), h = heardOf(g)!; assert.ok(h, `${night}`); assert.ok(classOf(h.thing) < 0 || classOf(h.thing) === g.ps.cls); assert.ok(!owns(g, h.thing.id) && !h.had); assert.equal(h.area, 0, 'only the abbey is open'); assert.notEqual(h.thing.of, 'tallis');
    step(90); hearSay(g); assert.equal(heardOf(g)!.thing.id, h.thing.id); all.add(h.thing.id); if ('effect' in h.thing && (TURNS as readonly string[]).includes(String(h.thing.effect))) turns.add(h.thing.id);
  }
  assert.equal(turns.size, 2); assert.ok(all.size > 12, `${all.size}`); assert.equal(RUMOUR_UI.where.length, AREA_COUNT);
});
test('there, once, and nowhere else; and a save knows it', () => {
  let nights = 0, had = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const { g } = on(5 + (seed % 7), seed), h = heardOf(g)!; g.run.area = 1; assert.equal(fall(g, 20), 0, 'not at the Weir'); g.run.area = h.area; g.home.tonight.found = 0; found = '';
    const n = fall(g, 14); assert.ok(n <= 1); nights++; had += n; if (n) { assert.equal(found, findItem(h.thing.id)!.name); assert.ok(heardOf(g)!.had); assert.equal(fall(g, 30), 0, 'once a night'); }
    const back = home(seed, readSave(JSON.stringify(toSave(g)))!).g; assert.deepEqual([heardOf(back)?.thing.id, heardOf(back)?.had], [h.thing.id, n > 0]);
  }
  assert.ok(had / nights > 0.5 && had / nights < 0.98, `${had} of ${nights}`);
});

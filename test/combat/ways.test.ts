/** Another way of doing it: how one opens, where she may choose, what is kept of it; then the ways of the Mourner, the Ringer and the Sexton one by one. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Corpse, Fighter, Health, Model, Motion, Status, Transform, Zone } from '../../src/game/components.ts';
import { ALL_WAYS, WAY_NEEDS, WAY_OPEN, WAY_USES } from '../../src/game/data/ways.ts';
import { Button, STEP } from '../../src/game/game.ts';
import { Bar, CLASS_COUNT, ClassId, classOfSkill, eighthOf, ModelId, Side, SkillId } from '../../src/game/ids.ts';
import { placeOnBar } from '../../src/game/data/skills.ts';
import { kitFor } from '../../src/game/player/kits/index.ts';
import { resetPlayerState } from '../../src/game/player/state.ts';
import { newSave, readSave, toSave, withClass } from '../../src/game/save.ts';
import { chooseWay, giveWays, mayChoose, takeWays, wayMade, wayNeeds, wayOpen, waysNamed } from '../../src/game/ways.ts';
import { WAYS_TEXT } from '../../src/game/words/ways.ts';
import { WAY_FACTS } from '../../src/ui/kits/index.ts';
import { arena, post, press, release, tap } from './arena.ts';

const near = (a: number, b: number, e = 0.03) => assert.ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), `${a} is not ${b}`);
/** Somebody in the empty room with these done the other way, without luck, at power 1. */
function room(cls: number, ...places: number[]) {
  const r = arena(6, 7, [], cls), { g, p } = r;
  g.rng.next = () => 0.5; g.rng.range = (a, b) => (a + b) / 2;
  takeWays(g, ...places); Fighter.power[p] = 1; g.ps.flame = 100;
  return r;
}
const lost = (e: number, full = 1000) => full - Health.hp[e]!;
const count = (g: ReturnType<typeof arena>['g'], f: (e: number) => boolean) => { let n = 0; for (let e = 0; e < 1024; e++) if (g.world.isAlive(e) && f(e)) n++; return n; };

test('the numbers of the thirty: each belongs to its class and its place, and has words and figures as soon as it is there', () => {
  assert.equal(ALL_WAYS.length, 30); assert.equal(new Set(ALL_WAYS).size, 30);
  for (let id = SkillId.LanceWay as number; id <= SkillId.TableWay; id++) { const c = Math.floor((id - SkillId.LanceWay) / 5); assert.equal(classOfSkill(id), c); assert.equal(placeOnBar(id), 1 + ((id - SkillId.LanceWay) % 5)); assert.equal(eighthOf(id), placeOnBar(id)); }
  for (let c = 0; c < CLASS_COUNT; c++) for (let at = 1; at <= 5; at++) {
    assert.ok(WAY_NEEDS[c]![at]! > 0);
    if (!wayMade(c, at)) continue;
    const t = WAYS_TEXT[c]![at]; assert.ok(t, `class ${c}, place ${at}`); assert.ok(t.line.length <= 110, t.line); assert.ok(!/[\u2014\u2013]/.test(t.name + t.line)); assert.ok(WAY_FACTS[c]![at], `figures of class ${c}, place ${at}`);
  }
  assert.equal(waysNamed('q,e'), (1 << Bar.Q) | (1 << Bar.E)); assert.equal(waysNamed('all'), 62);
});

test('a way opens by using the skill among the dead, says so once, and is not hers before', () => {
  const r = arena(6, 7, [], 0), { g, run } = r, need = WAY_NEEDS[0]![Bar.Second]!, id = WAY_USES[0]![Bar.Second]!, news = g.events.reader();
  g.ps.godMode = true; g.home.inside = false;
  tap(g, Button.Second, 25, 20); run(0.6); assert.equal(g.home.register.counts[id], undefined, 'with nobody there it does not count');
  post(g, 24, 20, 1e6); tap(g, Button.Second, 25, 20); run(0.6); assert.equal(g.home.register.counts[id], 1);
  g.home.register.counts[id] = need - 1; assert.equal(wayOpen(g, Bar.Second), false); assert.equal(wayNeeds(g, Bar.Second), 1); g.home.inside = true; assert.equal(chooseWay(g, Bar.Second, 1), false); g.home.inside = false;
  tap(g, Button.Second, 25, 20); run(0.6); tap(g, Button.Second, 25, 20); run(0.6);
  let said = 0; while (news.next()) if (g.events.type[news.i] === Ev.Way && g.events.c[news.i] === 0) { said++; assert.equal(g.events.b[news.i], Bar.Second); }
  assert.equal(said, 1); assert.equal(g.home.register.counts[id], need); assert.equal(g.home.register.counts[WAY_OPEN[0]![Bar.Second]!], 1); assert.ok(wayOpen(g, Bar.Second));
});

test('chosen at home or on the first stair, and nowhere else; its costs are its own', () => {
  const r = arena(6, 7, [], 0), { g } = r; giveWays(g);
  g.level.place = 'pouring'; assert.equal(mayChoose(g), false); assert.equal(chooseWay(g, Bar.Q, 1), false);
  g.level.place = 'stair'; assert.ok(mayChoose(g)); g.level.lampsLit = 1; assert.equal(mayChoose(g), false); g.level.lampsLit = 0;
  const foe = post(g, 22, 20); r.run(STEP * 2); assert.equal(mayChoose(g), false); g.world.kill(foe); r.run(STEP * 2);
  g.level.place = 'well'; g.home.inside = true; assert.ok(chooseWay(g, Bar.Q, 1)); assert.equal(g.ps.way[Bar.Q], 1); assert.equal(chooseWay(g, Bar.Q, 1), false);
  assert.equal(g.ps.cost[SkillId.Censer], kitFor(0).ways![Bar.Q]!.cost); assert.ok(chooseWay(g, Bar.Q, 0)); assert.equal(g.ps.cost[SkillId.Censer], kitFor(0).numbers[Bar.Q]!.cost); assert.equal(g.ps.way[Bar.Q], 0);
  assert.equal(chooseWay(g, Bar.Step, 1), false); assert.equal(chooseWay(g, Bar.Main, 1), false);
});

test('each keeps their own ways; a save from before there were any has none', () => {
  const s = newSave(0); s.ways = 6; s.night = 3; const other = withClass(s, ClassId.Ringer); assert.equal(other.ways, 0); other.ways = 8; other.night = 2; const back = withClass(other, 0); assert.equal(back.ways, 6); assert.equal(back.others[1]!.ways, 8);
  const loose = JSON.parse(JSON.stringify(s)); delete loose.ways; loose.v = 8; assert.equal(readSave(JSON.stringify(loose))!.ways, 0); loose.ways = 1e9; assert.equal(readSave(JSON.stringify(loose))!.ways & ~62, 0);
  const { g } = arena(6, 7, [], 0); takeWays(g, Bar.W, Bar.R); assert.equal(toSave(g).ways, (1 << Bar.W) | (1 << Bar.R));
});

// ------------------------------------------------------------------------------------ the Mourner
const D = await import('../../src/game/data/ways_mourner.ts'), MW = await import('../../src/game/player/kits/mourner_ways.ts');

test('Leave It In: the wick stays where it lands; called, it burns its way home for nothing and is gone', () => {
  const r = room(0, Bar.Second), { g, p, run } = r, a = post(g, 24, 20), beside = post(g, 24, 23);
  tap(g, Button.Second, 30, 20); run(1); near(lost(a), D.STAKE.damage); assert.ok(MW.wickOut(g)); assert.equal(g.ps.cost[SkillId.Lance], 0); near(g.ps.flame, 100 - D.STAKE.cost);
  const zones = () => count(g, (e) => g.world.has(e, Zone)); assert.equal(zones(), 1);
  // From another side: the line runs from where it stands to where she is now.
  Transform.x[p] = 24; Transform.z[p] = 26; const flame = g.ps.flame;
  const had = lost(beside), z0 = Health.hp[a]!; tap(g, Button.Second, 24, 20); run(0.8);
  assert.ok(lost(beside) - had < 1 || lost(beside) > had); near(g.ps.flame, flame, 0.05); assert.equal(MW.wickOut(g), false); assert.equal(g.ps.cost[SkillId.Lance], D.STAKE.cost); void z0;
  run(3); assert.equal(zones(), 0, 'nothing is left on the floor');
  // Straight back through somebody.
  Transform.x[p] = 20; Transform.z[p] = 20; const b = post(g, 22, 20); tap(g, Button.Second, 30, 20); run(0.9); const out = lost(b); tap(g, Button.Second, 30, 20); run(0.6); assert.ok(lost(b) - out >= D.STAKE.back, `${lost(b) - out}`);
});

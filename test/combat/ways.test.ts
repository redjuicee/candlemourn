/** Another way of doing it: how one opens, where she may choose, what is kept of it; then the ways of the Mourner, the Ringer and the Sexton one by one. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Fighter, Health, Model, Status, Transform, Zone } from '../../src/game/components.ts';
import { ALL_WAYS, WAY_NEEDS, WAY_OPEN, WAY_USES } from '../../src/game/data/ways.ts';
import { Button, STEP } from '../../src/game/game.ts';
import { Bar, CLASS_COUNT, ClassId, classOfSkill, eighthOf, ModelId, SkillId } from '../../src/game/ids.ts';
import { placeOnBar } from '../../src/game/data/skills.ts';
import { kitFor } from '../../src/game/player/kits/index.ts';
import { resetPlayerState } from '../../src/game/player/state.ts';
import { newSave, readSave, toSave, withClass } from '../../src/game/save.ts';
import { chooseWay, giveWays, mayChoose, takeWays, wayMade, wayNeeds, wayOpen, waysNamed } from '../../src/game/ways.ts';
import { WAYS_TEXT } from '../../src/game/words/ways.ts';
import { WAY_FACTS } from '../../src/ui/kits/index.ts';
import { arena, post, tap } from './arena.ts';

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
  const r = room(0, Bar.Second), { g, p, run } = r, zones = () => count(g, (e) => g.world.has(e, Zone));
  const a = post(g, 24, 20), aside = post(g, 25.2, 22.8);
  tap(g, Button.Second, 30, 20); run(1); near(lost(a), D.STAKE.damage); assert.ok(MW.wickOut(g)); assert.equal(g.ps.cost[SkillId.Lance], 0); near(g.ps.flame, 100 - D.STAKE.cost, 0.05); assert.equal(zones(), 1);
  // Straight back through the same one.
  const out = lost(a), flame = g.ps.flame; tap(g, Button.Second, 30, 20); run(0.8); near(lost(a) - out, D.STAKE.back, 0.6); assert.ok(lost(a) - out >= D.STAKE.back);
  near(g.ps.flame, flame, 0.05); assert.equal(MW.wickOut(g), false); assert.equal(g.ps.cost[SkillId.Lance], D.STAKE.cost); assert.equal(lost(aside), 0);
  // From another side: the line runs from where it stands to where she is by then.
  tap(g, Button.Second, 30, 20); run(1); Transform.x[p] = Transform.px[p] = 21; Transform.z[p] = Transform.pz[p] = 26; tap(g, Button.Second, 21, 20); run(0.8); assert.ok(lost(aside) >= D.STAKE.back, `${lost(aside)}`);
  run(4); assert.equal(zones(), 0, 'nothing is left on the floor');
  // Nobody calls it: it burns down by itself.
  tap(g, Button.Second, 30, 26); run(D.STAKE.stands + 1.5); assert.equal(MW.wickOut(g), false); assert.equal(zones(), 0); run(STEP * 2); assert.equal(g.ps.cost[SkillId.Lance], D.STAKE.cost);
});

test('A Turn Round the House: goes round by itself while she does something else; who stands inside the chain is passed over', () => {
  const r = room(0, Bar.Q), { g, run } = r, at = post(g, 20, 22.7), close = post(g, 20.9, 20, 1000), far = post(g, 24.5, 20);
  tap(g, Button.Q, 25, 20); run(0.5); assert.ok(MW.goingRound(g) > 5); near(g.ps.flame, 100 - D.ROUND.cost, 0.06);
  tap(g, Button.Second, 25, 20); run(0.6); assert.ok(lost(far) > 0, 'she has her hands free'); const f = lost(far);
  run(D.ROUND.life); assert.equal(MW.goingRound(g), 0); near(lost(far), f, 9);
  const rounds = lost(at) / D.ROUND.damage; assert.ok(rounds >= 5 && rounds <= 7.5, `${rounds}`); assert.ok(lost(close) < 25, 'only the lance'); const end = lost(at); run(3); assert.equal(lost(at), end);
});

test('Lights Out: he loses his flame, stands, and hits his own; then he has it back', () => {
  const r = room(0, Bar.W), { g, p, run } = r, a = post(g, 22, 20), b = post(g, 23.2, 20), c = post(g, 27, 20), hp = Health.hp[p]!;
  tap(g, Button.W, 22, 20, a); run(0.6); near(lost(a), D.BLIND.damage); assert.ok(MW.isBlind(g, a)); assert.equal(Model.flame[a], 0); assert.ok(Status.stunUntil[a]! > g.time);
  run(D.BLIND.time); assert.ok(lost(b) >= D.BLIND.blow * 4, `${lost(b)}`); assert.equal(lost(c), 0); near(lost(a), D.BLIND.damage); assert.equal(Health.hp[p], hp);
  run(0.6); assert.equal(MW.isBlind(g, a), false); assert.ok(Model.flame[a]! > 0.9); const end = lost(b); run(2); assert.equal(lost(b), end);
  // Whoever keeps a candle keeps it lit.
  const o = post(g, 18, 20, 5000, ModelId.Osmer, 0.8); run(D.BLIND.cooldown); g.ps.flame = 100; tap(g, Button.W, 18, 20, o); run(1); assert.equal(MW.isBlind(g, o), false); assert.ok(lost(o, 5000) >= D.BLIND.boss * 0.5);
  // Going out, or a door, gives it back at once.
  g.world.kill(o); g.ps.cooldown.fill(0); g.ps.flame = 100; tap(g, Button.W, 22, 20, a); run(0.8); assert.equal(Model.flame[a], 0); resetPlayerState(g); assert.ok(Model.flame[a]! > 0.9); assert.equal(MW.isBlind(g, a), false);
});

test('Keep My Place: a candle, and as many changes of place as it lasts; only then does the skill rest', () => {
  const r = room(0, Bar.E), { g, p, run } = r, beside = post(g, 20.6, 21.3), id = SkillId.Vigil;
  tap(g, Button.E, 25, 20); run(1); const kept = MW.placeKept(g); assert.ok(kept >= 0); assert.equal(g.ps.cost[id], 0); near(g.ps.flame, 100 - D.PLACE.cost, 0.06); const cx = Transform.x[kept]!, cz = Transform.z[kept]!;
  Transform.x[p] = Transform.px[p] = 28; Transform.z[p] = Transform.pz[p] = 24; run(0.1); const had = lost(beside), flame = g.ps.flame;
  tap(g, Button.E, 30, 24); run(0.2); near(Transform.x[p]!, cx, 0.02); near(Transform.z[p]!, cz, 0.02); near(Transform.x[kept]!, 28, 0.02); near(Transform.z[kept]!, 24, 0.02); run(0.3); assert.ok(lost(beside) - had >= D.PLACE.damage); near(g.ps.flame, flame, 0.05);
  run(D.PLACE.rest); tap(g, Button.E, 30, 24); run(0.5); near(Transform.x[p]!, 28, 0.02); near(Transform.x[kept]!, cx, 0.02);
  for (let i = 0; i < 600 && MW.placeKept(g) >= 0; i++) run(STEP); run(STEP * 2); assert.equal(MW.placeKept(g), -1); assert.ok(g.ps.cooldown[id]! > 0.2 && g.ps.cooldown[id]! < D.PLACE.cooldown); assert.equal(g.ps.cost[id], D.PLACE.cost);
});

test('Small Mornings: one under each, nobody pays for more than two of the others, and all the Flame is gone', () => {
  const r = room(0, Bar.R), { g, run } = r, one = post(g, 28, 20), pair = [post(g, 20, 26), post(g, 20.9, 26), post(g, 20, 26.9), post(g, 20.9, 26.9)];
  tap(g, Button.R, 25, 20); run(2.2); const own = 100 * D.MORNINGS.damagePerFlame; near(lost(one), own); assert.ok(g.ps.flame < 12);
  for (const e of pair) { assert.ok(lost(e) >= own * 0.98 && lost(e) <= 100 * (D.MORNINGS.damagePerFlame + 2 * D.MORNINGS.beside) * 1.03, `${lost(e)}`); }
  const end = lost(one); run(3); assert.equal(lost(one), end);
  // Alone with one of them, the rest of it breaks there too.
  for (const e of [one, ...pair]) g.world.kill(e); const big = post(g, 23, 20, 5000, ModelId.Osmer, 0.8); g.ps.cooldown.fill(0); g.ps.flame = 100; run(0.1); tap(g, Button.R, 23, 20); run(2); assert.ok(lost(big, 5000) > own * 0.98 * 0.5);
});

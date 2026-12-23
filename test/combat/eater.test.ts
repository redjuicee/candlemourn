/** The Sin-Eater: what they carry and what it does, each skill, their finds, kindnesses and knacks, and nothing left behind. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Corpse, Fighter, Health, Model, Motion, Status, Transform } from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { COMMONS, CRUST, HEAD, LEAVE, LOAF, SECOND, SINS, TABLE } from '../../src/game/data/eater.ts';
import { FIND, Find, type FindId } from '../../src/game/data/finds.ts';
import { Kind, KINDNESS, type KindnessId } from '../../src/game/data/nights.ts';
import { Knack } from '../../src/game/data/trade.ts';
import { Button, STEP, type Game } from '../../src/game/game.ts';
import { ClassId, classOfSkill, eighthOf, ModelId, Side, SkillId } from '../../src/game/ids.ts';
import { carriesFor, owesFor } from '../../src/game/player/kits/eater.ts';
import { sins } from '../../src/game/player/sins.ts';
import { refreshStats, resetPlayerState } from '../../src/game/player/state.ts';
import { arena, dummies, post, spawnTallowed, tap } from './arena.ts';

const start = (level = 5, enemies = [] as Parameters<typeof arena>[2]) => { const a = arena(level, 7, enemies, ClassId.Eater); a.g.rng.next = () => 0.5; a.g.rng.range = (x, y) => (x + y) / 2; a.run(0.2); return a; };
const lost = (e: number) => Health.max[e]! - Health.hp[e]!;
const near = (a: number, b: number, by = 0.02) => assert.ok(Math.abs(a - b) <= Math.max(0.01, Math.abs(b) * by), `${a} is not ${b}`);
const at = (g: Game) => [Transform.x[g.player]!, Transform.z[g.player]!] as const;
const all = (g: Game, model: number) => { const q = g.world.query(Model), o: number[] = []; for (let i = 0; i < q.count; i++) if (Model.id[q.ids[i]!] === model) o.push(q.ids[i]!); return o; };
/** So many sins in the bowl, the way they get there. */
function fill(g: Game, run: (s: number) => void, n: number) {
  const [x, z] = at(g), e = post(g, x + 1.4, z, 1e6);
  while (sins.count < n) { g.ps.cooldown.fill(0); g.ps.flame = 100; tap(g, Button.Q, x + 2, z); run(SECOND.total + 0.05); }
  g.world.kill(e); g.ps.cooldown.fill(0); g.ps.flame = 100;
}
const give = (g: Game, k: KindnessId) => { g.run.gifts[Kind[k]] = 1; g.run.order.push(Kind[k]); refreshStats(g); };
const wear = (g: Game, f: FindId) => { g.ps.finds[Find[f]] = 1; g.ps.found = 1; };

test('eight numbers of their own, in the order of the bar', () => {
  for (let k = 0; k < 8; k++) { assert.equal(classOfSkill(SkillId.Commons + k), ClassId.Eater); assert.equal(eighthOf(SkillId.Commons + k), k); }
  assert.equal(classOfSkill(SkillId.AllbrightLines), -1); assert.equal(classOfSkill(SkillId.HarveySwathe), -1); assert.equal(eighthOf(SkillId.ExcuseMe), 6);
});

test('Say Grace: two taps and a heavy one, which eats one from everybody it hits; it feeds the Flame', () => {
  const { g, run } = start(), [x, z] = at(g), a = post(g, x + 1.6, z, 1e6), b = post(g, x + 1.5, z + 0.9, 1e6); g.ps.flame = 10;
  for (let s = 0; s < 3; s++) { tap(g, Button.Move | Button.Stand, x + 2, z); run(COMMONS.total[s]! + 0.02); assert.equal(sins.count, s === 2 ? 2 : 0); }
  assert.ok(lost(a) > COMMONS.damage[0]! * 3); assert.ok(lost(b) > 0 && lost(b) < lost(a) + 0.01); assert.ok(g.ps.flame > 10 + COMMONS.flame * 3);
});

test('each sin hits harder both ways, twelve at most, nine are heavy, and at rest they go one by one', () => {
  const { g, p, run } = start(), [x, z] = at(g); fill(g, run, 4); const n = sins.count; assert.equal(n, 4);
  const e = post(g, x + 1.6, z, 1e6), by = post(g, x, z + 9, 1e6); damage(g, e, p, 100, 0, 0, 0, 0); near(lost(e), 100 * (1 + SINS.harder * n));
  damage(g, p, by, 20, 0, 0, 0, 0); near(lost(p), 20 * (1 + SINS.worse * n) * (1 - Health.armor[p]!));
  assert.equal(sins.walk, 1); Health.hp[p] = Health.max[p]!; g.world.kill(e); fill(g, run, SINS.most); for (let i = 0; i < 3; i++) fill(g, run, SINS.most); assert.equal(sins.count, SINS.most); assert.equal(sins.walk, SINS.slow);
  run(SINS.rest + SINS.every - 1); assert.equal(sins.count, SINS.most); run(2); assert.equal(sins.count, SINS.most - 1); run(SINS.every * SINS.most); assert.equal(sins.count, 0); near(sins.deals, 1); near(sins.takes, 1);
});

test('Crust: breaks on the first and goes to three; whoever owes and is finished pays two and mends', () => {
  const { g, p, run } = start(), [x, z] = at(g), first = post(g, x + 5, z, 1e6), round = [post(g, x + 7, z + 1, 1e6), post(g, x + 5, z + 3, 1e6), post(g, x + 5, z - 3, 1e6)], far = post(g, x + 5, z + 3.9, 1e6); g.ps.flame = 100;
  tap(g, Button.Second, x + 5, z); run(1);
  near(g.ps.flame, 100 - CRUST.cost, 0.05); assert.ok(lost(first) > CRUST.damage); for (const e of round) assert.ok(lost(e) > 0 && lost(e) < lost(first)); assert.equal(lost(far), 0);
  for (const e of [first, ...round]) assert.ok(owesFor(g, e) > CRUST.owes - 1.1); Health.hp[p] = 50; assert.equal(sins.count, 0);
  damage(g, round[0]!, p, 1e8, 0, 0, 0, 0); run(STEP * 2); assert.equal(sins.count, CRUST.eats); assert.ok(Health.hp[p]! > 50 + Health.max[p]! * CRUST.mends * 0.9);
  run(CRUST.owes); assert.equal(owesFor(g, first), 0); const n = sins.count; damage(g, first, p, 1e8, 0, 0, 0, 0); run(STEP * 2); assert.equal(sins.count, n, 'too late');
});

test('Second Helping: they come to the bowl, stumble, and leave one each; the big ones hardly move', () => {
  const { g, run } = start(), [x, z] = at(g), them = [0, 1, 2, 3].map((k) => { const e = post(g, x + Math.cos(k * 1.57) * 5, z + Math.sin(k * 1.57) * 5, 1e6); Motion.mass[e] = 1; return e; }), out = post(g, x + 8, z, 1e6), big = post(g, x + 4, z + 3, 1e6, ModelId.Tollman, 0.8); Motion.mass[big] = 6; g.ps.flame = 100;
  tap(g, Button.Q, x + 2, z); run(SECOND.contact + SECOND.drawn + 0.05);
  for (const e of them) { const d = Math.hypot(Transform.x[e]! - x, Transform.z[e]! - z); assert.ok(d < 3.2, `${d}`); assert.ok(Status.stunUntil[e]! > g.time); assert.ok(lost(e) > SECOND.damage); }
  assert.equal(sins.count, 5); assert.equal(lost(out), 0); assert.ok(Math.hypot(Transform.x[big]! - x, Transform.z[big]! - z) > 3);
});

test('Let It Lie: half of it goes down; whoever is near carries it, slowed and hurt, and leaves it to one more', () => {
  const { g, p, run } = start(), [x, z] = at(g); fill(g, run, 8); const a = post(g, x + 5, z, 1e6), b = post(g, x + 9.6, z, 1e6), c = post(g, x + 13.6, z, 1e6);
  tap(g, Button.W, x + 5, z); run(LOAF.total + 0.2); assert.equal(sins.count, 4); assert.ok(carriesFor(g, a) > 0.9 && carriesFor(g, b) === 0); assert.equal(all(g, ModelId.Table).length, 1);
  run(1); const each = (LOAF.dps + LOAF.each * 4) * Fighter.power[p]! * sins.deals; assert.ok(lost(a) > each * 0.7 && lost(a) < each * 2.4, `${lost(a)} at ${each} a second`); assert.ok(Status.slow[a]! <= LOAF.slow + 1e-6 && Status.slowUntil[a]! > g.time);
  damage(g, a, p, 1e8, 0, 0, 0, 0); run(STEP * 2); assert.ok(carriesFor(g, b) > 0.9); damage(g, b, p, 1e8, 0, 0, 0, 0); run(STEP * 2); assert.equal(carriesFor(g, c), 0, 'only once');
  run(LOAF.lies + 1); assert.equal(all(g, ModelId.Table).length, 0);
  // With an empty bowl it is still a loaf, and somebody who comes later still finds it.
  sins.count = 0; g.ps.cooldown.fill(0); g.ps.flame = 100; const [x2, z2] = at(g); tap(g, Button.W, x2, z2 - 5); run(1.5); const late = post(g, x2, z2 - 5, 1e6); run(0.3); assert.ok(carriesFor(g, late) > 0);
});

test('On My Head: 70% less, every blow is a sin, and it all goes out at the end or when they say', () => {
  for (const early of [false, true]) {
    const { g, p, run } = start(), [x, z] = at(g), e = post(g, x + 3, z, 1e6); g.ps.flame = 100;
    tap(g, Button.E, x + 2, z); run(HEAD.total + 0.05); assert.ok(sins.headUntil > 0); assert.equal(g.ps.cooldown[SkillId.OnMyHead], 0); const was = Health.hp[p]!, armor = 1 - Health.armor[p]!;
    for (let k = 0; k < 4; k++) { damage(g, p, e, 25, 0, 0, 0, 0); run(0.1); }
    assert.equal(sins.count, 4); assert.equal(sins.blows, 4); near(sins.took, 100, 0.05); assert.ok(was - Health.hp[p]! < 100 * (1 - HEAD.less) * 1.2 * armor); assert.equal(lost(e), 0);
    if (early) { g.ps.flame = 0; tap(g, Button.E, x + 2, z); run(HEAD.contact + 0.4); } else run(HEAD.life);
    assert.equal(sins.headUntil, 0); assert.ok(lost(e) > HEAD.damage + 100 * HEAD.back, `${lost(e)}`); assert.ok(g.ps.cooldown[SkillId.OnMyHead]! > HEAD.cooldown - 4); assert.equal(g.ps.cost[SkillId.OnMyHead], HEAD.cost);
  }
});

test('The Whole Table: they sit, the big ones too, and all of it is eaten: more for every sin, and then there are none', () => {
  const eat = (n: number) => {
    const { g, p, run } = start(), [x, z] = at(g); if (n) fill(g, run, n); sins.count = n; const row = [2, 4, 6, 8].map((d) => post(g, x + d, z + (d % 4 ? 1 : -1), 1e6)), big = post(g, x + 5, z + 1.5, 1e6, ModelId.Tollman, 0.8), off = post(g, x + 5, z + 5, 1e6), keeper = post(g, x + 9.5, z, 1e6, ModelId.Osmer, 0.9); g.ps.flame = 90; Health.hp[p] = 40;
    tap(g, Button.R, x + 5, z); run(TABLE.contact + 0.1); assert.ok(g.ps.flame < 5); for (const e of [...row, big]) assert.ok(Status.stunUntil[e]! > g.time + 1); assert.ok(!(Status.stunUntil[keeper]! > g.time)); assert.equal(lost(row[0]!), 0); assert.equal(all(g, ModelId.Table).length, 1);
    run(TABLE.sits); assert.equal(sins.count, 0); assert.equal(lost(off), 0); assert.ok(lost(keeper) > 0 && lost(big) > 0); assert.ok(Health.hp[p]! > 40 + Health.max[p]! * TABLE.mends * 4); const hurt = lost(row[0]!); run(1.5); assert.equal(all(g, ModelId.Table).length, 0); return hurt;
  };
  const none = eat(0), ten = eat(10); assert.ok(none > 50); assert.ok(ten > none * 2, `${ten} against ${none}`);
});

test('Leave the Table: a step, and a chair on the side that stands for them two seconds', () => {
  const { g, p, run } = start(), [x, z] = at(g); tap(g, Button.Step, x + 8, z); run(LEAVE.time + 0.1); near(Transform.x[p]! - x, LEAVE.length, 0.08);
  const [chair] = all(g, ModelId.Table); assert.ok(chair !== undefined && Fighter.side[chair] === Side.Mourner); near(Transform.x[chair!]!, x); run(LEAVE.chair); assert.equal(all(g, ModelId.Table).length, 0);
});

test('their five finds', () => {
  { const { g, run } = start(); wear(g, 'sixpence'); sins.ever = 0; const was = g.ps.pennies; fill(g, run, 12); run(0.1); assert.ok(g.ps.pennies > was); }
  { const { g, p, run } = start(), [x, z] = at(g); wear(g, 'owesToo'); const a = post(g, x + 5, z, 1e6), b = post(g, x + 5, z + 4.6, 1e6); g.ps.flame = 100; tap(g, Button.Second, x + 5, z); run(0.8); assert.equal(owesFor(g, b), 0); damage(g, a, p, 1e8, 0, 0, 0, 0); run(STEP * 2); assert.ok(owesFor(g, b) > 5); }
  { const { g, p, run } = start(), [x, z] = at(g); wear(g, 'fullBowl'); fill(g, run, SINS.heavy); post(g, x + 1.6, z, 1e6); Health.hp[p] = 50; tap(g, Button.Move | Button.Stand, x + 2, z); run(0.4); assert.ok(Health.hp[p]! > 50.5); }
  { const { g, run } = start(), [x, z] = at(g); wear(g, 'thirdHelping'); post(g, x + 1.6, z, 1e6); for (let s = 0; s < 3; s++) { tap(g, Button.Move | Button.Stand, x + 2, z); run(COMMONS.total[s]! + 0.02); } assert.equal(sins.count, 1 + FIND.thirdHelping.more); }
  { const { g, run } = start(), [x, z] = at(g); wear(g, 'noWaste'); fill(g, run, 8); tap(g, Button.W, x + 5, z); run(0.6); assert.equal(sins.count, 6); }
});

test('their six kindnesses', () => {
  { const { g, run } = start(), [x, z] = at(g); give(g, 'saidProperly'); post(g, x + 1.6, z, 1e6); const behind = post(g, x - 2.6, z, 1e6); for (let s = 0; s < 3; s++) { tap(g, Button.Move | Button.Stand, x + 2, z); run(COMMONS.total[s]! + 0.02); } assert.ok(lost(behind) > 0); assert.equal(sins.count, 2); }
  { const { g, run } = start(), [x, z] = at(g); give(g, 'morningsBread'); post(g, x + 5, z, 1e6); const them = [-1.9, -1.2, -0.5, 0.5, 1.2, 1.9].map((k) => post(g, x + 5 + Math.cos(k) * 3, z + Math.sin(k) * 3, 1e6)); g.ps.flame = 100; tap(g, Button.Second, x + 5, z); run(1); assert.ok(them.filter((e) => lost(e) > 0).length === 6); }
  { const { g, p, run } = start(), [x, z] = at(g); give(g, 'deepDish'); const e = post(g, x + 8.5, z, 1e6); Motion.mass[e] = 1; g.ps.flame = 100; Health.hp[p] = 50; tap(g, Button.Q, x + 2, z); run(1); assert.ok(lost(e) > 0); assert.ok(Health.hp[p]! > 50); }
  { const { g, run } = start(), [x, z] = at(g); give(g, 'twoLoaves'); g.ps.flame = 100; tap(g, Button.W, x + 6, z); run(0.6); assert.equal(all(g, ModelId.Table).length, 2); }
  { const { g, p, run } = start(), [x, z] = at(g); give(g, 'broadBack'); const e = post(g, x + 9, z, 1e6); g.ps.flame = 100; Health.hp[p] = 50; tap(g, Button.E, x + 2, z); run(0.5); damage(g, p, e, 1, 0, 0, 0, 0); run(0.1); assert.ok(Health.hp[p]! > 50); }
  { const { g, run } = start(), [x, z] = at(g); give(g, 'secondSitting'); const e = post(g, x + 4, z + 1, 1e6); g.ps.flame = 100; tap(g, Button.R, x + 5, z); run(TABLE.contact + TABLE.sits + 0.1); const once = lost(e); assert.ok(once > 0); run(KINDNESS.secondSitting.after + 0.1); assert.ok(lost(e) > once * 1.4); }
});

test('the two knacks that change something: two take the loaf up, and the chair goes over with a bang', () => {
  { const { g, p, run } = start(), [x, z] = at(g); g.home.trade.knacks[Knack.way] = 1; const a = post(g, x + 5, z, 1e6), two = [post(g, x + 5, z + 4, 1e6), post(g, x + 5, z - 4, 1e6)]; g.ps.flame = 100; tap(g, Button.W, x + 5, z); run(0.8); damage(g, a, p, 1e8, 0, 0, 0, 0); run(STEP * 2); assert.ok(two.every((e) => carriesFor(g, e) > 0)); }
  { const { g, run } = start(), [x, z] = at(g); g.home.trade.knacks[Knack.other] = 1; const e = post(g, x + 1.2, z, 1e6); tap(g, Button.Step, x - 8, z); run(LEAVE.time + LEAVE.chair + 0.2); assert.ok(lost(e) > 0); assert.equal(sins.count, 1); }
});

test('nothing is left when they go down, get up or go through a door, and nobody else is any harder for it', () => {
  const { g, p, run } = start(), [x, z] = at(g); fill(g, run, 6); tap(g, Button.Step, x + 8, z); run(0.4); g.ps.flame = 100; tap(g, Button.W, x + 4, z); run(0.7); assert.ok(all(g, ModelId.Table).length > 0);
  g.ps.flame = 100; tap(g, Button.E, x + 4, z); run(0.6); assert.equal(g.ps.cost[SkillId.OnMyHead], 0);
  g.ps.dead = true; run(0.2); assert.equal(sins.count, 0); assert.equal(g.ps.cost[SkillId.OnMyHead], HEAD.cost); assert.equal(all(g, ModelId.Table).length, 0); g.ps.dead = false; Health.hp[p] = 50; run(0.2);
  fill(g, run, 6); resetPlayerState(g); assert.equal(sins.count, 0); near(sins.takes, 1); fill(g, run, 6);
  const { g: other, p: her } = arena(3, 7, [], ClassId.Mourner), by = post(other, 10, 10, 100); damage(other, her, by, 10, 0, 0, 0, 0); near(lost(her), 10);
});

test('a crowd: a whole fight with every button, and the numbers stay numbers', () => {
  const { g, p, run } = arena(6, 3, [dummies], ClassId.Eater); run(0.3); const news = g.events.reader(); let finished = 0;
  for (let i = 0; i < 40; i++) spawnTallowed(g, 10 + (i % 10) * 1.8, 8 + Math.floor(i / 10) * 1.6, 5);
  const keys = [Button.Move | Button.Stand, Button.Second, Button.Q, Button.W, Button.E, Button.R, Button.Step];
  for (let t = 0; t < 240; t++) {
    g.ps.flame = 100; Health.hp[p] = Health.max[p]!; g.ps.cooldown.fill(0); tap(g, keys[t % keys.length]!, 12 + (t % 9), 9 + (t % 7)); run(0.17);
    while (news.next()) if (g.events.type[news.i] === Ev.Death && Fighter.side[g.events.a[news.i]!] === Side.Dead) finished++;
    assert.ok(sins.count >= 0 && sins.count <= SINS.most && Number.isFinite(sins.deals) && Number.isFinite(Transform.x[p]!));
    assert.ok(all(g, ModelId.Table).filter((e) => !g.world.has(e, Corpse)).length <= 12);
  }
  assert.ok(finished >= 20, `${finished}`);
});

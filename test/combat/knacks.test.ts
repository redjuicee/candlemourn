/** The two knacks of each class that change how a skill works, and what goes on longer. What the others do is numbers: test/home/years.test.ts. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Corpse, Fighter, Health, Motion, Status, Transform, Zone } from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { RANKS } from '../../src/game/data/bidder.ts';
import { GRAVE, STONE } from '../../src/game/data/sexton.ts';
import { VIGIL } from '../../src/game/data/skills.ts';
import { Knack, KNACK } from '../../src/game/data/trade.ts';
import { Button, type Game } from '../../src/game/game.ts';
import { Bar, ClassId, SkillId } from '../../src/game/ids.ts';
import { company } from '../../src/game/player/kits/guests.ts';
import { humsOn } from '../../src/game/player/kits/ringer.ts';
import { smokedUntil } from '../../src/game/player/kits/teller.ts';
import { mul } from '../../src/game/player/boons.ts';
import { refreshStats } from '../../src/game/player/state.ts';
import { arena, post, tap } from './arena.ts';

function room(cls: number, ...with_: number[]) {
  const a = arena(5, 7, [], cls), { g } = a;
  g.rng.next = () => 0.5; g.rng.range = (x, y) => (x + y) / 2;
  for (const i of with_) g.home.trade.knacks[i] = i >= Knack.way ? 1 : 3;
  refreshStats(g); g.ps.flame = g.ps.flameMax;
  return a;
}
const zones = (g: Game, skill: number) => { let n = 0; const q = g.world.query(Transform, Zone); for (let i = 0; i < q.count; i++) if (Zone.skill[q.ids[i]!] === skill) n++; return n; };
const zoneLife = (g: Game, skill: number) => { let n = 0; const q = g.world.query(Transform, Zone); for (let i = 0; i < q.count; i++) if (Zone.skill[q.ids[i]!] === skill) n = Zone.max[q.ids[i]!]!; return n; };

test('Mourner: a fire where the Lance finishes somebody, and Snuff on her own Vigil', () => {
  for (const w of [0, 1]) { const { g, p, run } = room(ClassId.Mourner, ...(w ? [Knack.way] : [])), x = Transform.x[p]!, z = Transform.z[p]!; const e = post(g, x + 3, z, 5); tap(g, Button.Second, x + 3, z); run(0.6); assert.ok(g.world.has(e, Corpse)); assert.equal(zones(g, SkillId.Wickstep), w); }
  const hurt: number[] = [];
  for (const w of [0, 1]) {
    const { g, p, run } = room(ClassId.Mourner, Knack.longer, ...(w ? [Knack.other] : [])), x = Transform.x[p]!, z = Transform.z[p]!, e = post(g, x + 4, z, 1e5);
    tap(g, Button.E, x + 1.2, z); run(0.8); assert.equal(zones(g, SkillId.Vigil), 1); assert.ok(Math.abs(zoneLife(g, SkillId.Vigil) - VIGIL.life - 3 * KNACK.longer[0]!) < 1e-4);
    const hp = Health.hp[e]!; tap(g, Button.W, x + 1.4, z); run(0.8); hurt.push(hp - Health.hp[e]!); assert.equal(zones(g, SkillId.Vigil), 1 - w);
  }
  assert.ok(hurt[1]! > hurt[0]! + 30, String(hurt));
});
test('Ringer: whoever hits him muffled hums, and Sally bursts what hums', () => {
  for (const w of [0, 1]) {
    const { g, p, run } = room(ClassId.Ringer, ...(w ? [Knack.way] : [])), x = Transform.x[p]!, z = Transform.z[p]!, e = post(g, x + 1.5, z);
    tap(g, Button.W, x + 1, z); run(0.4); damage(g, p, e, 5, 0, -1, 0, 0); run(0.1); assert.equal(humsOn(g, e), w);
  }
  const left: number[] = [];
  for (const w of [0, 1]) { const { g, p, run } = room(ClassId.Ringer, ...(w ? [Knack.other] : [])), x = Transform.x[p]!, z = Transform.z[p]!, e = post(g, x + 4, z, 1e5); tap(g, Button.E, x + 3, z); run(1.2); left.push(humsOn(g, e)); }
  assert.ok(left[0]! > 0 && left[1] === 0, String(left));
});
test('Sexton: the floor comes up with him, and a grave where the stone stood', () => {
  for (const w of [0, 1]) { const { g, p, run } = room(ClassId.Sexton, ...(w ? [Knack.way] : [])), x = Transform.x[p]!, z = Transform.z[p]!, e = post(g, x + 6, z, 500); tap(g, Button.Step, x + 9, z); run(0.5); assert.equal(Health.hp[e]! < 500, w === 1); assert.equal(Status.stunUntil[e]! > g.time, w === 1); }
  for (const w of [0, 1]) { const { g, p, run } = room(ClassId.Sexton, ...(w ? [Knack.other] : [])), x = Transform.x[p]!, z = Transform.z[p]!; tap(g, Button.W, x + 1, z); run(STONE.life); assert.equal(zones(g, SkillId.OpenGrave), 0); run(1); assert.equal(zones(g, SkillId.OpenGrave), w); }
  assert.ok(GRAVE.life > 0);
});
test('Teller: two get out of whoever smelt of smoke, and a hive goes all at once', () => {
  for (const w of [0, 1]) { const { g, p, run } = room(ClassId.Teller, ...(w ? [Knack.way] : [])), x = Transform.x[p]!, z = Transform.z[p]!, a = post(g, x + 4, z, 5), b = post(g, x + 6, z, 500); smokedUntil[a] = g.time + 5; damage(g, a, p, 50, 0, 1, 0, 0); run(1.2); assert.equal(Health.hp[b]! < 500, w === 1); }
  const hurt: number[] = [];
  for (const w of [0, 1]) { const { g, p, run } = room(ClassId.Teller, ...(w ? [Knack.other] : [])), x = Transform.x[p]!, z = Transform.z[p]!, e = post(g, x + 6.8, z, 1e5); tap(g, Button.Q, x + 1, z); run(12); hurt.push(1e5 - Health.hp[e]!); }
  assert.ok(hurt[1]! > hurt[0]! + 20, String(hurt));
});
test('Bidder: whoever she knocked and finished walks with her, and the horse brings one', () => {
  for (const w of [0, 1]) {
    const { g, p, run } = room(ClassId.Bidder, ...(w ? [Knack.way] : [])), x = Transform.x[p]!, z = Transform.z[p]!; run(0.5); const e = post(g, x + 1.5, z, 40), were = company.all;
    tap(g, Button.Stand | Button.Move, x + 1.5, z); run(0.3); damage(g, e, p, 500, 0, 1, 0, 0); run(0.2); assert.equal(company.all, were + w); run(KNACK.comeAlong.seconds + 1.5); assert.equal(company.all, were);
  }
  for (const w of [0, 1]) { const { g, p, run } = room(ClassId.Bidder, ...(w ? [Knack.other] : [])), x = Transform.x[p]!, z = Transform.z[p]!; run(0.5); const were = company.staying; tap(g, Button.E, x + 3, z); run(0.8); assert.equal(company.staying, were + w); }
  assert.ok(RANKS.life > 0 && Motion.mass.length > 0);
});
test('five steps in a class\'s own numbers: only the skills they are for', () => {
  const { g } = arena(5, 7, [], ClassId.Mourner), power = Fighter.power[g.player]!; g.home.trade.knacks[Knack.first] = 5; g.home.trade.knacks[Knack.second] = 5; g.home.trade.knacks[Knack.sooner] = 3; const e = g.ps.cooldownMax[SkillId.Vigil]!, q = g.ps.cooldownMax[SkillId.Censer]!; refreshStats(g);
  assert.ok(Math.abs(mul[Bar.Main]! - 1.25) < 1e-6 && mul[Bar.Second] === 1 && Math.abs(mul[Bar.W]! - 1.25) < 1e-6); assert.equal(Fighter.power[g.player], power);
  assert.ok(Math.abs(g.ps.cooldownMax[SkillId.Vigil]! / e - 0.79) < 1e-6); assert.equal(g.ps.cooldownMax[SkillId.Censer], q);
});

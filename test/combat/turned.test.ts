/** The twelve that turn a skill into something else to play, and the three people whose things ask for a way of playing (data/finds.ts, TURNS). */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Corpse, Health, Motion, Projectile, Status, Transform, Zone } from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { FIND, Find, TURNS, worth, type FindId, type SetId } from '../../src/game/data/finds.ts';
import { Button, type Game } from '../../src/game/game.ts';
import { ClassId, Rarity, SkillId } from '../../src/game/ids.ts';
import { BELONGINGS, rollItem, slotOf, treasuresOf } from '../../src/game/keepsakes.ts';
import { company, mayKeep } from '../../src/game/player/kits/guests.ts';
import { addHum } from '../../src/game/player/kits/ringer.ts';
import { fed, hives } from '../../src/game/player/kits/teller.ts';
import { sins } from '../../src/game/player/sins.ts';
import { P, refreshStats } from '../../src/game/player/state.ts';
import { isOut } from '../../src/game/player/turned.ts';
import { findSystem } from '../../src/game/systems/finds.ts';
import { cherishedWith } from '../../src/game/systems/loot.ts';
import { sums } from '../../src/ui/pages/sums.ts';
import { arena, post, press, release, tap } from './arena.ts';

const said = new Set<number>();
function room(find: FindId | null, cls: number = ClassId.Mourner) {
  const a = arena(5, 7, [findSystem], cls), { g } = a;
  g.rng.next = () => 0.5; g.rng.range = (x, y) => (x + y) / 2;
  const { events } = g, emit = events.emit.bind(events); events.emit = (type, x, y, c, ...rest) => { if (type === Ev.Find) said.add(c!); return emit(type, x, y, c, ...rest); };
  if (find) { const it = cherishedWith(g, find); g.ps.equipped[it.slot] = it; refreshStats(g); }
  g.ps.stats[8] = 0; g.ps.flame = g.ps.flameMax * 0.6; a.run(0.1);
  return { ...a, x: Transform.x[a.p]!, z: Transform.z[a.p]! };
}
function dress(g: Game, who: SetId, n: number) { g.ps.equipped.fill(null); for (const b of BELONGINGS.filter((q) => q.of === who).slice(0, n)) g.ps.equipped[slotOf(b)] = rollItem(g.rng, b, Rarity.Kept, 1); refreshStats(g); }
const blow = (g: Game, e: number, n = 100) => { const hp = Health.hp[e]!; damage(g, e, g.player, n, 0, 1, 0, 0); return hp - Health.hp[e]!; };
const lost = (e: number) => 1e6 - Health.hp[e]!;
const shots = (g: Game, skill: number) => { const q = g.world.query(Transform, Projectile); let n = 0; for (let i = 0; i < q.count; i++) if (Projectile.skill[q.ids[i]!] === skill) n++; return n; };

test('the Lance comes home: twice through everybody, one at a time, and a little Flame for catching it', () => {
  const plain = room(null), a = post(plain.g, plain.x + 4, plain.z, 1e6); tap(plain.g, Button.Second, plain.x + 9, plain.z); plain.run(1.6); const once = lost(a);
  const { g, x, z, run } = room('comesHome'), e = post(g, x + 4, z, 1e6), flame = g.ps.flame;
  tap(g, Button.Second, x + 9, z); run(0.3); assert.ok(isOut(g)); const first = lost(e); tap(g, Button.Second, x + 9, z); run(0.2); assert.ok(shots(g, SkillId.Lance) <= 1, 'one at a time');
  run(1.4); assert.ok(!isOut(g)); assert.ok(first > 0 && lost(e) > once * 1.5, `${once} ${lost(e)}`); assert.ok(g.ps.flame > flame - 12 + 3);
  // Nobody to hit and a wall behind: it is over all the same, and she may throw again.
  tap(g, Button.Second, x - 30, z); run(2.6); assert.ok(!isOut(g)); assert.equal(shots(g, SkillId.Lance), 0);
});
test('Snuff and Crust are paid for in health: never the last of it, and whoever is finished gives it back', () => {
  for (const [find, cls, button, skill] of [['ownHand', ClassId.Mourner, Button.W, SkillId.Snuff], ['ownCrust', ClassId.Eater, Button.Second, SkillId.Crust]] as const) {
    const { g, p, x, z, run } = room(find, cls), flame = (g.ps.flame = 0), max = Health.max[p]!, K = FIND[find]; assert.equal(flame, 0); assert.equal(g.ps.cost[skill], 0);
    const e = post(g, x + 1.6, z, 1e6); tap(g, button, x + 1.6, z, e); run(0.6); assert.ok(lost(e) > 0, find); assert.ok(Math.abs(Health.hp[p]! / max - 1 + K.share) < 1e-3, `${find} ${Health.hp[p]! / max}`);
    for (let i = 0; i < 4; i++) blow(g, post(g, x + 3, z + i, 5)); run(0.1); assert.ok(Health.hp[p]! / max > 1 - K.share + 1e-4 && Health.hp[p]! <= max);
    // With nearly nothing left she keeps it.
    Health.hp[p] = max * (K.least + K.share * 0.5); run(6); Health.hp[p] = max * (K.least + K.share * 0.5); const was = Health.hp[p]!, hurt = lost(e); tap(g, button, x + 1.6, z, e); run(0.7); assert.equal(Health.hp[p], was, find); assert.equal(lost(e), hurt);
  }
});
test('Peal held goes farther and harder than Peal let go; walked out of by nothing but the step', () => {
  const at = (hold: number, find: FindId | null) => { const { g, x, z, run } = room(find, ClassId.Ringer), e = post(g, x + 2, z, 1e6), far = post(g, x + 6.6, z, 1e6); addHum(g, e, 3); addHum(g, far, 3); press(g, Button.Second, x + 2, z, e); run(hold); release(g, Button.Second); run(0.9); return [lost(e), lost(far)] as const; };
  const plain = at(0.05, null), quick = at(0.05, 'holdIt'), long = at(1.15, 'holdIt');
  assert.ok(plain[1] === 0 && quick[1] === 0 && long[1] > 0, 'how far'); assert.ok(quick[0] < plain[0] * 0.8 && long[0] > plain[0] * 1.7, `${plain[0]} ${quick[0]} ${long[0]}`);
});
test('whoever goes out humming rings out over the others, and it comes to an end', () => {
  const { g, x, z, run } = room('ringOut', ClassId.Ringer), first = post(g, x + 5, z, 5), next = post(g, x + 7, z, 14), last = post(g, x + 9, z, 1e6); for (const e of [first, next, last]) addHum(g, e, 3);
  blow(g, first); run(1); assert.ok(g.world.has(next, Corpse) || !g.world.isAlive(next), 'the next one'); assert.ok(lost(last) > 0, 'and the one after'); const was = lost(last); run(3); assert.equal(lost(last), was, 'nothing endless');
});
test('the ground opens for every fifth; and a stone asked for twice', () => {
  { const { g, x, z, run } = room('ownAccord', ClassId.Sexton), q = g.world.query(Transform, Zone); for (let i = 0; i < 4; i++) blow(g, post(g, x + 4, z, 5)); run(0.1); assert.equal(q.count, 0); blow(g, post(g, x + 4, z, 5)); run(0.1); assert.equal(q.count, 1); assert.equal(Zone.skill[q.ids[0]!], SkillId.OpenGrave); run(FIND.ownAccord.life + 0.4); assert.equal(q.count, 0);
    tap(g, Button.Q, x + 3, z); run(0.5); assert.ok(Math.abs(Zone.max[q.ids[0]!]! - 9 * FIND.ownAccord.own) < 0.1); }
  const go = (find: FindId | null) => { const { g, x, z, run } = room(find, ClassId.Sexton); g.ps.flame = 21; tap(g, Button.W, x + 3, z); run(1.8); const e = post(g, x + 3, z, 1e6); tap(g, Button.W, x + 3, z); run(0.6); const now = lost(e); return { now, cool: g.ps.cooldown[SkillId.Headstone]!, cost: g.ps.cost[SkillId.Headstone]! }; };
  const plain = go(null), twice = go('allUp'); assert.equal(plain.now, 0); assert.ok(twice.now > 50, `${twice.now}`); assert.ok(twice.cool > 12 * FIND.allUp.sooner - 1 && twice.cost > 0, JSON.stringify(twice));
});
test('one bee goes round four of them; one hive stays, and grows', () => {
  { const { g, x, z, run } = room('oneBee', ClassId.Teller), all = [0, 1, 2, 3, 4].map((i) => post(g, x + 4, z - 3 + i * 1.5, 1e6)); tap(g, Button.Stand | Button.Move, x + 4, z - 3, all[0]); run(2.4); assert.equal(all.filter((e) => lost(e) > 0).length, 4); }
  const { g, p, x, z, run } = room('oldHive', ClassId.Teller); tap(g, Button.Q, x + 1, z); run(14); assert.equal(hives.ref.filter((r) => r !== 0).length, 1, 'it stays'); g.ps.flame = 90;
  const e = post(g, x + 4, z, 1e6); run(1); const a = lost(e); run(4); const before = lost(e) - a; for (let i = 0; i < 30; i++) blow(g, post(g, x - 3, z, 5)); run(0.2); assert.equal(fed.n, FIND.oldHive.most); const b = lost(e); run(4); assert.ok(lost(e) - b > before * 1.6, `${before} ${lost(e) - b}`);
  tap(g, Button.Q, x - 1, z); run(1); assert.equal(hives.ref.filter((r) => r !== 0).length, 1, 'there is only one'); assert.equal(fed.n, FIND.oldHive.most / 2);
  Transform.x[p] = x + 25; run(1.5); assert.equal(hives.ref.filter((r) => r !== 0).length, 0, 'left behind');
});
test('every fourth gets up and goes again; the staff goes there and back', () => {
  { const { g, x, z, run } = room('standsUp', ClassId.Bidder); run(0.5); assert.equal(mayKeep(g), 2); const n = company.all; for (let i = 0; i < 4; i++) blow(g, post(g, x + 4, z + i, 5)); run(0.3); assert.equal(company.all, n + 1); assert.equal(company.staying, 2); for (let i = 0; i < 200; i++) blow(g, post(g, x + 4, z, 5)); run(0.3); assert.ok(company.all <= 13); run(14); assert.ok(company.all <= 2, `${company.all}`); }
  const { g, x, z, run } = room('throwStaff', ClassId.Bidder), e = post(g, x + 1.7, z, 1e6), far = post(g, x + 5.5, z, 1e6); press(g, Button.Move, x + 1.7, z, e); let out = 0, most = 0; for (let i = 0; i < 240; i++) { run(1 / 60); if (isOut(g)) out++; most = Math.max(most, shots(g, SkillId.Knock)); } release(g, Button.Move); assert.ok(out > 20 && most === 1 && lost(far) > 15, `${out} ${most} ${lost(far)}`); assert.ok(company.named !== 0);
});
test('the bowl held out: more of them eaten for each, for Flame, and never for ever', () => {
  const ate = (hold: number, find: FindId | null) => { const { g, x, z, run } = room(find, ClassId.Eater); post(g, x + 3, z, 1e6); post(g, x - 3, z, 1e6); g.ps.flame = 90; press(g, Button.Q, x + 3, z); run(hold); release(g, Button.Q); run(1); return { sins: sins.count, flame: g.ps.flame, idle: P.act }; };
  const plain = ate(0.05, null), quick = ate(0.05, 'heldOut'), long = ate(5, 'heldOut'); assert.equal(plain.sins, 2); assert.equal(quick.sins, 2); assert.equal(long.sins, 2 * (1 + 3), JSON.stringify(long)); assert.ok(long.flame < quick.flame - 15); assert.equal(long.idle, 0);
});
test('to stand still, never to stand still, and nearly nothing', () => {
  { const { g, x, z, run } = room(null), e = post(g, x + 3, z, 1e6); dress(g, 'lisle', 3); assert.equal(worth(g.ps, Find.ofLisle), 1); run(1); assert.ok(!(Status.burnUntil[e]! > g.time), 'it has to grow'); run(3); assert.ok(Status.burnUntil[e]! > g.time); Transform.x[g.player] = x - 6; run(1.6); assert.ok(!(Status.burnUntil[e]! > g.time)); }
  { const { g, p, x, z, run } = room(null); dress(g, 'rook', 3); Transform.x[p] = x - 7; const e = post(g, x + 1, z, 1e6), y = Transform.z[e]!; press(g, Button.Move, x + 12, z); let through = 0; for (let i = 0; i < 150; i++) { run(1 / 60); if (Motion.ghost[p] === 1) through++; } release(g, Button.Move); assert.ok(lost(e) > 5 && through > 30, `${lost(e)} ${through}`); assert.ok(Math.abs(Transform.z[p]! - y) < 1 && Transform.x[p]! > x + 2); run(1); assert.equal(Motion.ghost[p], 0); }
  { const { g, p, x, z } = room(null), e = post(g, x + 3, z, 1e6); dress(g, 'quay', 4); g.ps.stats[8] = 0; Health.hp[p] = Health.max[p]!; const whole = blow(g, e); Health.hp[p] = Health.max[p]! * 0.05; const little = blow(g, e); assert.ok(Math.abs(little / whole - 1 - FIND.ofQuay.more * 1.5 * 0.9) < 0.01, `${little / whole}`); }
});
test('each says so when it does something, and each class can find its two', () => {
  assert.deepEqual([...TURNS, 'ofLisle', 'ofRook'].filter((f) => !said.has(Find[f as FindId])), []);
  TURNS.forEach((f, i) => { for (let c = 0; c < 6; c++) assert.equal(treasuresOf(c).some((t) => t.effect === f), c === i >> 1, `${f} ${c}`); });
});
test('the page reckons with what is worn together: the two lines of a pair come and go with the thing', () => {
  const { g } = room(null); dress(g, 'lisle', 2); const spare = g.ps.equipped[2]!, one = rollItem(g.rng, BELONGINGS.find((b) => b.id === 'voss_lantern')!, Rarity.Kept, 1); assert.equal(spare.of, 'lisle');
  const own = (i: typeof one) => i.affixes.find((a) => a.stat === 'armour')?.value ?? 0; assert.ok(Math.abs(sums(g, 2, one)('armour').by + 6 + own(spare) - own(one)) < 0.01); dress(g, 'lisle', 1); assert.ok(Math.abs(sums(g, 1, rollItem(g.rng, BELONGINGS.find((b) => b.id === 'lisle_coat')!, Rarity.Kept, 1))('armour').by) >= 6);
});

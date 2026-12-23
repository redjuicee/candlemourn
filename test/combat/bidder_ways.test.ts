/** The Bidder's other ways: each does what it says, ends, and leaves nothing behind. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { clipLength } from '../../src/game/anim.ts';
import { Corpse, Fighter, Health, Model, Motion, Status, Transform } from '../../src/game/components.ts';
import { damage, die } from '../../src/game/damage.ts';
import { CARRIED, GREAT, GUEST, ONEBYONE, ROW, SADDLE } from '../../src/game/data/bidder.ts';
import { Button, type Game } from '../../src/game/game.ts';
import { Bar, ClassId, Clip, ModelId, SkillId } from '../../src/game/ids.ts';
import { height, litter, saddle, village } from '../../src/game/player/kits/bidder2.ts';
import { company, greats, guestAt, GUESTS, isGreat, row } from '../../src/game/player/kits/guests.ts';
import { resetPlayerState } from '../../src/game/player/state.ts';
import { takeWays } from '../../src/game/ways.ts';
import { arena, post, press, release, tap } from './arena.ts';

clipLength[ModelId.Guest]![Clip.attack] = 0.8;
const room = (...places: number[]) => { const a = arena(6, 7, [], ClassId.Bidder); takeWays(a.g, ...places); resetPlayerState(a.g); a.g.rng.next = () => 0.5; a.g.rng.range = (x, y) => (x + y) / 2; Fighter.power[a.g.player] = 1; a.g.ps.flame = 100; a.run(1); a.g.ps.flame = 100; return a; };
const lost = (e: number) => Health.max[e]! - Health.hp[e]!;
const near = (a: number, b: number, e = 0.05) => assert.ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), `${a} is not ${b}`);
const horses = (g: Game) => { const q = g.world.query(Transform, Model); let n = 0; for (let i = 0; i < q.count; i++) if (Model.id[q.ids[i]!] === ModelId.Horse) n++; return n; };
const them = (g: Game) => { const o: number[] = []; for (let i = 0; i < GUESTS; i++) { const e = guestAt(g, i); if (e >= 0 && !g.world.has(e, Corpse)) o.push(e); } return o; };

test('Ask, the other way: he begins with one great guest; asked again he comes down where he is told, and is mended by it', () => {
  const { g, run, p } = room(Bar.Second);
  assert.equal(them(g).length, 1); const he = them(g)[0]!; assert.ok(isGreat(he)); near(Health.max[he]!, Health.max[p]! * GUEST.hp * GREAT.hp, 0.02);
  const a = post(g, 26, 20), b = post(g, 26.5, 21.5), was = Health.hp[he] = Health.max[he]! * 0.5;
  tap(g, Button.Second, 26, 20, a); run(0.75);
  assert.ok(lost(a) >= GREAT.slam * 0.9 && lost(b) >= GREAT.slam * 0.9, `${lost(a)} ${lost(b)}`); near(g.ps.flame, 100 - GREAT.cost, 0.03); assert.ok(Health.hp[he]! > was); assert.ok(Status.stunUntil[a]! > g.time - 0.6);
  // Fallen, he is a while on the way, and then he comes.
  damage(g, he, a, 1e9, 0, 0, 0, 0); run(0.2); assert.equal(greats(g), 0);
  g.ps.flame = 100; tap(g, Button.Second, 26, 20); run(0.6); assert.equal(greats(g), 0); assert.equal(g.ps.flame, 100);
  run(GREAT.away); g.ps.flame = 100; tap(g, Button.Second, 26, 20); run(0.6); assert.equal(greats(g), 1);
});
test('his own blow is slow and wide', () => {
  const { g, run } = room(Bar.Second), a = post(g, 23, 20), b = post(g, 23.4, 21.4);
  tap(g, Button.Move | Button.Stand, 23, 20, a); run(5);
  assert.ok(lost(a) > GREAT.damage * 2 && lost(b) > GREAT.damage, `${lost(a)} ${lost(b)}`);
});
test('against one who keeps a candle his fists count for more', () => {
  const { g, run } = room(Bar.Second), o = post(g, 26, 20, 5000, ModelId.Osmer, 0.8);
  tap(g, Button.Second, 26, 20, o); run(0.75); assert.ok(5000 - Health.hp[o]! > GREAT.slam * 1.5, `${5000 - Health.hp[o]!}`);
});

test('Lift, the other way: up he goes, over everybody, hurt less, and down with a heave', () => {
  const { g, run, p } = room(Bar.Q), e = post(g, 22.5, 20), y0 = Transform.y[p]!;
  tap(g, Button.Q, 22.5, 20); run(0.6);
  assert.ok(litter.until > g.time && company.carried); near(Transform.y[p]! - y0, CARRIED.high); assert.ok(Motion.ghost[p]! > 0);
  const hp = Health.hp[p]!, own = g.ps.stats[3]! / 100; damage(g, p, e, 20, 0, 0, 1, 0); near(hp - Health.hp[p]!, 20 * (1 - CARRIED.less) * (1 - own), 0.02);
  // Straight through them.
  press(g, Button.Move, 27, 20); run(0.6); assert.ok(Transform.x[p]! > 23, `${Transform.x[p]}`); release(g, Button.Move);
  const trod = lost(e); assert.ok(trod > 0);
  const f = post(g, Transform.x[p]! + 1, 20); g.input.aimX = Transform.x[p]! + 1; run(CARRIED.life + 0.6);
  assert.equal(litter.until, 0); assert.equal(company.carried, false); near(Transform.y[p]!, y0, 0.001); assert.equal(Motion.ghost[p], 0); assert.ok(lost(f) > 10); near(g.ps.cost[SkillId.Lift]!, CARRIED.cost); assert.ok(g.ps.cooldown[SkillId.Lift]! > 0);
  near(Health.armor[p]!, own, 0.001); run(0.5); for (const o of them(g)) assert.equal(Motion.ghost[o], 0);
});
test('Lift, the other way: a second press lets him down for nothing; with nobody there it is the staff', () => {
  const { g, run, p } = room(Bar.Q); tap(g, Button.Q, 25, 20); run(0.3); tap(g, Button.Q, 25, 20); run(0.7); assert.ok(litter.until > g.time, 'a hand that is too quick'); const f = g.ps.flame; tap(g, Button.Q, 25, 20); run(0.8); assert.equal(litter.until, 0); assert.ok(g.ps.flame >= f);
  for (const o of them(g)) damage(g, o, -1, 1e9, 0, 0, 0, 0); run(3); g.ps.flame = 100; g.ps.cooldown.fill(0); const e = post(g, Transform.x[p]! + 1.4, Transform.z[p]!); tap(g, Button.Q, Transform.x[e]!, Transform.z[e]!, e); run(0.4); assert.ok(lost(e) > 0); assert.equal(litter.until, 0);
});

test('Close Ranks, the other way: never fewer than five, and whoever is in front goes along', () => {
  const { g, run } = room(Bar.W), a = post(g, 22.5, 20, 9999), b = post(g, 22.5, 21.6, 9999), far = post(g, 22.5, 27, 9999); for (const e of [a, b, far]) Motion.mass[e] = 1;
  tap(g, Button.W, 28, 20); run(0.8);
  assert.ok(row.until > g.time); assert.equal(them(g).length, ROW.least);
  run(2.4); assert.ok(Transform.x[a]! > 25.5 && Transform.x[b]! > 25.5, `${Transform.x[a]} ${Transform.x[b]}`); assert.ok(lost(a) > ROW.damage * 4); assert.equal(lost(far), 0); near(Transform.x[far]!, 22.5, 0.02);
  const xs = them(g).map((e) => Transform.x[e]!), zs = them(g).map((e) => Transform.z[e]!); assert.ok(Math.max(...xs) - Math.min(...xs) < 0.5, 'side by side'); assert.ok(Math.max(...zs) - Math.min(...zs) > 3.5);
  run(3.5); assert.equal(row.until, 0); assert.equal(them(g).length, GUEST.first); for (const e of them(g)) assert.equal(Motion.ghost[e], 0);
});

test('Black Horse, the other way: he is on it, it goes where the hand is, and it goes on without him', () => {
  const { g, run, p } = room(Bar.E), a = post(g, 24, 20), b = post(g, 24, 26);
  tap(g, Button.E, 26, 20, a); run(0.65);
  assert.ok(saddle.on); assert.equal(horses(g), 1); assert.ok(height.now > 0); assert.ok(lost(a) >= SADDLE.damage * 0.9 || Transform.x[p]! < 23.5);
  g.input.hover = 0; g.input.aimX = 24; g.input.aimZ = 27; run(1.4); assert.ok(lost(a) >= SADDLE.damage * 0.9, `${lost(a)}`); assert.ok(lost(b) >= SADDLE.damage * 0.9, `${lost(b)}`);
  run(SADDLE.life); assert.equal(saddle.on, false); assert.equal(Motion.ghost[p], 0); assert.equal(horses(g), 0); assert.equal(height.now, 0); assert.ok(g.ps.cooldown[SkillId.BlackHorse]! > 0);
});
test('Black Horse, the other way: the step gets him down, and so does being finished', () => {
  const { g, run, p } = room(Bar.E); tap(g, Button.E, 26, 20); run(0.8); assert.ok(saddle.on); tap(g, Button.Step, 26, 20); run(0.4); assert.equal(saddle.on, false); run(0.5); assert.equal(horses(g), 0); near(Transform.y[p]!, 0, 0.001);
  g.ps.cooldown.fill(0); g.ps.flame = 100; tap(g, Button.E, 20, 20); run(0.6); assert.ok(saddle.on); Health.invuln[p] = 0; die(g, p, -1, 0, 0); run(0.2); assert.equal(saddle.on, false); assert.equal(height.now, 0); assert.equal(horses(g), 0);
});

test('The Whole Village, the other way: one comes with every knock that lands, for twenty seconds', () => {
  const { g, run } = room(Bar.R), a = post(g, 21.8, 20, 1e6), at = g.events.head;
  tap(g, Button.R, 21.8, 20, a); run(1.2); near(g.ps.flame, 0, 5); assert.ok(village.until > g.time); assert.equal(them(g).length, GUEST.first + ONEBYONE.first);
  const was = lost(a); press(g, Button.Move | Button.Stand, 21.8, 20, a); run(2.2); release(g, Button.Move | Button.Stand);
  let came = 0; for (let i = at; i < g.events.head; i++) { const k = i % 1024; if (g.events.type[k] === Ev.Impact && g.events.c[k] === SkillId.WholeVillageWay && g.events.b[k] === 1) came++; }
  assert.ok(came >= 3 && came <= 5, `${came}`); assert.ok(lost(a) - was > ONEBYONE.damage * village.much * came);
  run(ONEBYONE.life); assert.equal(village.until, 0); run(ONEBYONE.stays + 1); assert.equal(them(g).length, GUEST.first);
});

test('everything of the other ways is gone when he gets up again', () => {
  const { g, run, p } = room(Bar.Second, Bar.Q, Bar.W, Bar.E, Bar.R); post(g, 24, 20);
  for (const b of [Button.R, Button.W, Button.Q, Button.E]) { g.ps.flame = 100; tap(g, b, 24, 20); run(b === Button.R ? 1.2 : 0.7); }
  assert.ok(row.until > 0 && litter.until > 0 && saddle.on && village.until > 0);
  resetPlayerState(g); run(1 / 60); assert.ok(row.until === 0 && litter.until === 0 && !saddle.on && village.until === 0 && height.now === 0); assert.equal(horses(g), 0); near(Transform.y[p]!, 0, 0.001); near(Health.armor[p]!, g.ps.stats[3]! / 100, 0.001); assert.equal(g.ps.cost[SkillId.Lift], CARRIED.cost);
});

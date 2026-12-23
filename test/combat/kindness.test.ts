/** Every kindness does what its line says, in the simulation, for at least one class (its own ones for theirs). The dishes are in offers.test.ts. */
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { Ev, HitFlag } from '../../src/core/events.ts';
import { clipLength } from '../../src/game/anim.ts';
import { Brain, Corpse, Fighter, Health, Loot, Model, Motion, Status, Transform, Zone } from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { GUEST, LIFT, RANKS, VILLAGE } from '../../src/game/data/bidder.ts';
import { CRAPE, QUEEN, SKEP, SMOKE, TELL } from '../../src/game/data/teller.ts';
import { HUM, PASSING_BELL, PEAL, SALLY } from '../../src/game/data/ringer.ts';
import { FILL, GRAVE, LYCH, STONE } from '../../src/game/data/sexton.ts';
import { CENSER, FLAME, LANCE, REAP, SNUFF, VIGIL } from '../../src/game/data/skills.ts';
import { KINDNESS as K, KINDNESS_IDS, Kind, KINDNESS_MOST, type KindnessId } from '../../src/game/data/nights.ts';
import { spawnEnemy, wake } from '../../src/game/enemies/index.ts';
import { Mind } from '../../src/game/enemies/mind.ts';
import { createEnemySystem } from '../../src/game/enemies/index.ts';
import { Button, STEP, type Game } from '../../src/game/game.ts';
import { Bar, ClassId, Clip, ModelId, Rarity, Side, SkillId } from '../../src/game/ids.ts';
import { company, guestAt, GUESTS } from '../../src/game/player/kits/guests.ts';
import { HORSES, horse } from '../../src/game/player/kits/bidder.ts';
import { humsOn } from '../../src/game/player/kits/ringer.ts';
import { hives, ribbons, smoked } from '../../src/game/player/kits/teller.ts';
import { P } from '../../src/game/player/state.ts';
import { addZone, fireProjectile } from '../../src/game/systems/combat.ts';
import { sins } from '../../src/game/player/sins.ts';
import { carriesFor } from '../../src/game/player/kits/eater.ts';
import { chairs, give, has, kindnessSystem, lights } from '../../src/game/systems/kindness.ts';
import { dogAt, DogDo, dogs } from '../../src/game/systems/dog.ts';
import { dropLoot } from '../../src/game/systems/loot.ts';
import { home } from '../home/util.ts';
import { arena, post, press, release, tap } from './arena.ts';

clipLength[ModelId.Guest]![Clip.attack] = 0.8;
const M = ClassId.Mourner, R = ClassId.Ringer, S = ClassId.Sexton, T = ClassId.Teller, B = ClassId.Bidder, E = ClassId.Eater;
const seen = new Set<string>();
/** An empty room, everything open, no luck; with `n` of a kindness. */
function room(id: KindnessId | null, cls: number = M, n = 1, enemies: Parameters<typeof arena>[2] = []) {
  const a = arena(5, 7, enemies, cls), { g } = a;
  g.rng.next = () => 0.5; g.rng.range = (x, y) => (x + y) / 2; g.ps.flame = g.ps.flameMax;
  if (id) { seen.add(id); for (let i = 0; i < n; i++) assert.ok(give(g, Kind[id]), id); }
  return { ...a, news: g.events.reader() };
}
type Room = ReturnType<typeof room>;
const lost = (e: number) => Health.max[e]! - Health.hp[e]!;
const near = (a: number, b: number, by = 0.03) => assert.ok(Math.abs(a - b) <= Math.abs(b) * by + 1e-3, `${a} is not about ${b}`);
/** How often a kindness has said something since the last time. */
const heard = (r: Room, k: number) => { let n = 0; while (r.news.next()) if (r.g.events.type[r.news.i] === Ev.Kind && r.g.events.c[r.news.i] === k) n++; return n; };
const count = (g: Game, model: number) => { const q = g.world.query(Model); let n = 0; for (let i = 0; i < q.count; i++) if (Model.id[q.ids[i]!] === model && !g.world.has(q.ids[i]!, Corpse)) n++; return n; };
const zonesOf = (g: Game, skill: number) => { const q = g.world.query(Zone), out: number[] = []; for (let i = 0; i < q.count; i++) if (Zone.skill[q.ids[i]!] === skill) out.push(q.ids[i]!); return out; };
const BUTTON = [Button.Move | Button.Stand, Button.Second, Button.Q, Button.W, Button.E, Button.R, Button.Step, Button.Drink];
/** Uses one place on the bar towards a spot, and waits. */
const use = (r: Room, at: number, x: number, z: number, seconds = 1.2) => { r.g.ps.cooldown.fill(0); r.g.ps.flame = Math.max(r.g.ps.flame, 60); tap(r.g, BUTTON[at]!, x, z); r.run(seconds); };
/** Nobody of the Bidder's. */
const alone = (r: Room) => { r.run(0.6); for (let i = 0; i < GUESTS; i++) { const e = guestAt(r.g, i); if (e >= 0) damage(r.g, e, -1, 1e9, 0, 0, 0, 0); } r.run(0.1); };

// ------------------------------------------------------------------------------------- for everybody

test('Bread in a Cloth: 40 more health, and it fills her up', () => {
  const r = room(null), most = Health.max[r.p]!; Health.hp[r.p] = 20;
  give(r.g, Kind.bread); seen.add('bread');
  assert.equal(Health.max[r.p], most + K.bread.health); assert.equal(Health.hp[r.p], Health.max[r.p]);
});
test('Somebody\'s Good Coat: a fifth less from every blow, and again', () => {
  const r = room('coat'); damage(r.g, r.p, -1, 50, 0, 0, 0, 0); near(lost(r.p), 40);
  give(r.g, Kind.coat); Health.hp[r.p] = Health.max[r.p]!; damage(r.g, r.p, -1, 50, 0, 0, 0, 0); near(lost(r.p), 32);
});
test('Dry Socks: quicker on her feet', () => {
  const far = (id: KindnessId | null) => { const r = room(id); press(r.g, Button.Move, 38, 20); r.run(1); return Transform.x[r.p]! - 20; };
  near(far('socks') / far(null), 1 + K.socks.speed, 0.02);
});
test('A Full Can of Oil: 40 more Flame, there at once, and more light', () => {
  const reach = (id: KindnessId | null) => { const r = room(id); r.g.ps.flame = r.g.ps.flameMax; r.run(3); return [r.g.ps.flameMax, r.g.ps.lanternRadius] as const; }, a = reach(null), b = reach('oil');
  assert.equal(b[0], FLAME.max + K.oil.flame); near(b[1] / a[1], 1 + K.oil.light);
});
test('A New Wick: every blow gives half as much Flame again, in a crowd too', () => {
  const got = (id: KindnessId | null, many: number) => { const r = room(id); r.g.ps.flame = 40; for (let i = 0; i < many; i++) post(r.g, 21.4, 19.6 + i * 0.1); r.run(1.5); press(r.g, BUTTON[0]!, 22, 20); r.run(2.2); return r.g.ps.flame - 40; };
  near(got('wick', 1) / got(null, 1), 1.5, 0.06); near(got('wick', 9) / got(null, 9), 1.5, 0.08);
});
test('Whetstone, Second Thoughts, Steady Hands: the left button, the right, Q and W', () => {
  const hurt = (id: KindnessId | null, at: number, cls: number = M) => { const r = room(id, cls), e = post(r.g, cls === T ? 23 : 21.4, 20, 1e5); if (cls === B) alone(r); use(r, at, 21.6, 20); return lost(e); };
  for (const cls of [M, R, S, T, B]) near(hurt('whetstone', Bar.Main, cls) / hurt(null, Bar.Main, cls), 1 + K.whetstone.more, 0.06);
  for (const cls of [M, R, S]) near(hurt('second', Bar.Second, cls) / hurt(null, Bar.Second, cls), 1 + K.second.more, 0.04);
  for (const at of [Bar.Q, Bar.W]) for (const cls of [M, S]) near(hurt('steady', at, cls) / hurt(null, at, cls), 1 + K.steady.more, 0.04);
  assert.ok(hurt('steady', Bar.Q, R) > hurt(null, Bar.Q, R)); assert.ok(hurt('steady', Bar.Q, T) > hurt(null, Bar.Q, T) * 1.2); near(hurt('steady', Bar.Q, B) / hurt(null, Bar.Q, B), 1 + K.steady.more, 0.04);
  near(hurt(null, Bar.Second), LANCE.damage * 1.4 + LANCE.burnDps * 1.4, 0.5);
  // The Teller's right button only marks: her bees hit the marked harder. The Bidder's asks somebody in: they hit harder.
  const marked = (id: KindnessId | null) => { const r = room(id, T), e = post(r.g, 23, 20, 1e5); use(r, Bar.Second, 23, 20, 0.5); const was = lost(e); use(r, Bar.Main, 23, 20); return lost(e) - was; };
  assert.ok(marked('second') > marked(null) * 1.1);
  const asked = (id: KindnessId | null) => { const r = room(id, B), e = post(r.g, 21.8, 20, 1e5); r.run(6); return lost(e); };
  near(asked('second') / asked(null), 1.2, 0.06);
});
test('A Long Evening: E and R are ready in half the time, and nothing else', () => {
  const a = room(null).g.ps.cooldownMax.slice(), b = room('evening').g.ps.cooldownMax;
  near(b[SkillId.Vigil]!, a[SkillId.Vigil]! * 0.5); near(b[SkillId.Dawnfall]!, a[SkillId.Dawnfall]! * 0.5); assert.equal(b[SkillId.Snuff], a[SkillId.Snuff]);
});
test('A Head Start: one more step, there at once', () => { const { g } = room('headstart', M, 2); assert.equal(g.ps.stepChargesMax, 4); assert.equal(g.ps.stepCharges, 4); });
test('A Bigger Flask: two more swallows, and each heals more', () => {
  const heal = (id: KindnessId | null) => { const r = room(id); Health.hp[r.p] = 1; const had = r.g.ps.chrism; tap(r.g, Button.Drink); r.run(1); return [had, Health.hp[r.p]! - 1] as const; }, a = heal(null), b = heal('flask');
  assert.equal(b[0], a[0] + 2); near(b[1] / a[1], 1 + K.flask.heals);
});
test('A Good Eye: many more land double', () => {
  const r = room('eye'), e = post(r.g, 21.4, 20, 1e5); r.g.rng.next = () => 0.15; use(r, Bar.Main, 21.6, 20);
  let crit = false; while (r.news.next()) if (r.g.events.type[r.news.i] === Ev.Hit && r.g.events.a[r.news.i] === e && r.g.events.c[r.news.i]! & HitFlag.Crit) crit = true;
  assert.ok(crit);
});
test('Chestnuts: whoever is finished bursts, and one sets off the next', () => {
  const r = room('chestnuts'), a = post(r.g, 25, 20, 1), b = post(r.g, 26.5, 20, 10), c = post(r.g, 28, 20, 500), d = post(r.g, 35, 20, 500);
  damage(r.g, a, r.p, 5, 0, 1, 0, 0); r.run(0.6);
  assert.ok(r.g.world.has(b, Corpse), 'the second is set off'); near(lost(c), K.chestnuts.damage * Fighter.power[r.p]!); assert.equal(lost(d), 0); assert.equal(heard(r, Kind.chestnuts), 2);
});
test('One Thing Leads to Another: the fifth blow goes on to three more', () => {
  const r = room('thread'), a = post(r.g, 25, 20), more = [post(r.g, 26, 21), post(r.g, 26, 19), post(r.g, 27, 20), post(r.g, 28, 22)];
  for (let i = 0; i < 4; i++) damage(r.g, a, r.p, 100, 0, 1, 0, 0);
  r.run(0.1); assert.ok(more.every((e) => lost(e) === 0));
  damage(r.g, a, r.p, 100, 0, 1, 0, 0); r.run(0.1);
  assert.deepEqual(more.map((e) => Math.round(lost(e))), [70, 70, 70, 0]); assert.equal(heard(r, Kind.thread), 3);
});
test('Hot Cobbles: the floor burns where she has walked, and nowhere else', () => {
  const r = room('cobbles'), on = post(r.g, 23, 20.9), off = post(r.g, 23, 24); Motion.ghost[on] = 2;
  r.run(1); assert.equal(zonesOf(r.g, SkillId.Wickstep).length, 0, 'not while she stands');
  tap(r.g, Button.Move, 27, 20); r.run(3); assert.ok(lost(on) > 10); assert.equal(lost(off), 0);
  r.run(4); assert.equal(zonesOf(r.g, SkillId.Wickstep).length, 0);
});
test('Cold Milk: whoever is hit is slowed by a third', () => {
  const r = room('milk'), e = post(r.g, 25, 20); damage(r.g, e, r.p, 5, 0, 1, 0, 0); r.run(0.1);
  near(Status.slow[e]!, K.milk.slow); assert.ok(Status.slowUntil[e]! > r.g.time + 0.9);
});
test('Mind Your Backs: a step knocks over whoever is in the way', () => {
  for (const cls of [M, B]) { const r = room('elbows', cls), e = post(r.g, 22, 20.3), far = post(r.g, 22, 24); Motion.mass[e] = 1; tap(r.g, Button.Step, 25, 20); r.run(0.3); assert.ok(Status.stunUntil[e]! > r.g.time + 0.4); assert.ok(Transform.z[e]! > 20.35); assert.equal(Status.stunUntil[far], 0); assert.equal(heard(r, Kind.elbows), 1); }
});
test('Said Twice: every fourth skill happens again by itself, for nothing, whatever it is, for all five', () => {
  // What the fourth one leaves behind, against three and one without it: more of whatever it does.
  const worth = (cls: number, at: number, id: KindnessId | null) => {
    const r = room(id, cls), e = post(r.g, 21.6, 20, 1e6), grave = cls === S && at === Bar.Q;
    // Two candles hurt nobody twice, nor do two graves: the second candle stands behind her, the second grave is dug beside the first.
    const f = post(r.g, grave ? 21.6 : cls === M && at === Bar.E ? 15.6 : 18.4, grave ? 20 - GRAVE.radius * 1.9 : 20, 1e6); r.run(0.6);
    P.said = 3; r.g.ps.level = 5; r.g.ps.flame = r.g.ps.flameMax; const had = r.g.ps.flame;
    // The Bell, the Muffle and the Queen take their time.
    if (at === Bar.Q && cls === M) { press(r.g, BUTTON[at]!, 21.6, 20); r.run(1); release(r.g, BUTTON[at]!); r.run(2); } else { tap(r.g, BUTTON[at]!, 21.6, 20); r.run(cls === B && at === Bar.R ? VILLAGE.life * 2 : 9); }
    return { hurt: lost(e) + lost(f), said: heard(r, Kind.saidTwice), flame: had - r.g.ps.flame };
  };
  for (const cls of [M, R, S, T, B]) for (let at: number = Bar.Second; at <= Bar.R; at++) {
    if ((cls === T && (at === Bar.Second)) || (cls === B && (at === Bar.Second || at === Bar.W))) continue; // these hurt nobody
    const a = worth(cls, at, null), b = worth(cls, at, 'saidTwice'), of = `class ${cls}, place ${at}`;
    assert.equal(b.said, 1, of); assert.ok(b.hurt > a.hurt * 1.12 && b.hurt < a.hurt * 2.6, `${of}: ${a.hurt.toFixed(0)} and ${b.hurt.toFixed(0)}`); assert.ok(b.flame <= a.flame + 0.5, `${of} costs ${b.flame}, not ${a.flame}`);
  }
  const r = room('saidTwice', T); for (let i = 0; i < 3; i++) use(r, Bar.Second, 24, 20); assert.equal(heard(r, Kind.saidTwice), 0); use(r, Bar.Second, 24, 20); const clouds = zonesOf(r.g, SkillId.Smoke).map((z) => Math.round(Transform.z[z]! * 10)); assert.equal(clouds.length, 4, 'the first has gone'); assert.equal(new Set(clouds).size, 2, 'the second cloud hangs beside the first'); assert.equal(heard(r, Kind.saidTwice), 1);
  const s = room('saidTwice', B); s.run(0.6); P.said = 3; use(s, Bar.W, 24, 20); assert.ok(company.ranksUntil > s.g.time + RANKS.life - 1.2);
});
test('Your Coat on a Chair: they go for it, and she is rid of them for a while', () => {
  const r = room('chair', M, 1, [createEnemySystem({ fireProjectile, addZone })]), all = [spawnEnemy(r.g, ModelId.TallowedA, 20, 24, 0, -1, 'idle', 1), spawnEnemy(r.g, ModelId.TallowedB, 21, 24, 0, -1, 'idle', 1)];
  for (const e of all) wake(r.g, e); r.run(1.2);
  tap(r.g, Button.Step, 20, 15); r.run(0.5);
  const it = r.g.world.deref(chairs.ref[0]!); assert.ok(it >= 0); assert.equal(Model.id[it], ModelId.Mourner); near(Transform.z[it]!, 20, 0.01);
  assert.ok(all.every((e) => r.g.world.deref(Mind.ally[e]!) === it)); assert.ok(lost(r.p) === 0);
  r.run(K.chair.seconds + 1); assert.equal(r.g.world.deref(chairs.ref[0]!), -1); assert.equal(count(r.g, ModelId.Mourner), 1); assert.ok(all.every((e) => Mind.ally[e] === 0));
});
test('Small Lights: three go round her and burn who comes near, six when given twice, sleepers are left alone', () => {
  const burnt = (n: number) => { const r = room('smallLights', M, n), e = post(r.g, 21.4, 20, 1e5), far = post(r.g, 24, 20); r.run(6); assert.equal(lights.count, 3 * n); near(Math.hypot(lights.x[0]! - 20, lights.z[0]! - 20), K.smallLights.radius); assert.equal(lost(far), 0); return lost(e) / 6 / Fighter.power[r.p]!; };
  near(burnt(1), K.smallLights.dps, 0.15); near(burnt(2), K.smallLights.dps * 2, 0.2);
});
test('Somebody at the Window: every two seconds, on the nearest', () => {
  const r = room('window'), e = post(r.g, 24, 20), f = post(r.g, 26, 20); r.run(4.1);
  near(lost(e), 3 * K.window.damage * Fighter.power[r.p]!); assert.equal(lost(f), 0); assert.equal(heard(r, Kind.window), 3);
});
test('A Dog That Likes You: comes, bites, lies down when it has had enough, and gets up again; nobody counts it', () => {
  const r = room('dog'), e = post(r.g, 25, 20, 1e5); r.run(1);
  const d = dogAt(r.g); assert.ok(d >= 0); assert.equal(Model.id[d], ModelId.Wickhound); assert.equal(Fighter.side[d], Side.Mourner); assert.equal(Model.flame[d], 0);
  r.run(4); assert.ok(lost(e) > K.dog.damage * 2); assert.equal(r.s.countEnemies(), 1);
  const kills = r.g.level.kills, xp = r.g.ps.xp; heard(r, Kind.dog); damage(r.g, d, e, 1e6, 0, 0, 0, 0); r.run(0.2);
  let deaths = 0; while (r.news.next()) if (r.g.events.type[r.news.i] === Ev.Death) deaths++;
  assert.equal(deaths, 0); assert.equal(dogs.doing[0], DogDo.Down); assert.equal(r.g.level.kills, kills); assert.equal(r.g.ps.xp, xp); assert.ok(r.g.world.isAlive(d));
  const was = lost(e); r.run(K.dog.back - 1); assert.equal(lost(e), was, 'it bites nobody lying down'); r.run(4);
  assert.equal(dogAt(r.g), d); assert.equal(Fighter.side[d], Side.Mourner); assert.ok(lost(e) > was);
  Transform.x[r.p] = 5; Transform.z[r.p] = 5; Health.hp[e] = 0; r.g.world.kill(e); r.run(2); assert.ok(Math.hypot(Transform.x[d]! - 5, Transform.z[d]! - 5) < 3.5, 'and keeps up');
  give(r.g, Kind.dog); r.run(1); assert.ok(dogAt(r.g, 1) >= 0);
});
test('Nettles: whoever hits her is hit back; fire on the floor is nobody', () => {
  const r = room('nettles'), e = post(r.g, 26, 20); damage(r.g, r.p, e, 5, 0, 0, 0, 0); r.run(0.1); near(lost(e), K.nettles.damage * Fighter.power[r.p]!);
  damage(r.g, r.p, e, 5, HitFlag.Burn, 0, 0, 0); r.run(0.1); near(lost(e), K.nettles.damage * Fighter.power[r.p]!);
});
test('The First One Is Free: once every eight seconds, twice as often when given twice', () => {
  const r = room('firstFree'), blow = () => { const was = Health.hp[r.p]!; damage(r.g, r.p, -1, 10, 0, 1, 0, 9); return was - Health.hp[r.p]!; };
  assert.equal(blow(), 0); assert.ok(Motion.kx[r.p]! < 0.01); assert.equal(blow(), 10); r.run(7.8); assert.equal(blow(), 10); r.run(0.4); assert.equal(blow(), 0); assert.equal(heard(r, Kind.firstFree), 2);
  give(r.g, Kind.firstFree); r.run(8); blow(); r.run(4.1); assert.equal(blow(), 0);
});
test('Soup: every tenth one she finishes mends her', () => {
  const r = room('soup'); Health.hp[r.p] = 50; for (let i = 0; i < 9; i++) damage(r.g, post(r.g, 30, 30, 1), r.p, 9, 0, 0, 0, 0); r.run(0.1); assert.equal(Health.hp[r.p], 50);
  damage(r.g, post(r.g, 30, 30, 1), r.p, 9, 0, 0, 0, 0); r.run(0.1); assert.equal(Health.hp[r.p], 50 + K.soup.health);
});
test('what depends on how she is and who is about', () => {
  const blow = (id: KindnessId | null, set: (r: Room, e: number) => void, model: number = ModelId.TallowedA) => { const r = room(id), e = post(r.g, 22, 20, 1000, model); Motion.mass[e] = model === ModelId.Tollman ? 9 : 1; set(r, e); r.run(STEP); const was = lost(e); damage(r.g, e, r.p, 100, 0, 0, 0, 0); return lost(e) - was; }, none = () => {};
  near(blow(null, none), 100);
  near(blow('nothingToLose', none), 100); near(blow('nothingToLose', (r) => { Health.hp[r.p] = Health.max[r.p]! * 0.3; }), 150);
  near(blow('fullStomach', none), 133); near(blow('fullStomach', (r) => { Health.hp[r.p] = Health.max[r.p]! * 0.9; }), 100);
  near(blow('roomful', (r) => { for (let i = 0; i < 5; i++) post(r.g, 20, 22); }), 118); near(blow('roomful', (r) => { for (let i = 0; i < 40; i++) post(r.g, 20, 22); }), 145);
  near(blow('twoOfYou', none), 135); near(blow('twoOfYou', (r) => { post(r.g, 20, 22); }), 100);
  near(blow('armsLength', none), 100); near(blow('armsLength', (_r, e) => { Transform.x[e] = 27; }), 133);
  near(blow('bigOnes', none), 100); near(blow('bigOnes', none, ModelId.Tollman), 125); near(blow('bigOnes', none, ModelId.Osmer) / blow(null, none, ModelId.Osmer), 1.25);
});
test('A Kind Word: whoever is nearly finished is, at the next blow, but Osmer is not', () => {
  const r = room('kindWord'), e = post(r.g, 25, 20); damage(r.g, e, r.p, 740, 0, 0, 0, 0); damage(r.g, e, r.p, 5, 0, 0, 0, 0); assert.ok(!r.g.world.has(e, Corpse)); damage(r.g, e, r.p, 10, 0, 0, 0, 0);
  damage(r.g, e, r.p, 1, HitFlag.Burn, 0, 0, 0); assert.ok(!r.g.world.has(e, Corpse), 'a blow, not a flicker of fire'); damage(r.g, e, r.p, 1, 0, 0, 0, 0); assert.ok(r.g.world.has(e, Corpse)); assert.equal(heard(r, Kind.kindWord), 1);
});
test('Loose Change: twice the pennies', () => {
  const paid = (with_: boolean) => { const a = home(); if (with_) { give(a.g, Kind.change); seen.add('change'); } const had = a.g.ps.pennies; for (let i = 0; i < 6; i++) damage(a.g, post(a.g, 30, 30, 1, ModelId.Tollman), a.p, 9, 0, 0, 0, 0); a.step(3); return a.g.ps.pennies - had; };
  assert.ok(paid(false) > 0); assert.equal(paid(true), paid(false) * 2);
});
test('Under the Stairs: the next three things are good ones, the first of them cherished', () => {
  const r = room('stairs'); r.g.home.tonight.found = 9; r.g.rng.chance = () => false;
  const got = Array.from({ length: 5 }, () => { const e = dropLoot(r.g, 30, 30, 3, Rarity.Plain); return Loot.rarity[e]; });
  assert.deepEqual(got, [2, 1, 1, 0, 0]); assert.equal(heard(r, Kind.stairs), 1);
});
test('One More Log: she would have gone out and does not, once', () => {
  const r = room('oneMoreLog'); damage(r.g, r.p, -1, 1e4, 0, 0, 0, 0);
  assert.equal(r.g.ps.dead, false); near(Health.hp[r.p]!, Health.max[r.p]! * 0.5); assert.equal(has(r.g, Kind.oneMoreLog), 0); assert.deepEqual(r.g.run.order, []); assert.equal(damage(r.g, r.p, -1, 1e4, 0, 0, 0, 0), 0, 'a moment of peace');
  r.run(2.1); damage(r.g, r.p, -1, 1e4, 0, 0, 0, 0); assert.equal(r.g.ps.dead, true); assert.ok(give(r.g, Kind.oneMoreLog), 'and may be given another');
});

// --------------------------------------------------------------------------------------- the Mourner's

test('Both Sides of the Blade: Reap goes all the way round', () => { const back = (id: KindnessId | null) => { const r = room(id), e = post(r.g, 18.6, 20); use(r, Bar.Main, 22, 20); return lost(e); }; assert.equal(back(null), 0); near(back('bothSides'), REAP.damage[0]! * 1.4); });
test('A Box of Three: three Lances abreast', () => {
  const r = room('boxOfThree'), all = [-1.6, 0, 1.6].map((z) => post(r.g, 26, 20 + z)); use(r, Bar.Second, 30, 20, 0.8); assert.ok(all.every((e) => lost(e) > 0));
  const q = room(null), one = [-1.6, 0, 1.6].map((z) => post(q.g, 26, 20 + z)); use(q, Bar.Second, 30, 20, 0.8); assert.deepEqual(one.map((e) => lost(e) > 0), [false, true, false]);
});
test('A Longer Chain: the Censer swings half as wide again', () => { const at = (id: KindnessId | null) => { const r = room(id), e = post(r.g, 20 + CENSER.radius + 1, 20); use(r, Bar.Q, 24, 20); return lost(e); }; assert.equal(at(null), 0); assert.ok(at('longerChain') > 0); });
test('A Row of Candles: three', () => { const r = room('rowOfCandles'); use(r, Bar.E, 24, 20); const all = zonesOf(r.g, SkillId.Vigil); assert.equal(all.length, 3); const at = all.map((e) => Transform.z[e]!).sort((a, b) => a - b); near(at[2]! - at[0]!, K.rowOfCandles.apart * 2); void VIGIL; });
test('Gently: Snuff finishes anyone under half', () => { const done = (id: KindnessId | null) => { const r = room(id), e = post(r.g, 21.6, 20, 1000); Health.hp[e] = 500 + SNUFF.damage; use(r, Bar.W, 21.6, 20); return r.g.world.has(e, Corpse) || !r.g.world.isAlive(e); }; assert.equal(done(null), false); assert.equal(done('gently'), true); });
test('Morning: Dawnfall leaves half the Flame, and does as much', () => {
  const dawn = (id: KindnessId | null) => { const r = room(id), e = post(r.g, 23, 20, 1e5); r.g.ps.flame = 100; tap(r.g, Button.R, 23, 20); r.run(1.2); return [r.g.ps.flame, lost(e)] as const; }, a = dawn(null), b = dawn('morning');
  assert.ok(a[0] < 5); assert.ok(b[0] >= 50); near(b[1], a[1]);
});

// ---------------------------------------------------------------------------------------- the Ringer's

const third = (r: Room, x: number) => { press(r.g, BUTTON[0]!, x, 20); r.run(0.6 + 0.6 + 0.8); release(r.g, BUTTON[0]!); r.run(0.6); };
test('Both Ends of the Rope: the third blow rings twice', () => { const hit = (id: KindnessId | null) => { const r = room(id, R), e = post(r.g, 21.6, 20, 1e5); third(r, 21.6); return lost(e); }; near(hit('bothEnds') - hit(null), 21 * 1.4, 0.05); });
test('Full Circles: Peal comes back in, hurts once more and leaves a hum', () => {
  const hit = (id: KindnessId | null) => { const r = room(id, R), e = post(r.g, 23, 20, 1e5); use(r, Bar.Second, 23, 20, 1); return [lost(e), humsOn(r.g, e)] as const; }, a = hit(null), b = hit('fullCircles');
  near(b[0] - a[0], (PEAL.damage + PEAL.perHum) * K.fullCircles.share * 1.4); assert.deepEqual([a[1], b[1]], [0, 1]);
});
test('A Heavier Bell: wider and harder', () => { const hit = (id: KindnessId | null, d: number) => { const r = room(id, R), e = post(r.g, 20.95 + d, 20, 1e5); use(r, Bar.Q, 24, 20, 3); return lost(e); }; assert.equal(hit(null, PASSING_BELL.radius + 1), 0); assert.ok(hit('heavierBell', PASSING_BELL.radius + 1) > 0); near(hit('heavierBell', 1) / hit(null, 1), K.heavierBell.harder); });
test('It Carries: whoever is finished humming leaves it to the next', () => {
  const left = (id: KindnessId | null) => { const r = room(id, R), a = post(r.g, 21.6, 20, 1e5); use(r, Bar.Main, 21.6, 20, 0.5); assert.equal(humsOn(r.g, a), 1); const b = post(r.g, 23, 20); damage(r.g, a, r.p, 1e6, 0, 0, 0, 0); r.run(0.1); return humsOn(r.g, b); };
  assert.equal(left(null), 0); assert.equal(left('itCarries'), 1); void HUM;
});
test('And One for Luck: a tenth, for everybody', () => { const hit = (id: KindnessId | null) => { const r = room(id, R), e = post(r.g, 32, 20, 1e5); r.g.ps.flame = 100; tap(r.g, Button.R, 24, 20); r.run(5.5); assert.equal(heard(r, Kind.oneForLuck), id ? 1 : 0); return lost(e); }; assert.equal(hit(null), 0); assert.ok(hit('oneForLuck') > 60); });
test('Through the Wall: Sally goes further, and takes along who stood beside the way', () => {
  const go = (id: KindnessId | null) => { const r = room(id, R), e = post(r.g, 23, 21.2); Motion.mass[e] = 1; use(r, Bar.E, 37, 20, 1.5); return [Transform.x[r.p]! - 20, lost(e) > 0] as const; }, a = go(null), b = go('throughTheWall');
  near(a[0], SALLY.length, 0.05); near(b[0], K.throughTheWall.length, 0.05); assert.deepEqual([a[1], b[1]], [false, true]);
});

// ---------------------------------------------------------------------------------------- the Sexton's

test('A Wider Spade: Dig reaches everybody in front, whole', () => {
  const hit = (id: KindnessId | null) => { const r = room(id, S), all = [-1.7, -0.6, 0.6, 1.7].map((z) => post(r.g, 21.1, 20 + z, 1e5)); use(r, Bar.Main, 24, 20, 0.5); return all.map((e) => Math.round(lost(e))); }, a = hit(null), b = hit('widerSpade');
  assert.ok(new Set(b).size === 1 && b[0]! > 10, `${b}`); assert.ok(a.reduce((x, y) => x + y) < b.reduce((x, y) => x + y) * 0.7);
});
test('Room for Two: the grave is much wider', () => { const r = room('roomForTwo', S); use(r, Bar.Q, 25, 20, 0.6); near(Zone.radius[zonesOf(r.g, SkillId.OpenGrave)[0]!]!, GRAVE.radius * K.roomForTwo.wide); });
test('A Family Stone: hits back at whoever hits it', () => {
  const back = (id: KindnessId | null) => { const r = room(id, S); use(r, Bar.W, 24, 20, 0.6); const q = r.g.world.query(Model); let stone = -1; for (let i = 0; i < q.count; i++) if (Model.id[q.ids[i]!] === ModelId.Headstone) stone = q.ids[i]!; const e = post(r.g, 25, 20); damage(r.g, stone, e, 5, 0, 1, 0, 0); r.run(0.1); return lost(e); };
  assert.equal(back(null), 0); near(back('familyStone'), K.familyStone.damage * 1.4); void STONE;
});
test('Both Ways: the road runs behind him as well', () => { const hit = (id: KindnessId | null) => { const r = room(id, S), a = post(r.g, 24, 20, 1e5), b = post(r.g, 14, 20, 1e5); use(r, Bar.E, 28, 20); return [lost(a) > 0, lost(b)] as const; }; assert.deepEqual(hit(null), [true, 0]); const w = hit('bothWays'); assert.ok(w[0]); near(w[1], LYCH.damage * 1.4); });
test('Good Soil: thrown earth holds them', () => { const r = room('goodSoil', S), e = post(r.g, 23, 20); use(r, Bar.Second, 23, 20, 0.5); assert.ok(Status.slow[e]! <= 0.021); assert.ok(Status.slowUntil[e]! > r.g.time + 1); assert.equal(heard(r, Kind.goodSoil), 1); });
test('Dig It Again: Fill Them In leaves the graves open, and one where there was none', () => {
  const open = (id: KindnessId | null, dug: boolean) => { const r = room(id, S), e = post(r.g, 25, 20, 1e5); if (dug) use(r, Bar.Q, 25, 20, 0.8); const was = lost(e); r.g.ps.flame = 100; tap(r.g, Button.R, 25, 20); r.run(2.5); if (dug) assert.ok(lost(e) - was > 100 * FILL.dug); return zonesOf(r.g, SkillId.OpenGrave).filter((z) => Zone.life[z]! > 2).length; };
  assert.equal(open(null, true), 0); assert.equal(open('digAgain', true), 1); assert.equal(open(null, false), 0); assert.equal(open('digAgain', false), 1);
});

// ---------------------------------------------------------------------------------------- the Teller's

test('A Strong Year: one more bee at every knock', () => { const bees = (id: KindnessId | null) => { const r = room(id, T), e = post(r.g, 24, 20, 1e5); use(r, Bar.Main, 24, 20, 0.6); void e; let n = 0; while (r.news.next()) if (r.g.events.type[r.news.i] === Ev.ProjectileEnd && r.g.events.c[r.news.i] === SkillId.Tell) n++; return n; }; assert.equal(bees(null), TELL.bees[0]); assert.equal(bees('strongYear'), TELL.bees[0]! + 1); });
test('Wet Leaves: wider, and hangs longer', () => {
  const r = room('wetLeaves', T), e = post(r.g, 25, 20 + SMOKE.radius + 1); use(r, Bar.Second, 25, 20, 0.5); assert.ok(smoked(r.g, e)); const z = zonesOf(r.g, SkillId.Smoke)[0]!; near(Zone.radius[z]!, SMOKE.radius * 1.5); r.run(SMOKE.life + 1); assert.equal(zonesOf(r.g, SkillId.Smoke).length, 1);
});
test('Three Skeps: one more hive may stand', () => { const n = (id: KindnessId | null) => { const r = room(id, T); for (let i = 0; i < 4; i++) use(r, Bar.Q, 20 + i, 24, 0.7); let k = 0; for (let i = 0; i < hives.ref.length; i++) if (hives.ref[i] !== 0) k++; assert.equal(count(r.g, ModelId.Skep), k); return k; }; assert.equal(n(null), SKEP.most); assert.equal(n('threeSkeps'), SKEP.most + 1); });
test('Comb and All: honey stings whoever stands in it', () => { const hurt = (id: KindnessId | null) => { const r = room(id, T), e = post(r.g, 25, 20, 1e5); use(r, Bar.W, 25, 20, 1.5); const was = lost(e); r.run(4); return lost(e) - was; }; assert.equal(hurt(null), 0); near(hurt('comb'), K.comb.dps * 4 * 1.4, 0.25); });
test('The Whole Row: three ribbons at once', () => { const tied = (id: KindnessId | null) => { const r = room(id, T), all = [post(r.g, 25, 20, 1e5), post(r.g, 25, 23, 1e5), post(r.g, 25, 26, 1e5), post(r.g, 28, 26, 1e5)]; use(r, Bar.E, 25, 20, 2); void all; return ribbons.on.reduce((a, b) => a + b, 0); }; assert.equal(tied(null), 1); assert.equal(tied('wholeRow'), 3); void CRAPE; });
test('Long Live Her: the Queen stays twice as long', () => { const hit = (id: KindnessId | null) => { const r = room(id, T), e = post(r.g, 25, 20, 1e5); r.g.ps.flame = 100; tap(r.g, Button.R, 25, 20); r.run(0.6 + QUEEN.life * 1.25); const mid = lost(e); r.run(2); return [lost(e), lost(e) - mid] as const; }, a = hit(null), b = hit('longLiveHer'); assert.equal(a[1], 0); assert.ok(b[1] > 0); near(b[0] / a[0], 2, 0.06); });

// ---------------------------------------------------------------------------------------- the Bidder's

test('Sunday Best: her guests hit half as hard again', () => { const hit = (id: KindnessId | null) => { const r = room(id, B), e = post(r.g, 21.8, 20, 1e5); r.run(6); return lost(e); }; near(hit('sundayBest') / hit(null), 1.5, 0.03); });
test('And Your Sister: whoever is asked brings one more, and more may stay', () => { const r = room('andYourSister', B); r.run(0.6); assert.equal(company.staying, GUEST.first); use(r, Bar.Second, 24, 20); assert.equal(company.staying, 4); use(r, Bar.Second, 24, 20); use(r, Bar.Second, 24, 20); assert.equal(company.staying, GUEST.keeps + 2); });
test('A Pair of Horses: two, side by side', () => {
  const run = (id: KindnessId | null) => { const r = room(id, B), beside = [post(r.g, 27, 17.6), post(r.g, 27, 22.4)]; alone(r); r.g.ps.flame = 100; tap(r.g, Button.E, 34, 20); r.run(0.5); let n = 0; for (let i = 0; i < HORSES; i++) if (horse(r.g, i) >= 0) n++; r.run(1.5); return [n, beside.filter((e) => lost(e) > 0).length] as const; };
  assert.deepEqual(run(null), [1, 0]); assert.deepEqual(run('pairOfHorses'), [2, 2]); assert.equal(count(room(null, B).g, ModelId.Horse), 0);
});
test('Shoulder to Shoulder: Close Ranks mends her while it holds', () => { const got = (id: KindnessId | null) => { const r = room(id, B); r.run(0.6); Health.hp[r.p] = 50; use(r, Bar.W, 24, 20, 6); return Health.hp[r.p]! - 50; }; assert.equal(got(null), 0); const r = got('shoulders'); near(r, RANKS.life * K.shoulders.mends * Health.max[0]!, 1); assert.ok(r > 15); });
test('And Again: Lift Together heaves twice', () => { const hit = (id: KindnessId | null) => { const r = room(id, B); r.run(0.6); const e = post(r.g, 28, 20, 1e5); let n = 0; heard(r, -1); use(r, Bar.Q, 28, 20, 1.2); void n; let lifts = 0; const ev = r.g.events; for (let i = 0; i < ev.type.length; i++) if (ev.type[i] === Ev.Impact && ev.c[i] === SkillId.Lift) lifts++; void e; return lifts; }; assert.equal(hit(null), 1); assert.equal(hit('andAgain'), 2); void LIFT; });
test('They Stayed: two of the village do not go home, and never more than two', () => {
  const left = (id: KindnessId | null) => { const r = room(id, B); r.run(0.6); r.g.ps.flame = 100; use(r, Bar.R, 24, 20, VILLAGE.life + 2.5); const once = company.all; use(r, Bar.R, 24, 20, VILLAGE.life + 2.5); return [once, company.all] as const; };
  assert.deepEqual(left(null), [GUEST.first, GUEST.first]); assert.deepEqual(left('theyStayed'), [GUEST.first + 2, GUEST.first + 2]);
});

// ------------------------------------------------------------------------------------- the Sin-Eater's (every number in eater.test.ts)

/** Three blows of the left button. */
const three = (r: Room) => { for (let k = 0; k < 3; k++) use(r, Bar.Main, 22, 20, 0.7); };
test('Said Properly: the third blow goes all the way round', () => { const hit = (id: KindnessId | null) => { const r = room(id, E), a = post(r.g, 21.6, 20, 1e5), b = post(r.g, 17.6, 20, 1e5); three(r); return [lost(a) > 0, lost(b) > 0]; }; assert.deepEqual(hit(null), [true, false]); assert.deepEqual(hit('saidProperly'), [true, true]); });
test("This Morning's Bread: a crust breaks into six", () => { const hit = (id: KindnessId | null) => { const r = room(id, E); post(r.g, 25, 20, 1e5); const all = [-1.9, -1.2, -0.5, 0.5, 1.2, 1.9].map((a) => post(r.g, 25 + Math.cos(a) * 3, 20 + Math.sin(a) * 3, 1e5)); use(r, Bar.Second, 25, 20); return all.filter((e) => lost(e) > 0).length; }; assert.equal(hit(null), 3); assert.equal(hit('morningsBread'), 6); });
test('A Deep Dish: calls from further off, and mends', () => { const hit = (id: KindnessId | null) => { const r = room(id, E), e = post(r.g, 28.5, 20, 1e5); Health.hp[r.p] = 50; use(r, Bar.Q, 24, 20); return [lost(e) > 0, Health.hp[r.p]! > 50]; }; assert.deepEqual(hit(null), [false, false]); assert.deepEqual(hit('deepDish'), [true, true]); });
test('Two Loaves: another one at their feet', () => { const hit = (id: KindnessId | null) => { const r = room(id, E), e = post(r.g, 21.8, 20, 1e5), f = post(r.g, 27, 20, 1e5); use(r, Bar.W, 27, 20, 0.8); return [carriesFor(r.g, e) > 0, carriesFor(r.g, f) > 0]; }; assert.deepEqual(hit(null), [false, true]); assert.deepEqual(hit('twoLoaves'), [true, true]); });
test('A Broad Back: every blow On My Head mends', () => { const hit = (id: KindnessId | null) => { const r = room(id, E); use(r, Bar.E, 24, 20, 0.5); Health.hp[r.p] = 50; damage(r.g, r.p, -1, 1, 0, 0, 0, 0); r.run(0.05); assert.equal(sins.count, 1); return Health.hp[r.p]! - 50; }; assert.ok(hit(null) < 0); near(hit('broadBack'), Health.max[room('broadBack', E).p]! * K.broadBack.mends, 0.35); });
test('Second Sitting: the table is eaten from twice', () => { const hit = (id: KindnessId | null) => { const r = room(id, E), e = post(r.g, 24, 21, 1e5); r.g.ps.flame = 100; use(r, Bar.R, 26, 20, 3.6); return lost(e); }; near(hit('secondSitting') / hit(null), 1 + K.secondSitting.share, 0.05); });

// ----------------------------------------------------------------------------------------- all together

test('nobody can have more than there may be, or another class\'s', () => {
  const { g } = room(null); for (let i = 0; i < 9; i++) give(g, Kind.bread); assert.equal(has(g, Kind.bread), KINDNESS_MOST[Kind.bread]); assert.equal(give(g, Kind.bothEnds), false); assert.equal(give(g, -1), false); assert.equal(give(g, 999), false);
});
test('with everything at once a long fight goes on, nothing is left behind, and going out ends it all', async () => {
  const { dummies, spawnTallowed } = await import('./arena.ts');
  for (const cls of [M, R, S, T, B]) {
    const r = room(null, cls, 1, [dummies]), { g } = r;
    for (let k = 0; k < KINDNESS_IDS.length; k++) for (let i = 0; i < KINDNESS_MOST[k]!; i++) if (k !== Kind.oneMoreLog) give(g, k);
    for (let i = 0; i < 1500; i++) {
      if (i % 30 === 0 && r.s.countEnemies() < 25) for (let q = 0; q < 6; q++) spawnTallowed(g, 14 + q * 2, i % 60 ? 14 : 26, 6);
      if (i % 25 === 0) { g.ps.cooldown.fill(0); g.ps.flame = g.ps.flameMax; tap(g, BUTTON[(i / 25) % 7]!, 20 + Math.sin(i) * 5, 20 + Math.cos(i) * 5); }
      Health.hp[r.p] = Math.max(Health.hp[r.p]!, 60); r.s.step(STEP); g.world.query(Brain);
      assert.ok(Number.isFinite(Health.hp[r.p]!) && Number.isFinite(Transform.x[r.p]!), `class ${cls}`);
    }
    assert.ok(g.world.live < 200, `${g.world.live} things alive`);
    damage(g, r.p, -1, 1e6, 0, 0, 0, 0); if (!g.ps.dead) { r.run(8.1); damage(g, r.p, -1, 1e6, 0, 0, 0, 0); damage(g, r.p, -1, 1e6, 0, 0, 0, 0); }
    assert.ok(g.ps.dead); const had = g.run.order.length; r.run(4); assert.equal(lights.count, 0); assert.equal(g.run.order.length, had, 'they are hers tonight, whatever happens');
  }
});
after(() => { const missing = KINDNESS_IDS.filter((id) => !seen.has(id) && id !== 'twoCups'); assert.deepEqual(missing, [], 'every one of them has a test'); });
void kindnessSystem; void Health;

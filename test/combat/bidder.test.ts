/** The Bidder: each skill, each cherished thing, and her guests, who come and go with her and leave nothing behind. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { clipLength } from '../../src/game/anim.ts';
import { Corpse, Fighter, Health, Model, Motion, Status, Transform } from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { ASK, BIDDER_EFFECT, EXCUSE, GUEST, HORSE, KNOCK, LIFT, RANKS, VILLAGE } from '../../src/game/data/bidder.ts';
import { EFFECT, EffectBit } from '../../src/game/data/items.ts';
import { Button, STEP, type Game } from '../../src/game/game.ts';
import { ClassId, Clip, ModelId, Side, SkillId } from '../../src/game/ids.ts';
import { horse } from '../../src/game/player/kits/bidder.ts';
import { company, guestAt, GUESTS, namedOne } from '../../src/game/player/kits/guests.ts';
import { resetPlayerState } from '../../src/game/player/state.ts';
import { Simulation } from '../../src/game/run.ts';
import { newGame } from '../../src/game/state.ts';
import { systems } from '../../src/game/systems.ts';
import { movementSystem } from '../../src/game/systems/movement.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { arena, dummies, post, press, release, spawnTallowed, tap } from './arena.ts';

clipLength[ModelId.Guest]![Clip.attack] = 0.8;
const start = (level = 5, enemies = [] as Parameters<typeof arena>[2]) => { const a = arena(level, 7, enemies, ClassId.Bidder); a.g.rng.next = () => 0.5; a.g.rng.range = (x, y) => (x + y) / 2; return a; };
const all = (g: Game) => { const o: number[] = []; for (let i = 0; i < GUESTS; i++) { const e = guestAt(g, i); if (e >= 0 && !g.world.has(e, Corpse)) o.push(e); } return o; };
const lost = (e: number) => Health.max[e]! - Health.hp[e]!;
const from = (a: number, b: number) => Math.hypot(Transform.x[a]! - Transform.x[b]!, Transform.z[a]! - Transform.z[b]!);
/** Nobody of hers, to see what she does by herself. */
const alone = (g: Game) => { for (const e of all(g)) damage(g, e, -1, 1e9, 0, 0, 0, 0); };
const put = (e: number, x: number, z: number) => { Transform.x[e] = Transform.px[e] = x; Transform.z[e] = Transform.pz[e] = z; };

test('she begins with two, who come out of the dark, count for nobody and carry no flame', () => {
  const { g, s, p, run } = start(); run(1);
  const them = all(g);
  assert.equal(them.length, GUEST.first); assert.equal(company.staying, GUEST.first); assert.equal(s.countEnemies(), 0);
  for (const e of them) { assert.equal(Fighter.side[e], Side.Mourner); assert.equal(Model.flame[e], 0); assert.equal(Model.dissolve[e], 0); assert.ok(from(e, p) < 3.5); assert.ok(Math.abs(Health.max[e]! - Health.max[p]! * GUEST.hp) < 0.01); }
});

test('Knock: two raps and a push; feeds the Flame; the one she knocked is named, and they go for that one', () => {
  const { g, p, run } = start(); run(1); g.ps.flame = 0;
  const near = post(g, 22, 20), far = post(g, 20, 13);
  tap(g, Button.Move | Button.Stand, 22, 20, near); run(0.3);
  assert.ok(lost(near) >= KNOCK.damage[0]! * 0.9); assert.equal(namedOne(g), near); assert.ok(g.ps.flame > KNOCK.flame);
  run(4);
  assert.equal(lost(far), 0); assert.ok(all(g).every((e) => from(e, near) < 1.6), 'they stand by whoever was named');
  assert.ok(lost(near) > KNOCK.damage[0]! + GUEST.damage * 3);
  run(KNOCK.named); assert.equal(namedOne(g), -1); void p;
});

test('the third one pushes, warm hands mend her, and the late guest knocks twice', () => {
  const { g, p, run } = start(); run(1); alone(g); run(0.1);
  const e = post(g, 22, 20, 1e5); Motion.mass[e] = 1;
  g.ps.effects = EffectBit.warmHands; Health.hp[p] = 50;
  press(g, Button.Move | Button.Stand, 22, 20, e); run(KNOCK.total[0]! + KNOCK.total[1]! + KNOCK.contact[2]! + 0.12); release(g, Button.Move | Button.Stand);
  assert.ok(Health.hp[p]! > 50); assert.ok(Motion.kx[e]! > 1);
  run(2); put(e, 22, 20); g.ps.effects = EffectBit.lateGuest; const was = lost(e); run(EFFECT.lateGuest.still + 0.2);
  tap(g, Button.Move | Button.Stand, 22, 20, e); run(0.9);
  const got = lost(e) - was, one = KNOCK.damage[0]! * Fighter.power[p]!;
  assert.ok(got > one * 1.8 && got < one * 2.3, `${got} against ${one}`);
});

test('Ask: one more each time, four at most, then it heals them; it costs nothing when nobody needs it', () => {
  const { g, run } = start(); run(1);
  for (let i = 0; i < 2; i++) { g.ps.flame = 100; tap(g, Button.Second, 24, 20); run(0.8); assert.ok(Math.abs(g.ps.flame - (100 - ASK.cost)) < 0.5); }
  assert.equal(all(g).length, GUEST.keeps);
  g.ps.flame = 100; tap(g, Button.Second, 24, 20); run(0.8); assert.equal(g.ps.flame, 100); assert.equal(all(g).length, GUEST.keeps);
  const him = all(g)[1]!; damage(g, him, -1, 40, 0, 0, 0, 0); assert.ok(lost(him) > 40 * (1 - GUEST.armor) - 1);
  tap(g, Button.Second, 24, 20); run(0.8); assert.equal(lost(him), 0); assert.ok(g.ps.flame < 81);
  g.ps.effects = EffectBit.oneMore; g.ps.flame = 100; tap(g, Button.Second, 24, 20); run(0.8); assert.equal(all(g).length, GUEST.keeps + 1);
});

test('Lift Together: they run there, everybody goes up and is stunned, and more of them do more', () => {
  const heave = (n: number) => {
    const { g, run } = start(); run(1); if (n === 0) { alone(g); run(0.1); }
    const e = post(g, 25, 20, 1e5), off = post(g, 25, 28, 1e5); Motion.mass[e] = 1; g.ps.flame = 100;
    tap(g, Button.Q, 25, 20); run(LIFT.contact + LIFT.rush + 0.04);
    const hurt = lost(e); let high = 0; const stunned = Status.stunUntil[e]! - g.time;
    for (let i = 0; i < 50; i++) { run(STEP); high = Math.max(high, Transform.y[e]!); }
    assert.equal(lost(off), 0); assert.ok(Math.abs(Transform.y[e]!) < 1e-4);
    return { hurt, high, stunned, near: all(g).filter((o) => from(o, e) < 3).length };
  };
  const two = heave(2), none = heave(0);
  assert.ok(two.hurt > (LIFT.damage + 2 * LIFT.each) * 1.3); assert.ok(two.high > LIFT.high * 0.8); assert.ok(two.stunned > LIFT.stun * 0.8); assert.equal(two.near, 2);
  assert.equal(none.hurt, 0, 'her own staff does not reach that far');
});

test('Lift with nobody there is a small blow of her own', () => {
  const { g, run } = start(); run(1); alone(g); run(0.1);
  const e = post(g, 21.8, 20, 1e5); g.ps.flame = 100;
  tap(g, Button.Q, 21.8, 20); run(0.4); assert.ok(lost(e) > LIFT.alone * 0.9); assert.ok(lost(e) < 60);
});

test('Close Ranks: most of what is meant for her is taken by them, and only while they are there', () => {
  const { g, p, run } = start(); run(1); Health.hp[p] = Health.max[p]!; g.ps.flame = 100;
  const e = post(g, 35, 35, 1e5);
  tap(g, Button.W, 20, 20); run(0.8);
  assert.ok(all(g).every((o) => from(o, p) < RANKS.radius + 0.5));
  damage(g, p, e, 50, 0, 0, 0, 0); run(0.1);
  assert.ok(Math.abs(lost(p) - 50 * (1 - RANKS.share)) < 0.2, `${lost(p)}`);
  const theirs = all(g).reduce((n, o) => n + lost(o), 0); assert.ok(Math.abs(theirs - 50 * RANKS.share * (1 - RANKS.armor)) < 1, `${theirs}`);
  alone(g); run(0.1); const was = lost(p); damage(g, p, e, 10, 0, 0, 0, 0); assert.ok(Math.abs(lost(p) - was - 10) < 0.01, 'with nobody there it is all hers');
  run(RANKS.life); assert.equal(Health.armor[p], 0);
});

test('Black Horse: through all of them once, thrown to both sides, and gone', () => {
  const { g, run } = start(); run(1); alone(g); run(0.1);
  const row = [23, 26, 29, 32].map((x, i) => { const e = post(g, x, 20 + (i & 1 ? 0.4 : -0.4), 1e5); Motion.mass[e] = 1; return e; }), aside = post(g, 26, 24, 1e5); g.ps.flame = 100;
  tap(g, Button.E, 35, 20); run(HORSE.contact + 0.05); const h = horse(g); assert.ok(h >= 0 && Model.id[h] === ModelId.Horse && !g.world.has(h, Fighter));
  run(1.6);
  for (const e of row) assert.ok(lost(e) > HORSE.damage * 1.2 && lost(e) < HORSE.damage * 1.8, `${lost(e)}`);
  assert.equal(lost(aside), 0); assert.ok(Transform.z[row[0]!]! < 19.4 && Transform.z[row[1]!]! > 20.6);
  assert.equal(horse(g), -1);
});

test('The Whole Village: all her Flame, eight more, all of them quicker, and after ten seconds they go', () => {
  const { g, run } = start(); run(1); g.ps.flame = 90;
  tap(g, Button.R, 24, 20); run(1.4);
  assert.equal(all(g).length, GUEST.first + VILLAGE.many); assert.ok(g.ps.flame < 5); assert.equal(company.staying, GUEST.first);
  run(VILLAGE.life + 0.5); assert.equal(all(g).length, GUEST.first);
  // However it is reached, there are never more than thirteen.
  g.ps.effects = EffectBit.oneMore; for (let i = 0; i < 3; i++) { g.ps.flame = 100; tap(g, Button.Second, 24, 20); run(0.8); }
  g.ps.cooldown.fill(0); g.ps.flame = 100; tap(g, Button.R, 24, 20); run(1.4); assert.equal(all(g).length, GUEST.most);
});

test('Excuse Me: a step, or a place changed with the guest she points at', () => {
  const { g, p, run } = start(); run(1);
  tap(g, Button.Step, 36, 20); run(0.4); assert.ok(Math.abs(Transform.x[p]! - 20 - EXCUSE.length) < 0.2);
  run(2); const him = all(g)[0]!, other = all(g)[1]!; put(him, Transform.x[p]! + 7, 22); put(other, 5, 5);
  const x = Transform.x[p]!, z = Transform.z[p]!, hx = Transform.x[him]!, hz = Transform.z[him]!;
  tap(g, Button.Step, hx + 0.3, hz); run(0.45);
  assert.ok(Math.hypot(Transform.x[p]! - hx, Transform.z[p]! - hz) < 0.4, 'she is where he was'); assert.ok(Math.hypot(Transform.x[him]! - x, Transform.z[him]! - z) < 1.6, 'and he is where she was');
});

test('Warm Welcome and Long Farewell', () => {
  const { g, run } = start(); run(1); g.ps.effects = EffectBit.warmWelcome | EffectBit.longFarewell;
  const e = post(g, 20, 17.5, 1e5); g.ps.flame = 50; run(4); assert.ok(g.ps.flame > 50 + BIDDER_EFFECT.warmWelcome * 3);
  const him = all(g)[0]!; put(him, 20, 18.5); const was = lost(e); damage(g, him, e, 1e6, 0, 0, 0, 0); run(STEP * 2);
  assert.ok(lost(e) - was > BIDDER_EFFECT.longFarewell.damage); assert.ok(Status.stunUntil[e]! > g.time + 0.5);
});

test('left behind they step out of the dark beside her; she walks through them; nobody stands in her way', () => {
  const { g, p, run } = start(1, [movementSystem]); run(1);
  for (const e of all(g)) put(e, 3, 3);
  run(1); for (const e of all(g)) assert.ok(from(e, p) < 3.5);
  const him = all(g)[0]!; put(him, 21, 20); press(g, Button.Move, 26, 20); const x = Transform.x[p]!; run(0.5); release(g, Button.Move);
  assert.ok(Transform.x[p]! - x > 2.4);
});

test('they leave no trace: getting up again, her fall, another night', () => {
  const { g, p, run } = start(); run(1); g.ps.flame = 100; tap(g, Button.R, 24, 20); run(1.4);
  g.ps.dead = true; run(1.5); assert.equal(all(g).length, 0); assert.equal(company.all, 0);
  g.ps.dead = false; Health.hp[p] = 100; run(1); assert.equal(all(g).length, GUEST.first);
  g.ps.flame = 100; tap(g, Button.Second, 24, 20); run(0.8); assert.equal(all(g).length, 3);
  // Through a door: they wait outside, as many as there were.
  g.home.inside = true; resetPlayerState(g); run(1); assert.equal(all(g).length, 0);
  resetPlayerState(g); g.home.inside = false; run(1); assert.equal(all(g).length, 3);
  const next = start(); assert.equal(all(next.g).length <= GUEST.first, true); next.run(1); assert.equal(all(next.g).length, GUEST.first);
});

test('a crowd: they fight, they fall, they feed her, and the numbers stay right', () => {
  const { g, s, run } = arena(4, 3, [dummies], ClassId.Bidder); run(0.5);
  const news = g.events.reader(); let finished = 0, fell = 0;
  for (let i = 0; i < 24; i++) spawnTallowed(g, 14 + (i % 8) * 1.6, 12 + Math.floor(i / 8) * 1.5, 4);
  for (let t = 0; t < 30; t++) {
    g.ps.flame = Math.max(g.ps.flame, 40); Health.hp[g.player] = Health.max[g.player]!; if (company.staying < 4) tap(g, Button.Second, 24, 20);
    run(1);
    while (news.next()) if (g.events.type[news.i] === Ev.Death) { if (Fighter.side[g.events.a[news.i]!] === Side.Dead) finished++; else fell++; }
    assert.equal(company.all, all(g).length); assert.ok(company.all <= GUEST.most);
    for (const e of all(g)) assert.ok(Number.isFinite(Transform.x[e]!) && Number.isFinite(Transform.z[e]!));
  }
  assert.ok(finished >= 12, `${finished} finished`); assert.equal(s.countEnemies(), 24 - finished); void fell; void SkillId;
});

test('a real night with company: through the first halls and a door, nobody lost, nobody in a wall', () => {
  start().g.world.reset();
  const d = { ...generate(11), packs: [], spawns: [] }, g = newGame(d, createLocalNav(d), 11); g.ps.cls = ClassId.Bidder;
  const s = new Simulation(g, systems); s.init(); const p = g.player;
  Health.invuln[p] = Infinity;
  const way = [d.lamps[0]!, d.lamps[1]!, d.lamps[2]!];
  for (const to of way) {
    for (let i = 0; i < 60 * 90; i++) {
      if (Math.hypot(Transform.x[p]! - to.x, Transform.z[p]! - to.z) < 2) break;
      g.input.aimX = to.x; g.input.aimZ = to.z; g.input.held = Button.Move; if (i % 40 === 0) g.input.pressed = Button.Move;
      s.step(STEP);
      if (i % 30 === 0) for (const e of all(g)) assert.ok(from(e, p) < GUEST.lost + 1 && g.nav.free(Transform.x[e]!, Transform.z[e]!, 0.2), `${Transform.x[e]}, ${Transform.z[e]}`);
    }
  }
  assert.equal(company.all, GUEST.first);
});

test('thirteen of them add less than 0.2 ms to a step', () => {
  const cost = (n: number) => {
    const { g, s, run } = arena(6, 5, [dummies], ClassId.Bidder); run(0.5); if (n === 0) company.owed = 0;
    Health.invuln[g.player] = Infinity; for (let i = 0; i < 40; i++) spawnTallowed(g, 8 + (i % 10) * 2.4, 8 + Math.floor(i / 10) * 6, 6);
    if (n === 0) alone(g); else { g.ps.effects = EffectBit.oneMore; g.ps.godMode = true; }
    const kit = s.systems.find((q) => q.name === 'player')!, step = kit.step, all = new Float64Array(1200); let at = 0;
    (kit as { step: typeof step }).step = (a, b) => { const t = performance.now(); step.call(kit, a, b); all[at++ % 1200] = performance.now() - t; };
    try { for (let i = 0; i < 1800; i++) { if (n && i % 40 === 0) { g.ps.cooldown.fill(0); g.input.aimX = 24; g.input.aimZ = 20; g.input.pressed = i % 80 ? Button.Second : company.all < 12 ? Button.R : 0; } s.step(STEP); } } finally { (kit as { step: typeof step }).step = step; }
    all.sort(); return all[600]!;
  };
  const with13 = cost(13), none = cost(0);
  console.log(`company: ${(with13 - none).toFixed(3)} ms a step (median ${with13.toFixed(3)} against ${none.toFixed(3)})`);
  assert.ok(with13 - none < 0.2);
});

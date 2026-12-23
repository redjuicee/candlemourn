/**
 * Happenings (docs/NIGHTS.md, 9): one or two small things aside from the way, from the second night on. None is needed, none shuts a door, all
 * of them leave something, and one that is walked past costs nothing. Which and where: game/happenspots.ts; numbers: data/happenings.ts.
 *
 * Whoever shows them reads `things` and Ev.Happen. What is done of tonight's is in the register's numbers (`happened.<class>`), so that
 * opening the page again brings nothing twice.
 */
import { MAX_ENTITIES, type Query } from '../../core/ecs.ts';
import { Ev, HitFlag, type EventReader } from '../../core/events.ts';
import { clamp, turn } from '../../core/math.ts';
import { play } from '../anim.ts';
import { Anim, Brain, Corpse, Elite, Fighter, Health, Model, Motion, Transform } from '../components.ts';
import { damage, spawnFighter } from '../damage.ts';
import { ENEMIES, hpAt, powerAt, REMEMBERED } from '../data/enemies.ts';
import { HAPPEN as N, HAPPEN_COUNTS, HAPPENED, Happen, HOPS, hopX, hopZ, Is, LETTERS, Now, OWN_DONE, OWN_SLOT } from '../data/happenings.ts';
import { growth } from '../data/home.ts';
import { Kind, KINDNESS_MOST } from '../data/nights.ts';
import { draught } from '../draught.ts';
import { spawnEnemy, wake } from '../enemies/index.ts';
import { Mind, S } from '../enemies/mind.ts';
import { stampOf, strengthOf, turnOf } from '../almanack.ts';
import { deadHealth, deadPower, smallOne, under } from '../foes.ts';
import type { Game, System } from '../game.ts';
import { layOut, ownTonight, tonights, type Asked } from '../happenspots.ts';
import { Clip, ModelId, Rarity, roleOf, Side } from '../ids.ts';
import { count } from '../register.ts';
import { fighters } from '../spatial.ts';
import { shake } from './combat.ts';
import { adopt, walkDog } from './dog.ts';
import { anyKind, give } from './kindness.ts';
import { dropLoot, levelOf } from './loot.ts';
import { pay } from './trade.ts';
import { awake } from './wakeful.ts';

const MOST = 12;
/** Everything that belongs to tonight's, for whoever shows it. of: Happen, part: which of its things, is: Is, held: 0..1 while she stands by it, or how much of its time is gone. seen: she has been near. ref: its body, if it has one. */
export const things = {
  count: 0, of: new Uint8Array(MOST), slot: new Uint8Array(MOST), part: new Uint8Array(MOST), is: new Uint8Array(MOST), seen: new Uint8Array(MOST),
  x: new Float32Array(MOST), /** Height of the floor there. */ y: new Float32Array(MOST), z: new Float32Array(MOST), rot: new Float32Array(MOST), held: new Float32Array(MOST), ref: new Int32Array(MOST),
  /** What the three stones ask. */ asked: null as Asked | null,
};
const T = things;
/** On nobody's side. */
const NOBODY = 2;
const WAY = 3, POINTS = 128;

/** What goes on by itself. One of each at most, and nothing here but numbers. */
const D = {
  laid: false, who: 0,
  /** Dinner: seconds gone, who has come so far, which wave is next. */ dinner: 0, came: 0, wave: 0,
  /** Gong: seconds gone, how many were called, how many of those are finished. */ gong: 0, called: 0, gone: 0,
  /** The change: which lamp she is off to, how long she stops there, where she is on her way, and how much has been shaken out of her. */ leg: 0, stop: 0, at: 0, points: 0, asked: -1, again: 0, spilt: 0,
  /** Candles: seconds that each still burns. */ left0: 0, left1: 0,
  /** The dog: how long it has sat there. */ sat: 0,
  /** The candle with nobody by it: seconds sat beside it, and how much has been said. */ up: 0, said: 0,
  /** The eel: knocks he has had. */ knocks: 0,
  /** Hiding: how many have been found. */ found: 0,
  /** Hopscotch: which square is next, and seconds since the last. */ hop: 0, hopFor: 0,
};
const fresh = { ...D };
const guests = new Int32Array(16), called = new Int32Array(96), way = new Float32Array(POINTS * 2), order = new Uint8Array(3), lit = new Uint8Array(MAX_ENTITIES), spot = new Float32Array(2);
let news: EventReader | null = null, brains: Query;

const say = (g: Game, i: number, what: number, v = 0) => { g.events.emit(Ev.Happen, T.ref[i] ? g.world.deref(T.ref[i]!) : -1, what, T.of[i]!, T.x[i]!, 0, T.z[i]!, v); };
const find = (of: number, part: number) => { for (let i = 0; i < T.count; i++) if (T.of[i] === of && T.part[i] === part) return i; return -1; };

/** Written down at once: this one is over for tonight, whichever way. */
function close(g: Game, i: number, done: boolean, v = 0) {
  const { counts } = g.home.register, key = HAPPENED[D.who]!, was = counts[key] ?? 0, tonight = stampOf(g) * 4;
  if (T.slot[i] === OWN_SLOT) counts[OWN_DONE[D.who]!] = stampOf(g);
  else counts[key] = (was >= tonight && was < tonight + 4 ? was : tonight) | (1 << T.slot[i]!);
  for (let k = 0; k < T.count; k++) if (T.of[k] === T.of[i]) { T.is[k] = Is.Done; T.held[k] = 0; }
  if (done) count(g, HAPPEN_COUNTS[T.of[i]!]!);
  g.home.saveVersion++;
  say(g, i, done ? Now.Done : Now.Over, v);
}
const isDone = (g: Game, slot: number) => { if (slot === OWN_SLOT) return g.home.register.counts[OWN_DONE[D.who]!] === stampOf(g); const was = g.home.register.counts[HAPPENED[D.who]!] ?? 0, tonight = stampOf(g) * 4; return was >= tonight && was < tonight + 4 && (was & (1 << slot)) !== 0; };
const more = (g: Game, n: number, each: number) => n + each * growth(strengthOf(g));

// ------------------------------------------------------------------------------------- setting it out

const floor = (g: Game, x: number, z: number) => g.dungeon.ground?.[Math.floor(z) * g.dungeon.w + Math.floor(x)] ?? 0;
/** Something that only stands there: a stone, a bell in its frame. */
function stands(g: Game, model: number, x: number, z: number, rot: number): number {
  const { world } = g, e = world.spawn();
  if (e < 0) return 0;
  world.add(e, Transform); world.add(e, Model); world.add(e, Anim);
  Transform.x[e] = Transform.px[e] = x; Transform.z[e] = Transform.pz[e] = z; Transform.y[e] = Transform.py[e] = floor(g, x, z); Transform.rot[e] = Transform.prot[e] = rot;
  Model.id[e] = model; Model.scale[e] = 1; Model.seed[e] = 0.5;
  play(e, Clip.idle, 1, 0, true, true);
  Anim.rate[e] = 1;
  return world.ref(e);
}
/** Somebody who is not in the fight. */
function somebody(g: Game, model: number, x: number, z: number, rot: number, clip: number): number {
  const e = spawnFighter(g, model, NOBODY, x, z, rot, 1e6, 0.4, 1e6);
  if (e < 0) return 0;
  Motion.ghost[e] = 2; Fighter.poise[e] = Fighter.poiseLeft[e] = 1e9; Mind.from[e] = -1; Mind.again[e] = 0;
  play(e, clip, 1, 0, false, true); if (clip === Clip.sit) Anim.time[e] = 9;
  return g.world.ref(e);
}

/** Begins a night. An `init` of its own, because it waits for the first step: until then somebody else may still put the coat on. */
const evening = { init(g: Game) {
  D.laid = true; D.who = g.ps.cls;
  if (g.level.state !== 'playing') return;
  const list = [...tonights(D.who, turnOf(g), g.run.leaf ? LETTERS : g.home.register.counts['letters'] ?? 0), ...ownTonight(D.who, turnOf(g), g.dungeon.area ?? 0)], { lays, asked } = layOut(g, list);
  T.asked = asked;
  for (const l of lays) {
    if (isDone(g, l.slot) || T.count >= MOST) continue;
    const i = T.count++;
    T.of[i] = l.of; T.slot[i] = l.slot; T.part[i] = l.part; T.x[i] = l.x; T.y[i] = floor(g, l.x, l.z); T.z[i] = l.z; T.rot[i] = l.rot; T.is[i] = Is.Waits; T.seen[i] = 0; T.held[i] = 0; T.ref[i] = 0;
    const { x, z, rot, of, part } = l;
    if (of === Happen.hiding && part === 0) { T.ref[i] = somebody(g, smallOne(g), x, z, rot, Clip.sit); const e = g.world.deref(T.ref[i]!); if (e >= 0) Health.invuln[e] = Infinity; }
    else if (of === Happen.boot && part === 0) { T.ref[i] = somebody(g, smallOne(g), x, z, rot, Clip.sit); const e = g.world.deref(T.ref[i]!); if (e >= 0) Model.flame[e] = 0.55; }
    else if (of === Happen.gong) T.ref[i] = stands(g, ModelId.BellFrame, x, z, rot);
    else if (of === Happen.stones) T.ref[i] = stands(g, ModelId.Headstone, x, z, rot);
    else if (of === Happen.dog && part === 0) { T.ref[i] = somebody(g, ModelId.Wickhound, x, z, rot, Clip.sit); const e = g.world.deref(T.ref[i]!); if (e >= 0) { Model.flame[e] = 0; Motion.radius[e] = 0.38; } }
    else if (of === Happen.dog) T.ref[i] = stands(g, ModelId.Headstone, x, z, rot);
    else if (of === Happen.change) T.ref[i] = counter(g, x, z, rot);
    // Nobody has been sent for it yet.
    if (part === 1 && (of === Happen.boot || of === Happen.dog || of === Happen.eel || of === Happen.hopscotch)) T.is[i] = Is.Away;
    if (part > 0 && of === Happen.hiding) T.is[i] = Is.Away;
  }
} };

// ------------------------------------------------------------------------------------------ one by one

/** Whether she stands by thing `i` for as long as it wants. Nobody chooses anything in a fight, nor in passing. */
function stood(g: Game, i: number, hold: number, dt: number, x: number, z: number, near: number = N.near): boolean {
  const p = g.player, dx = T.x[i]! - x, dz = T.z[i]! - z, v = Motion.vx[p]! * Motion.vx[p]! + Motion.vz[p]! * Motion.vz[p]!;
  if (dx * dx + dz * dz > near * near || v > 0.6 || !quiet(g, x, z, N.peace)) { T.held[i] = Math.max(0, T.held[i]! - dt * 2); return false; }
  T.held[i] = T.held[i]! + dt / hold;
  if (T.held[i]! < 1) return false;
  T.held[i] = 0;
  return true;
}
function quiet(g: Game, x: number, z: number, r: number): boolean {
  const n = fighters.near(x, z, r);
  for (let i = 0; i < n; i++) { const e = fighters.found[i]!; if (Brain.kind[e] !== ModelId.FerryDog && awake(g, e)) return false; }
  return true;
}
const beside = (i: number, x: number, z: number, r: number) => (T.x[i]! - x) ** 2 + (T.z[i]! - z) ** 2 < r * r;

/** She sits there and wants one small thing that lies two rooms on. */
function boot(g: Game, i: number, dt: number, x: number, z: number) {
  const e = g.world.deref(T.ref[i]!), it = find(Happen.boot, 1);
  if (e < 0 || it < 0) return;
  Motion.vx[e] = Motion.vz[e] = Motion.kx[e] = Motion.kz[e] = 0; Health.hp[e] = Health.max[e]!;
  // A blow meant for somebody else does nothing to her.
  if (g.tick % 6 === 0 && !quiet(g, T.x[i]!, T.z[i]!, N.boot.safe)) Health.invuln[e] = g.time + 0.4;
  if (T.is[i] === Is.Waits) { if (stood(g, i, N.boot.hold, dt, x, z)) { T.is[i] = Is.Busy; T.is[it] = Is.Waits; T.seen[it] = 1; say(g, i, Now.Begins); } return; }
  if (T.is[it] === Is.Waits) { if (beside(it, x, z, N.boot.pick)) { T.is[it] = Is.Busy; say(g, it, Now.Step, 1); } return; }
  // It goes where she goes.
  T.x[it] = x; T.z[it] = z;
  if (!stood(g, i, N.boot.hold, dt, x, z)) return;
  T.is[it] = Is.Away; Model.flame[e] = 0;
  const k = under(g, 'nobody') ? -1 : anyKind(g);
  close(g, i, true);
  T.is[it] = Is.Away;
  if (k < 0 || !give(g, k)) pay(g, more(g, N.dinner.pennies, 6), T.x[i]!, T.z[i]!); // alloc-ok: once in a night
}

/** Eleven of them, by fours, and she sits it out. */
function dinner(g: Game, i: number, dt: number, x: number, z: number) {
  const C = N.dinner;
  if (T.is[i] === Is.Waits) { if (stood(g, i, C.hold, dt, x, z, N.near + 0.7)) { T.is[i] = Is.Busy; D.dinner = 0; D.came = 0; D.wave = 0; say(g, i, Now.Begins); } return; }
  D.dinner += dt; T.held[i] = clamp(D.dinner / C.lasts, 0, 1);
  if (g.ps.dead || !beside(i, x, z, C.leave)) { close(g, i, false); return; }
  while (D.wave < C.waves.length && D.dinner >= C.waves[D.wave]!) {
    const n = C.heads[D.wave]!, model = smallOne(g), turned = g.rng.range(0, Math.PI * 2);
    for (let k = 0; k < n && D.came < guests.length; k++) {
      const a = turned + (k / n) * Math.PI * 2;
      if (!g.nav.nearestFree(T.x[i]! + Math.sin(a) * C.ring, T.z[i]! + Math.cos(a) * C.ring, 0.45, spot) || !g.nav.lineClear(T.x[i]!, T.z[i]!, spot[0]!, spot[1]!, 0.2)) { spot[0] = T.x[i]! + Math.sin(a) * 2.6; spot[1] = T.z[i]! + Math.cos(a) * 2.6; if (!g.nav.nearestFree(spot[0]!, spot[1]!, 0.45, spot)) continue; }
      const e = spawnEnemy(g, model, spot[0]!, spot[1]!, a + Math.PI, -1, 'lying', 1 + g.level.lampsLit);
      if (e < 0) continue;
      Health.hp[e] = Health.max[e] = Health.max[e]! * C.hp; Mind.again[e] = 1; wake(g, e, 0.05 + k * 0.25);
      guests[D.came++] = g.world.ref(e);
    }
    D.wave++; say(g, i, Now.Step, D.wave);
  }
  if (D.dinner < C.lasts) return;
  // Whoever is still up has had enough.
  for (let k = 0; k < D.came; k++) { const e = g.world.deref(guests[k]!); if (e >= 0 && !g.world.has(e, Corpse)) damage(g, e, -1, 1e7, HitFlag.Kind, 0, 0, 0); }
  close(g, i, true);
  pay(g, more(g, C.pennies, 8), T.x[i]!, T.z[i]!);
  dropLoot(g, x, z, levelOf(g), g.rng.chance(C.cherished) ? Rarity.Cherished : Rarity.Kept); dropLoot(g, x, z, levelOf(g), Rarity.Kept);
}

/** Everybody in the hall at once, and pennies for each of them, more for each the more there were. */
function gong(g: Game, i: number, dt: number, x: number, z: number) {
  const C = N.gong;
  if (T.is[i] === Is.Waits) {
    if (!stood(g, i, C.hold, dt, x, z)) return;
    const d = g.dungeon, here = d.roomOf[Math.floor(T.z[i]!) * d.w + Math.floor(T.x[i]!)]!, place = here > 0 ? d.rooms[here - 1]!.place : null;
    T.is[i] = Is.Busy; D.gong = 0; D.called = 0; D.gone = 0;
    for (let k = 0; k < brains.count && D.called < called.length; k++) {
      const e = brains.ids[k]!, r = d.roomOf[Math.floor(Transform.z[e]!) * d.w + Math.floor(Transform.x[e]!)] ?? 0;
      if (g.world.has(e, Corpse) || r === 0 || d.rooms[r - 1]!.place !== place) continue;
      if (Brain.state[e]! < S.Alert) wake(g, e, 0.15 + Math.sqrt((Transform.x[e]! - x) ** 2 + (Transform.z[e]! - z) ** 2) * 0.05);
      called[D.called++] = g.world.ref(e);
    }
    shake(g, 0.2, 0.3); say(g, i, Now.Begins, D.called);
    if (D.called === 0) { close(g, i, true); pay(g, C.least, T.x[i]!, T.z[i]!); }
    return;
  }
  D.gong += dt;
  if (g.ps.dead) { close(g, i, false); return; }
  if (g.tick % 6 !== 0) return;
  for (let k = D.called - 1; k >= 0; k--) { const e = g.world.deref(called[k]!); if (e < 0 || g.world.has(e, Corpse)) { called[k] = called[--D.called]!; D.gone++; } }
  T.held[i] = D.gone / Math.max(1, D.gone + D.called);
  if (D.called > 0 && D.gong < C.lasts) return;
  const n = Math.min(C.most, D.gone);
  close(g, i, n > 0, n);
  if (n > 0) pay(g, Math.max(C.least, n * C.each + n * n * C.more), x, z);
}

/** The one who counts. She has no Brain: she only ever goes from one lamp to the next, and says a number there. */
function counter(g: Game, x: number, z: number, rot: number): number {
  const model = smallOne(g), C = N.change, lv = 1 + g.level.lampsLit, e = spawnFighter(g, model, Side.Dead, x, z, rot, hpAt(model, lv) * deadHealth(g, model) * C.hp, ENEMIES[model]!.radius * 1.1, 2);
  if (e < 0) return 0;
  Fighter.level[e] = lv; Fighter.power[e] = powerAt(lv) * deadPower(g); Fighter.poise[e] = Fighter.poiseLeft[e] = 1e9;
  Model.scale[e] = C.scale; Model.glow[e] = 0.35; Mind.from[e] = -1; Mind.again[e] = 0;
  play(e, Clip.idle, 0.8, 0, true, true);
  // Nearest first, and from there the nearest again.
  const { lamps } = g.dungeon; let px = x, pz = z;
  order.fill(255);
  for (let n = 0; n < 3; n++) {
    let best = 0, least = Infinity;
    for (let l = 0; l < lamps.length && l < 3; l++) { const d = (lamps[l]!.x - px) ** 2 + (lamps[l]!.z - pz) ** 2; if (d < least && !order.includes(l)) { least = d; best = l; } }
    order[n] = best; px = lamps[best]!.x; pz = lamps[best]!.z;
  }
  return g.world.ref(e);
}
function change(g: Game, i: number, dt: number, x: number, z: number) {
  const C = N.change, e = g.world.deref(T.ref[i]!);
  if (e < 0 || g.world.has(e, Corpse)) return; // `listen` has seen to it
  const ex = (T.x[i] = Transform.x[e]!), ez = (T.z[i] = Transform.z[e]!), hx = x - ex, hz = z - ez, far = Math.sqrt(hx * hx + hz * hz);
  const lost = Math.min(C.shakes - 1, Math.floor((1 - Health.hp[e]! / Health.max[e]!) * C.shakes));
  if (lost > D.spilt) { pay(g, C.spill * (lost - D.spilt), ex, ez); D.spilt = lost; }
  if (T.is[i] === Is.Waits) {
    rest(e, hx, hz, dt, false);
    if ((far < C.near && !g.ps.dead && g.nav.sight(ex, ez, x, z)) || Health.hp[e]! < Health.max[e]!) { T.is[i] = Is.Busy; T.seen[i] = 1; D.leg = 0; D.stop = 0.5; D.asked = -1; D.points = 0; say(g, i, Now.Begins); }
    return;
  }
  T.held[i] = D.leg / 3;
  if (D.stop > 0) {
    rest(e, hx, hz, dt, D.leg > 0);
    // Whoever has fallen behind, or has gone in for something hot, is waited for.
    if (far > C.waits || g.ps.dead) D.stop = 0.6; else if ((D.stop -= dt) <= 0 && D.leg >= 3) { Model.dissolve[e] = 1; g.world.kill(e); close(g, i, false); }
    return;
  }
  if (D.points === 0 || g.time > D.again) ask(g, e, ex, ez);
  if (D.asked >= 0) { const p = g.nav.path(WAY); if (p.version !== D.asked) { D.asked = -1; D.at = 0; D.points = Math.min(POINTS, p.count); for (let k = 0; k < D.points * 2; k++) way[k] = p.points[k]!; if (D.points === 0) D.again = g.time + 0.5; } }
  if (D.points === 0) { rest(e, hx, hz, dt, false); return; }
  let dx = way[D.at * 2]! - ex, dz = way[D.at * 2 + 1]! - ez, d = Math.sqrt(dx * dx + dz * dz);
  while (d < 0.45 && D.at < D.points - 1) { D.at++; dx = way[D.at * 2]! - ex; dz = way[D.at * 2 + 1]! - ez; d = Math.sqrt(dx * dx + dz * dz); }
  if (d < 0.6 && D.at === D.points - 1) { D.leg++; D.points = 0; D.stop = C.stop; say(g, i, Now.Step, D.leg); return; }
  Motion.vx[e] = dx / d * C.speed; Motion.vz[e] = dz / d * C.speed;
  Transform.rot[e] = turn(Transform.rot[e]!, Math.atan2(dx, dz), 9 * dt);
  play(e, Clip.run, 1.1, 0.15, true);
}
function ask(g: Game, e: number, x: number, z: number) {
  const l = g.dungeon.lamps[order[D.leg]!]!, a = Math.sin(l.rot) * 1.8, b = Math.cos(l.rot) * 1.8;
  D.again = g.time + 2.5; D.asked = g.nav.path(WAY).version;
  g.nav.requestPath(WAY, x, z, l.x + a, l.z + b, Motion.radius[e]!);
}
function rest(e: number, hx: number, hz: number, dt: number, counts: boolean) {
  Motion.vx[e] = Motion.vz[e] = 0;
  Transform.rot[e] = turn(Transform.rot[e]!, Math.atan2(hx, hz), 4 * dt);
  play(e, counts ? Clip.alert : Clip.idle, 0.7, 0.2, !counts);
}

/** Lit at a touch, and out again after four seconds unless the other one burns as well. */
function breath(g: Game, i: number, dt: number, x: number, z: number) {
  const part = T.part[i]!, touch = beside(i, x, z, N.breath.touch) && !g.ps.dead, left = part ? D.left1 : D.left0, now = touch ? N.breath.burns : Math.max(0, left - dt);
  if (part) D.left1 = now; else D.left0 = now;
  T.held[i] = now / N.breath.burns;
  if (now > 0 && T.is[i] === Is.Waits) { T.is[i] = Is.Busy; say(g, i, Now.Step, 1); } else if (now === 0 && T.is[i] === Is.Busy) { T.is[i] = Is.Waits; say(g, i, Now.Step, 0); }
  if (D.left0 <= 0 || D.left1 <= 0) return;
  close(g, i, true);
  const { ps } = g; ps.flame = ps.flameMax;
  pay(g, more(g, N.breath.pennies, 6), x, z); dropLoot(g, x, z, levelOf(g), Rarity.Kept);
}

/** It has been told to stay, by somebody who lies in another hall. */
function dog(g: Game, i: number, dt: number, x: number, z: number) {
  const e = g.world.deref(T.ref[i]!), at = find(Happen.dog, 1), C = N.dog;
  if (e < 0 || at < 0) return;
  if (T.is[i] === Is.Waits) {
    Motion.vx[e] = Motion.vz[e] = Motion.kx[e] = Motion.kz[e] = 0; Health.invuln[e] = g.time + 0.5;
    if (!stood(g, i, C.hold, dt, x, z)) return;
    T.is[i] = Is.Busy; T.is[at] = Is.Waits; T.seen[at] = 1; Fighter.side[e] = Side.Mourner; Motion.ghost[e] = 0; Motion.mass[e] = 1.5; Fighter.poise[e] = Fighter.poiseLeft[e] = 60; Health.max[e] = 90; Health.hp[e] = 90;
    play(e, Clip.alert, 1, 0.2, false, true); say(g, i, Now.Begins);
    return;
  }
  const dx = T.x[at]! - Transform.x[e]!, dz = T.z[at]! - Transform.z[e]!, d = Math.sqrt(dx * dx + dz * dz);
  T.x[i] = Transform.x[e]!; T.z[i] = Transform.z[e]!;
  if (D.sat === 0 && (d > C.there + 2.5 || !beside(at, x, z, 5) || !quiet(g, T.x[at]!, T.z[at]!, N.peace))) { walkDog(g, e, dt); return; }
  // Here it is. It goes up to the stone and sits down.
  if (d > 1.2) { Motion.vx[e] = dx / d * 2.4; Motion.vz[e] = dz / d * 2.4; Transform.rot[e] = turn(Transform.rot[e]!, Math.atan2(dx, dz), 8 * dt); play(e, Clip.walk, 1.2, 0.15, true); return; }
  if (D.sat === 0) { play(e, Clip.sit, 1, 0.3, false, true); say(g, at, Now.Step, 1); }
  Motion.vx[e] = Motion.vz[e] = 0; D.sat += dt;
  if (D.sat < C.sits) return;
  close(g, i, true); T.is[at] = Is.Done;
  if (g.run.gifts[Kind.dog]! < KINDNESS_MOST[Kind.dog]! && adopt(g, e)) { T.ref[i] = 0; give(g, Kind.dog); } // alloc-ok: once in a night
  else { pay(g, C.pennies, x, z); g.world.kill(e); }
}

/** One question, three stones, and nobody asks twice. */
function stone(g: Game, i: number, dt: number, x: number, z: number) {
  if (!stood(g, i, N.stones.hold, dt, x, z, 1.15)) return;
  const right = T.asked !== null && T.part[i] === T.asked.right;
  close(g, i, right);
  if (right) dropLoot(g, x, z, levelOf(g), Rarity.Cherished); else pay(g, N.gong.least, x, z);
}

/** Her lantern goes out, and everybody else shows. */
function dark(g: Game, i: number, dt: number, x: number, z: number) {
  const C = N.draught;
  if (T.is[i] === Is.Waits) { if (stood(g, i, C.hold, dt, x, z)) { T.is[i] = Is.Busy; draught.left = C.lasts; say(g, i, Now.Begins); } return; }
  draught.left = g.ps.dead ? 0 : Math.max(0, draught.left - dt); T.held[i] = 1 - draught.left / C.lasts;
  if (draught.left === 0) { glow(g, false); close(g, i, !g.ps.dead); return; }
  if (g.tick % 6 === 0) glow(g, true);
}
function glow(g: Game, on: boolean) {
  for (let i = 0; i < brains.count; i++) {
    const e = brains.ids[i]!;
    if (on) { Mind.ember[e] = N.draught.glow; lit[e] = 1; } else if (lit[e]) { lit[e] = 0; Mind.ember[e] = g.world.has(e, Elite) ? REMEMBERED.glow : 0; }
  }
}

function letter(g: Game, i: number, x: number, z: number) {
  if (!beside(i, x, z, N.letter.pick) || g.ps.dead) return;
  close(g, i, true, (g.home.register.counts['letters'] ?? 0) + 1);
  pay(g, N.letter.pennies, x, z);
}

/** The abbey's own. It has not long to go, and somebody ought to be there: she says what people remember, and whoever is near comes to hear it. Walked away from, it waits. */
function sitUp(g: Game, i: number, dt: number, x: number, z: number) {
  const C = N.situp;
  if (T.is[i] === Is.Waits) {
    if (!stood(g, i, C.hold, dt, x, z)) return;
    T.is[i] = Is.Busy; D.up = 0; D.said = 0; say(g, i, Now.Begins);
    for (let k = 0; k < brains.count; k++) { const e = brains.ids[k]!, d2 = (Transform.x[e]! - x) ** 2 + (Transform.z[e]! - z) ** 2; if (d2 < C.hear * C.hear && !g.world.has(e, Corpse) && Brain.state[e]! < S.Alert) wake(g, e, 1 + Math.sqrt(d2) * 0.1); }
    return;
  }
  if (g.ps.dead || !beside(i, x, z, C.by)) return;
  D.up += dt; T.held[i] = clamp(D.up / C.lasts, 0, 1);
  if (D.said < C.says.length && D.up >= C.says[D.said]!) { D.said++; say(g, i, Now.Step, D.said); }
  if (D.up < C.lasts) return;
  close(g, i, true);
  g.ps.flame = g.ps.flameMax;
  pay(g, more(g, C.pennies, 6), T.x[i]!, T.z[i]!); dropLoot(g, x, z, levelOf(g), Rarity.Kept);
}

/** The Weir's own. He goes under her arm, bucket and all, to the water; at the third knock he sees to it himself (`listen`). */
function eel(g: Game, i: number, dt: number, x: number, z: number) {
  const C = N.eel, to = find(Happen.eel, 1);
  if (to < 0) return;
  if (T.is[i] === Is.Waits) { if (stood(g, i, C.hold, dt, x, z)) { T.is[i] = Is.Busy; T.is[to] = Is.Waits; T.seen[to] = 1; D.knocks = 0; say(g, i, Now.Begins); } return; }
  const r = Transform.rot[g.player]!;
  T.x[i] = x - Math.cos(r) * 0.42; T.z[i] = z + Math.sin(r) * 0.42; T.y[i] = Transform.y[g.player]!; T.rot[i] = r;
  if (g.ps.dead || !beside(to, x, z, C.there)) return;
  T.x[i] = T.x[to]!; T.z[i] = T.z[to]!;
  close(g, i, true);
  pay(g, more(g, C.pennies, 7), x, z); dropLoot(g, x, z, levelOf(g), Rarity.Kept);
}

/** The Long Field's own. Three hid from the stacking, and one has been counting ever since. They come out where they are found, and stay to see who is next. */
function hiding(g: Game, i: number, dt: number, x: number, z: number) {
  const C = N.hiding;
  if (T.part[i] === 0) {
    if (T.is[i] !== Is.Waits || !stood(g, i, C.hold, dt, x, z)) return;
    T.is[i] = Is.Busy; D.found = 0;
    for (let k = 0; k < T.count; k++) {
      if (T.of[k] !== Happen.hiding || T.part[k] === 0) continue;
      T.is[k] = Is.Waits; T.ref[k] = somebody(g, smallOne(g), T.x[k]!, T.z[k]!, T.rot[k]!, Clip.sit);
      const e = g.world.deref(T.ref[k]!); if (e >= 0) { Health.invuln[e] = Infinity; Model.scale[e] = 0.92; Model.flame[e] = 0; }
    }
    say(g, i, Now.Begins);
    return;
  }
  if (T.is[i] !== Is.Waits || g.ps.dead || !beside(i, x, z, C.found) || !g.nav.sight(x, z, T.x[i]!, T.z[i]!)) return;
  T.is[i] = Is.Done; D.found++;
  up(g, i, x, z);
  if (D.found < C.many) { say(g, i, Now.Step, D.found); return; }
  const her = find(Happen.hiding, 0);
  up(g, her, T.x[i]!, T.z[i]!); close(g, i, true);
  pay(g, more(g, C.pennies, 7), x, z); dropLoot(g, x, z, levelOf(g), Rarity.Kept);
}
/** The Ferry School's own. One to nine in order, and the ten that somebody has drawn beside it. Out of turn or too slow, and one begins again: nobody is counting how often. Its second thing is the square that is next, `held` saying which. */
function hopscotch(g: Game, i: number, dt: number, x: number, z: number) {
  const C = N.hopscotch, to = find(Happen.hopscotch, 1), r = T.rot[i]!;
  if (to < 0) return;
  if (T.is[i] === Is.Waits) { if (stood(g, i, C.hold, dt, x, z, 1)) { T.is[i] = Is.Busy; T.is[to] = Is.Waits; T.seen[to] = 1; D.hop = 1; D.hopFor = 0; square(i, to); say(g, i, Now.Begins); } return; }
  D.hopFor += dt;
  if (beside(to, x, z, C.on)) {
    D.hopFor = 0;
    if (++D.hop < HOPS.length) { square(i, to); say(g, to, Now.Step, D.hop); return; }
    close(g, i, true);
    pay(g, more(g, C.pennies, 7), x, z); dropLoot(g, x, z, levelOf(g), Rarity.Kept);
    return;
  }
  let slip = g.ps.dead || D.hopFor > C.each;
  for (let k = D.hop + 1; k < HOPS.length && !slip; k++) { const dx = hopX(k, T.x[i]!, r) - x, dz = hopZ(k, T.z[i]!, r) - z; slip = dx * dx + dz * dz < C.wrong * C.wrong; }
  if (!slip) return;
  T.is[i] = Is.Waits; T.is[to] = Is.Away; T.held[i] = 0; say(g, i, Now.Step, 0);
}
function square(i: number, to: number) { T.x[to] = hopX(D.hop, T.x[i]!, T.rot[i]!); T.z[to] = hopZ(D.hop, T.z[i]!, T.rot[i]!); T.held[to] = D.hop / HOPS.length; }
/** Gets to its feet, with its light on, and looks that way. */
function up(g: Game, i: number, x: number, z: number) {
  const e = i >= 0 ? g.world.deref(T.ref[i]!) : -1;
  if (e < 0) return;
  Model.flame[e] = 1; Transform.rot[e] = Math.atan2(x - Transform.x[e]!, z - Transform.z[e]!); play(e, Clip.idle, 1, 0.4, true, true);
}

// ------------------------------------------------------------------------------------------- the system

/** Nobody walks on while nobody is thinking for them. */
function still(g: Game) { for (let i = 0; i < T.count; i++) { const e = T.ref[i] ? g.world.deref(T.ref[i]!) : -1; if (e >= 0 && g.world.has(e, Motion)) Motion.vx[e] = Motion.vz[e] = 0; } }

/** Blows and ends that mean something here. */
function listen(g: Game) {
  const r = news!, ev = g.events;
  while (r.next()) {
    const k = r.i, type = ev.type[k], a = ev.a[k]!;
    if ((type !== Ev.Hit && type !== Ev.Death) || a < 0 || T.count === 0) continue;
    if (a === g.player && type === Ev.Hit && ev.v[k]! > 0) {
      const i = find(Happen.eel, 0);
      if (i >= 0 && T.is[i] === Is.Busy) { if (++D.knocks < N.eel.knocks) say(g, i, Now.Step, D.knocks); else close(g, i, false); }
    }
    const ref = g.world.ref(a);
    for (let i = 0; i < T.count; i++) {
      if (T.ref[i] !== ref || T.is[i] === Is.Done) continue;
      if (type === Ev.Death && T.of[i] === Happen.change) { close(g, i, true); pay(g, more(g, N.change.pennies, N.change.more), T.x[i]!, T.z[i]!); dropLoot(g, T.x[i]!, T.z[i]!, levelOf(g), Rarity.Kept); }
      else if (type === Ev.Hit && T.of[i] === Happen.boot && ev.b[k] === g.player && !(ev.c[k]! & (HitFlag.Burn | HitFlag.Kind))) { Model.flame[a] = 0; Health.invuln[a] = Infinity; close(g, i, false); const it = find(Happen.boot, 1); if (it >= 0) T.is[it] = Is.Away; }
    }
  }
}

export const happeningSystem: System = {
  name: 'happenings',
  init(g) {
    news = g.events.reader(); brains = g.world.query(Brain);
    Object.assign(D, fresh); T.count = 0; T.asked = null; T.is.fill(0); T.ref.fill(0); lit.fill(0); draught.left = draught.k = 0;
  },
  step(g, dt) {
    const p = g.player;
    if (p < 0) return;
    if (!D.laid) evening.init(g);
    listen(g);
    draught.k = clamp(draught.k + (draught.left > 0 && !g.home.inside ? dt * 2.5 : -dt * 1.2), 0, 1);
    // Whoever goes home for a while finds everything as it was.
    if (T.count === 0 || g.home.inside || g.home.passing > 0 || g.level.state !== 'playing') { if (g.level.state === 'naming' || g.level.state === 'ended') draught.left = 0; still(g); return; }
    const x = Transform.x[p]!, z = Transform.z[p]!, late = roleOf(g.level.place) === 'keep';
    for (let i = 0; i < T.count; i++) {
      const is = T.is[i]!;
      if (is === Is.Done || is === Is.Away) continue;
      if (!T.seen[i] && (g.tick + i) % 8 === 0 && beside(i, x, z, N.seen) && g.nav.sight(x, z, T.x[i]!, T.z[i]!)) T.seen[i] = 1;
      // The last door shuts behind her: what was going on goes on without her.
      if (late && is === Is.Busy && T.of[i] !== Happen.dog && T.of[i] !== Happen.boot) { if (T.of[i] === Happen.draught) { draught.left = 0; glow(g, false); } close(g, i, false); continue; }
      if (g.ps.dead && is === Is.Waits) continue;
      switch (T.of[i]) {
        case Happen.boot: if (T.part[i] === 0) boot(g, i, dt, x, z); break;
        case Happen.dinner: dinner(g, i, dt, x, z); break;
        case Happen.gong: gong(g, i, dt, x, z); break;
        case Happen.change: change(g, i, dt, x, z); break;
        case Happen.breath: breath(g, i, dt, x, z); break;
        case Happen.dog: if (T.part[i] === 0) dog(g, i, dt, x, z); break;
        case Happen.stones: stone(g, i, dt, x, z); break;
        case Happen.draught: dark(g, i, dt, x, z); break;
        case Happen.letter: letter(g, i, x, z); break;
        case Happen.eel: if (T.part[i] === 0) eel(g, i, dt, x, z); break;
        case Happen.hiding: hiding(g, i, dt, x, z); break;
        case Happen.hopscotch: if (T.part[i] === 0) hopscotch(g, i, dt, x, z); break;
        case Happen.situp: sitUp(g, i, dt, x, z); break;
      }
    }
  },
};

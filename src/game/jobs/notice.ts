/**
 * The Night of the Notice (docs/NOTICE.md), in the frame of a small job: six rooms, all six together, and then one after another they forget. The ground is
 * `dungeon.notice` (world/hallnet.ts), what burns in it `hall` (notice/hall.ts), how it all stands `notice` (notice/state.ts), every number data/notice.ts,
 * what the five leave with her notice/gifts.ts. It cannot be won and nothing is lost by it: the score is the seconds.
 */
import { Ev } from '../../core/events.ts';
import { clamp, turn } from '../../core/math.ts';
import { HallRoom } from '../../world/hallnet.ts';
import type { PointSpec } from '../../world/types.ts';
import { five as mates } from '../along.ts';
import { play } from '../anim.ts';
import { Anim, Corpse, Health, Model, Status, Transform } from '../components.ts';
import { WITH_IDS } from '../data/company.ts';
import { JobId } from '../data/jobs.ts';
import { BEST, BEST_BY, FIVE, Held, HELD_BY, HELD_COUNT, isSkill, LAST_BY, NOTICE as N, Room, ROOMS, SKILLS_HELD, STRONGER, TOLD, TOLD_BY } from '../data/notice.ts';
import { stun } from '../damage.ts';
import type { Game, Item } from '../game.ts';
import { AreaId, CLASS_COUNT, Clip, ModelId, Rarity } from '../ids.ts';
import { clearGifts, resetGifts, stepGifts } from '../notice/gifts.ts';
import { hall } from '../notice/hall.ts';
import { letGo, Is, notice, NoticeNews as News, OsmerDoes, Stage, wish } from '../notice/state.ts';
import { refreshStats } from '../player/state.ts';
import { NOTICE_GIFTS } from '../data/askedgifts.ts';
import { rollItem, strengthenItem } from '../keepsakes.ts';
import { best, count, foundCherished } from '../register.ts';
import { levelOf } from '../systems/loot.ts';
import { findItem } from '../text.ts';
import { closeBand, comeIn, isThere, Mode, openBand, tellMate } from '../systems/company.ts';
import type { Job } from './job.ts';
import { arrive, everybody, gather, keep, people } from './people.ts';

const F = notice.five;
/** Private. `came`: how many of a room's crowd have come; `big` how many of them were big ones; `next` when more do; `stand` how far what Osmer does has got; `left` seconds of the beats' clock until the next one; `phase` of whoever asks; `step` on the way down. */
const S = { came: 0, big: 0, next: 0, stand: 0, osmer: 0, first: 0, left: 0, askedAt: 0, half: false, dark: 0, step: -1, opens: 0, all: 0, from: 0 };
const clean = { ...S };
const monks = new Int32Array(16);
const emit = (g: Game, c: number, a: number, b: number, x: number, z: number, v = 0, w = 0) => { const i = g.events.emit(Ev.Notice, a, b, c, x, 0, z, v); g.events.w[i] = w; };
const ground = (g: Game) => g.dungeon.notice!;
function to(stage: number) { notice.stage = stage; notice.since = 0; }
const body = (g: Game, i: number) => (F.ref[i] ? g.world.deref(F.ref[i]!) : -1);

// ------------------------------------------------------------------------------------------ those who only stand there

/** Somebody who can neither be hurt nor hurts anybody: him, and those at work. */
function stands(g: Game, model: number, at: PointSpec, clip: number, flame = 0): number {
  const { world } = g, e = world.spawn(); if (e < 0) return 0;
  world.add(e, Transform); world.add(e, Model); world.add(e, Anim);
  Transform.x[e] = Transform.px[e] = at.x; Transform.z[e] = Transform.pz[e] = at.z; Transform.rot[e] = Transform.prot[e] = at.rot;
  Model.id[e] = model; Model.scale[e] = 1; Model.seed[e] = g.rng.next(); Model.flame[e] = flame;
  Anim.rate[e] = 1; Anim.loop[e] = 1; Anim.blend[e] = 1; play(e, clip, 0.7 + 0.2 * Model.seed[e]!, 0, true, true);
  return world.ref(e);
}
const off = (g: Game, ref: number) => { const e = ref ? g.world.deref(ref) : -1; if (e >= 0) g.world.kill(e); return 0; };
/** Out of sight, a little more with every step; true once gone. */
function fades(g: Game, ref: number, dt: number) { const e = ref ? g.world.deref(ref) : -1; if (e < 0) return true; Model.dissolve[e] = Math.min(1, Model.dissolve[e]! + dt / 1.4); if (Model.dissolve[e]! < 1) return false; g.world.kill(e); return true; }
function osmerDoes(g: Game, what: number) { const e = S.osmer ? g.world.deref(S.osmer) : -1; emit(g, News.Osmer, e, what, e >= 0 ? Transform.x[e]! : 0, e >= 0 ? Transform.z[e]! : 0); }
/** At his own pace along the row. */
function osmerWalks(e: number, at: PointSpec, dt: number) {
  const dx = at.x - Transform.x[e]!, dz = at.z - Transform.z[e]!, d = Math.sqrt(dx * dx + dz * dz), v = 1.35;
  if (d < 0.1) { Transform.rot[e] = turn(Transform.rot[e]!, at.rot, 3 * dt); play(e, Clip.idle, 1, 0.3, true); return true; }
  Transform.x[e] = Transform.x[e]! + dx / d * Math.min(d, v * dt); Transform.z[e] = Transform.z[e]! + dz / d * Math.min(d, v * dt);
  Transform.rot[e] = turn(Transform.rot[e]!, Math.atan2(dx, dz), 4 * dt); play(e, Clip.walk, 1, 0.3, true); return false;
}

// ------------------------------------------------------------------------------------------ doors and rooms

function door(g: Game, k: number, open: boolean) {
  const { gatesOpen } = g.level, q = g.dungeon.gates[k]; if (!q || (gatesOpen[k] === 1) === open) return;
  gatesOpen[k] = open ? 1 : 0; g.nav.setGate(k, open); g.events.emit(open ? Ev.GateOpen : Ev.GateClose, -1, -1, k, q.x, 0, q.z);
}
/** On to the next room. */
function opens(g: Game) {
  const k = ground(g).rooms[notice.room]!.out, q = g.dungeon.gates[k]!;
  notice.door = k; door(g, k, true); emit(g, News.Door, -1, k, q.x, q.z, notice.room + 1);
  if (notice.room > Room.Porch) { heal(g, N.door); g.ps.chrism = g.ps.chrismMax; }
  to(Stage.Walk);
}
function heal(g: Game, share: number) { const p = g.player, got = Math.min(Health.max[p]! - Health.hp[p]!, Health.max[p]! * share); if (got > 0) { Health.hp[p] = Health.hp[p]! + got; g.events.emit(Ev.Heal, p, -1, 0, Transform.x[p], 1.1, Transform.z[p], got); } }
/** How far she is past the way in of a room, along the way one comes in. */
function past(g: Game, room: number) { const e = ground(g).rooms[room]!.enter; return (Transform.x[g.player]! - e.x) * Math.sin(e.rot) + (Transform.z[g.player]! - e.z) * Math.cos(e.rot); }
function walk(g: Game) {
  const next = notice.room + 1;
  // The last of them stays until the door of the Keeping, and forgets it there.
  if (next === Room.Keeping && notice.gone < FIVE) {
    const q = g.dungeon.gates[ground(g).rooms[Room.Stair]!.out]!, p = g.player;
    if (notice.asks < 0 && ((Transform.x[p]! - q.x) ** 2 + (Transform.z[p]! - q.z) ** 2 < 4.2 * 4.2 || notice.since > 45)) { asks(g); to(Stage.Asks); }
    return;
  }
  if (past(g, next) < N.inside - 1.6) return;
  notice.room = next; notice.door = -1; notice.part = 0; S.came = S.big = S.stand = 0; S.next = 0; S.half = false; S.opens = 0; S.all = N.crowd[next]!.many;
  emit(g, News.Enters, -1, next, Transform.x[g.player]!, Transform.z[g.player]!);
  const at = ground(g).spots.osmer[next];
  S.osmer = off(g, S.osmer);
  if (at && next !== Room.Hall) S.osmer = stands(g, ModelId.Osmer, at, Clip.idle);
  if (next === Room.Hall) {
    const { spots } = ground(g);
    S.osmer = stands(g, ModelId.Osmer, spots.walk[0] ?? at!, Clip.idle);
    monks.fill(0);
    for (let i = 0; i < spots.monks.length && i < monks.length - 1; i++) monks[i] = stands(g, i & 1 ? ModelId.TallowedB : ModelId.TallowedA, spots.monks[i]!, i % 3 === 2 ? Clip.idle : Clip.attack);
    monks[monks.length - 1] = stands(g, ModelId.TallowedB, spots.nun, Clip.idle);
    // They lie there from the beginning, and one takes them for sacks of wax.
    for (let i = 0; i < 10; i++) { const e = come(g, i === 0 ? N.hall.sitsUp : N.hall.rest + 0.12 * i + g.rng.range(0, 0.6), true); if (i === 0) S.first = e >= 0 ? g.world.ref(e) : 0; }
  }
  to(next === Room.Keeping ? Stage.Keeping : Stage.Breath);
  if (next === Room.Keeping) begins(g);
}

// ------------------------------------------------------------------------------------------ the crowd

/** One more of them, where this room lets them sit up, and not on top of her. */
function come(g: Game, delay: number, lies: boolean, big = false, hp = 1, power = 1): number {
  const { room } = notice, rise = ground(g).spots.rise[room]!, C = N.crowd[room]!, x = Transform.x[g.player]!, z = Transform.z[g.player]!; if (!rise.length) return -1;
  let at = 0, most = -1;
  for (let k = 0; k < 6; k++) { const i = lies ? (S.came * 7 + k * 5) % rise.length : g.rng.int(0, rise.length), q = rise[i]!, d = Math.min((q.x - x) ** 2 + (q.z - z) ** 2, room === Room.Keeping ? 81 : 49); if (d > most) { most = d; at = i; } }
  const q = rise[at]!, model = big ? (g.rng.chance(0.5) ? ModelId.Tollman : ModelId.Chandler) : g.rng.chance(0.55) ? ModelId.TallowedA : ModelId.TallowedB;
  const e = arrive(g, model, q.x, q.z, delay, C.power * power, lies ? 'lying' : 'idle'); if (e < 0) return -1;
  Health.hp[e] = Health.max[e] = Health.max[e]! * C.hp * hp * (big ? N.big : 1);
  if (lies) Health.invuln[e] = g.time + delay;
  if (room === Room.Hall) { Status.slow[e] = 0.72; Status.slowUntil[e] = g.time + 600; }
  if (big) S.big++; S.came++;
  return e;
}
function crowd(g: Game) {
  const C = N.crowd[notice.room]!;
  if (S.came < C.many && people.up < C.up && notice.since >= S.next) { S.next = notice.since + C.every; for (let i = 0; i < C.each && S.came < C.many; i++) come(g, 0.3 + g.rng.range(0, 0.8), false, S.big < C.big && S.came >= (S.big + 1) * C.many / (C.big + 1)); }
  notice.part = clamp((S.came - people.up) / Math.max(1, C.many), 0, 1);
  if (S.came >= C.many && people.up === 0) return true;
  // Whoever has been forgotten in a corner is not looked for.
  return notice.since > 110 ? sendOff(g, 1) : false;
}
/** Nobody fights any more: they are not there, a moment later. True once that is so. */
function sendOff(g: Game, dt: number) {
  const q = everybody(); let n = 0;
  for (let i = q.count - 1; i >= 0; i--) {
    const e = q.ids[i]!; if (g.world.has(e, Corpse)) continue;
    Health.invuln[e] = Infinity; stun(g, e, 9); Model.dissolve[e] = Math.min(1, Model.dissolve[e]! + dt / 1.6);
    if (Model.dissolve[e]! >= 1) { g.world.kill(e); continue; }
    n++;
  }
  return n === 0;
}
function fight(g: Game, dt: number) {
  const { room } = notice;
  const done = crowd(g);
  // In the middle of it, however quick they are.
  if (room === Room.Hall && !notice.hushed && (done || notice.part > 0.6 || notice.since > N.hall.bellsStop - N.hall.rest)) { notice.hushed = true; hall.bells = 0; const p = g.player; emit(g, News.Bells, -1, -1, Transform.x[p]!, Transform.z[p]!); }
  if (room === Room.Names) names(g, Math.floor(notice.part * ground(g).niches.length));
  // In the Belfry one of them forgets while it is still on.
  if (room === Room.Belfry && !S.half && notice.part > 0.45 && notice.gone === 1) { S.half = true; asks(g); }
  hall.light[room] = 1 - 0.55 * notice.part * (room > Room.Hall ? 1 : 0.3);
  if (!done || notice.asks >= 0) return;
  emit(g, News.Quiet, -1, room, Transform.x[g.player]!, Transform.z[g.player]!);
  if (room === Room.Names) names(g, ground(g).niches.length);
  if (room === Room.Hall) { S.opens = 1.5; to(Stage.Asks); } else { asks(g); to(Stage.Asks); }
}
function names(g: Game, n: number) { const q = ground(g).niches; while (notice.out < n && notice.out < q.length) { const i = notice.out++; hall.out(i); emit(g, News.Name, -1, i, q[i]!.x, q[i]!.z, q.length - notice.out); } }

// ------------------------------------------------------------------------------------------ the five

/** The next of them stands still. */
function asks(g: Game) {
  const i = notice.turn[notice.gone]!, e = body(g, i); notice.asks = i; F.is[i] = Is.Asks; S.askedAt = g.time;
  tellMate(g, i, Mode.Stands); emit(g, News.Asks, e, F.cls[i]!, e >= 0 ? Transform.x[e]! : 0, e >= 0 ? Transform.z[e]! : 0, notice.gone);
}
/** Asks, and has forgotten; what they could do goes over to her, and they to the wall. */
function asking(g: Game, dt: number) {
  for (let i = 0; i < FIVE; i++) if (F.is[i] === Is.Goes && isThere(g, i)) { F.is[i] = Is.Forgotten; tellMate(g, i, Mode.Sits); }
  const i = notice.asks; if (i >= 0 && g.time > S.askedAt + N.asks) {
    const e = body(g, i), cls = F.cls[i]!, room = notice.room, seats = ground(g).spots.sit[room]!, seat = seats[notice.gone] ?? seats[0]!, p = g.player;
    F.is[i] = Is.Goes; F.at[i] = notice.seconds; F.room[i] = room; notice.asks = -1;
    tellMate(g, i, Mode.Walks, seat.x, seat.z, seat.rot);
    const x = e >= 0 ? Transform.x[e]! : seat.x, z = e >= 0 ? Transform.z[e]! : seat.z;
    emit(g, News.Forgets, e, cls, x, z, notice.gone);
    notice.gone++; notice.held[Held.Gift + cls] = 1;
    const k = g.events.emit(Ev.Notice, p, cls, News.Gift, Transform.x[p], 0, Transform.z[p]); g.events.dx[k] = x - Transform.x[p]!; g.events.dz[k] = z - Transform.z[p]!;
    S.opens = N.then;
  }
  void dt;
}
/** Nothing to fight: until everybody has said what they had to say. */
function quiet(g: Game, dt: number) {
  if (notice.asks >= 0) return;
  S.opens -= dt; if (S.opens > 0) return;
  if (S.osmer && notice.room !== Room.Keeping) S.osmer = fades(g, S.osmer, dt) ? 0 : S.osmer;
  // In the Ninth Stair the way on stays shut until the last of the five has said something at it.
  if (notice.room === Room.Stair && notice.gone < FIVE) { notice.door = ground(g).rooms[Room.Stair]!.out; to(Stage.Walk); return; }
  opens(g);
}

function helped(g: Game) {
  let near = -1, least = Infinity; const p = g.player, x = Transform.x[p]!, z = Transform.z[p]!;
  for (let i = 0; i < FIVE; i++) { const e = body(g, i); if (e < 0 || F.is[i] !== Is.Beside || mates.who[i]!.down) continue; const d = (Transform.x[e]! - x) ** 2 + (Transform.z[e]! - z) ** 2; if (d < least) { least = d; near = i; } }
  emit(g, News.HelpedUp, near >= 0 ? body(g, near) : -1, near >= 0 ? F.cls[near]! : -1, x, z);
  g.events.emit(Ev.Heal, p, -1, 0, x, 1.1, z, Health.hp[p]!);
}

// ------------------------------------------------------------------------------------------ the Keeping

const skills = () => { let n = 0; for (let i = 0; i < SKILLS_HELD; i++) n += notice.held[i]!; return n; };
const things = () => { let n = 0; for (let i = 0; i < HELD_COUNT; i++) n += notice.held[i]!; return n; };
function begins(g: Game) {
  door(g, ground(g).rooms[Room.Stair]!.out, false);
  S.left = N.keeping.first; S.next = 0; notice.kept = 0; notice.beats = 0; osmerDoes(g, OsmerDoes.Busy);
  emit(g, News.Fight, -1, Room.Keeping, Transform.x[g.player]!, Transform.z[g.player]!);
}
/** One she still has among [from, to), but `not`; -1 for none. The left button and the bar itself wait for the end. */
function one(g: Game, from: number, end: number, not: number): number {
  const K = N.keeping, left = skills(); let n = 0, got = -1;
  for (let i = from; i < end; i++) { if (!notice.held[i] || i === not || (i === 0 && left > K.main) || (i === Held.Bar && left > K.bar)) continue; if (g.rng.int(0, ++n) === 0) got = i; }
  return got;
}
/** Two are held out: something of the page or a gift, and a skill; once there is only the one kind, two of that. The left one, which goes when she says nothing, is the one she will miss less. */
function offers(g: Game) {
  let b = one(g, 0, SKILLS_HELD, -1), a = one(g, SKILLS_HELD, HELD_COUNT, -1);
  if (a < 0) { a = one(g, 0, SKILLS_HELD, b); if (b === 0 || a < 0) { const t = a; a = b; b = t; } if (a === 0 && b > 0) { a = b; b = 0; } }
  notice.offer[0] = a; notice.offer[1] = b; notice.goes = wish.goes = -1;
  emit(g, News.Offer, -1, a, Transform.x[g.player]!, Transform.z[g.player]!, b, S.left);
}
function beat(g: Game) {
  const K = N.keeping, i = notice.goes === 1 && notice.offer[1]! >= 0 ? 1 : 0, gone = notice.offer[i]!, stays = notice.offer[1 - i]!;
  if (stays >= 0) notice.spared[stays] = notice.spared[stays]! + 1;
  if (gone >= 0) { notice.held[gone] = 0; notice.went[notice.lost++] = gone; if (isSkill(gone)) refreshStats(g); }
  notice.beats++; notice.offer.fill(-1); notice.goes = wish.goes = -1; hall.beat = 1;
  S.left = Math.max(K.least, K.every - K.less * (notice.beats - 1));
  emit(g, News.Beat, -1, gone, Transform.x[g.player]!, Transform.z[g.player]!, things(), S.left);
}
function keeping(g: Game, dt: number) {
  const K = N.keeping, { ps } = g;
  if (wish.fell === 2) { over(g, true); return; }
  notice.kept += dt; notice.pace = 1 - K.slows * clamp(ps.flame / Math.max(1, ps.flameMax), 0, 1); S.left -= dt * notice.pace;
  notice.next = notice.until = g.time + Math.max(0, S.left) / notice.pace;
  hall.light[Room.Keeping] = 0.12 + 0.88 * things() / (Held.Gift + FIVE); notice.part = 1 - skills() / SKILLS_HELD;
  if (S.left <= K.offers && notice.offer[0]! < 0) offers(g);
  if (wish.goes >= 0) { const i = wish.goes === 1 && notice.offer[1]! >= 0 ? 1 : 0; wish.goes = -1; if (notice.offer[0]! >= 0 && notice.goes !== i) { notice.goes = i; emit(g, News.Says, -1, i, Transform.x[g.player]!, Transform.z[g.player]!, notice.offer[i]!); } }
  if (S.left <= 0) { beat(g); if (skills() === 0) { over(g, false); return; } }
  if (people.up < Math.min(K.most, K.up + K.more * notice.beats) && notice.since >= S.next) { S.next = notice.since + K.gap; come(g, 0.4, false, notice.beats > 0 && S.big < Math.floor(notice.beats / K.big), 1 + K.hp * notice.beats, 1 + K.power * notice.beats); }
}
/** The last thing has gone, or she has. Neither is a failure. */
function over(g: Game, out: boolean) {
  const p = g.player, { counts } = g.home.register, { cls } = notice;
  notice.wentOut = out; notice.was = counts[BEST_BY[cls]!] ?? 0; notice.best = Math.floor(notice.kept) > notice.was; notice.offer.fill(-1); notice.goes = -1;
  let most = 0; notice.longest = notice.lost > 0 ? notice.went[notice.lost - 1]! : 0;
  for (let i = 0; i < HELD_COUNT; i++) if (notice.held[i] && (isSkill(i) || i >= Held.Gift) && notice.spared[i]! >= most) { if (notice.spared[i]! > most || most === 0) notice.longest = i; most = notice.spared[i]!; }
  Health.invuln[p] = Infinity; Health.hp[p] = Math.max(1, Health.hp[p]!); Status.burnUntil[p] = Status.stunUntil[p] = Status.slowUntil[p] = 0;
  emit(g, News.Last, p, out ? 1 : 0, Transform.x[p]!, Transform.z[p]!, notice.kept);
  // The page is empty now; what she could do still stands in `held`, for the last page.
  notice.held.fill(0, Held.Numbers, Held.Gift); clearGifts(g); hall.light[Room.Keeping] = 0; osmerDoes(g, OsmerDoes.Looks); S.dark = 0;
  to(Stage.Dark);
}
function dark(g: Game, dt: number) {
  const gone = sendOff(g, dt);
  if (S.dark === 0 && notice.since > 1) { S.dark = 1; emit(g, News.Dark, g.player, -1, Transform.x[g.player]!, Transform.z[g.player]!); }
  if (S.osmer && notice.since > 1.2) S.osmer = fades(g, S.osmer, dt) ? 0 : S.osmer;
  if (!gone || notice.since < N.dark) return;
  const k = ground(g).rooms[Room.Keeping]!.out, q = g.dungeon.gates[k]!; notice.door = k; door(g, k, true); emit(g, News.Door, -1, k, q.x, q.z, HallRoom.Road); S.step = -1; to(Stage.Down);
}
function down(g: Game) {
  const { top, foot, end } = ground(g).out, p = g.player, x = Transform.x[p]!, z = Transform.z[p]!, dx = foot.x - top.x, dz = foot.z - top.z, l = dx * dx + dz * dz || 1, t = ((x - top.x) * dx + (z - top.z) * dz) / l, at = Math.min(7, Math.floor(t * 7 + 0.5));
  while (S.step < at) { S.step++; emit(g, News.Step, p, S.step, x, z); }
  if ((x - end.x) ** 2 + (z - end.z) ** 2 < N.near ** 2 || (t > 1.2 && notice.since > N.down)  || notice.since > N.down * 2) { to(Stage.Out); emit(g, News.Out, p, notice.best ? 1 : 0, x, z, notice.kept); }
}

// ------------------------------------------------------------------------------------------ the evening

function porch(g: Game) {
  const P = N.porch, spots = ground(g).spots.five[Room.Porch]!, there = Math.min(FIVE, Math.floor((notice.since - P.first) / P.every) + 1), { start } = g.dungeon;
  for (let i = 0; i < there; i++) {
    if (F.is[i] !== Is.Away) continue;
    // Up the stair behind her, and over to where they will wait.
    const q = spots[i]!, e = comeIn(g, i, F.cls[i]!, start.x + Math.sin(start.rot + Math.PI) * 0.6 + (i % 2 ? 0.9 : -0.9), start.z + Math.cos(start.rot + Math.PI) * 0.6, start.rot);
    F.is[i] = Is.Beside; F.ref[i] = e >= 0 ? g.world.ref(e) : 0; tellMate(g, i, Mode.Walks, q.x, q.z, q.rot); emit(g, News.Comes, e, F.cls[i]!, q.x, q.z, i);
  }
  if (there === FIVE && notice.since > P.first + P.every * (FIVE - 1) + P.after) { for (let i = 0; i < FIVE; i++) tellMate(g, i, Mode.Beside); opens(g); }
}
function breath(g: Game, dt: number) {
  const H = N.hall, t = notice.since;
  if (notice.room !== Room.Hall) { if (t >= N.breath) fightBegins(g); return; }
  const e = S.osmer ? g.world.deref(S.osmer) : -1, { walk: way, osmer } = ground(g).spots, row = osmer[Room.Hall]!, vat = way[way.length - 1]!;
  if (e >= 0 && t > H.along) { if (S.stand === 0) { S.stand = 1; osmerDoes(g, OsmerDoes.Along); } osmerWalks(e, t < H.takes + 0.8 ? row : vat, dt); }
  if (S.stand === 1 && t >= H.takes) { S.stand = 2; hall.taken = 1; osmerDoes(g, OsmerDoes.Takes); }
  if (S.stand === 2 && t >= H.melts) { S.stand = 3; osmerDoes(g, OsmerDoes.Melts); }
  if (S.stand === 3 && t >= H.sitsUp) { S.stand = 4; const who = S.first ? g.world.deref(S.first) : -1; emit(g, News.SitsUp, who, -1, who >= 0 ? Transform.x[who]! : 0, who >= 0 ? Transform.z[who]! : 0); }
  if (t >= H.rest) fightBegins(g);
}
function fightBegins(g: Game) { S.next = 0; to(Stage.Fight); emit(g, News.Fight, -1, notice.room, Transform.x[g.player]!, Transform.z[g.player]!); }

/** What came of it (game/register.ts): how often, how long, who was last beside her, and a night together with each of the five. */
function counted(g: Game) {
  const { counts } = g.home.register, { cls } = notice, last = F.cls[notice.turn[FIVE - 1]!]!;
  count(g, TOLD); count(g, TOLD_BY[cls]!); best(g, BEST, Math.floor(notice.kept)); best(g, BEST_BY[cls]!, Math.floor(notice.kept));
  if (last >= 0) counts[LAST_BY[cls]!] = (counts[LAST_BY[cls]!] ?? 0) | (1 << last);
  if (notice.best) counts[HELD_BY[cls]!] = notice.longest + 1;
  for (let i = 0; i < FIVE; i++) if (F.cls[i]! >= 0) count(g, WITH_IDS[F.cls[i]!]!);
}

/** What was not let go of: hers from the first time on, and stronger each time she holds on for longer. Null when it is as it was. */
function keeps(g: Game): Item | null {
  const { ps } = g, id = NOTICE_GIFTS[notice.cls]!, strong = Math.min(STRONGER.most, Math.floor(notice.kept / STRONGER.each)), has = ps.equipped.find((it) => it?.base === id) ?? ps.stash.find((it) => it.base === id) ?? ps.bag.find((it) => it.base === id) ?? null; // alloc-ok: once, at the end
  if (has) { if (has.steps >= strong) return null; while (has.steps < strong) strengthenItem(has); ps.itemsVersion++; refreshStats(g); return has; }
  const base = findItem(id), list = ps.stash.length < ps.stashMax ? ps.stash : ps.bag.length < ps.bagMax ? ps.bag : null; if (!base || !list) return null;
  const it = rollItem(g.rng, base, Rarity.Cherished, levelOf(g) + 1); while (it.steps < strong) strengthenItem(it);
  list.push(it); ps.itemsVersion++; foundCherished(g, it.base);
  return it;
}

export const noticeJob: Job = {
  id: JobId.Notice, area: AreaId.Abbey, plain: true, own: true,
  init(g) {
    const { cls } = g.ps, { counts } = g.home.register;
    hall.reset(); resetGifts(g); Object.assign(S, clean); monks.fill(0); wish.goes = -1; wish.fell = 0;
    Object.assign(notice, { on: true, cls, before: counts[TOLD] ?? 0, stage: Stage.Gather, since: 0, room: Room.Porch, door: -1, part: 0, seconds: 0, gone: 0, asks: -1, out: 0, hushed: false, lost: 0, goes: -1, until: 0, beats: 0, next: 0, pace: 1, kept: 0, wentOut: false, was: 0, best: false, longest: -1, gift: 0 });
    notice.held.fill(0); notice.held.fill(1, 0, Held.Gift); notice.went.fill(-1); notice.offer.fill(-1); notice.spared.fill(0);
    F.ref.fill(0); F.is.fill(0); F.at.fill(0); F.room.fill(-1);
    // Who comes when, and who forgets when, is another every time.
    let n = 0; for (let c = 0; c < CLASS_COUNT; c++) if (c !== cls) F.cls[n++] = c;
    for (let i = FIVE - 1; i > 0; i--) { const k = g.rng.int(0, i + 1), t = F.cls[i]!; F.cls[i] = F.cls[k]!; F.cls[k] = t; }
    for (let i = 0; i < FIVE; i++) notice.turn[i] = i;
    for (let i = FIVE - 1; i > 0; i--) { const k = g.rng.int(0, i + 1), t = notice.turn[i]!; notice.turn[i] = notice.turn[k]!; notice.turn[k] = t; }
    g.commands.letGo = letGo;
    refreshStats(g); g.ps.chrism = g.ps.chrismMax;
  },
  enter(g) { gather(g); openBand(); emit(g, News.Begins, g.player, notice.cls, Transform.x[g.player]!, Transform.z[g.player]!, notice.before); }, // alloc-ok: once, as it begins
  step(g, dt) {
    notice.since += dt; notice.seconds += dt;
    keep(g, dt); stepGifts(g);
    if (wish.fell === 1) { wish.fell = 0; helped(g); }
    asking(g, dt);
    if (monks[monks.length - 1] !== 0 && (notice.stage !== Stage.Breath || notice.since > N.hall.sitsUp)) for (let i = 0; i < monks.length; i++) if (monks[i] !== 0 && fades(g, monks[i]!, dt)) monks[i] = 0;
    switch (notice.stage) {
      case Stage.Gather: porch(g); break;
      case Stage.Walk: walk(g); break;
      case Stage.Breath: breath(g, dt); break;
      case Stage.Fight: fight(g, dt); break;
      case Stage.Asks: quiet(g, dt); break;
      case Stage.Keeping: keeping(g, dt); break;
      case Stage.Dark: dark(g, dt); break;
      case Stage.Down: down(g); break;
    }
  },
  goal(g) { const j = g.level.job!; j.goal = 0; j.n = Math.min(ROOMS, notice.room + 1); j.of = ROOMS; j.bar = notice.part; j.danger = -1; },
  done: () => (notice.stage === Stage.Out ? 1 : 0),
  score: () => notice.kept,
  close(g) { counted(g); const it = keeps(g); g.level.job!.gift = it; notice.gift = it ? it.uid : 0; closeBand(g); clearGifts(g); for (let i = 0; i < monks.length; i++) monks[i] = off(g, monks[i]!); S.osmer = off(g, S.osmer); notice.held.fill(1, Held.Numbers, Held.Gift); },
};

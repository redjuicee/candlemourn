/**
 * One of the others comes along for a night (docs/COMPANY.md). Asked at the long table (`g.commands.askAlong`), kept in `run.with`; with
 * nobody asked nothing in here does anything. A Fighter on her side with a brain and two things to do of its own: none of the kits, which
 * keep state for the one who is played. Whoever shows them reads `along` (game/along.ts) and Ev.Company (CompanyNews in data/company.ts).
 */
import { MAX_ENTITIES, type Query } from '../../core/ecs.ts';
import { Ev, HitFlag, type EventReader } from '../../core/events.ts';
import { angleDelta, clamp, turn } from '../../core/math.ts';
import { DOOR } from '../../world/homespots.ts';
import { stampOf } from '../almanack.ts';
import { along as one, five, hasToSay, heardOf, mayCome, nightsWith, offersCompany, type Along } from '../along.ts';
import { NOTICE } from '../data/notice.ts';
import { play, playFor } from '../anim.ts';
import { Anim, Corpse, Fighter, Health, Model, Motion, Status, Transform, Zone } from '../components.ts';
import { slow, spawnFighter, stun } from '../damage.ts';
import { COMPANY_GIFTS } from '../data/askedgifts.ts';
import { COMPANY as N, CompanyNews as News, FRIENDS, HEARD_IDS, KNOWN, RUNG, Say, Shape, THIRD_AFTER, THIRDS, WAYS_ALONG, WITH_IDS, type Does } from '../data/company.ts';
import { ITEM_LEVEL } from '../data/items.ts';
import { growth, NIGHT } from '../data/home.ts';
import { isBoss } from '../data/skills.ts';
import { signOver } from '../enemies/strikes.ts';
import { companyHealth, companyPower } from '../foes.ts';
import type { Game, System } from '../game.ts';
import { COMPANY_TEXT } from '../words/company.ts';
import { BODY_OF, ClassId, Clip, ModelId, Rarity, roleOf, Side, UiSound } from '../ids.ts';
import { findItem, rollItem } from '../keepsakes.ts';
import { gainFlame } from '../player/state.ts';
import { count, foundCherished } from '../register.ts';
import { fighters } from '../spatial.ts';
import { collectArc, collectCircle, collectLine, hits, shake, strike } from './combat.ts';
import { onLevelFloor } from './movement.ts';
import { awake } from './wakeful.ts';

const Do = { Keep: 0, One: 1, Two: 2, Go: 3, Home: 4, Three: 5 } as const;
const fresh = {
  doing: 0 as number, t: 0, struck: false, foe: 0, rest1: 0, rest2: 0, stuck: 0, straight: true, inside: false, /** Home before her, until she is up again. */ away: false, came: false,
  /** The sign that was looked at last (the moment it lands), and whether it was seen. */ sign: 0, seen: false,
  ask: -1, help: 0, rest3: 0, /** Struck together again from this moment on. */ bothAt: 0,
  /** The trench: its middle, which way it lies, and until when. */ digX: 0, digZ: 0, digDx: 0, digDz: 1, digTill: 0, /** The chests the bees have been to, a bit for each, and the one they are off to. */ been: 0, box: -1,
  stone: 0, stoneTill: 0, spoke: -99, door: false, first: 0, counted: false, awayX: 0, awayZ: 0, heading: 0, lamps: 0, hurt: -99, /** The place has been remarked on. */ placed: false,
  /** Where they walk, seen from her. */ behind: N.behind as number, side: N.side as number, /** One of the five (Mode), and where they were told to go. */ mode: 0 as number, toX: 0, toZ: 0, toRot: 0,
};
type Mate = typeof fresh;
const ALONE: Mate = { ...fresh }, FIVE: readonly Mate[] = five.who.map(() => ({ ...fresh }));
/** Whose turn it is: everything below speaks of these two. The one who comes along for a night, or one after another of the five in the Night of the Notice. */
let A: Mate = ALONE, along: Along = one;
const bodyOf = (g: Game) => (along.ref !== 0 && along.world === g.world ? g.world.deref(along.ref) : -1);
/** How often each kind of sentence has been said since she came in here. */
const used = new Uint8Array(8);
const out = new Float32Array(2), spot = new Float32Array(2), sign = new Float64Array(3);
let news: EventReader | null = null, patches: Query;
/** Her last blow and theirs on each body: when, on whom, how much. */
const last = [0, 1].map(() => ({ at: new Float64Array(MAX_ENTITIES), on: new Int32Array(MAX_ENTITIES), dealt: new Float32Array(MAX_ENTITIES) })) as [Blows, Blows], hers = last[0], theirs = last[1];
interface Blows { at: Float64Array; on: Int32Array; dealt: Float32Array }

const tell = (g: Game, what: number, e: number, b = -1, v = 0) => g.events.emit(Ev.Company, e, b, what, e >= 0 ? Transform.x[e] : 0, 0, e >= 0 ? Transform.z[e] : 0, v);
const power = (g: Game) => N.much * (five.any ? NOTICE.five.much : 1) * Fighter.power[g.player]! * (1 + N.each * Math.min(N.nights, nightsWith(g, along.cls))) * companyPower(g);

/** One sentence, and then nothing for a while. Nothing is said twice in a night, and in a sitting hardly anything (every candle counts as a night together, so the two of a kind take turns). */
function say(g: Game, what: number, always = false) {
  if (five.any) return;
  if (!always && g.time < A.spoke + N.quietFor) return;
  const { depth, area } = g.run, place = what === Say.Place;
  if (used[what]! >= (depth > 0 || place ? 1 : 2) || (depth > 1 && (what === Say.Stair || what === Say.Lamp || what === Say.Door))) return;
  if (place && (area < 1 || area > COMPANY_TEXT[along.cls]!.says[Say.Place]!.length)) return;
  A.spoke = g.time; along.says = what; along.line = place ? area - 1 : (nightsWith(g, along.cls) + what + used[what]!) % 2; along.till = g.time + N.says; used[what] = used[what]! + 1;
  tell(g, News.Says, bodyOf(g), what, along.line);
}

// ------------------------------------------------------------------------------------------- coming and going

function make(g: Game): number {
  const p = g.player, e = spawnFighter(g, BODY_OF[along.cls]!, Side.Mourner, Transform.x[p]!, Transform.z[p]!, Transform.rot[p]!, 1, N.radius, N.mass);
  if (e < 0) return -1;
  along.world = g.world; along.ref = g.world.ref(e); along.down = false; along.up = 0;
  Health.hp[e] = Health.max[e] = fullOf(g); Health.armor[e] = five.any ? NOTICE.five.armor : N.armor; Fighter.poise[e] = Fighter.poiseLeft[e] = Health.max[e]! * N.poise;
  Model.seed[e] = 0.5; Model.glow[e] = 0; Model.flame[e] = 0; Model.dissolve[e] = 1;
  play(e, Clip.idle, 1, 0, true, true);
  return e;
}
const fullOf = (g: Game) => Health.max[g.player]! * N.hp * (five.any ? NOTICE.five.hp : 1) * companyHealth(g);
function drop(g: Game) { const e = bodyOf(g); if (e >= 0) g.world.kill(e); along.ref = 0; along.down = false; along.up = 0; takeStone(g); }
function put(g: Game, e: number, x: number, z: number, rot: number) {
  Transform.x[e] = Transform.px[e] = x; Transform.z[e] = Transform.pz[e] = z; Transform.y[e] = Transform.py[e] = 0; Transform.rot[e] = Transform.prot[e] = rot;
  onLevelFloor(e); halt(e); Motion.kx[e] = Motion.kz[e] = 0; A.stuck = 0; A.straight = true; A.foe = 0;
  void g;
}
/** Out of the dark a little behind her. */
function beside(g: Game, e: number) {
  const p = g.player, x = Transform.x[p]!, z = Transform.z[p]!, rot = Transform.rot[p]!;
  let sx = x, sz = z;
  for (let k = 0; k < 9; k++) {
    const a = rot + Math.PI - 0.6 + (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 0.7, tx = x + Math.sin(a) * 1.7, tz = z + Math.cos(a) * 1.7;
    if (g.nav.free(tx, tz, N.radius) && g.nav.lineClear(x, z, tx, tz, 0.3)) { sx = tx; sz = tz; break; }
  }
  put(g, e, sx, sz, rot); Model.dissolve[e] = 1; A.doing = Do.Keep;
  play(e, Clip.idle, 1, 0, true, true);
}
/** By the long table, where they were anyway. */
function atTable(g: Game, e: number) {
  const h = g.dungeon.home!, T = N.table;
  let x = h.door.x - DOOR.x + T.x + T.atX, z = h.door.z - DOOR.z + T.z + T.atZ;
  if (g.nav.nearestFree(x, z, N.radius, spot)) { x = spot[0]!; z = spot[1]!; }
  put(g, e, x, z, T.rot); Model.dissolve[e] = 0; A.doing = Do.Home; play(e, Clip.idle, 1, 0, true, true);
  if (along.down) rise(g, e, 1); else Health.hp[e] = Health.max[e]!;
  Status.burnUntil[e] = Status.slowUntil[e] = Status.stunUntil[e] = 0;
}
/** She has gone in or out, or somebody has just said yes. */
function arrive(g: Game) {
  let e = bodyOf(g);
  if (e < 0) e = make(g);
  if (e < 0) return;
  const { inside } = g.home;
  A.inside = inside;
  if (inside) { atTable(g, e); return; }
  beside(g, e); tell(g, News.Comes, e, -1, A.came ? 0 : 1);
  if (!A.came) { A.came = true; A.first = g.time + 1.6; }
}
function rise(g: Game, e: number, share: number) {
  along.down = false; along.up = 0; A.help = 0; Health.hp[e] = Health.max[e]! * share; Health.invuln[e] = g.time + N.safe;
  Motion.ghost[e] = 0; Model.glow[e] = 0; A.doing = Do.Keep; play(e, Clip.idle, 1, 0.45, true, true);
  tell(g, News.Up, e);
}
function goes(g: Game, e: number) { if (A.doing === Do.Go) return; A.doing = Do.Go; A.t = 0; along.down = false; halt(e); Health.invuln[e] = Infinity; takeStone(g); tell(g, News.Goes, e); play(e, Clip.idle, 1, 0.3, true); }

// ------------------------------------------------------------------------------------------- legs

function halt(e: number) { Motion.vx[e] = 0; Motion.vz[e] = 0; }
function ease(e: number, dt: number) { const k = Math.max(0, 1 - 13 * dt); Motion.vx[e] = Motion.vx[e]! * k; Motion.vz[e] = Motion.vz[e]! * k; }
function face(e: number, dx: number, dz: number, dt: number) { if (dx * dx + dz * dz > 0.02) Transform.rot[e] = turn(Transform.rot[e]!, Math.atan2(dx, dz), 10 * dt); }
function gait(e: number) {
  const v = Math.sqrt(Motion.vx[e]! ** 2 + Motion.vz[e]! ** 2);
  if (v < 0.35) { play(e, Clip.idle, 1, 0.22, true); return; }
  const running = v > (Anim.clip[e] === Clip.run ? 2.4 : 3);
  play(e, running ? Clip.run : Clip.walk, 1, 0.15, true); Anim.rate[e] = clamp(v / (running ? N.runClip : N.walkClip), 0.55, 1.8);
}
/** Round what the dead have left burning or sticking on the floor. */
function round(g: Game, e: number) {
  A.awayX = A.awayZ = 0;
  const x = Transform.x[e]!, z = Transform.z[e]!;
  for (let i = 0; i < patches.count; i++) {
    const q = patches.ids[i]!;
    if (Zone.side[q] !== Side.Dead) continue;
    const l = Zone.len[q]!, ox = x - Transform.x[q]!, oz = z - Transform.z[q]!, on = l > 0 ? clamp(ox * Zone.dx[q]! + oz * Zone.dz[q]!, 0, l) : 0, wx = ox - Zone.dx[q]! * on, wz = oz - Zone.dz[q]! * on, d = Math.sqrt(wx * wx + wz * wz), r = Zone.radius[q]! + 0.8;
    if (d < r && d > 0.01) { const k = (r - d) / r * 2.4 / d; A.awayX += wx * k; A.awayZ += wz * k; }
  }
  void g;
}
/** Along (dx, dz), straight where there is a way, else by the field that leads to her. */
function go(g: Game, e: number, dx: number, dz: number, speed: number, dt: number, toHer: boolean) {
  const x = Transform.x[e]!, z = Transform.z[e]!;
  let d = Math.sqrt(dx * dx + dz * dz);
  if (g.tick % 8 === 0) A.straight = g.nav.lineClear(x, z, x + dx, z + dz, N.radius * 0.8);
  if (g.tick % 4 === 0) { if (patches.count > 0) round(g, e); else A.awayX = A.awayZ = 0; }
  if (!A.straight) {
    A.foe = 0;
    const w = g.nav.flow(x, z, out);
    if (w >= 0 && (out[0] !== 0 || out[1] !== 0)) { dx = out[0]!; dz = out[1]!; d = 1; } else if (toHer) A.stuck += dt * 2;
  } else speed = Math.min(speed, d / Math.max(dt, 0.07));
  if (d > 1e-4) { dx /= d; dz /= d; }
  if (A.awayX !== 0 || A.awayZ !== 0) { dx += A.awayX; dz += A.awayZ; speed = Math.max(speed, 3); const l = Math.sqrt(dx * dx + dz * dz) || 1; dx /= l; dz /= l; }
  // Never on top of her.
  const ox = x - Transform.x[g.player]!, oz = z - Transform.z[g.player]!, o = Math.sqrt(ox * ox + oz * oz);
  let wx = dx * speed, wz = dz * speed;
  if (o < 0.95 && o > 0.01) { const k = (0.95 - o) * 5 / o; wx += ox * k; wz += oz * k; }
  move(e, wx, wz, dt);
  face(e, Motion.vx[e]!, Motion.vz[e]!, dt); gait(e);
}
function move(e: number, wx: number, wz: number, dt: number) {
  const ax = wx - Motion.vx[e]!, az = wz - Motion.vz[e]!, a = Math.sqrt(ax * ax + az * az), step = 34 * dt, k = a > step ? step / a : 1;
  Motion.vx[e] = Motion.vx[e]! + ax * k; Motion.vz[e] = Motion.vz[e]! + az * k;
}
/** Behind her and a little to one side, and in nobody's way while she stands. */
function keepUp(g: Game, e: number, away: number, dt: number) {
  const p = g.player, s = Math.sin(A.heading), c = Math.cos(A.heading), hers = Motion.vx[p]! ** 2 + Motion.vz[p]! ** 2;
  if (away <= N.near) A.stuck = 0; else if (Motion.blocked[e]) A.stuck += dt * 1.5;
  if (hers < 0.3 && away < N.far && away > 1.1) { ease(e, dt); if (Anim.clip[e] === Clip.idle) Transform.rot[e] = turn(Transform.rot[e]!, Transform.rot[p]!, 2 * dt); gait(e); return; }
  const dx = Transform.x[p]! - s * A.behind + c * A.side - Transform.x[e]!, dz = Transform.z[p]! - c * A.behind - s * A.side - Transform.z[e]!, d = Math.sqrt(dx * dx + dz * dz);
  if (d < 0.35) { ease(e, dt); gait(e); return; }
  // A place behind her that is in a wall is no place: to her, then.
  if (!A.straight) { go(g, e, Transform.x[p]! - Transform.x[e]!, Transform.z[p]! - Transform.z[e]!, away > 5 ? N.hurry : N.run, dt, true); return; }
  go(g, e, dx, dz, away > 5 ? N.hurry : Math.min(N.run + 0.4, 1.2 + d * 2.4), dt, true);
}

// ------------------------------------------------------------------------------------------- hands

function choose(g: Game, e: number, away: number) {
  const x = Transform.x[e]!, z = Transform.z[e]!, p = g.player, px = Transform.x[p]!, pz = Transform.z[p]!, now = A.foe ? g.world.deref(A.foe) : -1, n = away > N.leash ? 0 : fighters.near(x, z, N.look + 1);
  let best = -1, least: number = N.look;
  for (let k = 0; k < n; k++) {
    const o = fighters.found[k]!;
    if (Fighter.side[o] !== Side.Dead || !awake(g, o) || Health.invuln[o]! > g.time) continue;
    const ox = Transform.x[o]!, oz = Transform.z[o]!;
    if ((ox - px) ** 2 + (oz - pz) ** 2 > N.leash * N.leash) continue;
    const cost = Math.sqrt((ox - x) ** 2 + (oz - z) ** 2) - Motion.radius[o]! - (o === now ? 1.5 : 0);
    if (cost < least) { least = cost; best = o; }
  }
  if (best >= 0 && !g.nav.lineClear(x, z, Transform.x[best]!, Transform.z[best]!, 0.25)) best = -1;
  A.foe = best < 0 ? 0 : g.world.ref(best);
}
const foeNow = (g: Game) => { const f = A.foe ? g.world.deref(A.foe) : -1; return f >= 0 && !g.world.has(f, Corpse) && Fighter.side[f] === Side.Dead ? f : -1; };

function begin(g: Game, e: number, which: number) {
  const w = WAYS_ALONG[along.cls]!, d = which === Do.One ? w.one : which === Do.Two ? w.two : THIRDS[along.cls]!;
  A.doing = which; A.t = 0; A.struck = false; halt(e);
  playFor(e, Model.id[e]!, d.clip, d.total, 0.07);
  if (which === Do.One) A.rest1 = g.time + d.total + d.rest * (0.85 + 0.3 * g.rng.next()); else if (which === Do.Two) A.rest2 = g.time + d.rest * (0.9 + 0.2 * g.rng.next()); else A.rest3 = g.time + d.rest;
}
function mark(g: Game, whose: Blows, o: number, dealt: number) { const r = g.world.ref(o); whose.dealt[o] = whose.on[o] === r && g.time - whose.at[o]! < 0.05 ? whose.dealt[o]! + dealt : dealt; whose.at[o] = g.time; whose.on[o] = r; }
/** Both have hit the same one, almost at once: half as much again of both. */
function together(g: Game, e: number, o: number) {
  if (five.any || g.time < A.bothAt || g.world.has(o, Corpse)) return;
  const r = g.world.ref(o), B = N.both;
  if (hers.on[o] !== r || theirs.on[o] !== r || g.time - Math.min(hers.at[o]!, theirs.at[o]!) > B.within) return;
  A.bothAt = g.time + B.every;
  const more = Math.min(B.most * Fighter.power[g.player]!, B.more * (hers.dealt[o]! + theirs.dealt[o]!)), x = Transform.x[o]!, z = Transform.z[o]!;
  const dealt = strike(g, e, o, isBoss(Model.id[o]!) ? more * N.keeper : more, HitFlag.Kind, 0, 0, 0);
  if (dealt > 0) g.events.emit(Ev.Company, o, along.cls, News.Together, x, 1.1 * Model.scale[o]!, z, dealt);
}
function hurt(g: Game, e: number, o: number, d: Does, amount: number) {
  let dx = Transform.x[o]! - Transform.x[e]!, dz = Transform.z[o]! - Transform.z[e]!;
  const l = Math.sqrt(dx * dx + dz * dz) || 1; dx /= l; dz /= l;
  const dealt = strike(g, e, o, isBoss(Model.id[o]!) ? amount * N.keeper : amount, 0, dx, dz, isBoss(Model.id[o]!) ? 0 : d.push);
  if (dealt <= 0 || g.world.has(o, Corpse)) return;
  Fighter.poiseLeft[o] = Math.min(Fighter.poise[o]!, Fighter.poiseLeft[o]! + dealt * (1 - N.jolt));
  mark(g, theirs, o, dealt); together(g, e, o);
  if (g.world.has(o, Corpse)) return;
  if (d.slowFor > 0 && !isBoss(Model.id[o]!)) slow(g, o, d.slow, d.slowFor);
}
function land(g: Game, e: number, d: Does, second: boolean) {
  const x = Transform.x[e]!, z = Transform.z[e]!, rot = Transform.rot[e]!, s = Math.sin(rot), c = Math.cos(rot), f = foeNow(g), amount = d.damage * power(g);
  let ax = x, az = z, n = 0;
  if (d.shape === Shape.Arc) n = collectArc(g, Side.Mourner, x, z, rot, d.size, d.half);
  else if (d.shape === Shape.Line) n = collectLine(g, Side.Mourner, x, z, s, c, d.size, d.half);
  else if (d.shape === Shape.Round) n = collectCircle(g, Side.Mourner, x, z, d.size);
  else if (d.shape === Shape.There && f >= 0) { ax = Transform.x[f]!; az = Transform.z[f]!; n = collectCircle(g, Side.Mourner, ax, az, d.size); }
  else if (d.shape === Shape.One && f >= 0) { ax = Transform.x[f]!; az = Transform.z[f]!; hurt(g, e, f, d, amount); }
  else if (d.shape === Shape.Stone) { ax = x + s * 1.3; az = z + c * 1.3; if (!g.nav.free(ax, az, N.stone.radius)) { ax = x; az = z; } raise(g, ax, az, rot); }
  else if (d.shape === Shape.Mend) {
    const p = g.player, got = Math.min(Health.max[p]! * N.mend.share, Health.max[p]! - Health.hp[p]!);
    ax = Transform.x[p]!; az = Transform.z[p]!;
    if (!g.ps.dead && got > 0) { Health.hp[p] = Health.hp[p]! + got; g.events.emit(Ev.Heal, p, -1, 0, ax, 1.1, az, got); }
  }
  // The first few whole, the rest in passing: company is no scythe through a crowd.
  for (let k = 0; k < n; k++) if (awake(g, hits[k]!)) hurt(g, e, hits[k]!, d, k < 2 ? amount : amount * 0.35);
  told(g, e, second ? 1 : 0, ax, az, s, c, d.size);
}
// The third things, once they have been out together a few times.
const third = (g: Game) => five.any || nightsWith(g, along.cls) >= THIRD_AFTER;
/** The candle for which the bell has been rung: another one on the next stair. */
const candleNow = (g: Game) => (stampOf(g) * 100 + Math.min(99, g.run.depth)) * 10 + g.ps.cls;
/** How many of the dead stand within reach of her, awake. */
function crowding(g: Game, r: number) { const p = g.player, n = collectCircle(g, Side.Mourner, Transform.x[p]!, Transform.z[p]!, r); let k = 0; for (let i = 0; i < n; i++) if (awake(g, hits[i]!) && !isBoss(Model.id[hits[i]!]!)) k++; return k; }
/** A chest that is still shut and not far off, and that they have not been to yet. */
function shutBox(g: Game, x: number, z: number, r: number) {
  const { chests } = g.dungeon; let best = -1, least = r * r;
  for (let i = 0; i < chests.length && i < 31; i++) { const c = chests[i]!; if (g.level.chestsOpen[i] || A.been & (1 << i)) continue; const d = (c.x - x) ** 2 + (c.z - z) ** 2; if (d < least) { least = d; best = i; } }
  return best;
}
/** Whether there is anything for the third thing to do now. */
function wants(g: Game, e: number, f: number, gap: number, away: number): boolean {
  if (g.time < A.rest3 || g.ps.dead || !third(g)) return false;
  const d = THIRDS[along.cls]!, p = g.player;
  switch (d.shape) {
    case Shape.Light: return away < d.from && g.ps.flame < g.ps.flameMax * N.light.below;
    case Shape.Trench: return f >= 0 && gap < d.from;
    case Shape.Finds: if (f >= 0 || (g.tick & 15) !== 0) return false; A.box = shutBox(g, Transform.x[e]!, Transform.z[e]!, d.size); return A.box >= 0;
    case Shape.Word: return (g.tick & 7) === 0 && away < d.from && crowding(g, d.size) >= N.word;
    case Shape.Clean: return away < d.from && (Status.burnUntil[p]! > g.time + 0.4 || (Status.slowUntil[p]! > g.time + 0.4 && Status.slow[p]! < 1));
  }
  return false;
}
function landThird(g: Game, e: number, d: Does) {
  const p = g.player, px = Transform.x[p]!, pz = Transform.z[p]!, f = foeNow(g);
  let x = px, z = pz, dx = Math.sin(Transform.rot[e]!), dz = Math.cos(Transform.rot[e]!);
  if (d.shape === Shape.Light) { if (!g.ps.dead) gainFlame(g, N.light.flame, false); }
  else if (d.shape === Shape.Trench) {
    if (f >= 0) { x = Transform.x[f]!; z = Transform.z[f]!; dx = x - px; dz = z - pz; } else { x = Transform.x[e]! + dx * 2; z = Transform.z[e]! + dz * 2; }
    // Across the way to her, and a step nearer to her than he stands.
    const l = Math.sqrt(dx * dx + dz * dz) || 1; dx /= l; dz /= l; x -= dx * 0.5; z -= dz * 0.5;
    A.digX = x; A.digZ = z; A.digDx = -dz; A.digDz = dx; A.digTill = g.time + d.slowFor; dx = A.digDx; dz = A.digDz;
  } else if (d.shape === Shape.Finds) {
    const c = g.dungeon.chests[A.box]; if (!c) return;
    A.been |= 1 << A.box; x = c.x; z = c.z; dx = x - Transform.x[e]!; dz = z - Transform.z[e]!; const l = Math.sqrt(dx * dx + dz * dz) || 1; dx /= l; dz /= l;
  } else if (d.shape === Shape.Word) {
    const n = collectCircle(g, Side.Mourner, px, pz, d.size + 0.5);
    for (let i = 0; i < n; i++) {
      const o = hits[i]!; if (!awake(g, o) || isBoss(Model.id[o]!)) continue;
      const ox = Transform.x[o]! - px, oz = Transform.z[o]! - pz, k = d.push / (Math.sqrt(ox * ox + oz * oz) || 1) / Math.max(0.6, Motion.mass[o]!);
      stun(g, o, d.slowFor); Motion.kx[o] = Motion.kx[o]! + ox * k; Motion.kz[o] = Motion.kz[o]! + oz * k;
    }
  } else if (d.shape === Shape.Clean) { Status.burnUntil[p] = 0; if (Status.slow[p]! < 1) Status.slowUntil[p] = 0; }
  told(g, e, 2, x, z, dx, dz, d.size);
}
function told(g: Game, e: number, which: number, x: number, z: number, dx: number, dz: number, v: number) { const i = g.events.emit(Ev.Company, e, which, News.Does, x, 0, z, v); g.events.dx[i] = dx; g.events.dz[i] = dz; g.events.w[i] = along.cls; }
/** Whoever stands in the trench wades. */
function wade(g: Game) {
  if (g.time >= A.digTill || g.tick % 12 !== 0) return;
  const d = THIRDS[ClassId.Sexton]!, n = collectLine(g, Side.Mourner, A.digX - A.digDx * d.size, A.digZ - A.digDz * d.size, A.digDx, A.digDz, d.size * 2, d.half);
  for (let i = 0; i < n; i++) if (!isBoss(Model.id[hits[i]!]!)) slow(g, hits[i]!, d.slow, 0.3);
}
/** The one stroke that gets her up: everybody near is thrown back by it. */
function rungUp(g: Game, e: number) {
  along.rang = false; g.home.register.counts[RUNG] = candleNow(g); g.home.saveVersion++;
  const d = THIRDS[ClassId.Ringer]!, p = g.player, x = Transform.x[p]!, z = Transform.z[p]!, n = collectCircle(g, Side.Mourner, x, z, d.size);
  for (let i = 0; i < n; i++) { const o = hits[i]!; if (isBoss(Model.id[o]!)) continue; const ox = Transform.x[o]! - x, oz = Transform.z[o]! - z, k = d.push / (Math.sqrt(ox * ox + oz * oz) || 1) / Math.max(0.6, Motion.mass[o]!); Motion.kx[o] = Motion.kx[o]! + ox * k; Motion.kz[o] = Motion.kz[o]! + oz * k; }
  shake(g, 0.4, 0.3);
  if (e >= 0) { halt(e); A.doing = Do.Three; A.struck = true; A.t = 0; playFor(e, Model.id[e]!, d.clip, d.total, 0.05); }
  told(g, e, 2, x, z, 0, 0, d.size);
}
function act(g: Game, e: number, dt: number) {
  const w = WAYS_ALONG[along.cls]!, second = A.doing === Do.Two, more = A.doing === Do.Three, d = more ? THIRDS[along.cls]! : second ? w.two : w.one, f = foeNow(g);
  A.t += dt; ease(e, dt);
  if (!A.struck) {
    if (f >= 0 && d.shape !== Shape.Mend) face(e, Transform.x[f]! - Transform.x[e]!, Transform.z[f]! - Transform.z[e]!, dt * 1.4);
    if (A.t >= d.contact) { A.struck = true; if (more) landThird(g, e, d); else land(g, e, d, second); }
  }
  if (A.t >= d.total) { A.doing = Do.Keep; gait(e); }
}
/** The Sexton's second thing: one stone at a time, that goes back where it came from. */
function raise(g: Game, x: number, z: number, rot: number) {
  takeStone(g);
  const o = spawnFighter(g, ModelId.Headstone, Side.Mourner, x, z, rot, 1, N.stone.radius, 60);
  if (o < 0) return;
  Health.hp[o] = Health.max[o] = Health.max[g.player]! * N.stone.hp; Fighter.poise[o] = Fighter.poiseLeft[o] = 1e9; Motion.ghost[o] = 2;
  A.stone = g.world.ref(o); A.stoneTill = g.time + N.stone.life;
}
function takeStone(g: Game) { const o = A.stone ? g.world.deref(A.stone) : -1; if (o >= 0 && !g.world.has(o, Corpse)) g.world.kill(o); A.stone = 0; }

// ------------------------------------------------------------------------------------------- the day

function listen(g: Game) {
  const r = news!, ev = g.events;
  while (r.next()) {
    const t = ev.type[r.i];
    if (t === Ev.Hit) {
      const o = ev.a[r.i]!, e = bodyOf(g);
      if (e < 0 || ev.b[r.i] !== g.player || o === g.player || o < 0 || ev.c[r.i]! & (HitFlag.Kind | HitFlag.Burn) || !g.world.isAlive(o) || g.world.has(o, Corpse) || Fighter.side[o] !== Side.Dead) continue;
      mark(g, hers, o, ev.v[r.i]!); together(g, e, o);
    }
    else if (t === Ev.BrazierLit && ev.c[r.i]! < 3 && g.level.bossPhase === 0) { A.lamps++; const e = bodyOf(g); if (e < 0 || A.inside) continue; if (along.down) rise(g, e, N.lamp); else Health.hp[e] = Math.max(Health.hp[e]!, Health.max[e]! * N.lamp); say(g, Say.Lamp); }
    else if (t === Ev.PlayerRespawn) A.away = false;
    // The last door has fallen shut behind her: in with them, on their feet, whichever side of it they were on.
    else if (t === Ev.GateClose) { const e = bodyOf(g); if (e < 0 || A.inside || A.doing === Do.Go || (!along.down && g.nav.lineClear(Transform.x[g.player]!, Transform.z[g.player]!, Transform.x[e]!, Transform.z[e]!, 0.3))) continue; if (along.down) rise(g, e, N.up); beside(g, e); tell(g, News.Comes, e, -1, 0); }
  }
}
function agreed(g: Game) {
  const cls = A.ask; A.ask = -1;
  if (!mayCome(g, cls)) { g.events.emit(Ev.Ui, -1, -1, UiSound.Error); return; }
  g.ps.pennies -= N.fee[cls]!; g.run.with = cls;
  g.home.saveVersion++; g.home.saveAtOnce++;
  g.events.emit(Ev.Company, -1, cls, News.Agreed);
}

/** What they had to say has been heard: at once, because the page is up and nothing moves meanwhile. The last time they leave something with her. */
function heard(g: Game, cls: number) {
  if (!g.home.inside || !offersCompany(g) || !hasToSay(g, cls)) return;
  count(g, HEARD_IDS[cls]!); const n = heardOf(g, cls);
  if (n >= KNOWN.length) {
    count(g, FRIENDS);
    const base = findItem(COMPANY_GIFTS[cls]!), { ps, home } = g, { start } = g.dungeon;
    if (base) {
      const it = rollItem(g.rng, base, Rarity.Cherished, ITEM_LEVEL + NIGHT.items * growth(home.night));
      foundCherished(g, base.id); ps.itemsVersion++;
      if (ps.stash.length < ps.stashMax) ps.stash.push(it); else if (ps.bag.length < ps.bagMax) ps.bag.push(it); else (home.bundle ??= { x: start.x, z: start.z, items: [] }).items.push(it); // alloc-ok: once with each of them
    }
  }
  g.home.saveVersion++; g.home.saveAtOnce++;
  g.events.emit(Ev.Company, -1, cls, News.Heard, 0, 0, 0, n - 1);
}

export const companySystem: System = {
  name: 'company',
  init(g) {
    A = ALONE; along = one; five.any = false; for (const w of five.who) { w.ref = 0; w.cls = -1; w.down = false; }
    Object.assign(A, fresh); used.fill(0); along.world = g.world; along.ref = 0; along.cls = -1; along.down = false; along.up = 0; along.till = -1; along.rings = along.rang = false; for (const b of last) { b.at.fill(-9); b.on.fill(0); }
    // The last page opened again: that night has been counted.
    A.counted = g.level.state === 'ended';
    news = g.events.reader(); patches = g.world.query(Transform, Zone);
    g.commands.askAlong = (cls) => { A.ask = cls; }; g.commands.helpUp = () => { A.help = 1; }; g.commands.hearOut = (cls) => { heard(g, cls); };
  },
  step(g, dt) {
    if (five.any) { band(g, dt); return; }
    if (A.ask >= 0) agreed(g);
    const cls = g.run.with, p = g.player, { state } = g.level;
    if (cls < 0 || cls === g.ps.cls || p < 0) { if (along.ref !== 0) drop(g); along.cls = -1; along.rings = false; return; }
    if (along.cls !== cls) { drop(g); along.cls = cls; A.away = A.came = false; }
    listen(g);
    if (g.home.passing > 0) return;
    // The candle is out, or it is morning: that was a night together.
    if (state === 'ended' && !A.counted) { A.counted = true; if (!g.run.over) { count(g, WITH_IDS[cls]!); g.home.saveVersion++; } }
    let e = bodyOf(g);
    if (along.rang) rungUp(g, e);
    along.rings = cls === ClassId.Ringer && e >= 0 && !A.inside && !along.down && state === 'playing' && third(g) && g.home.register.counts[RUNG] !== candleNow(g);
    // She is out: they are home before her.
    if (g.ps.dead && !A.away) { A.away = true; if (e >= 0) goes(g, e); }
    if (e < 0 || A.inside !== g.home.inside) { if (A.away || state !== 'playing') return; arrive(g); return; }
    beHers(g, e, dt);
  },
};

/** One step of somebody who is there. */
function beHers(g: Game, e: number, dt: number) {
  const { cls } = along, p = g.player, { state } = g.level;
  const x = Transform.x[e]!, z = Transform.z[e]!, dx = Transform.x[p]! - x, dz = Transform.z[p]! - z, away = Math.sqrt(dx * dx + dz * dz);
  if (A.doing === Do.Go) {
    A.t += dt; halt(e); Model.dissolve[e] = Math.min(1, A.t / N.go);
    if (A.t >= N.go) { g.world.kill(e); along.ref = 0; }
    return;
  }
  if (Model.dissolve[e]! > 0) Model.dissolve[e] = Math.max(0, Model.dissolve[e]! - dt / N.come);
  if (A.doing === Do.Home) { halt(e); Health.invuln[e] = g.time + 1; if (away < 4) Transform.rot[e] = turn(Transform.rot[e]!, N.table.rot + clamp(angleDelta(N.table.rot, Math.atan2(dx, dz)), -1.2, 1.2), 2 * dt); return; }
  if (A.stone && g.time >= A.stoneTill) takeStone(g);
  if (cls === ClassId.Sexton) wade(g);
  const most = fullOf(g); if (most !== Health.max[e]) { Health.hp[e] = Health.hp[e]! * (most / Health.max[e]!); Health.max[e] = most; }
  Fighter.power[e] = Fighter.power[p]!;
  if (state === 'ended') { goes(g, e); return; }
  if (along.down) { sit(g, e, away, dt); return; }
  A.help = 0;
  if (Motion.vx[p]! ** 2 + Motion.vz[p]! ** 2 > 4) A.heading = turn(A.heading, Math.atan2(Motion.vx[p]!, Motion.vz[p]!), 3 * dt);
  const calm = state !== 'playing';
  if (calm) { A.foe = 0; A.doing = Do.Keep; Health.invuln[e] = g.time + 1; ease(e, dt); gait(e); return; }
  if (A.first > 0 && g.time >= A.first) { A.first = 0; say(g, Say.Stair, true); }
  if (!A.placed && (g.run.depth > 1 || roleOf(g.level.place) !== 'start') && g.time > A.spoke + N.quietFor) { A.placed = true; say(g, Say.Place); }
  if (!A.door && (roleOf(g.level.place) === 'way')) { A.door = true; say(g, Say.Door, true); }
  if (Health.hurtAt[e]! > g.time - dt * 1.5 && Health.hp[e]! < Health.max[e]! * 0.5 && g.time > A.hurt + 45) { A.hurt = g.time; say(g, Say.Hurt); }
  if (g.time - Health.hurtAt[e]! > N.calm && A.foe === 0) Health.hp[e] = Math.min(Health.max[e]!, Health.hp[e]! + Health.max[e]! * N.mends * dt);
  if (Status.stunUntil[e]! > g.time) { A.doing = Do.Keep; halt(e); return; }
  if (dodge(g, e, dt)) return;
  if (A.doing !== Do.Keep) { act(g, e, dt); return; }
  if (away > N.lost || A.stuck > N.stuck) { beside(g, e); tell(g, News.Comes, e, -1, 0); return; }
  if ((g.tick & 7) === 0) choose(g, e, away);
  const f = foeNow(g), w = WAYS_ALONG[cls]!;
  if (f < 0) { if (wants(g, e, -1, 99, away)) begin(g, e, Do.Three); else keepUp(g, e, away, dt); return; }
  const fx = Transform.x[f]! - x, fz = Transform.z[f]! - z, gap = Math.sqrt(fx * fx + fz * fz) - Motion.radius[f]! - N.radius, turned = Math.abs(angleDelta(Transform.rot[e]!, Math.atan2(fx, fz))) < 0.5;
  if (wants(g, e, f, gap, away)) { begin(g, e, Do.Three); return; }
  if (g.time >= A.rest2 && gap < w.two.from && turned && (w.two.shape !== Shape.Mend || (!g.ps.dead && Health.hp[p]! < Health.max[p]! * N.mend.below && away < w.two.size))) { begin(g, e, Do.Two); return; }
  if (g.time >= A.rest1 && gap < w.one.from && turned) { begin(g, e, Do.One); return; }
  if (gap > w.apart) go(g, e, fx, fz, N.run, dt, false);
  // A step back only between two blows: whoever turns to go can't throw anything.
  else if (gap < w.apart - 2.2 && away < 6 && A.rest1 > g.time + 0.35) go(g, e, -fx, -fz, 3, dt, false);
  else { ease(e, dt); face(e, fx, fz, dt); gait(e); }
}

// ------------------------------------------------------------------------------------------- all five of them (jobs/notice.ts)

/** Beside: fights and follows as whoever comes along does. Stands: where they are. Walks: to where they were told, and stands there. Sits: by the wall, and nothing reaches them. */
export const Mode = { Beside: 0, Stands: 1, Walks: 2, Sits: 3 } as const;
/** Where each of the five walks: metres behind her and to one side, by place. */
const FAN: readonly (readonly [number, number])[] = [[1.5, 1.7], [1.7, -1.7], [2.9, 0.7], [3.1, -0.9], [4.2, 0]];
const turnOf = (i: number) => { A = FIVE[i]!; along = five.who[i]!; };
const mine = () => { A = ALONE; along = one; };

/** The five are to come: nobody is here yet. */
export function openBand() { five.any = true; for (let i = 0; i < FIVE.length; i++) { turnOf(i); Object.assign(A, fresh); A.behind = FAN[i]![0]; A.side = FAN[i]![1]; along.ref = 0; along.cls = -1; along.down = false; along.up = 0; along.rings = along.rang = false; } mine(); } // alloc-ok: once, as that night begins
export function closeBand(g: Game) { for (let i = 0; i < FIVE.length; i++) { turnOf(i); if (along.ref !== 0) drop(g); along.cls = -1; } five.any = false; mine(); }
/** One of them is there, out of the dusk. Returns the body, or -1. */
export function comeIn(g: Game, i: number, cls: number, x: number, z: number, rot: number): number {
  turnOf(i); along.cls = cls; const e = make(g);
  if (e >= 0) { put(g, e, x, z, rot); A.mode = Mode.Stands; A.toRot = rot; A.heading = Transform.rot[g.player]!; }
  mine(); return e;
}
/** What one of them does from now on. x, z: where to, when they walk; rot: which way they look then. */
export function tellMate(g: Game, i: number, mode: number, x = 0, z = 0, rot = 0) {
  turnOf(i); const e = bodyOf(g);
  if (e >= 0) {
    if (along.down) rise(g, e, 1);
    A.mode = mode; A.toX = x; A.toZ = z; A.toRot = mode === Mode.Stands ? Transform.rot[e]! : rot; A.doing = Do.Keep; A.foe = 0; A.stuck = 0; A.straight = true; takeStone(g);
    if (mode === Mode.Beside) { Health.invuln[e] = g.time + N.safe; Motion.ghost[e] = 0; } else { Health.invuln[e] = Infinity; halt(e); Status.burnUntil[e] = Status.slowUntil[e] = Status.stunUntil[e] = 0; }
    if (mode === Mode.Sits) { Motion.ghost[e] = 2; Model.glow[e] = 0; Model.flame[e] = 0; play(e, Clip.death, 0.7, 0.3); }
  }
  mine();
}
function band(g: Game, dt: number) {
  for (let i = 0; i < FIVE.length; i++) {
    turnOf(i); const e = bodyOf(g); if (e < 0) continue;
    if (A.mode === Mode.Beside) { beHers(g, e, dt); continue; }
    if (Model.dissolve[e]! > 0) Model.dissolve[e] = Math.max(0, Model.dissolve[e]! - dt / (N.come * 3));
    if (A.mode === Mode.Sits) { halt(e); if (Anim.clip[e] === Clip.death && Anim.time[e]! >= SITS[along.cls]!) { Anim.time[e] = SITS[along.cls]!; Anim.rate[e] = 0; } continue; }
    const dx = A.toX - Transform.x[e]!, dz = A.toZ - Transform.z[e]!, d = Math.sqrt(dx * dx + dz * dz);
    if (A.mode === Mode.Walks && d > 0.25) {
      // By themselves and not in a hurry; whoever does not get there is there.
      move(e, dx / d * Math.min(1.9, d * 3), dz / d * Math.min(1.9, d * 3), dt); face(e, dx, dz, dt); gait(e); A.stuck += dt;
      if (A.stuck > 12) put(g, e, A.toX, A.toZ, A.toRot);
      continue;
    }
    ease(e, dt); Transform.rot[e] = turn(Transform.rot[e]!, A.mode === Mode.Walks ? A.toRot : Math.atan2(Transform.x[g.player]! - Transform.x[e]!, Transform.z[g.player]! - Transform.z[e]!), 2.5 * dt); gait(e);
  }
  mine();
}
/** Whether somebody who was told to walk is there. */
export const isThere = (g: Game, i: number) => { const w = five.who[i]!, e = w.ref !== 0 && w.world === g.world ? g.world.deref(w.ref) : -1; return e < 0 || (FIVE[i]!.toX - Transform.x[e]!) ** 2 + (FIVE[i]!.toZ - Transform.z[e]!) ** 2 < 0.35 * 0.35; };

/** Out of a sign on the floor in time, mostly. True while on the way. */
function dodge(g: Game, e: number, dt: number): boolean {
  const i = signOver(g, Transform.x[e]!, Transform.z[e]!, N.sign, N.berth, sign);
  if (i < 0) return false;
  if (sign[2] !== A.sign) { A.sign = sign[2]!; A.seen = g.rng.next() < N.sees; }
  if (!A.seen) return false;
  let dx = sign[0]!, dz = sign[1]!;
  const x = Transform.x[e]!, z = Transform.z[e]!;
  if (!g.nav.lineClear(x, z, x + dx * 1.2, z + dz * 1.2, N.radius * 0.8)) { const t = dx; dx = dz; dz = -t; if (!g.nav.lineClear(x, z, x + dx * 1.2, z + dz * 1.2, N.radius * 0.8)) { dx = -dx; dz = -dz; } }
  if (A.doing !== Do.Keep) A.doing = Do.Keep;
  move(e, dx * N.dodge, dz * N.dodge, dt); face(e, dx, dz, dt); gait(e);
  return true;
}

/** Sits on the floor and waits for her. */
function sit(g: Game, e: number, away: number, dt: number) {
  halt(e);
  if (Health.invuln[e] !== Infinity) {
    Health.invuln[e] = Infinity; Health.hp[e] = 0; Motion.ghost[e] = 2; A.doing = Do.Keep; A.foe = 0; along.since = g.time; along.up = 0; A.help = 0;
    Status.burnUntil[e] = Status.slowUntil[e] = Status.stunUntil[e] = 0;
    play(e, Clip.death, 1.1, 0.12); tell(g, News.Down, e); say(g, Say.Down, true);
  }
  // Half way to the floor, and no further.
  if (Anim.clip[e] === Clip.death && Anim.time[e]! >= SITS[along.cls]!) { Anim.time[e] = SITS[along.cls]!; Anim.rate[e] = 0; }
  const near = !g.ps.dead && away < N.reach && g.time - along.since > 0.8;
  if (near && A.help === 1) along.up = 1;
  A.help = 0;
  along.up = clamp(along.up + (near ? dt / N.help : five.any ? dt / NOTICE.five.gets : -dt), 0, 1);
  if (along.up >= 1) { rise(g, e, N.up); say(g, Say.Up, true); }
}
/** Seconds into the last clip at which each of them sits rather than lies, by ClassId. */
const SITS = [0.55, 0.55, 0.55, 0.55, 0.55, 0.55];

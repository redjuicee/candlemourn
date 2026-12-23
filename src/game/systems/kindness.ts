/**
 * Kindnesses (docs/NIGHTS.md, 1): the dishes that are set out by the lamps, how one is taken, and what the given ones do by themselves.
 * Numbers for her come in through refreshStats (player/state.ts), what they do to a blow is in player/boons.ts, and the classes' own are
 * where the skill is, in player/kits.
 *
 *   offer(g, x, z, by, many, takes)   sets out dishes round a place. by: the vigil lamp, -1 the first stair
 *   give(g, kind)                     she has it, at once. False when she has as many as there may be, or it is not for her
 *   clearOffers(g)                    takes away whatever stands about
 *   has(g, Kind.x)                    how many of it she has
 *
 * Ev.Kind, by `c`: chestnuts (x/z, v how far it bursts), thread (a: who it jumps to, x/z from where, dx/dz the way there in metres), milk (a: who
 * has just been slowed), elbows (a: who is knocked over), saidTwice (b: SkillId), chair (a: the coat's entity, w: seconds it stands), smallLights (a: who
 * was burned, x/y/z the light), window (a: who it falls on), dog (a: the dog, b: 0 it comes, 1 it bites, 2 it lies down, 3 it gets up), nettles (a: who
 * is hit back), firstFree (a: she), kindWord (a), stairs (x/z where the thing falls), oneMoreLog (a: she, v), soup (a: she), and of the classes' own fullCircles
 * (x/z, v from how far it comes back, w: seconds until it does), oneForLuck (x/z, v), familyStone (a: who, x/z the stone), goodSoil (a, v), digAgain (x/z, v).
 * For what stands or goes about all the time read `lights`, `chairs` and `dogs` (dog.ts). Hot Cobbles are Zones of SkillId.Wickstep with a length.
 */
import { MAX_ENTITIES } from '../../core/ecs.ts';
import { Ev, HitFlag, type EventReader } from '../../core/events.ts';
import { TAU } from '../../core/math.ts';
import { play } from '../anim.ts';
import { Anim, Brain, Corpse, Fighter, Health, Model, Motion, Status, Transform } from '../components.ts';
import { damage, slow, spawnFighter, stun } from '../damage.ts';
import { DROPS } from '../data/items.ts';
import { under } from '../foes.ts';
import { KINDNESS as K, KINDNESS_COUNT, KINDNESS_MOST, Kind, kindFor, PAY_IDS, SHARED_KINDNESSES } from '../data/nights.ts';
import { isBoss, PLAYER } from '../data/skills.ts';
import { Mind, S } from '../enemies/mind.ts';
import { Button, steers, type Game, type Offer, type System } from '../game.ts';
import { Bar, ClassId, ModelId, Side, SkillId, UiSound } from '../ids.ts';
import { guard, hers } from '../player/boons.ts';
import { dragged, fireMul, kit, P, refreshStats } from '../player/state.ts';
import { GIVES, Mend } from '../data/house.ts';
import { stands } from '../mending.ts';
import { kindOpen } from '../register.ts';
import { fighters } from '../spatial.ts';
import { addZone, collectCircle, hits, strike } from './combat.ts';
import { dogsAway, resetDogs, stepDogs } from './dog.ts';
import { awake } from './wakeful.ts';

export const has = (g: Game, k: number) => g.run.gifts[k]!;
const TWO_AT_LAMPS = PAY_IDS.indexOf('twoAtLamps');

/** Small Lights: how many go round her now, and where they are. */
export const lights = { count: 0, x: new Float32Array(6), z: new Float32Array(6), /** Metres over the floor. */ height: 1 };
/** Coats on chairs: their entities (hers to look at, standing still), and until when. */
const CHAIRS = 4;
export const chairs = { ref: new Int32Array(CHAIRS), until: new Float64Array(CHAIRS) };

// ------------------------------------------------------------------------------------------ giving

/** She has it, and what it gives at once she has at once. */
/** A kindness that is good for once has been used. It may be offered again. */
function spend(g: Game, k: number) {
  const { run } = g, at = run.order.lastIndexOf(k);
  if (at < 0) return;
  run.order.splice(at, 1); run.gifts[k]!--; run.version++; // alloc-ok: once at a lamp
  g.home.saveVersion++;
}
export function give(g: Game, k: number): boolean {
  const { run, ps } = g, e = g.player;
  if (k < 0 || k >= KINDNESS_COUNT || run.gifts[k]! >= KINDNESS_MOST[k]! || (kindFor(k) >= 0 && kindFor(k) !== ps.cls)) return false;
  run.gifts[k]!++; run.order.push(k); run.version++;
  g.home.saveVersion++; g.home.saveAtOnce++;
  if (k === Kind.stairs) { run.finds += K.stairs.finds; run.treasures += K.stairs.cherished; }
  if (e < 0) return true;
  const steps = ps.stepChargesMax, swallows = ps.chrismMax, flame = ps.flameMax;
  refreshStats(g);
  ps.stepCharges += ps.stepChargesMax - steps; ps.chrism += Math.max(0, ps.chrismMax - swallows); ps.flame = Math.min(ps.flameMax, ps.flame + ps.flameMax - flame);
  if (k === Kind.bread && !ps.dead) {
    const got = Health.max[e]! - Health.hp[e]!;
    Health.hp[e] = Health.max[e]!;
    if (got >= 1) g.events.emit(Ev.Heal, e, -1, 0, Transform.x[e], 1.1, Transform.z[e], got);
  }
  g.events.emit(Ev.Kindness, e, run.gifts[k], k, Transform.x[e], 0, Transform.z[e]);
  return true;
}

// ----------------------------------------------------------------------------------------- dishes

/** Sets of dishes by `by` + 1: how many of each may still be taken. */
const SETS = 16, takesOf = new Int8Array(SETS);
/** By dish: 1 once she has been away from it, so that nobody takes what was put down at her feet. */
const armed = new Uint8Array(64);
const pool = new Int32Array(KINDNESS_COUNT), drawn = new Int32Array(8), spot = new Float32Array(2);
/** Which dish the interface wants, which one she is walking to (its kind and set, for places in the list move), and whether the button that sent her is still down. */
let wanted = -1, toKind = -1, toBy = 0, held = false;
let news: EventReader | null = null;

const last = (g: Game) => g.run.depth === 0 && g.level.lamps.length > 0 && g.level.lampsLit >= g.level.lamps.length;
/** Whether this one could do anything for her tonight. */
function matters(g: Game, k: number): boolean {
  // A small job has neither lamps nor anything lying about.
  if (g.run.job && (k === Kind.twoCups || k === Kind.stairs)) return false;
  if (k === Kind.twoCups) return !last(g) && g.run.notice?.pay !== TWO_AT_LAMPS;
  if (k === Kind.stairs) return !(last(g) && g.home.tonight.fromDead > DROPS.most - 2);
  // He has nothing that reaches so far but his last ring.
  if (k === Kind.armsLength) return g.ps.cls !== ClassId.Ringer;
  return true;
}
function offeredAlready(g: Game, k: number) { const o = g.run.offers; for (let i = 0; i < o.length; i++) if (o[i]!.kind === k) return true; return false; }

/** Draws up to `many` different ones into `drawn`. One of the class's own at most; from the second lamp on, and in a sitting, always one while there are any. */
function draw(g: Game, many: number): number {
  const sure = g.run.job > 0 || g.level.lampsLit >= 2 || g.run.depth > 0;
  let n = 0;
  const own = pick(g, true);
  if (own > 0 && (sure || g.rng.chance(OWN_EARLY))) drawn[n++] = pool[g.rng.int(0, own)]!;
  let shared = pick(g, false);
  while (n < many && shared > 0) { const at = g.rng.int(0, shared); drawn[n++] = pool[at]!; pool[at] = pool[--shared]!; }
  // The class's own is not always the first.
  for (let i = n - 1; i > 0; i--) { const j = g.rng.int(0, i + 1), k = drawn[i]!; drawn[i] = drawn[j]!; drawn[j] = k; }
  return n;
}
/** How likely one of the class's own is among the first three of a night. */
const OWN_EARLY = 0.4;
function pick(g: Game, own: boolean): number {
  const from = own ? SHARED_KINDNESSES + g.ps.cls * 6 : 0, to = own ? from + 6 : SHARED_KINDNESSES;
  let n = 0;
  for (let k = from; k < to; k++) if (g.run.gifts[k]! < KINDNESS_MOST[k]! && matters(g, k) && !offeredAlready(g, k) && kindOpen(g, k)) pool[n++] = k;
  return n;
}

/** One that somebody could still give her, drawn as for a dish; -1 when there is none. */
export const anyKind = (g: Game): number => (draw(g, 1) > 0 ? drawn[0]! : -1);

/** Up to `many` different ones that could do something for her, into `out`: for whoever asks her without dishes (jobs/wake.ts). How many there are. */
export function drawKinds(g: Game, many: number, out: Int32Array): number { const n = draw(g, many); for (let i = 0; i < n; i++) out[i] = drawn[i]!; return n; }

/** How many stand by a lamp that has just caught: one more by the first of a night, when there is a new kettle to come home to. */
const howMany = (g: Game) => K.dishes.many + (g.level.lampsLit <= 1 ? GIVES.kettle.dishes * stands(g, Mend.kettle) : 0);

/** Sets out `many` dishes round (x, z), of which `takes` may be taken. What the same lamp had set out before is gone. */
export function offer(g: Game, x: number, z: number, by: number, many: number, takes: number) {
  const { run } = g;
  if (under(g, 'nobody')) return;
  away(g, by);
  const n = draw(g, Math.min(many, drawn.length)), spec = by >= 0 ? g.dungeon.lamps[by] : g.dungeon.start, rot = spec ? spec.rot : 0;
  if (n === 0) return;
  for (let i = 0; i < n; i++) {
    find(g, x, z, rot + (i - (n - 1) / 2) * 1.05);
    armed[run.offers.length] = 0;
    run.offers.push({ x: spot[0]!, z: spot[1]!, kind: drawn[i]!, by, held: 0 }); // alloc-ok: three dishes, four times a night
  }
  takesOf[by + 1] = takes; run.takes = takes; run.version++;
  if (by < 3) { run.owed[by + 1] = takes; g.home.saveVersion++; }
  g.events.emit(Ev.Offered, -1, by, n, x, 0, z);
}
const RINGS = [1, 1.2, 0.85, 1.45, 1.75] as const;
/** Free floor for one dish, in sight of the middle, as near to this side of it as there is. Not on another one, and not before a door. */
function find(g: Game, x: number, z: number, side: number) {
  const o = g.run.offers, doors = g.dungeon.home?.doors, R = K.dishes.ring;
  for (let ring = 0; ring < RINGS.length; ring++) for (let k = 0; k < 16; k++) {
    const a = side + (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 0.2, px = x + Math.sin(a) * R * RINGS[ring]!, pz = z + Math.cos(a) * R * RINGS[ring]!;
    if (!g.nav.free(px, pz, 0.45) || !g.nav.sight(x, z, px, pz)) continue;
    let ok = true;
    for (let i = 0; ok && i < o.length; i++) ok = (o[i]!.x - px) ** 2 + (o[i]!.z - pz) ** 2 > 1.5 * 1.5;
    for (let i = 0; ok && doors && i < doors.length; i++) ok = (doors[i]!.x - px) ** 2 + (doors[i]!.z - pz) ** 2 > 1.3 * 1.3;
    if (ok) { spot[0] = px; spot[1] = pz; return; }
  }
  if (!g.nav.nearestFree(x + Math.sin(side) * R, z + Math.cos(side) * R, 0.45, spot)) { spot[0] = x + Math.sin(side) * R; spot[1] = z + Math.cos(side) * R; }
}

function remove(g: Game, i: number) {
  const o = g.run.offers;
  for (let k = i; k < o.length - 1; k++) { o[k] = o[k + 1]!; armed[k] = armed[k + 1]!; }
  o.length--;
}
/** One lamp's dishes go out. */
function away(g: Game, by: number) {
  const o = g.run.offers;
  for (let i = o.length - 1; i >= 0; i--) if (o[i]!.by === by) remove(g, i);
  takesOf[by + 1] = 0; g.run.version++;
}
export function clearOffers(g: Game) { g.run.offers.length = 0; g.run.takes = 0; g.run.version++; takesOf.fill(0); toKind = -1; }

function take(g: Game, i: number) {
  const { run } = g, o = run.offers[i]!, { by, kind, x, z } = o;
  toKind = -1;
  if (!give(g, kind)) { g.events.emit(Ev.Ui, -1, -1, UiSound.Error); remove(g, i); run.version++; return; }
  // Where it is seen and heard: at the dish.
  const ev = g.events, at = (ev.head - 1) % ev.type.length;
  if (ev.type[at] === Ev.Kindness) { ev.x[at] = x; ev.z[at] = z; }
  takesOf[by + 1] = takesOf[by + 1]! - 1;
  if (by < 3) { run.owed[by + 1] = takesOf[by + 1]!; if (takesOf[by + 1]! <= 0) run.offered |= by < 0 ? 8 : 1 << by; }
  if (takesOf[by + 1]! <= 0) away(g, by); else remove(g, i);
  run.takes = Math.max(0, takesOf[by + 1]!);
}

function dishes(g: Game, dt: number) {
  const { run, input } = g, o = run.offers, e = g.player, D = K.dishes;
  if (o.length === 0) { wanted = toKind = -1; if (held) { held = false; P.led = false; } return; }
  const x = Transform.x[e]!, z = Transform.z[e]!;
  // How many may be taken where she is now.
  let near = -1, least = Infinity;
  for (let i = 0; i < o.length; i++) { const d = (o[i]!.x - x) ** 2 + (o[i]!.z - z) ** 2; if (d < least) { least = d; near = i; } }
  const takes = takesOf[o[near]!.by + 1]!;
  if (takes !== run.takes) { run.takes = takes; run.version++; }

  if (wanted >= 0) { const w = wanted; wanted = -1; if (w < o.length) { take(g, w); return; } }
  if (steers(g)) { if (held) P.led = false; toKind = -1; held = false; }
  else if (input.pressed & Button.Move) {
    // Let go and pressed again within one step: the hand is hers again all the same.
    if (held) P.led = false;
    toKind = -1; held = false;
    // Not in a fight: a blow aimed at somebody who stands beside a dish is not a choice.
    if (P.target === 0 && P.loot === 0 && g.world.deref(input.hover) < 0 && quiet(g, x, z, D.peace + 1)) {
      let best = -1, d2 = CLICK * CLICK;
      for (let i = 0; i < o.length; i++) { const d = (o[i]!.x - input.aimX) ** 2 + (o[i]!.z - input.aimZ) ** 2; if (d < d2) { d2 = d; best = i; } }
      if (best >= 0) { toKind = o[best]!.kind; toBy = o[best]!.by; held = true; }
    }
  }
  if (held && (!(input.held & Button.Move) || (toKind >= 0 && !(input.pressed & Button.Move) && (P.balked || dragged(g, PLAYER.dragged))))) { if (input.held & Button.Move) toKind = -1; held = false; P.led = false; }
  if (toKind >= 0) {
    let i = 0;
    while (i < o.length && (o[i]!.kind !== toKind || o[i]!.by !== toBy)) i++;
    if (i === o.length || P.target !== 0 || P.loot !== 0) toKind = -1;
    else {
      const dx = o[i]!.x - x, dz = o[i]!.z - z;
      if (dx * dx + dz * dz < REACH * REACH) { P.going = false; P.led = held; take(g, i); return; }
      if (held) P.led = true;
      if (held || P.going) {
        P.goalX = o[i]!.x; P.goalZ = o[i]!.z;
        if (!P.going) { P.going = true; P.checkAt = g.time + 0.4; P.checkX = x; P.checkZ = z; }
      } else toKind = -1;
    }
  }
  // Standing by one, with nobody awake about.
  for (let i = 0; i < o.length; i++) {
    const q: Offer = o[i]!, d = (q.x - x) ** 2 + (q.z - z) ** 2;
    if (d > (D.take + 0.3) ** 2) armed[i] = 1;
    if (d > D.take * D.take || !armed[i] || !quiet(g, x, z, D.peace)) { if (q.held > 0) q.held = Math.max(0, q.held - dt * 2); continue; }
    q.held += dt / D.hold;
    if (q.held >= 1) { take(g, i); return; }
  }
}
/** A click means a dish within this of it, and she has it from this near. */
const CLICK = 0.7, REACH = 1.05;
function quiet(g: Game, x: number, z: number, r: number): boolean {
  const n = fighters.near(x, z, r);
  // Farthing only wants what she has: with him about she may still choose.
  for (let i = 0; i < n; i++) { const e = fighters.found[i]!; if (Brain.kind[e] !== ModelId.FerryDog && awake(g, e)) return false; }
  return true;
}
/** She has been put somewhere else: what stands at her feet was not chosen. */
function disarm(g: Game) {
  const o = g.run.offers, x = Transform.x[g.player]!, z = Transform.z[g.player]!;
  for (let i = 0; i < o.length; i++) { o[i]!.held = 0; if ((o[i]!.x - x) ** 2 + (o[i]!.z - z) ** 2 < 4) armed[i] = 0; }
}

// ------------------------------------------------------------------------------- what they do by themselves

const F = {
  blows: 0, finished: 0, windowAt: 0, cobbleAt: 0, cobbleX: 0, cobbleZ: 0, laid: false, elbows: 0, stairAsked: false, inside: false,
};
const fresh = { ...F };
/** Chestnuts that are about to burst. */
const NUTS = 48, nutX = new Float32Array(NUTS), nutZ = new Float32Array(NUTS), nutAt = new Float64Array(NUTS);
let nuts = 0;
/** By body: when a light last touched it, and in which step of hers it was knocked over. */
const litAt = new Float64Array(MAX_ENTITIES), knocked = new Int32Array(MAX_ENTITIES);
const power = (g: Game) => Fighter.power[g.player]!;
const say = (g: Game, k: number, a: number, x: number, z: number, v = 0, y = 0) => g.events.emit(Ev.Kind, a, -1, k, x, y, z, v);

/** One blow of a kindness on one body. Nothing that counts blows counts it. */
function sting(g: Game, t: number, amount: number, dx: number, dz: number, push: number) { return damage(g, t, g.player, amount * power(g), HitFlag.Kind, dx, dz, push); }

function listen(g: Game) {
  const r = news!, ev = g.events, p = g.player;
  while (r.next()) {
    const i = r.i, type = ev.type[i]!, a = ev.a[i]!, b = ev.b[i]!;
    if (type === Ev.Hit) hit(g, a, b, ev.c[i]!, ev.v[i]!);
    else if (type === Ev.Death) { if (a !== p && Fighter.side[a] === Side.Dead && hers(g, b)) finished(g, ev.x[i]!, ev.z[i]!); }
    else if (type === Ev.Cast) { if (a === p && ev.c[i] === kit.bar[Bar.Step]) { F.elbows++; if (has(g, Kind.chair)) coat(g, ev.x[i]!, ev.z[i]!); } }
    else if (type === Ev.BrazierLit) {
      const lamp = ev.c[i]!;
      if (lamp < 3 && !(g.run.offered & (1 << lamp))) {
        // Set out before the page was opened again: only what was still to be taken.
        const owed = g.run.owed[lamp + 1]!;
        if (owed > 0) { offer(g, ev.x[i]!, ev.z[i]!, lamp, howMany(g), owed); continue; }
        const cups = has(g, Kind.twoCups);
        if (cups > 0) spend(g, Kind.twoCups);
        offer(g, ev.x[i]!, ev.z[i]!, lamp, howMany(g), 1 + K.twoCups.more * cups + (g.run.notice?.pay === TWO_AT_LAMPS ? 1 : 0));
      }
    } else if (type === Ev.PlayerRespawn) disarm(g);
  }
}

function hit(g: Game, a: number, b: number, flags: number, dealt: number) {
  const p = g.player;
  if (a < 0 || flags & HitFlag.Kind || g.ps.dead) return;
  if (a === p) {
    // Nettles: whoever it was, however far away.
    if (has(g, Kind.nettles) && b >= 0 && !(flags & HitFlag.Burn) && awake(g, b)) {
      const dx = Transform.x[b]! - Transform.x[p]!, dz = Transform.z[b]! - Transform.z[p]!, d = Math.sqrt(dx * dx + dz * dz) || 1;
      say(g, Kind.nettles, b, Transform.x[b]!, Transform.z[b]!, 0, 1);
      sting(g, b, K.nettles.damage, dx / d, dz / d, 2);
    }
    return;
  }
  if (Fighter.side[a] === Side.Mourner) {
    // A Family Stone: whoever hits it is hit back. One blow on it is answered once.
    if (has(g, Kind.familyStone) && Model.id[a] === ModelId.Headstone && b >= 0 && awake(g, b)) {
      const M = K.familyStone, dx = Transform.x[b]! - Transform.x[a]!, dz = Transform.z[b]! - Transform.z[a]!, d = Math.sqrt(dx * dx + dz * dz) || 1;
      say(g, Kind.familyStone, b, Transform.x[a]!, Transform.z[a]!, d);
      if (sting(g, b, M.damage, dx / d, dz / d, 4) > 0 && !isBoss(Model.id[b]!)) stun(g, b, M.stun);
    }
    return;
  }
  if (Fighter.side[a] !== Side.Dead || flags & HitFlag.Burn || !hers(g, b)) return;
  if (has(g, Kind.milk) && !g.world.has(a, Corpse)) {
    if (Status.slowUntil[a]! <= g.time) say(g, Kind.milk, a, Transform.x[a]!, Transform.z[a]!);
    slow(g, a, isBoss(Model.id[a]!) ? (1 + K.milk.slow) / 2 : K.milk.slow, K.milk.seconds);
  }
  if (has(g, Kind.thread) && ++F.blows >= K.thread.every) { F.blows = 0; jump(g, a, dealt); }
}

/** One Thing Leads to Another: on to the nearest others. */
function jump(g: Game, from: number, dealt: number) {
  const T = K.thread, x = Transform.x[from]!, z = Transform.z[from]!, n = collectCircle(g, Side.Mourner, x, z, T.reach);
  let left = T.others * has(g, Kind.thread), any = false;
  while (left-- > 0) {
    let best = -1, d2 = Infinity;
    for (let i = 0; i < n; i++) { const t = hits[i]!; if (t < 0 || t === from) continue; const d = (Transform.x[t]! - x) ** 2 + (Transform.z[t]! - z) ** 2; if (d < d2) { d2 = d; best = i; } }
    if (best < 0) break;
    const t = hits[best]!, dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(d2) || 1, i = say(g, Kind.thread, t, x, z, d, 1.1);
    hits[best] = -1; any = true;
    g.events.dx[i] = dx; g.events.dz[i] = dz;
    damage(g, t, g.player, dealt * T.share, HitFlag.Kind, dx / d, dz / d, 1.5);
  }
  if (!any) F.blows = T.every - 1; // nobody to jump to: the next blow tries again
}

function finished(g: Game, x: number, z: number) {
  if (has(g, Kind.chestnuts) && nuts < NUTS) { nutX[nuts] = x; nutZ[nuts] = z; nutAt[nuts++] = g.time + 0.12; }
  if (has(g, Kind.soup) && ++F.finished >= K.soup.every) {
    F.finished = 0;
    const e = g.player, got = Math.min(Health.max[e]! - Health.hp[e]!, K.soup.health * has(g, Kind.soup));
    if (got <= 0 || g.ps.dead) return;
    Health.hp[e] = Health.hp[e]! + got;
    say(g, Kind.soup, e, Transform.x[e]!, Transform.z[e]!, got);
    g.events.emit(Ev.Heal, e, -1, 0, Transform.x[e], 1.1, Transform.z[e], got);
  }
}
/** One finished one sets off the next: each bursts a beat after it has fallen. */
function chestnuts(g: Game) {
  const C = K.chestnuts;
  for (let k = nuts - 1; k >= 0; k--) {
    if (g.time < nutAt[k]!) continue;
    const x = nutX[k]!, z = nutZ[k]!;
    nuts--; nutX[k] = nutX[nuts]!; nutZ[k] = nutZ[nuts]!; nutAt[k] = nutAt[nuts]!;
    const n = collectCircle(g, Side.Mourner, x, z, C.radius);
    say(g, Kind.chestnuts, -1, x, z, C.radius);
    for (let i = 0; i < n; i++) { const t = hits[i]!, dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1; sting(g, t, C.damage * has(g, Kind.chestnuts), dx / d, dz / d, 3); }
  }
}

/** Your Coat on a Chair: where she stood, somebody seems to stand. Whoever is up and about goes for it. */
function coat(g: Game, x: number, z: number) {
  let at = 0;
  for (let i = 0; i < CHAIRS; i++) { if (g.world.deref(chairs.ref[i]!) < 0) { at = i; break; } if (chairs.until[i]! < chairs.until[at]!) at = i; }
  const old = g.world.deref(chairs.ref[at]!);
  if (old >= 0) g.world.kill(old);
  const p = g.player, e = spawnFighter(g, kit.model, Side.Mourner, x, z, Transform.rot[p]!, 1e7, 0.4, 1e6);
  if (e < 0) return;
  Fighter.poise[e] = Fighter.poiseLeft[e] = 1e9; Fighter.level[e] = g.ps.level;
  Transform.y[e] = Transform.py[e] = Transform.y[p]!;
  Model.dissolve[e] = 0.3;
  play(e, Anim.clip[p]! < 3 ? Anim.clip[p]! : 0, 0, 0, true, true); // it stands as she stood
  Anim.time[e] = Anim.time[p]!;
  chairs.ref[at] = g.world.ref(e); chairs.until[at] = g.time + K.chair.seconds;
  draws(g, e, chairs.until[at]!);
  const i = say(g, Kind.chair, e, x, z, K.chair.reach);
  g.events.w[i] = K.chair.seconds;
}
/** Everybody awake within reach means this one now, unless a blow of theirs has begun already. */
function draws(g: Game, chair: number, until: number) {
  const n = fighters.near(Transform.x[chair]!, Transform.z[chair]!, K.chair.reach), ref = g.world.ref(chair);
  for (let i = 0; i < n; i++) {
    const e = fighters.found[i]!;
    if (!awake(g, e) || !g.world.has(e, Brain) || isBoss(Model.id[e]!)) continue;
    const st = Brain.state[e]!;
    if (st === S.Attack || st === S.Rush || st === S.Baulk || st === S.Stuck) continue;
    Mind.ally[e] = ref; Mind.allyUntil[e] = until;
  }
}
function coats(g: Game) {
  for (let i = 0; i < CHAIRS; i++) {
    const e = g.world.deref(chairs.ref[i]!);
    if (e < 0) { chairs.ref[i] = 0; continue; }
    const left = chairs.until[i]! - g.time;
    Motion.kx[e] = Motion.kz[e] = 0; Health.hp[e] = Health.max[e]!;
    Model.dissolve[e] = left < 0.4 ? 1 - left / 0.4 * 0.7 : 0.3;
    if (left <= 0 || g.ps.dead) { g.world.kill(e); chairs.ref[i] = 0; } else if (g.tick % 8 === 0) draws(g, e, chairs.until[i]!);
  }
}

/** Mind Your Backs: whoever is in the way of a step is on the floor after it. */
function elbows(g: Game) {
  const E = K.elbows, x = Transform.x[g.player]!, z = Transform.z[g.player]!, n = collectCircle(g, Side.Mourner, x, z, E.reach);
  for (let i = 0; i < n; i++) {
    const t = hits[i]!;
    if (knocked[t] === F.elbows || isBoss(Model.id[t]!)) continue;
    knocked[t] = F.elbows;
    const dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1, k = E.push / Math.max(0.6, Motion.mass[t]!);
    Motion.kx[t] = Motion.kx[t]! + dx / d * k; Motion.kz[t] = Motion.kz[t]! + dz / d * k;
    stun(g, t, E.stun);
    say(g, Kind.elbows, t, Transform.x[t]!, Transform.z[t]!);
  }
}

/** Three flames for each time it was given, going round her. Each burns whoever it passes. */
function smallLights(g: Game) {
  const L = K.smallLights, n = Math.min(lights.x.length, L.lights * has(g, Kind.smallLights)), px = Transform.x[g.player]!, pz = Transform.z[g.player]!;
  lights.count = n;
  if (n === 0) return;
  // So many pass in a second; together they come to the damage a second that is promised, however many there are of them.
  const each = L.dps * TAU / (L.turn * L.lights);
  for (let i = 0; i < n; i++) {
    const a = g.time * L.turn + i * TAU / n;
    lights.x[i] = px + Math.sin(a) * L.radius; lights.z[i] = pz + Math.cos(a) * L.radius;
  }
  const near = collectCircle(g, Side.Mourner, px, pz, L.radius + 0.5), rest = 0.9 * TAU / (L.turn * n);
  for (let k = 0; k < near; k++) {
    const t = hits[k]!;
    if (g.time - litAt[t]! < rest || !awake(g, t)) continue;
    for (let i = 0; i < n; i++) {
      const dx = Transform.x[t]! - lights.x[i]!, dz = Transform.z[t]! - lights.z[i]!, r = 0.5 + Motion.radius[t]!;
      if (dx * dx + dz * dz > r * r) continue;
      litAt[t] = g.time;
      say(g, Kind.smallLights, t, lights.x[i]!, lights.z[i]!, 0, lights.height);
      sting(g, t, each * fireMul(g), 0, 0, 0);
      break;
    }
  }
}

/** Somebody at the Window: a light falls on the nearest who is up. */
function theWindow(g: Game) {
  const W = K.window, x = Transform.x[g.player]!, z = Transform.z[g.player]!;
  if (g.time < F.windowAt) return;
  const n = collectCircle(g, Side.Mourner, x, z, W.reach);
  let best = -1, least = Infinity;
  for (let i = 0; i < n; i++) { const t = hits[i]!, d = (Transform.x[t]! - x) ** 2 + (Transform.z[t]! - z) ** 2; if (d < least && awake(g, t)) { least = d; best = t; } }
  if (best < 0) { F.windowAt = g.time + 0.2; return; }
  F.windowAt = g.time + W.every / has(g, Kind.window);
  say(g, Kind.window, best, Transform.x[best]!, Transform.z[best]!, 1);
  strike(g, g.player, best, W.damage * power(g), HitFlag.Kind, 0, 0, 0);
}

/** Hot Cobbles: a line of fire for each stretch she has walked. */
function cobbles(g: Game) {
  const C = K.cobbles, x = Transform.x[g.player]!, z = Transform.z[g.player]!;
  if (!F.laid) { F.laid = true; F.cobbleX = x; F.cobbleZ = z; F.cobbleAt = g.time + C.every; return; }
  if (g.time < F.cobbleAt) return;
  F.cobbleAt = g.time + C.every;
  const dx = x - F.cobbleX, dz = z - F.cobbleZ, d = Math.sqrt(dx * dx + dz * dz);
  // Too far for a walk: she was put here, or it was a step.
  if (d > 0.3 && d < 6 && !g.home.inside) addZone(g, SkillId.Wickstep, Side.Mourner, g.player, F.cobbleX, F.cobbleZ, C.radius, C.life, C.dps * has(g, Kind.cobbles) * power(g) * fireMul(g), dx / d, dz / d, d);
  if (d > 0.3) { F.cobbleX = x; F.cobbleZ = z; }
}

function reset() {
  Object.assign(F, fresh); // alloc-ok: once a night
  nuts = 0; litAt.fill(-9); knocked.fill(-1); lights.count = 0; chairs.ref.fill(0); chairs.until.fill(0); guard.until = 0;
  takesOf.fill(0); armed.fill(0); wanted = toKind = -1; held = false;
  resetDogs();
}

export const kindnessSystem: System = {
  name: 'kindness',
  init(g) {
    news = g.events.reader();
    reset();
    g.commands.takeKindness = (i) => { wanted = i; };
  },
  step(g, dt) {
    const e = g.player, { ps, home, level, run } = g;
    if (e < 0) return;
    // From the second night on, somebody has been at the first stair before her. Not again when the page is opened anew and she has had hers.
    if (!F.stairAsked) { F.stairAsked = true; const s = g.dungeon.start; if (home.night > 1 && !(run.offered & 8) && g.dungeon.home) offer(g, s.x, s.z, -1, K.dishes.many, run.owed[0] || 1 + (run.notice?.pay === TWO_AT_LAMPS ? 1 : 0)); }
    listen(g);
    const inside = home.inside || home.passing > 0, calm = level.state === 'naming' || level.state === 'ended';
    if (inside !== F.inside) { F.inside = inside; F.laid = false; if (inside) { dogsAway(g); nuts = 0; } else disarm(g); }
    if (inside) { lights.count = 0; wanted = toKind = -1; held = false; return; }
    if (!ps.dead && level.state === 'playing') dishes(g, dt);
    if (run.order.length === 0) return;
    coats(g);
    stepDogs(g, has(g, Kind.dog), calm, dt);
    if (ps.dead || calm) { lights.count = 0; nuts = 0; F.laid = false; return; }
    if (nuts > 0) chestnuts(g);
    smallLights(g);
    if (has(g, Kind.window)) theWindow(g);
    if (has(g, Kind.cobbles)) cobbles(g);
    if (has(g, Kind.elbows) && P.act === kit.bar[Bar.Step]) elbows(g);
  },
};

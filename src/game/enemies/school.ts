/**
 * The dead of the Ferry School (docs/PLACES-4.md), and what they share: whom the bell has hurried, whose hands have touched her, and what a dog has.
 * The Monitor rings and the others go faster, unless he is stopped first. The Slates move only while nobody looks, and three hands put her
 * out. The Ferryman's Dog hurts nobody and runs off with a penny or a dish: found money, on nobody's list, so nothing of hers is ever gone.
 */
import type { Query } from '../../core/ecs.ts';
import { Ev, type EventReader } from '../../core/events.ts';
import { play } from '../anim.ts';
import { Anim, Brain, Corpse, Fighter, Health, Model, Transform } from '../components.ts';
import { slow } from '../damage.ts';
import { ENEMIES } from '../data/enemies.ts';
import { FERRYDOG, INKWELL, MONITOR, SLATE } from '../data/schooldead.ts';
import type { Game } from '../game.ts';
import { Clip, ModelId, Side, SkillId, TelegraphShape } from '../ids.ts';
import { pay } from '../systems/trade.ts';
import { attackPhase, beginAttack, interrupt, rested } from './attack.ts';
import { comeCloser, keepOff } from './chandler.ts';
import { watched } from './crowman.ts';
import { carries, pulls, skip } from './habits.ts';
import { ctx, enter, her, inView, Mind, S, takeToken } from './mind.ts';
import { dash, facePlayer, faceTravel, gait, halt, heading, steer, towards, wayOut, wish } from './move.ts';
import { setPuddle, strike, unbind, type FireProjectile } from './strikes.ts';
import { touchedHer } from './weir.ts';

const monitorSpec = ENEMIES[ModelId.Monitor]!, slateSpec = ENEMIES[ModelId.Slate]!, dogSpec = ENEMIES[ModelId.FerryDog]!;

/** Whom the bell has hurried: who (handle, 0: nobody), how quick that one was before, and until when. */
const HURRIED = 48;
export const hurried = { who: new Int32Array(HURRIED), was: new Float32Array(HURRIED), until: new Float64Array(HURRIED) };
/** When the next bell may be rung, whoever has one. */
export const bell = { next: 0 };
/** The last hands on her: whose, and when. */
const hands = { who: new Int32Array(SLATE.hands), at: new Float64Array(SLATE.hands) };
/** When she last caught one of them on its way, how many at once, and when either was last heard of. */
const eyes = { at: -10, n: 0, said: -10, went: -10 };
/** When the next blot may be thrown, whoever has an inkwell. */
const ink = { next: 0 };
/** The Slates who are about, nearest first. */
const near = new Int32Array(SLATE.awake + SLATE.bolder * 3), nearness = new Float32Array(near.length);
/** What the finished left that a dog would like: where, since when, and until when. */
const HEAPS = 6, heapX = new Float32Array(HEAPS), heapZ = new Float32Array(HEAPS), heapAt = new Float64Array(HEAPS), heapTill = new Float64Array(HEAPS);
/** What the dogs are after, or have. doing: 1 on the way there, 2 off with it, 3 sitting by it. what: 0 a penny, 1 a dish. */
export const mouths = { who: new Int32Array(FERRYDOG.mouths), doing: new Uint8Array(FERRYDOG.mouths), what: new Uint8Array(FERRYDOG.mouths), since: new Float64Array(FERRYDOG.mouths), x: new Float32Array(FERRYDOG.mouths), z: new Float32Array(FERRYDOG.mouths) };
/** Which way one goes who runs round her with a rope. */
const way = new Float32Array(2);
const STATE = [S.Hunt, S.Fetch, S.MakeOff, S.Sit] as const;
let news: EventReader | null = null, dead: Query | null = null, given = 0, dogs = 0;

export function resetSchool(g: Game) {
  news = g.events.reader(); dead = g.world.query(Brain);
  hurried.who.fill(0); mouths.who.fill(0); mouths.doing.fill(0); hands.who.fill(0); hands.at.fill(0); heapTill.fill(0); bell.next = given = dogs = 0;
  eyes.at = eyes.said = eyes.went = -10; eyes.n = 0; ink.next = 0;
}

/** Once a step, before anybody thinks. */
export function stepSchool(g: Game) {
  const r = news!, ev = g.events;
  while (r.next()) {
    const i = r.i;
    if (dogs === 0 || ev.type[i] !== Ev.Death || ev.a[i] === g.player || given >= FERRYDOG.most || !g.world.has(ev.a[i]!, Fighter) || Fighter.side[ev.a[i]!] !== Side.Dead) continue;
    if (g.rng.chance(FERRYDOG.leaves)) leave(g, ev.x[i]!, ev.z[i]!);
  }
  for (let i = 0; i < HURRIED; i++) {
    if (hurried.who[i] === 0) continue;
    const e = g.world.deref(hurried.who[i]!), there = e >= 0 && g.world.has(e, Brain);
    if (there && g.time < hurried.until[i]!) continue;
    if (there) Mind.quick[e] = hurried.was[i]!;
    hurried.who[i] = 0;
  }
  carry(g);
  if (g.tick % 12 === 0) about(g);
}

/** Who of the Slates is about, from which side each of them comes, and how many dogs there are. */
function about(g: Game) {
  const q = dead!, most = Math.min(near.length, SLATE.awake + SLATE.bolder * g.level.lampsLit);
  let n = 0; dogs = 0;
  for (let i = 0; i < q.count; i++) {
    const e = q.ids[i]!, kind = Brain.kind[e]!;
    if (kind === ModelId.FerryDog) { if (!g.world.has(e, Corpse)) dogs++; continue; }
    if (kind !== ModelId.Slate || Mind.ink[e] !== 0 || Brain.state[e]! < S.Alert || g.world.has(e, Corpse)) continue;
    // Those she is not looking at come first: they are the ones who can. Whoever was about stays about unless another has come well nearer; nobody is stopped with a hand out.
    const d = Brain.state[e] === S.Attack ? -10 : Mind.dist[e]! - (Mind.count[e]! > 0 ? 2 : 0) + (watched(e) ? SLATE.others : 0);
    let j = n;
    if (n < most) n++;
    else if (nearness[n - 1]! > d) { j = n - 1; Mind.count[near[j]!] = 0; }
    else { Mind.count[e] = 0; continue; }
    while (j > 0 && nearness[j - 1]! > d) { nearness[j] = nearness[j - 1]!; near[j] = near[j - 1]!; j--; }
    nearness[j] = d; near[j] = e;
  }
  // A side of its own: whoever has none takes the one fewest have.
  for (let i = 0; i < n; i++) if (Mind.count[near[i]!] === 0) {
    let one = 0, two = 0, three = 0;
    for (let k = 0; k < n; k++) { const c = Mind.count[near[k]!]!; if (c === 1) one++; else if (c === 2) two++; else if (c === 3) three++; }
    Mind.count[near[i]!] = one <= two && one <= three ? 1 : two <= three ? 2 : 3;
  }
}

/** One step of one of them. False when it is none of theirs. */
export function school(g: Game, e: number, fire: FireProjectile): boolean {
  const k = Brain.kind[e]!;
  if (k === ModelId.Monitor) monitor(g, e);
  else if (k === ModelId.Slate) { if (Mind.ink[e]) inkwell(g, e, fire); else slate(g, e); }
  else if (k === ModelId.FerryDog) ferryDog(g, e);
  else return false;
  return true;
}

// ------------------------------------------------------------------------------------ the Monitor

/** Monitor. cd0: next bell, cd1: next blow with it, cd2: when he may back off again, heading and turnAt: which way he goes then. */
function monitor(g: Game, e: number) {
  const st = Brain.state[e]!, d = Mind.dist[e]!;
  if (st === S.Attack) return bellUp(g, e);
  if (st === S.Flee) return backOff(g, e);
  if ((!Mind.direct[e] && !Mind.sees[e]) || d > MONITOR.max || !inView(e)) return comeCloser(g, e, monitorSpec);
  if (!ctx.playerDead) {
    if (d < monitorSpec.attack.reach - 0.25 && ctx.time > Brain.cd1[e]! && takeToken(e)) {
      const a = monitorSpec.attack;
      facePlayer(e, 4);
      beginAttack(e, Clip.attack, a, SkillId.MonitorSwing);
      strike(g, e, SkillId.MonitorSwing, TelegraphShape.Cone, Transform.x[e]!, Transform.z[e]!, Brain.aimX[e]!, Brain.aimZ[e]!, a.reach, a.spread, a.windup, a.damage, a.push, true);
      Brain.cd1[e] = rested(g, e, a) + a.windup + a.recover;
      return;
    }
    if (d < MONITOR.backAt && ctx.time > Brain.cd2[e]!) {
      enter(e, S.Flee, MONITOR.backFor);
      Mind.turnAt[e] = 0; Mind.heading[e] = Math.atan2(Transform.x[e]! - ctx.px, Transform.z[e]! - ctx.pz);
      return;
    }
    if (ctx.time > Brain.cd0[e]! && (g.tick + e) % 6 === 0 && ((ctx.time > bell.next && listeners(g, e) >= MONITOR.worth) || satDown(g, e))) {
      const a = monitorSpec.attack2, x = Transform.x[e]!, z = Transform.z[e]!;
      beginAttack(e, Clip.attack2, a, SkillId.MonitorBell);
      Brain.cd0[e] = rested(g, e, a) + a.windup;
      bell.next = ctx.time + a.windup + MONITOR.peace;
      const k = g.events.emit(Ev.HandBell, e, -1, 0, x, 1.8, z, MONITOR.hears);
      g.events.w[k] = a.windup;
      return;
    }
  }
  keepOff(g, e, monitorSpec, MONITOR.near, MONITOR.far);
}

/** Whether this one hears it: it is up, it is after her, and it would go the faster for it. The dog has never known what a bell means, being fast enough. */
function hears(g: Game, by: number, e: number): boolean {
  if (e === by || Brain.state[e]! < S.Alert || Brain.kind[e] === ModelId.Monitor || g.world.has(e, Corpse) || ENEMIES[Brain.kind[e]!]!.run * Mind.quick[e]! >= MONITOR.top) return false;
  return within(by, e);
}
/** Whether there is somebody on the floor whom his bell would get up. For that he does not wait until it is time again. */
function satDown(g: Game, by: number): boolean {
  const q = dead!;
  for (let i = 0; i < q.count; i++) if (Brain.state[q.ids[i]!] === S.Seated && within(by, q.ids[i]!)) return !ctx.playerDead;
  return false;
}
function within(by: number, e: number): boolean {
  const dx = Transform.x[e]! - Transform.x[by]!, dz = Transform.z[e]! - Transform.z[by]!;
  return dx * dx + dz * dz < MONITOR.hears * MONITOR.hears;
}
function listeners(g: Game, by: number): number {
  const q = dead!;
  let n = 0;
  for (let i = 0; i < q.count; i++) if (hears(g, by, q.ids[i]!)) n++;
  return n;
}
function ring(g: Game, by: number) {
  const q = dead!;
  let n = 0;
  for (let i = 0; i < q.count; i++) { const e = q.ids[i]!; if (Brain.state[e] === S.Seated && within(by, e)) Mind.sitTill[e] = 1e-3; if (hears(g, by, e) && hurry(g, e)) n++; }
  g.events.emit(Ev.HandBell, by, n, 1, Transform.x[by], 1.8, Transform.z[by], MONITOR.hears);
}
/** Whoever is in a hurry already only stays in it. */
function hurry(g: Game, e: number): boolean {
  const me = g.world.ref(e);
  let free = -1;
  if (Brain.kind[e] === ModelId.Slate) Mind.turnAt[e] = g.time + MONITOR.lasts;
  for (let i = 0; i < HURRIED; i++) {
    if (hurried.who[i] === me) { hurried.until[i] = g.time + MONITOR.lasts; return true; }
    if (free < 0 && hurried.who[i] === 0) free = i;
  }
  if (free < 0) return false;
  const was = Mind.quick[e]!;
  hurried.who[free] = me; hurried.was[free] = was; hurried.until[free] = g.time + MONITOR.lasts;
  Mind.quick[e] = Math.min(was * MONITOR.times, MONITOR.top / ENEMIES[Brain.kind[e]!]!.run);
  return true;
}

function bellUp(g: Game, e: number) {
  const phase = attackPhase(e);
  halt(e, 12);
  if (Mind.skill[e] === SkillId.MonitorBell) {
    if (phase === 0) {
      // Somebody behind him: he has to see who that was, and the arm comes down.
      if (Health.hurtAt[e]! > Mind.hitAt[e]! - monitorSpec.attack2.windup && (her.x - Transform.x[e]!) * Math.sin(Transform.rot[e]!) + (her.z - Transform.z[e]!) * Math.cos(Transform.rot[e]!) < MONITOR.behind * Mind.dist[e]!) {
        interrupt(g, e); enter(e, S.Stagger, monitorSpec.stagger); play(e, Clip.hit, 0.3 / monitorSpec.stagger, 0.05, false, true);
        return;
      }
      facePlayer(e, 0.4);
    } else if (phase === 1) ring(g, e);
  }
  if (phase === 3) enter(e, S.Hunt);
}
/** Walks backwards out of it: one does not turn one's back on a class. */
function backOff(g: Game, e: number) {
  Brain.timer[e] = Brain.timer[e]! - ctx.dt;
  if (ctx.time > Mind.turnAt[e]!) {
    Mind.turnAt[e] = ctx.time + 0.3;
    if (wayOut(g, e, 2.2, 0)) Mind.heading[e] = Math.atan2(heading.x, heading.z); else Brain.timer[e] = 0;
  }
  if (Brain.timer[e]! <= 0 || Mind.dist[e]! > MONITOR.near) { enter(e, S.Hunt); Brain.cd2[e] = ctx.time + MONITOR.backRest; return; }
  wish[0] = Math.sin(Mind.heading[e]!); wish[1] = Math.cos(Mind.heading[e]!); wish[2] = monitorSpec.walk * 1.8; wish[3] = 12; wish[4] = 0.3; steer(g, e);
  facePlayer(e, 1.2); gait(e);
}

// ------------------------------------------------------------------------------------- the Slates

/** Slate. turnAt: until when it comes on though she looks, because of a bell, cd0: next hand, t0: this hand has been counted, count: which side is its own (1 to 3, 0: it is not one of those who are about), t1: since when nobody has been looking (0: somebody is), heading: which way it goes back. */
function slate(g: Game, e: number) {
  const st = Brain.state[e]!, rung = ctx.time < Mind.turnAt[e]!, seen = watched(e);
  if (st === S.Attack) {
    if (pulls(g, e)) return;
    halt(e, 20);
    const phase = attackPhase(e);
    // The blow and its hand may fall on either side of one step.
    if (phase > 0 && Mind.t0[e] === 0 && touchedHer(e)) { Mind.t0[e] = 1; touched(g, e); return; }
    if (phase === 3) { enter(e, S.Hunt); Mind.t1[e] = 0; return; }
    // She has turned round in time: the hand is back at its side, and was never anywhere else.
    if (phase === 0 && Mind.hitAt[e]! - ctx.time > SLATE.drawn && seen && !rung) { interrupt(g, e); enter(e, S.Hunt); Brain.cd0[e] = ctx.time + 0.4; caught(g, e); still(e); }
    return;
  }
  if (st === S.Flee) return goBack(g, e);
  if ((g.tick + e) % 6 === 0) skip(g, e, dead!);
  const end = carries(g, e, way);
  if (Brain.state[e] === S.Attack) return;
  // Looked at, it stands where it is with its slate held up, and always stood there.
  if (Mind.count[e] === 0 || ctx.playerDead || (seen && !rung)) { if (Mind.t1[e]! > 0 && Mind.count[e] !== 0 && !ctx.playerDead) caught(g, e); Mind.t1[e] = 0; still(e); return; }
  if (Mind.t1[e] === 0) Mind.t1[e] = ctx.time;
  if (!rung && ctx.time - Mind.t1[e]! < SLATE.dare0 + (SLATE.dare1 - SLATE.dare0) * Model.seed[e]!) { still(e); return; }
  if (end === 1) { still(e); return; }
  if (end === 2) { wish[0] = way[0]!; wish[1] = way[1]!; wish[2] = slateSpec.run * (seen ? SLATE.rung : 1); wish[3] = 40; wish[4] = 0.1; steer(g, e); faceTravel(e); gait(e); return; }
  const d = Mind.dist[e]!, x = Transform.x[e]!, z = Transform.z[e]!;
  if (d < SLATE.strike && Mind.direct[e] && inView(e) && ctx.time > Brain.cd0[e]! && takeToken(e)) {
    const a = slateSpec.attack;
    Transform.rot[e] = Math.atan2(ctx.px - x, ctx.pz - z);
    beginAttack(e, Clip.attack, a, SkillId.SlateHand);
    strike(g, e, SkillId.SlateHand, TelegraphShape.Cone, x, z, Brain.aimX[e]!, Brain.aimZ[e]!, a.reach, a.spread, a.windup, a.damage, a.push, true);
    Brain.cd0[e] = rested(g, e, a) + a.windup; Mind.t0[e] = 0;
    return;
  }
  if (d < SLATE.stand && Mind.direct[e]) { still(e); return; }
  towards(g, e, 0);
  if (Mind.direct[e] && d > SLATE.sides + 0.3) {
    // First to its own side of her, if there is floor there.
    const side = Mind.count[e]! * 2.0944, sx = ctx.px + Math.sin(side) * SLATE.sides, sz = ctx.pz + Math.cos(side) * SLATE.sides;
    if (g.nav.lineClear(x, z, sx, sz, 0.3)) { const dx = sx - x, dz = sz - z, l = Math.max(0.01, Math.sqrt(dx * dx + dz * dz)); if (l > 0.3) { heading.x = dx / l; heading.z = dz / l; } }
  }
  wish[0] = heading.x; wish[1] = heading.z; wish[2] = slateSpec.run * (seen ? SLATE.rung : 1); wish[3] = 40; wish[4] = 0.3; steer(g, e);
  if (Mind.direct[e]) facePlayer(e); else faceTravel(e);
  gait(e);
  if (d < 9 && ctx.time - eyes.went > 0.5 && ctx.time - Mind.t1[e]! < 0.5) { eyes.went = ctx.time; g.events.emit(Ev.Stare, e, -1, 1, x, 1, z, d); }
}
/** Four ways of having always stood there, the nearer the less like standing about. */
const POSES = [Clip.idle, Clip.speak, Clip.circle, Clip.snuffout] as const;
function still(e: number) {
  dash(e, 0, 0, 0);
  const clip = Anim.clip[e]!;
  if (clip === Clip.hit && !Anim.done[e]) return;
  if (clip === POSES[0] || clip === POSES[1] || clip === POSES[2] || clip === POSES[3]) { Anim.rate[e] = 0; return; }
  const d = Mind.dist[e]!;
  play(e, d > 7 ? POSES[0] : d > 4.5 ? POSES[1] : d > 2.4 ? POSES[2] : POSES[3], 1, 0.08, true, true); Anim.rate[e] = 0;
}
/** It was on its way, and she has turned round. */
function caught(g: Game, e: number) {
  const d = Mind.dist[e]!, t = ctx.time;
  if (d > 11) return;
  if (t - eyes.said > 0.12) { eyes.said = t; g.events.emit(Ev.Stare, e, -1, 0, Transform.x[e], 1, Transform.z[e], d); }
  if (d > SLATE.fright) return;
  if (t - eyes.at > SLATE.all) { eyes.at = t; eyes.n = 0; }
  if (++eyes.n === SLATE.hands) g.events.emit(Ev.Stare, e, -1, 2, Transform.x[e], 1, Transform.z[e], d);
}
/** A hand on her. The third of three different ones, near enough together, and she is out. */
function touched(g: Game, e: number) {
  const me = g.world.ref(e);
  let at = 0, n = 1;
  for (let i = 0; i < SLATE.hands; i++) if (hands.at[i]! < hands.at[at]!) at = i;
  for (let i = 0; i < SLATE.hands; i++) if (hands.who[i] === me) at = i;
  hands.who[at] = me; hands.at[at] = g.time;
  for (let i = 0; i < SLATE.hands; i++) if (i !== at && hands.who[i] !== 0 && g.time - hands.at[i]! < SLATE.within) n++;
  if (n < SLATE.hands) return;
  slow(g, her.e, SLATE.slow, SLATE.slowFor);
  const k = g.events.emit(Ev.Out, her.e, -1, 0, her.x, 0, her.z);
  g.events.w[k] = SLATE.slowFor;
  for (let i = 0; i < SLATE.hands; i++) {
    const o = g.world.deref(hands.who[i]!);
    hands.who[i] = 0; hands.at[i] = 0;
    if (o < 0 || !g.world.has(o, Brain) || g.world.has(o, Corpse)) continue;
    if (Brain.state[o] === S.Attack) interrupt(g, o);
    enter(o, S.Flee, SLATE.backFor + SLATE.count);
    Mind.heading[o] = Math.atan2(Transform.x[o]! - her.x, Transform.z[o]! - her.z);
  }
}
/** Back to where one starts from, and count. This once they may be seen to move. */
function goBack(g: Game, e: number) {
  Brain.timer[e] = Brain.timer[e]! - ctx.dt;
  if (Brain.timer[e]! <= 0) { enter(e, S.Hunt); Mind.t1[e] = 0; return; }
  if (Brain.timer[e]! < SLATE.count || Mind.dist[e]! > SLATE.back + 1) { still(e); return; }
  wish[0] = Math.sin(Mind.heading[e]!); wish[1] = Math.cos(Mind.heading[e]!); wish[2] = slateSpec.run; wish[3] = 30; wish[4] = 0.3; steer(g, e);
  faceTravel(e, 1.5); gait(e);
}

/** One with an inkwell. cd0: next throw, aimX/aimZ: where it is going, t0: its flight time. It looks for its place as the others do, when she looks elsewhere, and throws all the same. */
function inkwell(g: Game, e: number, fire: FireProjectile) {
  const st = Brain.state[e]!, d = Mind.dist[e]!;
  if (st === S.Attack) return throwing(g, e, fire);
  if (st !== S.Hunt) { enter(e, S.Hunt); return; }
  if (d > INKWELL.least && d < INKWELL.max && ctx.time > Brain.cd0[e]! && ctx.time > ink.next && Mind.sees[e] && inView(e) && !ctx.playerDead) {
    const a = slateSpec.attack2, t = INKWELL.flight0 + d * INKWELL.flightPerMetre, lead = g.rng.chance(INKWELL.leads) ? INKWELL.lead * (a.windup + t) : 0;
    Transform.rot[e] = Math.atan2(ctx.px - Transform.x[e]!, ctx.pz - Transform.z[e]!);
    beginAttack(e, Clip.attack, a, SkillId.InkThrow);
    let x = ctx.px + ctx.pvx * lead, z = ctx.pz + ctx.pvz * lead;
    if (!g.nav.free(x, z, 0.3)) { x = ctx.px; z = ctx.pz; }
    Brain.aimX[e] = x; Brain.aimZ[e] = z; Mind.t0[e] = t;
    setPuddle(strike(g, e, SkillId.InkThrow, TelegraphShape.Circle, x, z, 0, 0, a.reach, 0, a.windup + t, a.damage, a.push, true), INKWELL.stays, INKWELL.dps * Fighter.power[e]!, INKWELL.radius);
    Brain.cd0[e] = rested(g, e, a) + a.windup; ink.next = ctx.time + INKWELL.gap;
    return;
  }
  if (ctx.playerDead || watched(e)) { Mind.t1[e] = 0; still(e); return; }
  if (Mind.t1[e] === 0) Mind.t1[e] = ctx.time;
  if (ctx.time - Mind.t1[e]! < SLATE.dare1) { still(e); return; }
  if ((!Mind.direct[e] && !Mind.sees[e]) || d > INKWELL.far || !inView(e)) return comeCloser(g, e, slateSpec);
  if (d < INKWELL.near) return keepOff(g, e, slateSpec, INKWELL.near, INKWELL.far);
  still(e);
}
function throwing(g: Game, e: number, fire: FireProjectile) {
  halt(e, 20);
  const phase = attackPhase(e);
  if (phase === 1) {
    unbind(g, e);
    const t = Mind.t0[e]!, sx = Transform.x[e]! + Math.sin(Transform.rot[e]!) * 0.4, sz = Transform.z[e]! + Math.cos(Transform.rot[e]!) * 0.4, sy = 1.1;
    // Only for the eye, as the Chandler's: the strike does the hurting.
    fire(g, SkillId.InkThrow, Side.Dead, e, sx, sy, sz, (Brain.aimX[e]! - sx) / t, (0.5 * INKWELL.gravity * t * t - sy) / t, (Brain.aimZ[e]! - sz) / t, 0, t, 0, 0);
  } else if (phase === 3) enter(e, S.Hunt);
}

// ---------------------------------------------------------------------------- the Ferryman's Dog

/** The Ferryman's Dog. cd0: when he may fetch again, heading and turnAt: which way he runs with what he has, t1: how often he has found no way out. */
function ferryDog(g: Game, e: number) {
  const st = Brain.state[e]!;
  if (st === S.Fetch) return fetch(g, e);
  if (st === S.MakeOff) return makeOff(g, e);
  if (st === S.Sit) return sitting(g, e);
  if ((g.tick + e) % 6 === 0 && ctx.time > Brain.cd0[e]! && !ctx.playerDead && given < FERRYDOG.most && smells(g, e)) return;
  if (!Mind.direct[e] || Mind.dist[e]! > FERRYDOG.far + 1.5) {
    towards(g, e, 0);
    wish[0] = heading.x; wish[1] = heading.z; wish[2] = dogSpec.run * 0.6; wish[3] = 20; wish[4] = 0.3; steer(g, e);
    faceTravel(e, 1.3); gait(e);
    return;
  }
  // Goes about her, wagging, in case she should throw something.
  keepOff(g, e, dogSpec, FERRYDOG.near, FERRYDOG.far);
}
/** Something lies there that he would like. */
export function leave(g: Game, x: number, z: number) {
  for (let k = 0; k < HEAPS; k++) if (g.time > heapTill[k]!) { heapAt[k] = g.time; heapTill[k] = g.time + FERRYDOG.lies; heapX[k] = x; heapZ[k] = z; return; }
}
function smells(g: Game, e: number): boolean {
  const x = Transform.x[e]!, z = Transform.z[e]!;
  let s = 0;
  while (s < FERRYDOG.mouths && mouths.who[s] !== 0) s++;
  if (s === FERRYDOG.mouths) return false;
  let best = -1, d2 = FERRYDOG.look * FERRYDOG.look;
  for (let k = 0; k < HEAPS; k++) {
    if (g.time > heapTill[k]! || g.time - heapAt[k]! < FERRYDOG.lain) continue;
    const hx = heapX[k]!, hz = heapZ[k]!, d = (hx - x) * (hx - x) + (hz - z) * (hz - z);
    if (d < d2 && (hx - her.x) * (hx - her.x) + (hz - her.z) * (hz - her.z) > FERRYDOG.mine * FERRYDOG.mine && g.nav.lineClear(x, z, hx, hz, 0.35)) { d2 = d; best = k; }
  }
  if (best < 0) return false;
  mouths.who[s] = g.world.ref(e); mouths.doing[s] = 1; mouths.what[s] = g.rng.chance(0.35) ? 1 : 0; mouths.since[s] = g.time; mouths.x[s] = heapX[best]!; mouths.z[s] = heapZ[best]!;
  heapTill[best] = 0;
  enter(e, S.Fetch, FERRYDOG.fetchFor);
  return true;
}
function mouthOf(g: Game, e: number): number {
  const me = g.world.ref(e);
  for (let s = 0; s < FERRYDOG.mouths; s++) if (mouths.who[s] === me) return s;
  return -1;
}
function fetch(g: Game, e: number) {
  const s = mouthOf(g, e);
  Brain.timer[e] = Brain.timer[e]! - ctx.dt;
  if (s < 0) { enter(e, S.Hunt); return; }
  if (Brain.timer[e]! <= 0) { letGo(g, s, false); return; }
  const dx = mouths.x[s]! - Transform.x[e]!, dz = mouths.z[s]! - Transform.z[e]!, d = Math.max(0.01, Math.sqrt(dx * dx + dz * dz));
  if (d < FERRYDOG.reach) {
    mouths.doing[s] = 2; mouths.since[s] = g.time;
    enter(e, S.MakeOff, FERRYDOG.runs);
    Mind.turnAt[e] = 0; Mind.t1[e] = 0; Mind.heading[e] = Math.atan2(Transform.x[e]! - ctx.px, Transform.z[e]! - ctx.pz);
    g.events.emit(Ev.Fetched, e, mouths.what[s], 0, Transform.x[e], 0, Transform.z[e]);
    return;
  }
  wish[0] = dx / d; wish[1] = dz / d; wish[2] = Math.min(dogSpec.run, 1.5 + d * 3); wish[3] = 34; wish[4] = 0.15; steer(g, e);
  faceTravel(e, 1.5); gait(e);
}
/** Off with it, looking back to see whether anybody is coming. */
function makeOff(g: Game, e: number) {
  const s = mouthOf(g, e);
  if (s < 0) { enter(e, S.Hunt); return; }
  Brain.timer[e] = Brain.timer[e]! - ctx.dt;
  if (ctx.time > Mind.turnAt[e]!) {
    Mind.turnAt[e] = ctx.time + 0.3;
    if (wayOut(g, e, 2.6, 0)) { Mind.heading[e] = Math.atan2(heading.x, heading.z); Mind.t1[e] = 0; } else Mind.t1[e] = Mind.t1[e]! + 1;
  }
  if (Brain.timer[e]! <= 0 || Mind.dist[e]! > FERRYDOG.gone || Mind.t1[e]! >= 4 || ctx.playerDead) {
    Mind.t1[e] = 0; mouths.doing[s] = 3; mouths.since[s] = g.time;
    enter(e, S.Sit);
    play(e, Clip.sit, 1, 0.2, false, true);
    g.events.emit(Ev.Fetched, e, mouths.what[s], 2, Transform.x[e], 0, Transform.z[e]);
    return;
  }
  const go = Mind.t1[e] === 0;
  wish[0] = Math.sin(Mind.heading[e]!); wish[1] = Math.cos(Mind.heading[e]!); wish[2] = go ? FERRYDOG.haste : 0; wish[3] = 24; wish[4] = 0.3; steer(g, e);
  if (go) faceTravel(e, 1.4); else facePlayer(e);
  gait(e);
}
/** He was told to wait there. Whoever comes may have it. */
function sitting(g: Game, e: number) {
  halt(e, 20);
  const s = mouthOf(g, e);
  if (s < 0) { enter(e, S.Hunt); return; }
  if (Mind.dist[e]! < 9) facePlayer(e, 0.3);
  if (!ctx.playerDead && (her.x - Transform.x[e]!) ** 2 + (her.z - Transform.z[e]!) ** 2 < FERRYDOG.gives * FERRYDOG.gives) letGo(g, s, true);
}
/** What he has goes where he goes, until a blow, a stagger or his end makes him let go of it. */
function carry(g: Game) {
  for (let s = 0; s < FERRYDOG.mouths; s++) {
    if (mouths.who[s] === 0) continue;
    const e = g.world.deref(mouths.who[s]!), has = mouths.doing[s]! > 1;
    if (e < 0 || !g.world.has(e, Brain) || g.world.has(e, Corpse) || Brain.state[e] !== STATE[mouths.doing[s]!] || Health.hurtAt[e]! > mouths.since[s]!) { letGo(g, s, has); continue; }
    if (has) { mouths.x[s] = Transform.x[e]!; mouths.z[s] = Transform.z[e]!; }
  }
}
/** `hers`: she has it from him now. Else he never got it. */
function letGo(g: Game, s: number, hers: boolean) {
  const e = g.world.deref(mouths.who[s]!), x = mouths.x[s]!, z = mouths.z[s]!;
  mouths.who[s] = 0; mouths.doing[s] = 0;
  if (hers) { given++; pay(g, FERRYDOG.worth, x, z); }
  g.events.emit(Ev.Fetched, e, mouths.what[s], hers ? 1 : 3, x, 0, z);
  if (e < 0 || !g.world.has(e, Brain) || g.world.has(e, Corpse)) return;
  Brain.cd0[e] = g.time + FERRYDOG.rest;
  if (Brain.state[e] === S.Fetch || Brain.state[e] === S.MakeOff || Brain.state[e] === S.Sit) enter(e, S.Hunt);
}

/**
 * Farthing comes home (docs/HOME.md). Once the lamp of the Ferry School has been turned down the ferryman's dog is hers: company, and no weapon.
 * He goes a little behind her, sits when she stands, fetches what lies farther off than she would go back for, points at what she has walked
 * past, barks at one of them in a fight, digs, plays, and is petted. He is no Fighter: nobody can be after him, nothing of hers counts him, and
 * he is in nobody's way. A big blow lays him down for a while, and that is all that can happen to him.
 *
 * Whoever shows him reads `farthing` and Ev.Farthing (DogNews in data/farthing.ts). Numbers live in the register (DOG there). Asked for by a
 * click on him while she stands and all is quiet, or by `g.commands.dog()`.
 */
import type { Query } from '../../core/ecs.ts';
import { road } from '../jobs/road.ts';
import { Ev, type EventReader } from '../../core/events.ts';
import { turn } from '../../core/math.ts';
import { stampOf, strengthOf } from '../almanack.ts';
import { play } from '../anim.ts';
import { Anim, Brain, Corpse, Doorway, Elite, Fighter, Health, Loot, Model, Motion, Transform, Zone } from '../components.ts';
import { BOWL, DOG, DogAsk, DogNews, FARTHING as N, HIS, Learn, LEARNS, Nose } from '../data/farthing.ts';
import { Is, LETTERS } from '../data/happenings.ts';
import { growth } from '../data/home.ts';
import { isBoss, PLAYER } from '../data/skills.ts';
import { sleepers } from '../enemies/index.ts';
import { Mind, S } from '../enemies/mind.ts';
import { inShape } from '../enemies/strikes.ts';
import { isBig } from '../foes.ts';
import { Button, type Game, type System } from '../game.ts';
import { AreaId, Clip, ModelId, Rarity, roleOf, Side, TelegraphShape, UiSound } from '../ids.ts';
import { dragged, P } from '../player/state.ts';
import { count } from '../register.ts';
import { fighters } from '../spatial.ts';
import { waterAt } from '../water.ts';
import { dogAt, romp } from './dog.ts';
import { things } from './happenings.ts';
import { snow } from './snow.ts';
import { putThere } from './loot.ts';
import { pay } from './trade.ts';
import { awake } from './wakeful.ts';

/** What he is at. */
export const Do = { Heel: 0, Sit: 1, Lie: 2, Sleep: 3, Rise: 4, Fetch: 5, Bring: 6, Point: 7, Bark: 8, Down: 9, Pet: 10, Shake: 11, Dig: 12, Play: 13, Roll: 14, Wait: 15 } as const;
const COINS = 8, SHOWN = 32;
/**
 * For whoever shows him. ref: his body, or 0. bowl: his bowl, in the Late House. doing: Do, since when. lean: 0..1 how far she has bent down to him. has: the thing in his
 * mouth, or -1 for a penny, 0 for nothing. calm: nobody about is awake. warms: he is sitting on her feet and it does her good.
 */
export const farthing = { ref: 0, bowl: 0, doing: 0, since: 0, lean: 0, has: 0, calm: true, warms: false, wet: 0, still: 0 };
/** Pennies that have rolled off. on: 1 there, 2 he has it. */
export const rolled = { on: new Uint8Array(COINS), x: new Float32Array(COINS), z: new Float32Array(COINS), at: new Float64Array(COINS) };
const H = farthing;

/** Whether he is hers at all: his body is only loaded then. */
export const isHers = (candles: readonly number[]) => (candles[AreaId.School] ?? 0) > 0;
const num = (g: Game, id: string) => g.home.register.counts[id] ?? 0;
const set = (g: Game, id: string, n: number) => { g.home.register.counts[id] = n; g.home.saveVersion++; };
export const stays = (g: Game) => num(g, DOG.stays) === 1;
/** Whether he knows the `what`th of LEARNS. */
export const knows = (g: Game, what: number) => num(g, DOG.learned) > what;
/** His body, or -1. */
export const bodyOf = (g: Game) => (H.ref === 0 ? -1 : g.world.deref(H.ref));

const fresh = {
  inside: false, placed: false, tired: 0, met: 0,
  /** What is wanted, by command or click; on her way to the bowl. */ ask: 0, toBowl: false, /** The button that meant him is still down: it does not send her anywhere. */ held: false,
  /** She has stood since; it has been quiet since; the fight began at. */ stoodAt: 0, calmAt: 0, fightAt: -1, barkAt: 0, second: 0,
  stuck: 0, straight: true, spared: 0, errand: 0, nose: 0, faceX: 0, faceZ: 0, toX: 0, toZ: 0, coin: -1, thing: 0, side: 1, shaken: 0, played: -30, halls: 0, most: 0, coins: 0, lampAt: 0, pets: 0, again: 0, dug: false, pointing: 0, shownN: 0, tail: 0,
  awayX: 0, awayZ: 0, path: -1, corner: 0, usable: false, askedAt: 0,
};
const F = { ...fresh };
/** What he has shown her already, what he has given up on, and whom he has smelt. */
const shown = new Int32Array(SHOWN), out = new Float32Array(2), spot = new Float32Array(2);
let lying: Query, led: Query, patches: Query, news: EventReader;
/** One of the worker's path slots: 3 is a happening's, from 5 on the dead's. */
const WAY = 4;

const say = (g: Game, what: number, v = 0, b = -1) => { const e = bodyOf(g); g.events.emit(Ev.Farthing, e, b, what, e >= 0 ? Transform.x[e] : 0, 0.5, e >= 0 ? Transform.z[e] : 0, v); };
const begin = (g: Game, what: number) => { H.doing = what; H.since = g.time; };
const seen = (id: number) => { for (let i = 0; i < SHOWN; i++) if (shown[i] === id) return true; return false; };
const mark = (id: number) => { shown[F.shownN++ % SHOWN] = id; };
const roomAt = (g: Game, x: number, z: number) => g.dungeon.roomOf[Math.floor(z) * g.dungeon.w + Math.floor(x)] ?? 0;
/** Nobody awake this near to her. */
function peace(g: Game, r: number) {
  const n = fighters.near(Transform.x[g.player]!, Transform.z[g.player]!, r);
  for (let i = 0; i < n; i++) { const o = fighters.found[i]!; if (Fighter.side[o] === Side.Dead && awake(g, o)) return false; }
  return true;
}
/** Whether she may pet him now. */
export function mayPet(g: Game): boolean {
  const e = bodyOf(g), p = g.player;
  if (e < 0 || p < 0 || !isHers(g.home.candles) || g.ps.dead || !H.calm || g.home.passing > 0 || H.doing === Do.Down || Model.dissolve[e]! > 0.3) return false;
  return (Transform.x[e]! - Transform.x[p]!) ** 2 + (Transform.z[e]! - Transform.z[p]!) ** 2 < N.pet * N.pet;
}

// ------------------------------------------------------------------------------------------- coming and going

function make(g: Game, x: number, z: number, rot: number, clip: number): number {
  const { world } = g, e = world.spawn();
  if (e < 0) return -1;
  world.add(e, Transform); world.add(e, Motion); world.add(e, Model); world.add(e, Anim);
  Transform.x[e] = Transform.px[e] = x; Transform.z[e] = Transform.pz[e] = z; Transform.rot[e] = Transform.prot[e] = rot;
  Motion.radius[e] = N.radius; Motion.mass[e] = N.mass; Motion.ghost[e] = 1;
  Model.id[e] = ModelId.FerryDog; Model.scale[e] = 1; Model.seed[e] = 0.5; Model.glow[e] = -1;
  Anim.rate[e] = 1; Anim.blend[e] = 1;
  play(e, clip, 1, 0, true, true);
  return e;
}
/** Beside her, out of the dark. */
function beside(g: Game, e: number) {
  const p = g.player, x = Transform.x[p]!, z = Transform.z[p]!, rot = Transform.rot[p]!;
  let sx = x, sz = z;
  for (let k = 0; k < 8; k++) {
    const a = rot + N.side + (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 0.75, tx = x + Math.sin(a) * 1.5, tz = z + Math.cos(a) * 1.5;
    if (g.nav.free(tx, tz, N.radius) && g.nav.lineClear(x, z, tx, tz, 0.25)) { sx = tx; sz = tz; break; }
  }
  Transform.x[e] = Transform.px[e] = sx; Transform.z[e] = Transform.pz[e] = sz; Transform.rot[e] = Transform.prot[e] = rot;
  Motion.vx[e] = Motion.vz[e] = 0; F.stuck = 0; F.straight = true;
}
const HEARTH = (g: Game) => g.dungeon.home!.hearth;
function atHome(g: Game, asleep: boolean) {
  const h = HEARTH(g), e = bodyOf(g);
  if (asleep && e >= 0) {
    Transform.x[e] = Transform.px[e] = h.x + HIS.x; Transform.z[e] = Transform.pz[e] = h.z + HIS.z; Transform.rot[e] = Transform.prot[e] = HIS.rot; Model.dissolve[e] = 0;
    begin(g, Do.Sleep); play(e, Clip.snuffout, 1, 0, true, true);
  }
  if (H.bowl === 0) {
    const b = make(g, h.x + HIS.bowlX, h.z + HIS.bowlZ, 0.3, Clip.idle);
    if (b >= 0) { Motion.ghost[b] = 2; Anim.rate[b] = 0; g.world.add(b, Doorway); Doorway.index[b] = BOWL; H.bowl = g.world.ref(b); }
  }
}
/** She has gone in or out, or the night has begun: where he is now. */
function place(g: Game) {
  const inside = g.home.inside, first = !F.placed;
  F.placed = true; F.inside = inside; letGo(g, false); F.toBowl = false; H.lean = 0; F.stoodAt = F.calmAt = g.time; F.stuck = 0;
  let e = bodyOf(g);
  if (!inside && stays(g)) { if (e >= 0) g.world.kill(e); H.ref = 0; return; }
  const was = e;
  if (e < 0) { e = make(g, Transform.x[g.player]!, Transform.z[g.player]!, 0, Clip.idle); H.ref = e < 0 ? 0 : g.world.ref(e); }
  if (e < 0) return;
  if (inside) {
    // He was here all along, or he comes in behind her.
    const asleep = first || was < 0;
    atHome(g, asleep);
    if (!asleep) { beside(g, e); begin(g, Do.Heel); if (H.wet > 0) shakeOff(g, e); }
    if (num(g, DOG.met) === 0) { set(g, DOG.met, 1); say(g, DogNews.Home); }
  } else { beside(g, e); Model.dissolve[e] = first ? 1 : 0; begin(g, Do.Heel); play(e, Clip.idle, 1, 0, true, true); say(g, DogNews.Comes, first ? 1 : 0); }
}

// ------------------------------------------------------------------------------------------------- his legs

function halt(e: number, dt: number) { const k = Math.max(0, 1 - 13 * dt); Motion.vx[e] = Motion.vx[e]! * k; Motion.vz[e] = Motion.vz[e]! * k; }
function face(e: number, dx: number, dz: number, dt: number, fast = 9) { if (dx * dx + dz * dz > 0.01) Transform.rot[e] = turn(Transform.rot[e]!, Math.atan2(dx, dz), fast * dt); }
function gait(e: number) {
  const v = Math.sqrt(Motion.vx[e]! ** 2 + Motion.vz[e]! ** 2);
  if (v < 0.25) { play(e, Clip.idle, 1, 0.22, true); return; }
  const quick = v > N.walk * 1.35, clip = !quick ? Clip.walk : H.has !== 0 ? Clip.stuck : Clip.run;
  play(e, clip, Math.min(1.7, Math.max(0.55, v / (!quick ? N.legsWalk : H.has !== 0 ? N.legsCarry : N.legsRun))), 0.16, true);
}
/** Round whatever burns or sticks on the floor, whoever has put it there: which way that is from where he stands. */
function round(g: Game, e: number) {
  F.awayX = F.awayZ = 0;
  const x = Transform.x[e]!, z = Transform.z[e]!;
  for (let i = 0; i < patches.count; i++) {
    const q = patches.ids[i]!, l = Zone.len[q]!, ox = x - Transform.x[q]!, oz = z - Transform.z[q]!, on = l > 0 ? Math.max(0, Math.min(l, ox * Zone.dx[q]! + oz * Zone.dz[q]!)) : 0, wx = ox - Zone.dx[q]! * on, wz = oz - Zone.dz[q]! * on, d = Math.sqrt(wx * wx + wz * wz), r = Zone.radius[q]! + 0.7;
    if (d < r && d > 0.01) { const k = (r - d) / r * 2.4 / d; F.awayX += wx * k; F.awayZ += wz * k; }
  }
}
function run(g: Game, e: number, dx: number, dz: number, speed: number, dt: number) {
  if ((g.tick & 3) === 0) { if (patches.count > 0) round(g, e); else F.awayX = F.awayZ = 0; }
  if (F.awayX !== 0 || F.awayZ !== 0) { const l = Math.sqrt(dx * dx + dz * dz) || 1; dx = dx / l + F.awayX; dz = dz / l + F.awayZ; }
  const d = Math.sqrt(dx * dx + dz * dz) || 1, ax = dx / d * speed - Motion.vx[e]!, az = dz / d * speed - Motion.vz[e]!, a = Math.sqrt(ax * ax + az * az), step = 34 * dt, k = a > step ? step / a : 1;
  Motion.vx[e] = Motion.vx[e]! + ax * k; Motion.vz[e] = Motion.vz[e]! + az * k;
  F.stuck = Motion.blocked[e] ? F.stuck + dt : Math.max(0, F.stuck - dt * 2);
  face(e, Motion.vx[e]!, Motion.vz[e]!, dt, 11); gait(e);
}
/** To her side, by the field that leads to her when there is something between. */
function toHer(g: Game, e: number, tx: number, tz: number, speed: number, dt: number) {
  const x = Transform.x[e]!, z = Transform.z[e]!;
  let dx = tx - x, dz = tz - z;
  if (g.tick % 8 === 0) F.straight = g.nav.lineClear(x, z, tx, tz, N.radius * 0.8);
  if (!F.straight) { const w = g.nav.flow(x, z, out); if (w >= 0 && (out[0] !== 0 || out[1] !== 0)) { dx = out[0]!; dz = out[1]!; } else F.stuck += dt * 2; } else speed = Math.min(speed, Math.sqrt(dx * dx + dz * dz) / Math.max(dt, 0.08));
  run(g, e, dx, dz, speed, dt);
}
/** Somewhere that is not her: straight, or along a path of the worker's. True once he is there. */
function goTo(g: Game, e: number, tx: number, tz: number, near: number, dt: number): boolean {
  const x = Transform.x[e]!, z = Transform.z[e]!, d2 = (tx - x) ** 2 + (tz - z) ** 2;
  if (d2 < near * near) return true;
  let dx = tx - x, dz = tz - z;
  if (g.tick % 8 === 0) F.straight = g.nav.lineClear(x, z, tx, tz, N.radius * 0.8);
  if (F.straight) F.usable = false;
  else {
    const p = g.nav.path(WAY);
    if (F.path >= 0 && p.version !== F.path) { F.path = -1; F.corner = 0; F.usable = p.count > 0; }
    if (F.path < 0 && !F.usable && g.time > F.askedAt) { F.askedAt = g.time + 0.8; F.path = p.version; g.nav.requestPath(WAY, x, z, tx, tz, N.radius); }
    if (!F.usable) { halt(e, dt); F.stuck += dt * 0.5; gait(e); return false; }
    while (F.corner < p.count - 1 && (p.points[F.corner * 2]! - x) ** 2 + (p.points[F.corner * 2 + 1]! - z) ** 2 < 0.2) F.corner++;
    dx = p.points[F.corner * 2]! - x; dz = p.points[F.corner * 2 + 1]! - z;
    if (F.corner >= p.count - 1 && dx * dx + dz * dz < 0.2) F.usable = false;
  }
  run(g, e, dx, dz, Math.min(H.has !== 0 ? N.run * 0.85 : N.run, 2 + Math.sqrt(d2) * 3), dt);
  return false;
}
const newWay = () => { F.usable = false; F.path = -1; F.askedAt = 0; F.straight = false; F.stuck = 0; };

/** Behind her and a little to one side; in a fight farther back. Sits when she stands, and lies down when she goes on standing. */
function heel(g: Game, e: number, dt: number) {
  const p = g.player, px = Transform.x[p]!, pz = Transform.z[p]!, rot = Transform.rot[p]!, x = Transform.x[e]!, z = Transform.z[e]!, hx = px - x, hz = pz - z, away = Math.sqrt(hx * hx + hz * hz), v = Math.sqrt(Motion.vx[p]! ** 2 + Motion.vz[p]! ** 2);
  if (away > N.lost || F.stuck > N.stuck) { beside(g, e); Model.dissolve[e] = 1; say(g, DogNews.Comes, 1); begin(g, Do.Heel); return; }
  const settled = H.doing === Do.Sit || H.doing === Do.Lie;
  if (settled) {
    // Up again when she goes, or when somebody wakes.
    if (away > 2.9 || v > 1.2 || !H.calm) { if (H.doing === Do.Lie) { begin(g, Do.Rise); play(e, Clip.rise, 1.3, 0.12, false, true); } else begin(g, Do.Heel); return; }
    halt(e, dt);
    if (H.doing === Do.Sit) { if (g.time - H.since < 1) face(e, F.faceX, F.faceZ, dt, 4); if (g.time - F.stoodAt > N.lies) { begin(g, Do.Lie); play(e, Clip.death, 0.9, 0.25, false, true); } }
    return;
  }
  // She has turned round and comes his way: he goes round the side he is on.
  if (g.tick % 10 === 0 && v > 1) { const c = Math.sin(rot) * hz - Math.cos(rot) * hx; if (Math.abs(c) > 0.4) F.side = c < 0 ? 1 : -1; }
  const back = H.calm ? N.behind : N.back, a = rot + F.side * N.side, tx = px + Math.sin(a) * back, tz = pz + Math.cos(a) * back, d = Math.sqrt((tx - x) ** 2 + (tz - z) ** 2);
  if (v < 0.5 && away < 2.6 && (away > 0.75 || d < 0.35)) {
    halt(e, dt); F.stuck = 0; gait(e);
    if (H.calm && g.time - F.stoodAt > N.sits) { begin(g, Do.Sit); F.faceX = hx + Math.sin(rot) * 2.5; F.faceZ = hz + Math.cos(rot) * 2.5; play(e, Clip.sit, 1, 0.2, false, true); }
    else if (!H.calm) face(e, F.faceX, F.faceZ, dt, 6);
    return;
  }
  if (d < 0.35) { halt(e, dt); gait(e); return; }
  toHer(g, e, tx, tz, away > 4.5 ? N.run : Math.min(N.run, v + 0.4 + d * 2), dt);
}

// ------------------------------------------------------------------------------------------- what he fetches

/** Puts down whatever he has, or forgets where he was going. `hers`: at her feet. */
function letGo(g: Game, hers: boolean) {
  const e = bodyOf(g), was = H.has;
  if (was > 0) {
    const l = g.world.deref(was);
    if (l >= 0 && g.world.has(l, Loot) && e >= 0) {
      const r = Transform.rot[e]!, x = Transform.x[e]! + Math.sin(r) * 0.5, z = Transform.z[e]! + Math.cos(r) * 0.5, ok = g.nav.free(x, z, 0.2);
      Transform.x[l] = Transform.px[l] = ok ? x : Transform.x[e]!; Transform.z[l] = Transform.pz[l] = ok ? z : Transform.z[e]!; Transform.y[l] = Transform.y[e]!;
    }
  } else if (was < 0 && F.coin >= 0) {
    if (hers) { rolled.on[F.coin] = 0; if (e >= 0) pay(g, N.worth, Transform.x[e]!, Transform.z[e]!); }
    else if (e >= 0) { rolled.on[F.coin] = 1; rolled.x[F.coin] = Transform.x[e]!; rolled.z[F.coin] = Transform.z[e]!; rolled.at[F.coin] = g.time; }
  }
  if (hers && was !== 0) { count(g, DOG.fetched); g.home.saveVersion++; say(g, DogNews.Brings, was < 0 ? N.worth : 0); }
  H.has = 0; F.coin = -1; F.thing = 0;
}
/** The nearest thing worth going for. */
function errand(g: Game, e: number): boolean {
  const x = Transform.x[e]!, z = Transform.z[e]!, px = Transform.x[g.player]!, pz = Transform.z[g.player]!, room = g.ps.bag.length < g.ps.bagMax, all = knows(g, Learn.kept);
  let least = Infinity, coin = -1, thing = -1;
  const better = (tx: number, tz: number) => { const h = (tx - px) ** 2 + (tz - pz) ** 2, d = (tx - x) ** 2 + (tz - z) ** 2; if (h < N.far * N.far || h > N.reach * N.reach || d >= least) return false; least = d; return true; }; // alloc-ok: every few seconds while it is quiet
  for (let i = 0; i < COINS; i++) if (rolled.on[i] === 1 && g.time - rolled.at[i]! > 0.8 && better(rolled.x[i]!, rolled.z[i]!)) coin = i;
  if (room) for (let i = 0; i < lying.count; i++) {
    const l = lying.ids[i]!, rare = Loot.rarity[l]!;
    // Not what she has put down herself, and not what he has given up on.
    if (Loot.age[l]! < N.lain || (rare > Rarity.Plain && !all) || putThere[Loot.item[l]!] || seen(-g.world.ref(l)) || roomAt(g, Transform.x[l]!, Transform.z[l]!) === 0) continue;
    if (better(Transform.x[l]!, Transform.z[l]!)) { thing = l; coin = -1; }
  }
  if (coin < 0 && thing < 0) return false;
  F.coin = coin; F.thing = thing >= 0 ? g.world.ref(thing) : 0; newWay();
  begin(g, Do.Fetch);
  return true;
}
function fetch(g: Game, e: number, dt: number) {
  const l = F.thing !== 0 ? g.world.deref(F.thing) : -1;
  if ((F.thing !== 0 && (l < 0 || !g.world.has(l, Loot))) || (F.coin >= 0 && rolled.on[F.coin] !== 1)) { F.coin = -1; F.thing = 0; begin(g, Do.Heel); return; }
  const tx = F.coin >= 0 ? rolled.x[F.coin]! : Transform.x[l]!, tz = F.coin >= 0 ? rolled.z[F.coin]! : Transform.z[l]!;
  if (g.time - H.since > N.gives || F.stuck > N.stuck) { if (F.coin >= 0) rolled.on[F.coin] = 0; else mark(-F.thing); F.coin = -1; F.thing = 0; F.stuck = 0; begin(g, Do.Heel); return; }
  if (!goTo(g, e, tx, tz, 0.62, dt)) return;
  halt(e, dt);
  H.has = F.coin >= 0 ? -1 : F.thing; if (F.coin >= 0) rolled.on[F.coin] = 2;
  play(e, Clip.attack, 1.4, 0.08, false, true); say(g, DogNews.Takes, 0, F.coin >= 0 ? -1 : l);
  begin(g, Do.Bring); newWay();
}
function bring(g: Game, e: number, dt: number) {
  const px = Transform.x[g.player]!, pz = Transform.z[g.player]!, x = Transform.x[e]!, z = Transform.z[e]!;
  if (H.has > 0) {
    const l = g.world.deref(H.has);
    // She has it already.
    if (l < 0 || !g.world.has(l, Loot)) { H.has = 0; count(g, DOG.fetched); say(g, DogNews.Brings, 0); begin(g, Do.Heel); return; }
  }
  if (g.time - H.since < 0.45) { halt(e, dt); return; }
  if ((px - x) ** 2 + (pz - z) ** 2 < N.brings * N.brings || g.time - H.since > N.gives * 1.6 || F.stuck > N.stuck) {
    if (H.has > 0) mark(-H.has);
    F.stuck = 0; halt(e, dt); face(e, px - x, pz - z, dt); letGo(g, true); F.errand = g.time + N.between; begin(g, Do.Heel); play(e, Clip.alert, 1, 0.15, false, true); return;
  }
  toHer(g, e, px, pz, N.run * 0.85, dt);
}
/** What he has goes where his mouth is. */
function carry(g: Game, e: number) {
  if (H.has <= 0) return;
  const l = g.world.deref(H.has);
  if (l < 0 || !g.world.has(l, Loot)) return;
  const r = Transform.rot[e]!, down = g.time - H.since < 0.3 && H.doing === Do.Bring;
  Transform.x[l] = Transform.x[e]! + Math.sin(r) * 0.62; Transform.z[l] = Transform.z[e]! + Math.cos(r) * 0.62; Transform.y[l] = Transform.y[e]! + (down ? 0.05 : 0.42);
}

// ------------------------------------------------------------------------------------------------- his nose

/** The nearest thing she has not seen. Leaves its place in `spot` and answers with what it is, or -1. */
function sniff(g: Game): number {
  const px = Transform.x[g.player]!, pz = Transform.z[g.player]!, here = roomAt(g, px, pz), d = g.dungeon;
  let least: number = N.nose * N.nose, what = -1, id = 0;
  const near = (x: number, z: number, from: number) => { const q = (x - px) ** 2 + (z - pz) ** 2; if (q >= least || q < from * from || (roomAt(g, x, z) !== here && !g.nav.sight(px, pz, x, z))) return false; least = q; spot[0] = x; spot[1] = z; return true; }; // alloc-ok: every few seconds while it is quiet
  const q = sleepers();
  // Those under the water and in the corn, who can't be seen at all.
  for (let i = 0; i < q.count; i++) { const e = q.ids[i]!; if (Model.hidden[e] !== 1 || Brain.state[e] !== S.Lie || seen(g.world.ref(e))) continue; if (near(Transform.x[e]!, Transform.z[e]!, 2)) { what = Nose.Sleeper; id = g.world.ref(e); } }
  for (let i = 0; i < lying.count; i++) { const l = lying.ids[i]!; if (Loot.rarity[l]! < Rarity.Kept || Loot.age[l]! < 6 || putThere[Loot.item[l]!] || seen(g.world.ref(l))) continue; if (near(Transform.x[l]!, Transform.z[l]!, 4)) { what = Nose.Thing; id = g.world.ref(l); } }
  for (let i = 0; i < things.count; i++) { if (things.is[i] !== Is.Waits || things.seen[i] || seen(-1000 - i)) continue; if (near(things.x[i]!, things.z[i]!, 5)) { what = Nose.Happening; id = -1000 - i; } }
  for (let i = 0; i < d.chests.length; i++) { if (g.level.chestsOpen[i] || seen(-2000 - i)) continue; if (near(d.chests[i]!.x, d.chests[i]!.z, 3)) { what = Nose.Chest; id = -2000 - i; } }
  if (what >= 0) mark(id);
  return what;
}
/** Somebody well remembered who has not heard her yet. */
function smells(g: Game): number {
  const px = Transform.x[g.player]!, pz = Transform.z[g.player]!;
  for (let i = 0; i < led.count; i++) {
    const e = led.ids[i]!, d = (Transform.x[e]! - px) ** 2 + (Transform.z[e]! - pz) ** 2;
    if (d > N.warns * N.warns || g.world.has(e, Corpse) || awake(g, e) || seen(g.world.ref(e))) continue;
    mark(g.world.ref(e)); spot[0] = Transform.x[e]!; spot[1] = Transform.z[e]!;
    return e;
  }
  return -1;
}
function point(g: Game, what: number) {
  const px = Transform.x[g.player]!, pz = Transform.z[g.player]!, dx = spot[0]! - px, dz = spot[1]! - pz, d = Math.sqrt(dx * dx + dz * dz) || 1, k = Math.min(N.ahead, d * 0.6);
  F.nose = what; F.faceX = spot[0]!; F.faceZ = spot[1]!; F.toX = px + dx / d * k; F.toZ = pz + dz / d * k; F.pointing = 0; newWay();
  if (!g.nav.free(F.toX, F.toZ, N.radius) || !g.nav.lineClear(px, pz, F.toX, F.toZ, N.radius)) { const e = bodyOf(g); F.toX = Transform.x[e]!; F.toZ = Transform.z[e]!; }
  begin(g, Do.Point); F.errand = g.time + N.rest;
}
function pointing(g: Game, e: number, dt: number) {
  if (!H.calm) { begin(g, Do.Heel); return; }
  if (F.pointing === 0) {
    if (!goTo(g, e, F.toX, F.toZ, 0.35, dt) && g.time - H.since < 2.2) return;
    F.pointing = g.time;
  }
  const dx = F.faceX - Transform.x[e]!, dz = F.faceZ - Transform.z[e]!;
  halt(e, dt); face(e, dx, dz, dt, 7);
  if (F.pointing > 0 && g.time - F.pointing > 0.18) { if (Anim.clip[e] !== Clip.reach) say(g, DogNews.Points, F.nose); play(e, Clip.reach, 1, 0.14, true); } else gait(e);
  const far = (Transform.x[g.player]! - Transform.x[e]!) ** 2 + (Transform.z[g.player]! - Transform.z[e]!) ** 2 > 64;
  if (g.time - F.pointing > N.points || far) begin(g, Do.Heel);
}

// ------------------------------------------------------------------------------------------------ in a fight

/** The nearest of them who has a mind to be changed, but not `but`. */
function loudest(g: Game, but: number): number {
  const px = Transform.x[g.player]!, pz = Transform.z[g.player]!, n = fighters.near(px, pz, N.hears);
  let best = -1, least = Infinity;
  for (let i = 0; i < n; i++) {
    const o = fighters.found[i]!;
    if (o === but || Fighter.side[o] !== Side.Dead || !g.world.has(o, Brain) || !awake(g, o) || isBoss(Model.id[o]!)) continue;
    const d = (Transform.x[o]! - px) ** 2 + (Transform.z[o]! - pz) ** 2;
    if (d < least) { least = d; best = o; }
  }
  return best;
}
function heeds(g: Game, o: number, e: number) { Mind.heeds[o] = g.time + N.looks; Mind.heedX[o] = Transform.x[e]!; Mind.heedZ[o] = Transform.z[e]!; }
function bark(g: Game, e: number): boolean {
  const o = loudest(g, -1);
  F.barkAt = g.time + (o < 0 ? 1 : N.every);
  if (o < 0) return false;
  const two = knows(g, Learn.two) ? loudest(g, o) : -1;
  heeds(g, o, e); if (two >= 0) heeds(g, two, e);
  F.faceX = Transform.x[o]! - Transform.x[e]!; F.faceZ = Transform.z[o]! - Transform.z[e]!;
  begin(g, Do.Bark); play(e, Clip.speak, 1, 0.08, false, true); say(g, DogNews.Barks, two >= 0 ? 2 : 1, o);
  return true;
}
/** Somebody big has struck where he stands. */
function knocked(g: Game, e: number) {
  letGo(g, false); begin(g, Do.Down); H.lean = 0; Motion.vx[e] = Motion.vz[e] = 0;
  play(e, Clip.death, 1.3, 0.08, false, true); say(g, DogNews.Down);
}

// -------------------------------------------------------------------------------------------- what he is like

function shakeOff(g: Game, e: number) { H.wet = 0; F.shaken = g.time; begin(g, Do.Shake); play(e, Clip.frenzy, 1, 0.15, false, true); say(g, DogNews.Shakes); }

function pet(g: Game, e: number) {
  const p = g.player, dx = Transform.x[e]! - Transform.x[p]!, dz = Transform.z[e]! - Transform.z[p]!;
  if (H.doing === Do.Pet || H.doing === Do.Roll) {
    // Again: then there is only one thing left to do.
    if (H.doing === Do.Pet && H.lean > 0.8) { begin(g, Do.Roll); play(e, Clip.circle, 1, 0.3, false, true); }
    return;
  }
  letGo(g, true); P.going = false; P.target = P.loot = 0; Motion.vx[p] = Motion.vz[p] = 0;
  const a = Math.atan2(dx, dz); F.faceX = a; F.pets = 0;
  // He sits down before her, his head by her left hand.
  let tx = Transform.x[p]! + Math.sin(a) * 0.6 - Math.cos(a) * 0.16, tz = Transform.z[p]! + Math.cos(a) * 0.6 + Math.sin(a) * 0.16;
  if (!g.nav.free(tx, tz, 0.2)) { tx = Transform.x[e]!; tz = Transform.z[e]!; }
  F.toX = tx; F.toZ = tz; begin(g, Do.Pet);
}
function petting(g: Game, e: number, dt: number) {
  const p = g.player, x = Transform.x[e]!, z = Transform.z[e]!, dx = F.toX - x, dz = F.toZ - z, d = Math.sqrt(dx * dx + dz * dz), t = g.time - H.since, roll = H.doing === Do.Roll;
  // Any step of hers ends it, and she never waits for him.
  if (P.going || P.act !== 0 || Motion.vx[p]! ** 2 + Motion.vz[p]! ** 2 > 0.3 || !H.calm || g.ps.dead || t > (roll ? N.rolled : N.pets + 0.6)) { begin(g, Do.Sit); F.faceX = Math.sin(Transform.rot[e]!); F.faceZ = Math.cos(Transform.rot[e]!); F.stoodAt = g.time - N.sits; play(e, Clip.sit, 1, 0.3, false, true); Anim.time[e] = 9; F.again = g.time + 0.4; return; }
  Transform.rot[p] = turn(Transform.rot[p]!, F.faceX, 10 * dt);
  if (roll) { halt(e, dt); H.lean = Math.min(1, H.lean + dt * 3); return; }
  if (F.pets === 0) {
    if (d > 0.1 && t < 0.9) { run(g, e, dx, dz, Math.min(3, d * 7), dt); return; }
    F.pets = 1; H.since = g.time;
  }
  halt(e, dt); Transform.x[e] = x + dx * Math.min(1, dt * 6); Transform.z[e] = z + dz * Math.min(1, dt * 6);
  Transform.rot[e] = turn(Transform.rot[e]!, F.faceX + Math.PI / 2, 8 * dt);
  play(e, Clip.kneel, 1, 0.3, true);
  H.lean = t > N.pets - 0.1 ? Math.max(0, H.lean - dt * 3) : Math.min(1, H.lean + dt * 3.2);
  if (F.pets === 1 && H.lean >= 1) {
    F.pets = 2; count(g, DOG.petted); g.home.saveVersion++;
    const hall = 1 << (roomAt(g, x, z) & 31), hp = Health.hp[p]!, first = (F.halls & hall) === 0 && !g.home.inside, got = first ? Math.min(N.mends, Health.max[p]! - hp) : 0;
    if (first) F.halls |= hall;
    if (got > 0) { Health.hp[p] = hp + got; g.events.emit(Ev.Heal, p, -1, 0, Transform.x[p], 1.1, Transform.z[p], got); }
    say(g, DogNews.Petted, got);
  }
}

/** Two dogs, and nothing going on. Hers goes along with it by itself (systems/dog.ts). */
function playing(g: Game, e: number, dt: number) {
  const o = dogAt(g, 0), t = g.time - H.since;
  if (o < 0 || !H.calm || t > 6.5) { romp.until = 0; F.played = g.time; begin(g, Do.Heel); return; }
  if (t < 1.6) { halt(e, dt); face(e, Transform.x[o]! - Transform.x[e]!, Transform.z[o]! - Transform.z[e]!, dt); play(e, Clip.attack2, 1, 0.2, true); romp.until = 0; return; }
  if (romp.until === 0) { romp.until = H.since + 6.5; romp.x = Transform.x[g.player]!; romp.z = Transform.z[g.player]!; romp.at = Math.atan2(Transform.x[e]! - romp.x, Transform.z[e]! - romp.z) - (t - 1.6) * romp.speed; }
  const a = romp.at + (g.time - H.since - 1.6) * romp.speed + 0.35, tx = romp.x + Math.sin(a) * romp.r, tz = romp.z + Math.cos(a) * romp.r;
  if (!g.nav.free(tx, tz, N.radius)) { halt(e, dt); gait(e); return; }
  run(g, e, tx - Transform.x[e]!, tz - Transform.z[e]!, 5.4, dt);
}

function digging(g: Game, e: number, dt: number) {
  if (!H.calm) { begin(g, Do.Heel); F.dug = false; return; }
  if (F.pointing === 0) { if (!goTo(g, e, F.toX, F.toZ, 0.4, dt) && g.time - H.since < 3) return; F.pointing = g.time; play(e, Clip.summon, 1, 0.2, true); }
  halt(e, dt);
  if (g.tick % 12 === 0) say(g, DogNews.Dig);
  if (g.time - F.pointing < N.digs) return;
  const { counts } = g.home.register, letter = (counts['letters'] ?? 0) < LETTERS && g.run.leaf === null && g.rng.chance(N.letter), n = letter ? 0 : Math.round(N.jar + N.jarMore * growth(strengthOf(g)));
  set(g, DOG.dug, stampOf(g));
  if (letter) count(g, 'letters'); else pay(g, n, Transform.x[e]!, Transform.z[e]!);
  say(g, DogNews.Digs, n); begin(g, Do.Heel); play(e, Clip.alert, 1, 0.15, false, true);
}
/** Once a night, in a hall whose lamp burns or has burned, something is down there. */
function wantsToDig(g: Game, e: number): boolean {
  if (F.dug || !knows(g, Learn.digs) || g.level.lampsLit === 0 || roleOf(g.level.place) !== 'hall' || num(g, DOG.dug) === stampOf(g) || g.time - F.calmAt < 3) return false;
  const x = Transform.x[e]!, z = Transform.z[e]!, a = g.rng.range(0, Math.PI * 2);
  for (let k = 0; k < 6; k++) {
    const tx = x + Math.sin(a + k) * 2.4, tz = z + Math.cos(a + k) * 2.4;
    if (!g.nav.free(tx, tz, 0.6) || !g.nav.lineClear(x, z, tx, tz, 0.3) || waterAt(g, tx, tz) > 0) continue;
    F.dug = true; F.toX = tx; F.toZ = tz; F.pointing = 0; newWay(); begin(g, Do.Dig); return true;
  }
  return false;
}

/** He has learned something, if they have done enough together. One at a time, and not in a fight. */
function learn(g: Game) {
  const has = num(g, DOG.learned), need = LEARNS[has];
  if (!need || num(g, DOG.nights) < need[0] || num(g, DOG.fetched) < need[1] || num(g, DOG.petted) < need[2]) return;
  set(g, DOG.learned, has + 1); say(g, DogNews.Learned, has + 1);
}

// ------------------------------------------------------------------------------------------------- asked for

const refuse = (g: Game) => { g.events.emit(Ev.Ui, -1, -1, UiSound.Error); };
function answer(g: Game, ask: number) {
  if (ask === DogAsk.Pet) { const e = bodyOf(g); if (mayPet(g) && g.time > F.again) pet(g, e); return; }
  if (ask === DogAsk.Bowl) {
    if (!g.home.inside) return;
    const now = stays(g) ? 0 : 1; set(g, DOG.stays, now); say(g, DogNews.Bowl, now);
    return;
  }
  const which = ask - DogAsk.Scarf + 1;
  if (ask === DogAsk.Bare) { set(g, DOG.scarf, 0); return; }
  if (which < 1 || which > 3 || !knows(g, Learn.scarf)) return;
  const bit = 1 << which, own = num(g, DOG.scarves);
  if (!(own & bit)) { if (!g.home.inside || g.ps.pennies < N.scarf) { refuse(g); return; } g.ps.pennies -= N.scarf; set(g, DOG.scarves, own | bit); g.home.saveAtOnce++; }
  set(g, DOG.scarf, which); say(g, DogNews.Scarf, which);
}
/** A click on him, when she stands and all is quiet, or on his bowl. Nothing of his is ever between her and where she wants to go. */
function clicked(g: Game, e: number, still: boolean) {
  const { input } = g;
  if (!(input.pressed & Button.Move) || input.held & Button.Stand) return;
  F.toBowl = false;
  const over = input.hover ? g.world.deref(input.hover) : -1;
  if (over >= 0 && g.world.has(over, Doorway) && Doorway.index[over] === BOWL) { F.toBowl = true; return; }
  if (over >= 0 || !still || !mayPet(g) || H.doing === Do.Fetch || H.doing === Do.Bring) return;
  const dx = input.aimX - Transform.x[e]!, dz = input.aimZ - Transform.z[e]!, up = Math.max(0, Math.min(0.6, -(dx + dz) * 0.5));
  if ((dx + up) ** 2 + (dz + up) ** 2 < N.meant * N.meant) { F.ask = DogAsk.Pet; P.going = false; F.held = true; }
}

function listen(g: Game, e: number) {
  const ev = g.events;
  while (news.next()) {
    const i = news.i, type = ev.type[i], a = ev.a[i]!;
    if (type === Ev.Death && a !== g.player) {
      if (F.coins < N.most && !g.run.job && g.world.isAlive(a) && g.world.has(a, Fighter) && Fighter.side[a] === Side.Dead && e >= 0 && g.rng.chance(N.rolls)) roll(g, ev.x[i]!, ev.z[i]!);
    } else if (type === Ev.Impact && e >= 0 && a >= 0 && H.doing !== Do.Down && g.time > F.spared && g.world.isAlive(a) && g.world.has(a, Fighter) && Fighter.side[a] === Side.Dead && (isBig(Model.id[a]!) || isBoss(Model.id[a]!))) {
      const s = ev.b[i]!, second = s === TelegraphShape.Cone ? 0.8 : s === TelegraphShape.Ring ? Math.max(0, ev.v[i]! - 1) : 0.8;
      if (inShape(s, ev.x[i]!, ev.z[i]!, ev.dx[i]!, ev.dz[i]!, ev.v[i]!, second, Transform.x[e]!, Transform.z[e]!)) knocked(g, e);
    } else if (type === Ev.BrazierLit && ev.c[i]! < 3 && e >= 0 && num(g, DOG.night) !== stampOf(g)) { set(g, DOG.night, stampOf(g)); count(g, DOG.nights); }
  }
}
function roll(g: Game, x: number, z: number) {
  for (let i = 0; i < COINS; i++) {
    if (rolled.on[i]) continue;
    const a = g.rng.range(0, Math.PI * 2), r = g.rng.range(1.2, 2.6);
    let tx = x + Math.sin(a) * r, tz = z + Math.cos(a) * r;
    if (!g.nav.free(tx, tz, 0.3) || !g.nav.lineClear(x, z, tx, tz, 0.2)) { tx = x; tz = z; }
    rolled.on[i] = 1; rolled.x[i] = tx; rolled.z[i] = tz; rolled.at[i] = g.time; F.coins++;
    const k = g.events.emit(Ev.Farthing, -1, i, DogNews.Rolls, tx, 0, tz); g.events.dx[k] = tx - x; g.events.dz[k] = tz - z;
    return;
  }
}

export const farthingSystem: System = {
  name: 'farthing',
  init(g) {
    lying = g.world.query(Transform, Loot); led = g.world.query(Elite, Fighter); patches = g.world.query(Zone, Transform); news = g.events.reader();
    Object.assign(F, fresh); H.ref = H.bowl = H.doing = H.lean = H.has = H.wet = H.since = H.still = 0; H.calm = true; H.warms = false; rolled.on.fill(0); shown.fill(0); romp.until = 0;
    g.commands.dog = (what) => { F.ask = what; };
  },
  step(g, dt) {
    const p = g.player;
    if (p < 0 || !isHers(g.home.candles) || road.on) return;
    if (!F.placed || g.home.inside !== F.inside) place(g);
    const e = bodyOf(g), ask = F.ask; F.ask = 0;
    listen(g, e);
    if (ask > DogAsk.Pet) answer(g, ask);
    if (e < 0) { if (g.home.inside && !stays(g)) F.placed = false; return; }
    const { home } = g, v = Motion.vx[p]! ** 2 + Motion.vz[p]! ** 2, still = v < 0.05 && !g.ps.dead;
    // A press has her on her way already: whether she stood is what was true before it.
    const stood = H.still > 0.35;
    if (!still) F.stoodAt = g.time;
    H.still = g.time - F.stoodAt; H.warms = false;
    if (Model.dissolve[e]! > 0) Model.dissolve[e] = Math.max(0, Model.dissolve[e]! - dt / N.come);
    if (g.tick % 6 === 0) { const c = home.inside || peace(g, H.calm ? N.peace : N.fight); if (c !== H.calm) { H.calm = c; F.calmAt = g.time; if (!c) { F.fightAt = g.time; F.barkAt = Math.max(F.barkAt, g.time + N.first); } } }
    if (H.lean > 0 && H.doing !== Do.Pet && H.doing !== Do.Roll) H.lean = Math.max(0, H.lean - dt * 5);
    if (home.passing > 0) { halt(e, dt); if (home.inside || H.doing === Do.Heel) gait(e); return; }
    // Pressed anew, or drawn well away from him, the button is an order to go again.
    // Petted or not, once it is over a hand that still holds the button wants to walk on.
    if (F.held) P.led = F.held = (H.doing === Do.Pet || H.doing === Do.Roll) && (g.input.held & Button.Move) !== 0 && !(g.input.pressed & Button.Move) && !dragged(g, PLAYER.dragged);
    clicked(g, e, stood);
    if (F.held) P.led = true;
    if (F.toBowl) { const b = H.bowl === 0 ? -1 : g.world.deref(H.bowl); if (b < 0 || !home.inside) F.toBowl = false; else if ((Transform.x[b]! - Transform.x[p]!) ** 2 + (Transform.z[b]! - Transform.z[p]!) ** 2 < 2.9) { F.toBowl = false; P.going = false; answer(g, DogAsk.Bowl); } }
    if (ask === DogAsk.Pet) answer(g, ask);
    if (F.ask === DogAsk.Pet) { F.ask = 0; answer(g, DogAsk.Pet); }
    const t = g.time - H.since;
    switch (H.doing) {
      case Do.Pet: case Do.Roll: petting(g, e, dt); return;
      case Do.Shake: halt(e, dt); if (t > 1.3) begin(g, Do.Heel); return;
      case Do.Rise: halt(e, dt); if (t > 0.65) begin(g, Do.Heel); return;
      case Do.Down: {
        halt(e, dt);
        const near = (Transform.x[e]! - Transform.x[p]!) ** 2 + (Transform.z[e]! - Transform.z[p]!) ** 2 < N.near * N.near;
        if ((t > N.down && near && !g.ps.dead) || t > N.alone) { F.spared = g.time + N.spared; begin(g, Do.Rise); play(e, Clip.rise, 1, 0.15, false, true); say(g, DogNews.Up); }
        return;
      }
    }
    if (home.inside) { indoors(g, e, dt); return; }
    // Where she lies he lies down too.
    if (g.ps.dead) { if (H.has !== 0) letGo(g, false); vigil(g, e, dt); return; }
    if (H.calm) {
      // Two dogs, and nothing to do. Lying down does not count as something.
      if (g.tick % 20 === 10 && g.level.state === 'playing' && (H.doing === Do.Heel || H.doing === Do.Sit || H.doing === Do.Lie) && H.still > 4 && g.time - F.played > 45 && g.time - F.calmAt > 6 && dogAt(g, 0) >= 0) { begin(g, Do.Play); say(g, DogNews.Plays); return; }
      const water = waterAt(g, Transform.x[e]!, Transform.z[e]!);
      if (water > 0.12) H.wet = 1;
      if (g.tick % 20 === 0 && g.level.state === 'playing' && (H.doing === Do.Heel || H.doing === Do.Sit)) {
        learn(g);
        if (H.wet > 0 && water === 0 && g.time - F.calmAt > 0.6) { shakeOff(g, e); return; }
        const who = knows(g, Learn.warns) ? smells(g) : -1;
        if (who >= 0) { point(g, Nose.Remembered); say(g, DogNews.Warns, 0, who); return; }
        if (g.time > F.errand && g.time - F.calmAt > 1.2) {
          if (errand(g, e)) return;
          if (wantsToDig(g, e)) return;
          const what = sniff(g); if (what >= 0) { point(g, what); return; }
          // Nothing. He has another go in a while.
          F.errand = g.time + 1.2;
        }
        // By the river there is always some of it left in him.
        if (H.still > 5 && g.time - F.shaken > 70 && (g.run.area === AreaId.Weir || g.run.area === AreaId.School || snow.on)) { shakeOff(g, e); return; }
      }
      if (H.doing === Do.Sit || H.doing === Do.Lie) {
        const hp = Health.hp[p]!, most = Health.max[p]! * N.warm;
        if (H.still > N.still && hp < most && knows(g, Learn.warms) && (Transform.x[e]! - Transform.x[p]!) ** 2 + (Transform.z[e]! - Transform.z[p]!) ** 2 < 9) { Health.hp[p] = Math.min(most, hp + Health.max[p]! * N.warms * dt); H.warms = true; }
      }
    } else {
      if (H.doing === Do.Fetch) { F.coin = -1; F.thing = 0; begin(g, Do.Heel); }
      if (H.doing === Do.Heel && g.level.state === 'playing' && g.time > F.barkAt && bark(g, e)) return;
      if (g.tick % 20 === 0 && H.doing === Do.Heel) { const o = loudest(g, -1); if (o >= 0) { F.faceX = Transform.x[o]! - Transform.x[e]!; F.faceZ = Transform.z[o]! - Transform.z[e]!; } }
    }
    switch (H.doing) {
      case Do.Fetch: fetch(g, e, dt); break;
      case Do.Bring: bring(g, e, dt); break;
      case Do.Point: pointing(g, e, dt); break;
      case Do.Dig: digging(g, e, dt); break;
      case Do.Play: playing(g, e, dt); break;
      case Do.Bark: halt(e, dt); face(e, F.faceX, F.faceZ, dt, 14); if (t > 0.9) begin(g, Do.Heel); break;
      case Do.Sleep: case Do.Wait: begin(g, Do.Heel); break;
      default: heel(g, e, dt);
    }
    carry(g, e);
  },
};

/** She is out. He goes up to her and lies down with his chin on her. */
function vigil(g: Game, e: number, dt: number) {
  if (H.doing === Do.Lie) { halt(e, dt); return; }
  const dx = Transform.x[g.player]! - Transform.x[e]!, dz = Transform.z[g.player]! - Transform.z[e]!;
  if (dx * dx + dz * dz > 0.9) { if (H.doing !== Do.Heel) begin(g, Do.Heel); toHer(g, e, Transform.x[g.player]!, Transform.z[g.player]!, 3.4, dt); return; }
  halt(e, dt); begin(g, Do.Lie); play(e, Clip.death, 0.9, 0.25, false, true);
}

/** By the fire. He looks up when she comes, and goes back to it. */
function indoors(g: Game, e: number, dt: number) {
  const h = HEARTH(g), x = Transform.x[e]!, z = Transform.z[e]!, p = g.player, dx = Transform.x[p]! - x, dz = Transform.z[p]! - z, near = dx * dx + dz * dz, t = g.time - H.since;
  if (g.tick % 30 === 0) learn(g);
  switch (H.doing) {
    case Do.Sleep: halt(e, dt); if (near < 2.2 && H.still > 0.5 && t > 3) { begin(g, Do.Sit); F.faceX = dx; F.faceZ = dz; play(e, Clip.sit, 1, 0.5, false, true); Anim.time[e] = 0.45; } return;
    case Do.Sit: halt(e, dt); if (t < 1.2) face(e, F.faceX, F.faceZ, dt, 4); if (near > 9 || t > 14) begin(g, Do.Heel); return;
    case Do.Lie: halt(e, dt); if (t > 3.5) { begin(g, Do.Sleep); play(e, Clip.snuffout, 1, 0.9, true, true); } return;
  }
  const tx = h.x + HIS.x, tz = h.z + HIS.z;
  if (t < 6 && !goTo(g, e, tx, tz, 0.3, dt)) return;
  halt(e, dt);
  const off = Math.atan2(Math.sin(HIS.rot - Transform.rot[e]!), Math.cos(HIS.rot - Transform.rot[e]!));
  if (Math.abs(off) > 0.15 && t < 8) { Transform.rot[e] = turn(Transform.rot[e]!, HIS.rot, 5 * dt); play(e, Clip.walk, 0.8, 0.15, true); return; }
  begin(g, Do.Lie); play(e, Clip.death, 0.8, 0.3, false, true);
}

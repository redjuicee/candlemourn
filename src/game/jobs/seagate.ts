/**
 * The Sea Gate: "Let the tide out". A great sluice that has been shut for eleven years, and three wheels to it. The tide comes in over
 * the floor every 25 seconds, up to the waist: it slows, it pulls, and the Drowned and the Lockmen come with it. At ebb there is dry
 * ground, and things lie on it. Each wheel wants eight seconds of her standing by it, and the dead turn it back until it is round. When
 * all three are, the sea draws back, it goes quiet, and she had better be on the high stone: everything goes out in one wave.
 *
 * `seagate` is all of its state, for whoever shows it. Ev.JobDoes says what happens (GateDoes in c).
 */
import type { Query } from '../../core/ecs.ts';
import { Ev } from '../../core/events.ts';
import { smooth } from '../../core/math.ts';
import { Brain, Corpse, Fighter, Health, Model, Motion, Status, Transform } from '../components.ts';
import { damage, die } from '../damage.ts';
import { SEAGATE as K } from '../data/jobs2.ts';
import { errand, giveUp, send } from '../enemies/errand.ts';
import { enter, S } from '../enemies/mind.ts';
import type { Game } from '../game.ts';
import { ModelId } from '../ids.ts';
import { shake } from '../systems/combat.ts';
import { foundFree } from '../systems/finds.ts';
import { arrive, busy, everybody, gather, keep, people, whom } from './people.ts';

/** What Ev.JobDoes says of the gate, in c. b: which wheel or thing. */
export const GateDoes = { Round: 32, TurnedBack: 33, Warn: 34, Comes: 35, Goes: 36, Fish: 37, Purse: 38, Draws: 39, Breaks: 40, Passes: 41, Swept: 42, Clicks: 43 } as const;
export const TurnBack = 5;
/** The tide. */
export const Tide = { Dry: 0, Comes: 1, High: 2, Goes: 3 } as const;
/** What lies there at ebb. */
export const Lies = { None: 0, Fish: 1, Purse: 2 } as const;
const W = 3, THINGS = 8;

export const seagate = {
  on: false, round: 0,
  /** The middle of the floor, how wide it is, and the way out to sea. */
  x: 0, z: 0, r: 12, ux: 0, uz: -1,
  /** The high stone. */
  stoneX: 0, stoneZ: 0,
  /** The wheels: where, how far round (0..1), whether it is done, whether she is turning it, how many are turning it back. */
  wx: new Float32Array(W), wz: new Float32Array(W), turned: new Float32Array(W), done: new Uint8Array(W), hers: new Uint8Array(W), back: new Uint8Array(W), nDone: 0,
  /** Tide: which part of it, how much of the part is left, how high it stands 0..1, how often it has come. */
  tide: 0 as number, left: 0, high: 0, floods: 0,
  /** What lies about. */
  is: new Uint8Array(THINGS), lx: new Float32Array(THINGS), lz: new Float32Array(THINGS), lay: new Float64Array(THINGS), fish: 0, purses: 0,
  /** Seconds it has taken. */
  took: 0,
  /** 0 it goes on, 1 the last wheel is round and it is quiet, 2 the wave is on its way, 3 it has gone by, 4 it is over. `at`: since when. front: how far the wave has got along the way out, from the middle. */
  end: 0, at: 0, front: 0,
  /** Whether it took her along, and how many it did. */
  swept: false, gone: 0,
};
const G_ = seagate, out = new Float32Array(2);
let bodies: Query;
let comes = 0, sends = 0, warned = false, side = 0, lockmen = 0;
const tell = (g: Game, c: number, a: number, b: number, x: number, z: number, y = 0, v = 0) => g.events.emit(Ev.JobDoes, a, b, c, x, y, z, v);

/** (ux, uz): the way out to sea. `wheels`: three of them; without them they are put to either side of the gate and before it. */
export function enterSeagate(g: Game, round: number, x: number, z: number, r: number, ux: number, uz: number, wheels: readonly { x: number; z: number }[] | undefined, stone: { x: number; z: number } | undefined) {
  gather(g); bodies = g.world.query(Corpse, Motion, Transform, Fighter);
  G_.on = true; G_.round = round; G_.x = x; G_.z = z; G_.r = r; G_.ux = ux; G_.uz = uz; G_.stoneX = stone?.x ?? x; G_.stoneZ = stone?.z ?? z;
  G_.turned.fill(0); G_.done.fill(0); G_.hers.fill(0); G_.back.fill(0); G_.nDone = 0; G_.tide = Tide.Dry; G_.left = K.tide.dry; G_.high = 0; G_.floods = 0; G_.is.fill(0); G_.fish = G_.purses = 0;
  G_.took = 0; G_.end = 0; G_.at = 0; G_.front = -K.end.from; G_.swept = false; G_.gone = 0;
  for (let i = 0; i < W; i++) {
    const w = wheels?.[i], along = i === 1 ? 0.62 : 0.1, across = (i - 1) * 0.74;
    G_.wx[i] = w?.x ?? x + (ux * along - uz * across) * r; G_.wz[i] = w?.z ?? z + (uz * along + ux * across) * r;
  }
  comes = g.time + 1.5; sends = g.time + 6; warned = false; side = g.rng.next() * 6; lockmen = 0;
  lay(g);
}

export function stepSeagate(g: Game, dt: number) {
  if (!G_.on || G_.end >= 4) return;
  keep(g, dt);
  const p = g.player, px = Transform.x[p]!, pz = Transform.z[p]!, awake = !g.ps.dead;
  if (G_.end > 0) { letGo(g, dt, px, pz); return; }
  G_.took += dt;
  tide(g, dt);
  drag(g, dt);
  wheels(g, dt, px, pz, awake);
  finds(g, px, pz, awake);
  if (g.time >= sends) { sends = g.time + K.back.every; sending(g); }
  coming(g);
}

// ------------------------------------------------------------------------------------------ the tide

function tide(g: Game, dt: number) {
  const T = K.tide;
  G_.left -= dt;
  if (G_.tide === Tide.Dry && !warned && G_.left < T.warn) { warned = true; tell(g, GateDoes.Warn, -1, 0, G_.x + G_.ux * G_.r, G_.z + G_.uz * G_.r); }
  if (G_.left <= 0) {
    G_.tide = (G_.tide + 1) % 4; warned = false;
    G_.left += G_.tide === Tide.Dry ? T.dry : G_.tide === Tide.Comes ? T.comes : G_.tide === Tide.High ? T.high : T.goes;
    if (G_.tide === Tide.Comes) { G_.floods++; tell(g, GateDoes.Comes, -1, G_.floods, G_.x + G_.ux * G_.r, G_.z + G_.uz * G_.r); flood(g); }
    else if (G_.tide === Tide.Goes) { tell(g, GateDoes.Goes, -1, 0, G_.x, G_.z); lay(g); }
  }
  G_.high = G_.tide === Tide.Dry ? 0 : G_.tide === Tide.High ? 1 : G_.tide === Tide.Comes ? smooth(T.comes, 0, G_.left) : smooth(0, T.goes, G_.left);
}
/** What it does to everybody who stands in it. The high stone is out of its reach. */
function drag(g: Game, dt: number) {
  if (G_.high < 0.12) return;
  const v = (G_.tide === Tide.Comes ? -K.comes : G_.tide === Tide.High ? K.stands : K.goes) * G_.high;
  const e = g.player;
  if (!g.ps.dead && !onStone(e)) {
    if (!foundFree(g)) { pull(e, v, dt); const k = 1 - (1 - K.slow) * G_.high; Status.slow[e] = Status.slowUntil[e]! > g.time ? Math.min(Status.slow[e]!, k) : k; Status.slowUntil[e] = Math.max(Status.slowUntil[e]!, g.time + 0.1); }
  }
  // The Drowned are at home in it: it takes nobody else's side.
  const folk = everybody();
  for (let i = 0; i < folk.count; i++) { const o = folk.ids[i]!; if (Model.id[o] !== ModelId.Drowned && !Motion.ghost[o]) pull(o, v * 0.5, dt); }
}
/** A pull of v metres a second: a knock that is given again as fast as it dies away (KNOCK_DECAY in systems/movement.ts). */
function pull(e: number, v: number, dt: number) { const k = v * 9 * dt; Motion.kx[e] = Motion.kx[e]! + G_.ux * k; Motion.kz[e] = Motion.kz[e]! + G_.uz * k; }
export const onStone = (e: number) => (Transform.x[e]! - G_.stoneX) ** 2 + (Transform.z[e]! - G_.stoneZ) ** 2 < K.end.stone ** 2;
/** How deep it is over the floor, in metres. */
export const depth = () => G_.high * K.deep;

// ------------------------------------------------------------------------------------------ the wheels

function wheels(g: Game, dt: number, px: number, pz: number, awake: boolean) {
  for (let i = 0; i < W; i++) {
    if (G_.done[i]) continue;
    const x = G_.wx[i]!, z = G_.wz[i]!, was = G_.turned[i]!, here = awake && (x - px) ** 2 + (z - pz) ** 2 < K.wheel.near ** 2, n = busy(TurnBack, i, true);
    G_.hers[i] = here ? 1 : 0; G_.back[i] = n;
    // As long as she is at it nobody else gets a hand on it.
    const now = here ? was + (dt / K.wheel.takes) * (1 - (1 - K.wheel.drowned) * G_.high) : Math.max(0, was - (dt * n) / K.back.takes[G_.round]!);
    G_.turned[i] = Math.min(1, now);
    // A tooth of the chain, sixteen to the whole of it.
    if (Math.floor(was * 16) !== Math.floor(now * 16)) tell(g, here ? GateDoes.Clicks : GateDoes.TurnedBack, -1, i, x, z, 1, now);
    if (now < 1) continue;
    G_.done[i] = 1; G_.hers[i] = 0; G_.back[i] = 0; G_.nDone++;
    tell(g, GateDoes.Round, g.player, i, x, z, 1, G_.nDone); shake(g, 0.35, 0.5);
    if (G_.nDone === W) { quiet(g); return; }
  }
}
function sending(g: Game) {
  const B = K.back, folk = everybody();
  for (let i = 0; i < folk.count; i++) { const e = folk.ids[i]!; if (Brain.state[e] === S.Errand && errand.what[e] === TurnBack && (G_.done[errand.which[e]!] || G_.turned[errand.which[e]!]! <= 0)) giveUp(g, e, 1); }
  if (g.ps.dead || busy(TurnBack, -1) >= B.sent[G_.round]!) return;
  let best = -1;
  for (let i = 0; i < W; i++) if (!G_.done[i] && !G_.hers[i] && G_.turned[i]! > 0.04 && busy(TurnBack, i) < 2 && (best < 0 || G_.turned[i]! > G_.turned[best]!)) best = i;
  if (best < 0) return;
  const e = whom(g, G_.wx[best]!, G_.wz[best]!, B.from, ModelId.Drowned);
  if (e >= 0) send(e, TurnBack, best, G_.wx[best]!, G_.wz[best]!, B.near, B.shy, B.fast);
}

// ------------------------------------------------------------------------------------------ who comes

/** With the water, all over the floor, but not on top of her. */
function flood(g: Game) {
  const C = K.crowd, r = G_.round, n = Math.min(C.most[r]! - people.up, C.flood[r]! + C.more * (G_.floods - 1));
  for (let i = 0; i < n; i++) up(g, ModelId.Drowned, 0.35 + 0.55 * Math.sqrt(g.rng.next()), 0.4 + i * 0.16, true);
  if (G_.floods >= C.lockman - r && lockmen < 5) { lockmen++; up(g, ModelId.Lockman, 0.8, 1.4, false); }
  if (r > 0 && G_.floods >= C.eelwife - r) up(g, ModelId.Eelwife, 0.85, 1.8, false);
}
function up(g: Game, model: number, far: number, delay: number, under: boolean) {
  const p = g.player;
  for (let n = 0; n < 6; n++) {
    side += 2.4 + g.rng.next() * 0.5;
    const x = G_.x + Math.sin(side) * G_.r * far, z = G_.z + Math.cos(side) * G_.r * far;
    if ((x - Transform.x[p]!) ** 2 + (z - Transform.z[p]!) ** 2 < 12 || (x - G_.stoneX) ** 2 + (z - G_.stoneZ) ** 2 < 5) continue;
    arrive(g, model, x, z, K.crowd.level[G_.round]!, delay, under ? 'lying' : 'idle');
    return;
  }
}
function coming(g: Game) {
  if (g.time < comes || G_.tide === Tide.Comes) return;
  const C = K.crowd, r = G_.round;
  comes = g.time + C.every;
  if (people.up >= C.most[r]! * 0.6) return;
  for (let i = 0; i < C.ebb[r]!; i++) up(g, g.rng.chance(0.2) ? ModelId.Wickhound : ModelId.Drowned, 0.9, 0.2 + i * 0.15, false);
}

// ------------------------------------------------------------------------------------------ what lies there

function lay(g: Game) {
  const F = K.finds;
  for (let i = 0; i < THINGS; i++) {
    G_.is[i] = Lies.None;
    if (i >= F.count) continue;
    const a = g.rng.next() * 6.283, far = G_.r * (0.25 + 0.6 * g.rng.next());
    if (!g.nav.nearestFree(G_.x + Math.sin(a) * far, G_.z + Math.cos(a) * far, 0.4, out)) continue;
    G_.is[i] = g.rng.chance(F.purse) ? Lies.Purse : Lies.Fish; G_.lx[i] = out[0]!; G_.lz[i] = out[1]!; G_.lay[i] = g.time;
  }
}
function finds(g: Game, px: number, pz: number, awake: boolean) {
  const F = K.finds, e = g.player, { ps } = g;
  if (!awake || G_.high > 0.55) return;
  for (let i = 0; i < THINGS; i++) {
    if (G_.is[i] === Lies.None || (G_.lx[i]! - px) ** 2 + (G_.lz[i]! - pz) ** 2 > F.near ** 2) continue;
    const fish = G_.is[i] === Lies.Fish;
    G_.is[i] = Lies.None;
    if (fish) {
      // Back into the water with it. That is all it wanted.
      G_.fish++; ps.flame = Math.min(ps.flameMax, ps.flame + F.flame);
      const got = Math.min(Health.max[e]! * F.health, Health.max[e]! - Health.hp[e]!);
      if (got > 0) { Health.hp[e] = Health.hp[e]! + got; g.events.emit(Ev.Heal, e, -1, 0, px, 1.1, pz, got); }
      tell(g, GateDoes.Fish, e, i, G_.lx[i]!, G_.lz[i]!, 0.2);
    } else { G_.purses++; tell(g, GateDoes.Purse, e, i, G_.lx[i]!, G_.lz[i]!, 0.2, F.pennies[G_.round]!); }
  }
}

// ------------------------------------------------------------------------------------------ the end

/** The last wheel is round. The sea draws back, and everybody stands and listens. */
function quiet(g: Game) {
  G_.end = 1; G_.at = g.time; G_.front = -K.end.from;
  const folk = everybody();
  for (let i = 0; i < folk.count; i++) { const e = folk.ids[i]!; if (Brain.state[e] === S.Errand) giveUp(g, e, 1e3); }
  tell(g, GateDoes.Draws, -1, 0, G_.x + G_.ux * G_.r, G_.z + G_.uz * G_.r);
}
function letGo(g: Game, dt: number, px: number, pz: number) {
  const E = K.end, t = g.time - G_.at, folk = everybody(), p = g.player;
  if (G_.end === 1) {
    G_.high = Math.max(0, G_.high - dt * 0.7);
    for (let i = 0; i < folk.count; i++) { const e = folk.ids[i]!; if (t > 0.5 + (e % 8) * 0.12 && Brain.state[e] === S.Hunt) enter(e, S.Call, E.quiet + 6); }
    if (g.tick % 20 === 0) shake(g, 0.05 + 0.25 * (t / E.quiet) ** 2, 0.4);
    if (t < E.quiet) return;
    G_.end = 2; G_.at = g.time;
    for (let i = 0; i < THINGS; i++) G_.is[i] = Lies.None;
    tell(g, GateDoes.Breaks, -1, 0, G_.x - G_.ux * E.from, G_.z - G_.uz * E.from, 0, E.speed);
    return;
  }
  if (G_.end === 2) {
    const was = G_.front;
    G_.front += E.speed * dt; G_.high = E.high * smooth(-6, 8, G_.front);
    if (g.tick % 6 === 0) shake(g, 0.75, 0.3);
    for (let i = 0; i < folk.count; i++) {
      const e = folk.ids[i]!, along = (Transform.x[e]! - G_.x) * G_.ux + (Transform.z[e]! - G_.z) * G_.uz;
      if (G_.front < along) continue;
      // It has them. They go with it, and are glad to.
      if (!g.world.has(e, Corpse)) { Health.invuln[e] = 0; die(g, e, p, G_.ux, G_.uz); G_.gone++; }
    }
    carry();
    if (!g.ps.dead) {
      const along = (px - G_.x) * G_.ux + (pz - G_.z) * G_.uz;
      if (was < along && G_.front >= along) {
        if (onStone(p)) tell(g, GateDoes.Passes, p, 0, px, pz, 0.6);
        else {
          G_.swept = true;
          damage(g, p, -1, Math.min(Health.hp[p]! - 1, Health.max[p]! * E.swept), 0, G_.ux, G_.uz, 0);
          tell(g, GateDoes.Swept, p, 0, px, pz, 0.6);
        }
        Health.invuln[p] = Infinity;
      }
      if (G_.swept && G_.front - along < 13) { Motion.kx[p] = G_.ux * 9; Motion.kz[p] = G_.uz * 9; Status.stunUntil[p] = g.time + 0.3; }
    }
    if (G_.front < E.past) return;
    G_.end = 3; G_.at = g.time;
    return;
  }
  G_.high = E.high * smooth(E.after * 0.8, 0.5, t);
  if (t > E.after) { G_.end = 4; G_.high = 0; }
}
/** Whoever has gone down in it is carried on, out through the gate, for as long as the wave is over them. */
function carry() {
  for (let i = 0; i < bodies.count; i++) {
    const e = bodies.ids[i]!, behind = G_.front - ((Transform.x[e]! - G_.x) * G_.ux + (Transform.z[e]! - G_.z) * G_.uz);
    if (behind > 0 && behind < 9) { Motion.kx[e] = G_.ux * K.end.carries; Motion.kz[e] = G_.uz * K.end.carries; Transform.y[e] = Transform.y[e]! + (Math.sin(behind * 0.5) * 0.9 - Transform.y[e]!) * 0.2; }
    else Transform.y[e] = Transform.y[e]! * 0.9;
  }
}

/** How well it went: 0 not done, 1 done, 2 well, 3 very well: in time, and dry. */
export const seagateStubs = () => (G_.end < 2 ? 0 : G_.took <= K.very && !G_.swept ? 3 : G_.took <= K.well ? 2 : 1);

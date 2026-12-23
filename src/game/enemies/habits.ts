/** The habits of data/habits.ts, one for each place: who may, when, and how the body does it. */
import { strengthOf } from '../almanack.ts';
import { play } from '../anim.ts';
import type { Query } from '../../core/ecs.ts';
import { TAU } from '../../core/math.ts';
import { Brain, Corpse, Transform } from '../components.ts';
import { slow } from '../damage.ts';
import { HABITS } from '../data/habits.ts';
import type { Game } from '../game.ts';
import { Clip, ModelId, Side, SkillId, TelegraphShape } from '../ids.ts';
import { attackPhase, beginAttack, interrupt } from './attack.ts';
import { ctx, enter, her, inView, Mind, S, takeToken } from './mind.ts';
import { halt } from './move.ts';
import { strike, unbind, type FireProjectile } from './strikes.ts';
import { touchedHer } from './weir.ts';

/** When the next of each may begin, whoever it is. */
const next = new Float64Array(4);
export function resetHabits() { next.fill(0); rope.a = rope.b = 0; rope.pulled = false; }
/** Not on the first nights, and not while whoever keeps the light is out: that floor is theirs. */
const tonight = (g: Game) => HABITS.open && strengthOf(g) >= HABITS.from && g.level.bossPhase === 0;

/** Instead of a lunge: he swings round with the yoke. True when he has begun. */
export function yoke(g: Game, e: number): boolean {
  const Y = HABITS.yoke, d = Mind.dist[e]!;
  if (Brain.kind[e] !== ModelId.TallowedB || ctx.time < next[0]! || ctx.time < Brain.cd1[e]! || d < Y.from || d > Y.to || !tonight(g) || ctx.playerDead || !inView(e)) return false;
  // Which of the two it will be is settled once, and not asked again every step.
  if (g.rng.next() > Y.share) { next[0] = ctx.time + 0.8; return false; }
  if (!takeToken(e)) return false;
  begin(e, Clip.attack2, SkillId.TallowLunge, Y.warn, Y.contact, Y.dizzy);
  strike(g, e, SkillId.TallowLunge, TelegraphShape.Ring, Transform.x[e]!, Transform.z[e]!, Brain.aimX[e]!, Brain.aimZ[e]!, Y.outer, Y.inner, Y.warn, Y.damage, Y.push, true);
  next[0] = ctx.time + Y.warn + Y.apart; Brain.cd1[e] = ctx.time + g.rng.range(6, 11); Brain.cd0[e] = Math.max(Brain.cd0[e]!, ctx.time + Y.warn + Y.dizzy + 0.4);
  return true;
}
/** Whether what he is at is the yoke, and not a lunge. */
export const swinging = (e: number) => Brain.combo[e] === SWING;
const SWING = 7;
/** Round he goes in the last of it: the buckets come up and the floor has them. */
export function swing(e: number) {
  const Y = HABITS.yoke, left = Mind.hitAt[e]! - ctx.time;
  if (left > 0 && left < Y.spin) Transform.rot[e] = Transform.rot[e]! + (TAU / Y.spin) * ctx.dt * Mind.side[e]!;
}
/** It is over: whatever he does next is something else. */
export function swung(e: number) { Brain.combo[e] = 0; }

/** From the second row: the river out of his coat. True when he has begun. */
export function wring(g: Game, e: number): boolean {
  const W = HABITS.wring, d = Mind.dist[e]!;
  if (ctx.time < next[1]! || Mind.ring[e]! < 1 || d < W.near || d > W.far || ctx.time < Mind.t0[e]! || !tonight(g) || ctx.playerDead || !inView(e)) return false;
  if (!takeToken(e)) return false;
  begin(e, Clip.attack2, SkillId.DrownedSlap, W.warn, W.contact, W.recover);
  strike(g, e, SkillId.DrownedSlap, TelegraphShape.Line, Transform.x[e]!, Transform.z[e]!, Brain.aimX[e]!, Brain.aimZ[e]!, W.reach, W.half, W.warn, W.damage, W.push, true);
  Mind.t0[e] = ctx.time + g.rng.range(W.every0, W.every1); next[1] = ctx.time + W.apart;
  Brain.cd0[e] = Math.max(Brain.cd0[e]!, ctx.time + W.warn + W.recover + 0.4);
  return true;
}

const spec = { damage: 0, windup: 1, contact: 0.5, recover: 0, reach: 0, spread: 0, push: 0, rest0: 1, rest1: 1 };
function begin(e: number, clip: number, skill: number, warn: number, contact: number, after: number) {
  spec.windup = warn; spec.contact = contact; spec.recover = after;
  beginAttack(e, clip, spec, skill);
  if (skill === SkillId.TallowLunge) { Brain.combo[e] = SWING; play(e, Clip.alert, 0.6 / (warn - HABITS.yoke.spin), 0.1, false, true); }
}

/** A whole apronful instead of one clod: all round where she stands, and not there. True when she has begun. */
export function apron(g: Game, e: number): boolean {
  const A = HABITS.apron, d = Mind.dist[e]!;
  if (ctx.time < next[2]! || d < A.from || d > A.to || !tonight(g) || ctx.target !== her.e || !inView(e)) return false;
  if (g.rng.next() > A.share) { next[2] = ctx.time + 1.2; return false; }
  const x = ctx.px, z = ctx.pz;
  spec.windup = A.throwAt; spec.contact = 0.5; spec.recover = A.recover;
  beginAttack(e, Clip.attack2, spec, SkillId.GleanerClod);
  Brain.combo[e] = APRON; Brain.aimX[e] = x; Brain.aimZ[e] = z; Mind.t0[e] = A.warn - A.throwAt;
  strike(g, e, SkillId.GleanerClod, TelegraphShape.Ring, x, z, 0, 1, A.outer, A.inner, A.warn, A.damage, A.push, true);
  next[2] = ctx.time + A.warn + A.apart;
  Brain.cd0[e] = Math.max(Brain.cd0[e]!, ctx.time + A.warn + 0.3);
  return true;
}
const APRON = 1;
/** Whether one is on its way. Nobody snatches at her meanwhile: she is to keep her feet, and has to be able to. */
export const showered = () => ctx.time < next[2]! - HABITS.apron.apart && next[2]! > ctx.time;
/** They leave her apron, each for its own place in the ring. False when it is one clod and not a whole apron. */
export function shaken(g: Game, e: number, fire: FireProjectile, gravity: number): boolean {
  if (Brain.combo[e] !== APRON) return false;
  Brain.combo[e] = 0; unbind(g, e);
  const A = HABITS.apron, t = Mind.t0[e]!, r = Transform.rot[e]!, sx = Transform.x[e]! + Math.sin(r) * 0.6, sz = Transform.z[e]! + Math.cos(r) * 0.6, sy = 1.1, up = (0.5 * gravity * t * t - sy) / t;
  for (let i = 0; i < A.clods; i++) {
    const a = r + ((i + 0.5) / A.clods) * TAU, off = i % 2 ? A.inner + 0.45 : A.outer - 0.45;
    fire(g, SkillId.GleanerClod, Side.Dead, e, sx, sy, sz, (Brain.aimX[e]! + Math.sin(a) * off - sx) / t, up, (Brain.aimZ[e]! + Math.cos(a) * off - sz) / t, 0, t, 0, 0);
  }
  return true;
}

/**
 * The two who have the rope (handles, 0: nobody). First the one at `b` runs round her with its end, when she looks elsewhere, and the other waits (`pulled` false, until `till`); then they pull: since when, and when it is tight.
 * One rope at a time.
 */
export const rope = { a: 0, b: 0, pulled: false, till: 0, from: 0, lands: 0, tripped: false };
const there = (g: Game, e: number) => e >= 0 && g.world.has(e, Brain) && !g.world.has(e, Corpse);
/** Whether there is somebody at both ends of it, doing what they said. For whoever draws it, too. */
export function roped(g: Game): boolean {
  if (rope.a === 0) return false;
  const a = g.world.deref(rope.a), b = g.world.deref(rope.b), st = rope.pulled ? S.Attack : S.Hunt;
  return there(g, a) && there(g, b) && Brain.state[a] === st && Brain.state[b] === st;
}
/** Up, one of those who are about, near enough and with nothing between it and her. */
const mayPull = (g: Game, e: number) => there(g, e) && Brain.state[e] === S.Hunt && Mind.count[e] !== 0 && Mind.direct[e] === 1 && Mind.dist[e]! > HABITS.rope.near && Mind.dist[e]! < HABITS.rope.far && inView(e);
/** Has one, if it is time for one, and looks for the nearest who will run round with the other end. */
export function skip(g: Game, e: number, dead: Query) {
  const R = HABITS.rope;
  if (rope.a !== 0 && !roped(g) && ctx.time > rope.lands) rope.a = rope.b = 0;
  if (ctx.time < next[3]! || rope.a !== 0 || !tonight(g) || ctx.playerDead || ctx.target !== her.e || !mayPull(g, e)) return;
  let best = R.long * R.long, o = -1;
  for (let i = 0; i < dead.count; i++) {
    const q = dead.ids[i]!;
    if (q === e || Brain.kind[q] !== ModelId.Slate || Mind.ink[q] !== 0 || !mayPull(g, q)) continue;
    const dx = Transform.x[q]! - Transform.x[e]!, dz = Transform.z[q]! - Transform.z[e]!, d = dx * dx + dz * dz;
    if (d < best) { best = d; o = q; }
  }
  if (o < 0) return;
  rope.a = g.world.ref(e); rope.b = g.world.ref(o); rope.pulled = false; rope.from = ctx.time; rope.lands = 0; rope.till = ctx.time + R.runs; next[3] = ctx.time + R.runs + 1;
}
/** What one with an end of it does before they pull: 0 nothing, 1 waits with it, 2 goes round, by `way` (x, z). Pulls once they are across from each other. */
export function carries(g: Game, e: number, way: Float32Array): 0 | 1 | 2 {
  if (rope.a === 0 || rope.pulled) return 0;
  const me = g.world.ref(e), R = HABITS.rope;
  if (rope.a !== me && rope.b !== me) return 0;
  const a = g.world.deref(rope.a), b = g.world.deref(rope.b);
  if (!roped(g) || ctx.time > rope.till || ctx.playerDead) { rope.a = rope.b = 0; return 0; }
  if (rope.a === me) return 1;
  const ax = Transform.x[a]! - her.x, az = Transform.z[a]! - her.z, bx = Transform.x[b]! - her.x, bz = Transform.z[b]! - her.z, ad = Math.max(0.1, Math.sqrt(ax * ax + az * az)), bd = Math.max(0.1, Math.sqrt(bx * bx + bz * bz));
  if (pull(g, a, b, ax * bx + az * bz < R.opposite * ad * bd)) return 1;
  // Round by the shorter way, no nearer than a rope is held.
  const side = ax * bz - az * bx > 0 ? 1 : -1, out = Math.max(-1, Math.min(1, (R.round - bd) * 1.5)), vx = (-bz * side + bx * out) / bd, vz = (bx * side + bz * out) / bd, l = Math.max(0.01, Math.sqrt(vx * vx + vz * vz));
  way[0] = vx / l; way[1] = vz / l;
  return 2;
}
/** They pull, if they stand across from each other and it goes by where she is. */
function pull(g: Game, e: number, o: number, across: boolean): boolean {
  const R = HABITS.rope, x = Transform.x[e]!, z = Transform.z[e]!, lx = Transform.x[o]! - x, lz = Transform.z[o]! - z, l = Math.sqrt(lx * lx + lz * lz);
  if (!across || l > R.long || l < 1 || Math.abs((her.x - x) * lz - (her.z - z) * lx) / l > R.by || !inView(e) || !inView(o) || !g.nav.lineClear(x, z, Transform.x[o]!, Transform.z[o]!, 0.2) || !takeToken(e)) return false;
  Transform.rot[e] = Math.atan2(lx, lz); Transform.rot[o] = Math.atan2(-lx, -lz);
  begin(e, Clip.attack, SkillId.SlateHand, R.warn, R.contact, R.recover); begin(o, Clip.attack, SkillId.SlateHand, R.warn, R.contact, R.recover);
  strike(g, e, SkillId.SlateHand, TelegraphShape.Line, x, z, lx / l, lz / l, l, R.half, R.warn, R.damage, R.push, true);
  rope.pulled = true; rope.from = ctx.time; rope.lands = ctx.time + R.warn; rope.tripped = false;
  next[3] = ctx.time + R.warn + R.apart + g.rng.range(R.every0, R.every1);
  Brain.cd0[e] = Math.max(Brain.cd0[e]!, ctx.time + R.warn + R.recover + 0.3); Brain.cd0[o] = Math.max(Brain.cd0[o]!, ctx.time + R.warn + R.recover + 0.3);
  return true;
}
/** One step of one who pulls. False when it has no end of it. */
export function pulls(g: Game, e: number): boolean {
  const me = g.world.ref(e);
  if (rope.a === 0 || !rope.pulled || (rope.a !== me && rope.b !== me)) return false;
  const o = g.world.deref(rope.a === me ? rope.b : rope.a), phase = attackPhase(e);
  halt(e, 20);
  // Nobody at the other end: then it is only a rope.
  if (phase === 0 && (!there(g, o) || Brain.state[o] !== S.Attack)) { rope.a = rope.b = 0; interrupt(g, e); enter(e, S.Hunt); return true; }
  if (phase > 0 && rope.a === me && !rope.tripped && touchedHer(e)) { rope.tripped = true; slow(g, her.e, HABITS.rope.slow, HABITS.rope.slowFor); }
  if (phase === 3) { rope.a = rope.b = 0; enter(e, S.Hunt); if (there(g, o) && Brain.state[o] === S.Attack) enter(o, S.Hunt); }
  return true;
}

/** Whether a full row makes way in the middle this time. */
export const makesWay = (g: Game, n: number): boolean => n === 3 && tonight(g) && ctx.target === her.e && g.rng.next() < HABITS.after.share;
/** Its two sides, from the middle of the row (x, z) the way it looks (ux, uz). `e` says it for all of them. */
export function wayInTheMiddle(g: Game, e: number, x: number, z: number, ux: number, uz: number) {
  const A = HABITS.after, half = (A.wide - A.gap) / 2, at = A.gap + half;
  for (let side = -1; side <= 1; side += 2) strike(g, e, SkillId.NeighbourSweep, TelegraphShape.Line, x + uz * at * side, z - ux * at * side, ux, uz, A.reach, half, A.warn, A.damage, A.push, true);
}

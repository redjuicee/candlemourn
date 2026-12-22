import { angleDelta, clamp } from '../../core/math.ts';
import { play } from '../anim.ts';
import { Anim, Brain, Model, Motion, Transform } from '../components.ts';
import { CROWD, ENEMIES, HOUND } from '../data/enemies.ts';
import type { Game } from '../game.ts';
import { Clip, ModelId, SkillId, TelegraphShape } from '../ids.ts';
import { attackPhase, beginAttack, rested } from './attack.ts';
import { ctx, enter, Mind, S, takeToken } from './mind.ts';
import { dash, face, facePlayer, faceTravel, gait, halt, heading, steer, towards, wayOut, wish } from './move.ts';
import { strike } from './strikes.ts';

const spec = ENEMIES[ModelId.Wickhound]!;

/** Whether the player is looking its way. */
function seen(e: number) {
  const d = Mind.dist[e]!;
  return (Transform.x[e]! - ctx.px) * ctx.fx + (Transform.z[e]! - ctx.pz) * ctx.fz > d * 0.45;
}

/** Wickhound. cd0: next run in, t0: has baulked on this run, t1: since when it circles, turnAt: when it may turn about again. */
export function hound(g: Game, e: number) {
  const d = Mind.dist[e]!;
  const inLight = d < ctx.lantern;
  const wantFlame = Brain.state[e] === S.Attack || inLight || Mind.ember[e]! > 0 ? 1 : HOUND.dim;
  Model.flame[e] = Model.flame[e]! + (wantFlame - Model.flame[e]!) * Math.min(1, ctx.dt * 6);

  switch (Brain.state[e]) {
    case S.Attack: return leaping(g, e);
    case S.Rush: return rush(g, e);
    case S.Baulk: return baulk(g, e);
    case S.Retreat: return retreat(g, e);
    case S.Circle: return circle(g, e);
    default:
      enter(e, S.Circle);
      Mind.t1[e] = ctx.time;
      Brain.cd0[e] = Math.max(Brain.cd0[e]!, ctx.time + g.rng.range(0.8, 2.6));
      return circle(g, e);
  }
}

function circle(g: Game, e: number) {
  const d = Mind.dist[e]!;
  const R = ctx.orbit, x = Transform.x[e]!, z = Transform.z[e]!;
  if (!Mind.direct[e] || d > R + 6) {
    towards(g, e, 0);
    wish[0] = heading.x; wish[1] = heading.z; wish[2] = heading.left > R ? spec.run * 0.75 : HOUND.speed; wish[3] = 22; wish[4] = CROWD.air; steer(g, e);
    faceTravel(e); gait(e);
    return;
  }
  const rx = (x - ctx.px) / Math.max(d, 0.01), rz = (z - ctx.pz) / Math.max(d, 0.01);
  let side = Mind.side[e]!;
  // A wall ahead, or a whim: turn about. Looked at every few steps.
  if ((g.tick + e) % 4 === 0 && ctx.time > Mind.turnAt[e]!) {
    const ax = x + rz * side * 1.3, az = z - rx * side * 1.3;
    if (Motion.blocked[e] || !g.nav.free(ax, az, Motion.radius[e]!)) { side = Mind.side[e] = -side; Mind.turnAt[e] = ctx.time + 1.1; }
    else if (g.rng.chance(0.016)) { side = Mind.side[e] = -side; Mind.turnAt[e] = ctx.time + 2.5; }
  }
  const slow = 0.75 + 0.35 * Math.sin(ctx.time * 0.9 + Model.seed[e]! * 50);
  const inOut = clamp((R + Math.sin(ctx.time * 0.6 + Model.seed[e]! * 20) * 0.7 - d) * 0.7, -1, 1);
  let mx = rz * side + rx * inOut, mz = -rx * side + rz * inOut;
  const l = Math.sqrt(mx * mx + mz * mz); mx /= l; mz /= l;
  // Caught in the light it does not saunter.
  wish[0] = mx; wish[1] = mz; wish[2] = d < ctx.lantern - 0.4 ? spec.run * 0.7 : HOUND.speed * slow; wish[3] = 16; wish[4] = 2.2; steer(g, e);
  faceTravel(e);
  const v = Math.sqrt(Motion.vx[e]! * Motion.vx[e]! + Motion.vz[e]! * Motion.vz[e]!);
  if (v > HOUND.speed * 1.4) gait(e); else { play(e, Clip.circle, 1, 0.2, true); Anim.rate[e] = clamp(v / HOUND.clipSpeed, 0.5, 1.6); }

  // Behind your back the wait runs out faster.
  if (!seen(e)) Brain.cd0[e] = Brain.cd0[e]! - ctx.dt * 0.6;
  if (ctx.time < Brain.cd0[e]! || ctx.playerDead || ctx.rushers >= ctx.dogs) return;
  if (ctx.houndsAfraid && seen(e)) return;
  ctx.rushers++;
  enter(e, S.Rush);
  Mind.t0[e] = d < ctx.lantern ? 1 : 0;
}

function rush(g: Game, e: number) {
  const d = Mind.dist[e]!;
  Brain.timer[e] = Brain.timer[e]! + ctx.dt;
  towards(g, e, 0.25);
  // The edge of the light is where its nerve goes.
  if (!Mind.t0[e] && d < ctx.lantern + 0.3) {
    Mind.t0[e] = 1;
    const faced = seen(e);
    if (d > HOUND.leapFrom && (g.rng.chance(HOUND.baulk) || ctx.houndsAfraid)) {
      enter(e, S.Baulk, g.rng.range(HOUND.baulk0, HOUND.baulk1) * (faced ? HOUND.faced : 1) * (ctx.houndsAfraid ? 1.8 : 1));
      play(e, Clip.alert, 1, 0.12, false, true);
      return;
    }
  }
  if (d < HOUND.leapFrom && Mind.direct[e]) {
    const off = Math.abs(angleDelta(Transform.rot[e]!, Math.atan2(ctx.px - Transform.x[e]!, ctx.pz - Transform.z[e]!)));
    if (off < 0.3 && takeToken(e)) return leap(g, e);
    if (off < 0.3 || d < 2.4) return giveUp(g, e);
  }
  if (Brain.timer[e]! > 3.2) return giveUp(g, e);
  wish[0] = heading.x; wish[1] = heading.z; wish[2] = heading.left > 0.5 ? spec.run : 0; wish[3] = 34; wish[4] = CROWD.air; steer(g, e);
  if (d < HOUND.leapFrom + 1.5) facePlayer(e, 1.4); else faceTravel(e, 1.4);
  gait(e);
}

/** Stopped short in the light, low, deciding. */
function baulk(g: Game, e: number) {
  const d = Mind.dist[e]!;
  Brain.timer[e] = Brain.timer[e]! - ctx.dt;
  const x = (Transform.x[e]! - ctx.px) / Math.max(d, 0.01), z = (Transform.z[e]! - ctx.pz) / Math.max(d, 0.01);
  wish[0] = x; wish[1] = z; wish[2] = 0.5; wish[3] = 26; wish[4] = 0.6; steer(g, e);
  facePlayer(e);
  if (Brain.timer[e]! > 0) return;
  if (ctx.houndsAfraid && seen(e)) return giveUp(g, e);
  enter(e, S.Rush);
}

function leap(g: Game, e: number) {
  const a = spec.attack;
  beginAttack(e, Clip.attack, a, SkillId.HoundLeap);
  // Aims at where you will be when it lands, a little.
  const lx = ctx.px + ctx.pvx * 0.22 - Transform.x[e]!, lz = ctx.pz + ctx.pvz * 0.22 - Transform.z[e]!, l = Math.max(0.01, Math.sqrt(lx * lx + lz * lz));
  Brain.aimX[e] = lx / l; Brain.aimZ[e] = lz / l;
  Mind.heading[e] = Math.atan2(lx, lz);
  strike(g, e, SkillId.HoundLeap, TelegraphShape.Line, Transform.x[e]!, Transform.z[e]!, Brain.aimX[e]!, Brain.aimZ[e]!, a.reach, a.spread, a.windup, a.damage, a.push, true);
  Brain.cd0[e] = rested(g, e, a) + a.windup + (ctx.houndsAfraid ? HOUND.afraid : 0);
}

function leaping(g: Game, e: number) {
  const phase = attackPhase(e), since = ctx.time - (Mind.hitAt[e]! - spec.attack.windup);
  if (since < HOUND.crouch) { halt(e, 18); face(e, Transform.x[e]! + Brain.aimX[e]!, Transform.z[e]! + Brain.aimZ[e]!, 1.5); return; }
  if (since < HOUND.crouch + HOUND.flight) { Motion.ghost[e] = 1; dash(e, Brain.aimX[e]!, Brain.aimZ[e]!, HOUND.flightSpeed); return; }
  Motion.ghost[e] = 0;
  halt(e, 9);
  if (phase === 3) giveUp(g, e);
}

/** Back into the dark, by the way that is open. */
function giveUp(g: Game, e: number) {
  enter(e, S.Retreat);
  Mind.turnAt[e] = 0;
  Brain.cd0[e] = Math.max(Brain.cd0[e]!, g.time + g.rng.range(0.9, 2));
}
function retreat(g: Game, e: number) {
  const d = Mind.dist[e]!;
  Brain.timer[e] = Brain.timer[e]! + ctx.dt;
  if (d > ctx.orbit - 0.3 || Brain.timer[e]! > 2.6) { enter(e, S.Circle); Mind.t1[e] = ctx.time; Mind.turnAt[e] = 0; return; }
  if (ctx.time > Mind.turnAt[e]!) {
    Mind.turnAt[e] = ctx.time + 0.25;
    if (wayOut(g, e, 3, Mind.side[e]! * 0.5)) Mind.heading[e] = Math.atan2(heading.x, heading.z);
    else { enter(e, S.Circle); return; }
  }
  wish[0] = Math.sin(Mind.heading[e]!); wish[1] = Math.cos(Mind.heading[e]!); wish[2] = spec.run; wish[3] = 30; wish[4] = 0.5; steer(g, e);
  faceTravel(e, 1.3); gait(e);
}

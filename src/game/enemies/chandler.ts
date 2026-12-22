import { Brain, Fighter, Model, Motion, Transform } from '../components.ts';
import { CHANDLER, CROWD, ENEMIES, VIEW, type EnemySpec } from '../data/enemies.ts';
import type { Game } from '../game.ts';
import { Clip, ModelId, Side, SkillId, TelegraphShape } from '../ids.ts';
import { attackPhase, beginAttack, rested } from './attack.ts';
import { ctx, enter, her, inView, Mind, S, takeToken } from './mind.ts';
import { face, facePlayer, faceTravel, gait, halt, heading, steer, towards, wayOut, wish } from './move.ts';
import { setPuddle, strike, unbind, type FireProjectile } from './strikes.ts';

const spec = ENEMIES[ModelId.Chandler]!;

/** Chandler. cd0: next lob, cd1: next ladle, cd2: may run again, aimX/aimZ: where the wax is going, t0: its flight time. */
export function chandler(g: Game, e: number, fire: FireProjectile) {
  const d = Mind.dist[e]!;
  if (Brain.state[e] === S.Attack) return pouring(g, e, fire);
  if (Brain.state[e] === S.Flee) return flee(g, e);
  const seen = inView(e);
  if (!Mind.direct[e] && !Mind.sees[e] || d > CHANDLER.max || (!seen && d > CHANDLER.fleeAt)) return comeCloser(g, e, spec);
  if (d < spec.attack2.reach - 0.25 && ctx.time > Brain.cd1[e]! && takeToken(e)) return ladle(g, e);
  if (d < CHANDLER.fleeAt && ctx.time > Brain.cd2[e]!) {
    enter(e, S.Flee, CHANDLER.fleeFor);
    Mind.turnAt[e] = 0; Mind.heading[e] = Math.atan2(Transform.x[e]! - ctx.px, Transform.z[e]! - ctx.pz);
    return;
  }
  if (ctx.time > Brain.cd0[e]! && ctx.time > ctx.nextLob && Mind.sees[e] && seen && !ctx.playerDead) return lob(g, e);

  keepOff(g, e, spec, CHANDLER.near, CHANDLER.far);
}
/** She is out of its sight, or too far off for a throw. */
export function comeCloser(g: Game, e: number, spec: EnemySpec) {
  towards(g, e, 0);
  wish[0] = heading.x; wish[1] = heading.z; wish[2] = spec.run * 0.6; wish[3] = 10; wish[4] = CROWD.air; steer(g, e);
  faceTravel(e); gait(e);
}
/** Keeps her at arm's length of a throw, and shuffles sideways between throws. */
export function keepOff(g: Game, e: number, spec: EnemySpec, near: number, far: number) {
  const d = Mind.dist[e]!, rx = (Transform.x[e]! - ctx.px) / Math.max(d, 0.01), rz = (Transform.z[e]! - ctx.pz) / Math.max(d, 0.01);
  // It does not back out of the picture either.
  const back = (Transform.x[e]! - her.x + Transform.z[e]! - her.z) * Math.SQRT1_2 < VIEW.near - 0.7;
  const inOut = d < near && back ? 1 : d > far ? -1 : 0;
  if (Motion.blocked[e] && ctx.time > Mind.turnAt[e]!) { Mind.side[e] = -Mind.side[e]!; Mind.turnAt[e] = ctx.time + 1; }
  const drift = Math.sin(ctx.time * 0.7 + Model.seed[e]! * 30) > 0.1 ? Mind.side[e]! * 0.7 : 0;
  const mx = rx * inOut + rz * drift, mz = rz * inOut - rx * drift, l = Math.sqrt(mx * mx + mz * mz);
  wish[0] = l > 0.01 ? mx / l : 0; wish[1] = l > 0.01 ? mz / l : 0; wish[2] = l > 0.01 ? spec.walk * (inOut > 0 ? 1.4 : 1) : 0; wish[3] = 7; wish[4] = CROWD.air; steer(g, e);
  facePlayer(e); gait(e);
}

function lob(g: Game, e: number) {
  const d = Mind.dist[e]!;
  const a = spec.attack, t = CHANDLER.flight0 + d * CHANDLER.flightPerMetre;
  facePlayer(e, 4);
  beginAttack(e, Clip.attack, a, SkillId.WaxLob);
  // Some are thrown at you and some at where you are going, so running straight is no answer and neither is standing.
  const lead = g.rng.chance(0.65) ? CHANDLER.lead * (a.windup + t) : 0;
  let x = ctx.px + ctx.pvx * lead, z = ctx.pz + ctx.pvz * lead;
  if (!g.nav.free(x, z, 0.3)) { x = ctx.px; z = ctx.pz; }
  Brain.aimX[e] = x; Brain.aimZ[e] = z; Mind.t0[e] = t;
  setPuddle(strike(g, e, SkillId.WaxLob, TelegraphShape.Circle, x, z, 0, 0, a.reach, 0, a.windup + t, a.damage, a.push, true), CHANDLER.puddleLife, CHANDLER.puddleDps * Fighter.power[e]!, CHANDLER.puddleRadius);
  Brain.cd0[e] = rested(g, e, a) + a.windup; ctx.nextLob = ctx.time + CHANDLER.gap;
}

function ladle(g: Game, e: number) {
  const a = spec.attack2;
  facePlayer(e, 6);
  beginAttack(e, Clip.attack2, a, SkillId.LadleSwipe);
  strike(g, e, SkillId.LadleSwipe, TelegraphShape.Cone, Transform.x[e]!, Transform.z[e]!, Brain.aimX[e]!, Brain.aimZ[e]!, a.reach, a.spread, a.windup, a.damage, a.push, true);
  Brain.cd1[e] = rested(g, e, a);
}

function pouring(g: Game, e: number, fire: FireProjectile) {
  const phase = attackPhase(e);
  halt(e);
  if (phase === 0 && Mind.skill[e] === SkillId.WaxLob) face(e, Brain.aimX[e]!, Brain.aimZ[e]!, 1.5);
  if (phase === 1 && Mind.skill[e] === SkillId.WaxLob) {
    unbind(g, e);
    const t = Mind.t0[e]!, sx = Transform.x[e]! + Math.sin(Transform.rot[e]!) * 0.6, sz = Transform.z[e]! + Math.cos(Transform.rot[e]!) * 0.6, sy = 1.6;
    // Only for the eye: the strike does the hurting when it lands, so this carries no radius and no damage.
    fire(g, SkillId.WaxLob, Side.Dead, e, sx, sy, sz, (Brain.aimX[e]! - sx) / t, (0.5 * CHANDLER.gravity * t * t - sy) / t, (Brain.aimZ[e]! - sz) / t, 0, t, 0, 0);
  }
  if (phase === 3) enter(e, S.Hunt);
}

function flee(g: Game, e: number) {
  backOff(g, e, spec, CHANDLER.far, CHANDLER.fleeRest);
  if (Brain.state[e] !== S.Flee) Brain.cd0[e] = Math.min(Brain.cd0[e]!, ctx.time + 0.4);
}
/** Runs from her for a moment, by the way that is open: until Brain.timer is over or she is `far` off. Not again for `rest` seconds (cd2). */
export function backOff(g: Game, e: number, spec: EnemySpec, far: number, rest: number) {
  const d = Mind.dist[e]!;
  Brain.timer[e] = Brain.timer[e]! - ctx.dt;
  const over = Brain.timer[e]! <= 0 || d > far;
  if (!over && ctx.time > Mind.turnAt[e]!) {
    Mind.turnAt[e] = ctx.time + 0.3;
    if (wayOut(g, e, 2.2, 0)) Mind.heading[e] = Math.atan2(heading.x, heading.z);
    else Brain.timer[e] = 0;
  }
  if (over || Brain.timer[e]! <= 0) { Brain.cd2[e] = ctx.time + rest; enter(e, S.Hunt); return; }
  wish[0] = Math.sin(Mind.heading[e]!); wish[1] = Math.cos(Mind.heading[e]!); wish[2] = spec.run; wish[3] = 16; wish[4] = 0.4; steer(g, e);
  faceTravel(e, 1.4); gait(e);
}


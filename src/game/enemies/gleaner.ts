import { angleDelta } from '../../core/math.ts';
import { play } from '../anim.ts';
import { Anim, Brain, Model, Transform } from '../components.ts';
import { ENEMIES } from '../data/enemies.ts';
import { GLEANER } from '../data/fielddead.ts';
import { HABITS } from '../data/habits.ts';
import type { Game } from '../game.ts';
import { Clip, ModelId, Side, SkillId, TelegraphShape } from '../ids.ts';
import { attackPhase, beginAttack, rested } from './attack.ts';
import { clods, putDown, takes, thief, thieves } from './field.ts';
import { apron, shaken, showered } from './habits.ts';
import { ctx, enter, inView, Mind, S, takeToken } from './mind.ts';
import { face, faceTravel, facePlayer, gait, halt, heading, steer, wayOut, wish } from './move.ts';
import { strike, unbind, type FireProjectile } from './strikes.ts';
import { lured, press } from './tallowed.ts';

const spec = ENEMIES[ModelId.Gleaner]!;

/** Gleaner. cd0: next snatch, cd1: next clod, cd2: next threat, aimX/aimZ: where the clod is going, t0: its flight time, heading and turnAt: which way she runs with it. */
export function gleaner(g: Game, e: number, fire: FireProjectile) {
  const st = Brain.state[e]!;
  if (st === S.Attack) return busy(g, e, fire);
  if (st === S.Fetch) return fetch(g, e);
  if (st === S.MakeOff) return makeOff(g, e);
  const d = Mind.dist[e]!;
  Mind.gait[e] = 1; Mind.speed[e] = spec.run * (0.86 + Model.seed[e]! * 0.28);
  if (lured(g, e)) return;
  if (Mind.direct[e] && !ctx.playerDead) {
    const off = Math.abs(angleDelta(Transform.rot[e]!, Math.atan2(ctx.px - Transform.x[e]!, ctx.pz - Transform.z[e]!)));
    if (d < spec.attack.reach - 0.3 && !showered() && (ctx.lull || ctx.time > Brain.cd0[e]!) && off < 0.4 && takeToken(e)) return snatch(g, e);
    if (d > GLEANER.from && d < GLEANER.to && ctx.time > Brain.cd1[e]! && ctx.time > clods.next && off < 0.6 && inView(e)) {
      if (!apron(g, e)) return clod(g, e);
      Brain.cd1[e] = rested(g, e, spec.attack2) + HABITS.apron.warn; clods.next = ctx.time + GLEANER.gap;
      return;
    }
  }
  press(g, e);
}

function snatch(g: Game, e: number) {
  const a = spec.attack;
  beginAttack(e, Clip.attack, a, SkillId.GleanerSnatch);
  strike(g, e, SkillId.GleanerSnatch, TelegraphShape.Cone, Transform.x[e]!, Transform.z[e]!, Brain.aimX[e]!, Brain.aimZ[e]!, a.reach, a.spread, a.windup, a.damage, a.push, true);
  Brain.cd0[e] = rested(g, e, a) + a.windup + a.recover;
}
/** Picks one up and throws it. Where it breaks is on the floor from now on. */
function clod(g: Game, e: number) {
  const a = spec.attack2, t = GLEANER.flight + Mind.dist[e]! * GLEANER.flightPerMetre, lead = g.rng.chance(0.5) ? GLEANER.lead * (a.windup + t) : 0;
  let x = ctx.px + ctx.pvx * lead, z = ctx.pz + ctx.pvz * lead;
  if (!g.nav.free(x, z, 0.3)) { x = ctx.px; z = ctx.pz; }
  beginAttack(e, Clip.attack2, a, SkillId.GleanerClod);
  Brain.combo[e] = 0; Brain.aimX[e] = x; Brain.aimZ[e] = z; Mind.t0[e] = t;
  strike(g, e, SkillId.GleanerClod, TelegraphShape.Circle, x, z, 0, 0, a.reach, 0, a.windup + t, a.damage, a.push, true);
  Brain.cd1[e] = rested(g, e, a) + a.windup; clods.next = ctx.time + GLEANER.gap;
  // One thing after the other: she does not come in under her own clod.
  Brain.cd0[e] = Math.max(Brain.cd0[e]!, ctx.time + a.windup + t + 0.1);
}
function busy(g: Game, e: number, fire: FireProjectile) {
  const phase = attackPhase(e), throws = Mind.skill[e] === SkillId.GleanerClod;
  halt(e, phase === 0 ? 12 : 8);
  if (throws && phase === 0) face(e, Brain.aimX[e]!, Brain.aimZ[e]!, 2);
  if (throws && phase === 1 && !shaken(g, e, fire, GLEANER.gravity)) {
    unbind(g, e);
    const t = Mind.t0[e]!, sx = Transform.x[e]! + Math.sin(Transform.rot[e]!) * 0.75, sz = Transform.z[e]! + Math.cos(Transform.rot[e]!) * 0.75, sy = 1.25;
    // Only for the eye, like the Chandler's: the strike does the hurting.
    fire(g, SkillId.GleanerClod, Side.Dead, e, sx, sy, sz, (Brain.aimX[e]! - sx) / t, (0.5 * GLEANER.gravity * t * t - sy) / t, (Brain.aimZ[e]! - sz) / t, 0, t, 0, 0);
  }
  if (phase === 3) { enter(e, S.Hunt); Mind.standing[e] = 0; }
}

/** Something lies there. */
function fetch(g: Game, e: number) {
  const s = thief(g, e);
  Brain.timer[e] = Brain.timer[e]! - ctx.dt;
  if (s < 0 || Brain.timer[e]! <= 0) { if (s >= 0) putDown(g, s, false); else enter(e, S.Hunt); return; }
  const dx = thieves.x[s]! - Transform.x[e]!, dz = thieves.z[s]! - Transform.z[e]!, d = Math.sqrt(dx * dx + dz * dz);
  if (d < GLEANER.reach) {
    if (!takes(g, s, e)) { putDown(g, s, false); return; }
    enter(e, S.MakeOff, GLEANER.runs);
    Mind.turnAt[e] = 0; Mind.heading[e] = Math.atan2(Transform.x[e]! - ctx.px, Transform.z[e]! - ctx.pz);
    return;
  }
  wish[0] = dx / d; wish[1] = dz / d; wish[2] = spec.run * 1.25; wish[3] = 14; wish[4] = 0.15; steer(g, e);
  faceTravel(e, 1.5); gait(e);
}
/** Hugs it, and runs from her by the way that is open. */
function makeOff(g: Game, e: number) {
  const s = thief(g, e);
  if (s < 0) { enter(e, S.Hunt); return; }
  Brain.timer[e] = Brain.timer[e]! - ctx.dt;
  if (ctx.time > Mind.turnAt[e]!) {
    Mind.turnAt[e] = ctx.time + 0.3;
    if (wayOut(g, e, 2.4, 0)) { Mind.heading[e] = Math.atan2(heading.x, heading.z); Mind.t1[e] = 0; }
    // Cornered: she looks about her once or twice, and then it is not worth it.
    else Mind.t1[e] = Mind.t1[e]! + 1;
  }
  if (Brain.timer[e]! <= 0 || Mind.dist[e]! > GLEANER.gone || Mind.t1[e]! >= 4 || ctx.playerDead) { Mind.t1[e] = 0; putDown(g, s, false); return; }
  const go = Mind.t1[e] === 0;
  wish[0] = Math.sin(Mind.heading[e]!); wish[1] = Math.cos(Mind.heading[e]!); wish[2] = go ? GLEANER.haste : 0; wish[3] = 16; wish[4] = 0.3; steer(g, e);
  if (go) faceTravel(e, 1.6); else facePlayer(e);
  play(e, Clip.stuck, 1, 0.12, true); Anim.rate[e] = go ? GLEANER.haste / spec.runClip : 0.3;
}

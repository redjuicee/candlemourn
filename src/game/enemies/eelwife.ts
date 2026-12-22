import { Ev } from '../../core/events.ts';
import { Brain, Motion, Transform } from '../components.ts';
import { ENEMIES } from '../data/enemies.ts';
import { EELWIFE } from '../data/weir.ts';
import type { Game } from '../game.ts';
import { net, NetIs } from '../held.ts';
import { Clip, ModelId, SkillId, TelegraphShape } from '../ids.ts';
import { attackPhase, beginAttack, rested } from './attack.ts';
import { backOff, comeCloser, keepOff } from './chandler.ts';
import { ctx, enter, her, inView, Mind, S } from './mind.ts';
import { face, facePlayer, halt } from './move.ts';
import { strike, unbind } from './strikes.ts';
import { herNet, mayThrow, showNet, throwNet } from './weir.ts';

const spec = ENEMIES[ModelId.Eelwife]!;
/** A push of this many metres a second carries her one metre (KNOCK_DECAY in systems/movement.ts). */
const PER_METRE = 8.4;

/** Eelwife. cd0: next throw, cd2: may back off again, aimX/aimZ: which way the net goes, t0: how far, or pulls made, t1: its flight time, count: has reeled this net in. */
export function eelwife(g: Game, e: number) {
  const st = Brain.state[e]!, d = Mind.dist[e]!;
  if (st === S.Attack) { if (Mind.skill[e] === SkillId.NetThrow) throwing(g, e); else reeling(g, e); return; }
  if (caught(g, e)) return reel(e);
  if (st === S.Flee) return backOff(g, e, spec, EELWIFE.far, EELWIFE.backRest);
  const seen = inView(e);
  if (!Mind.direct[e] && !Mind.sees[e] || d > EELWIFE.max || (!seen && d > EELWIFE.backAt)) return comeCloser(g, e, spec);
  if (d < EELWIFE.backAt && ctx.time > Brain.cd2[e]!) {
    enter(e, S.Flee, EELWIFE.backFor);
    Mind.turnAt[e] = 0; Mind.heading[e] = Math.atan2(Transform.x[e]! - ctx.px, Transform.z[e]! - ctx.pz);
    return;
  }
  if (ctx.time > Brain.cd0[e]! && Mind.direct[e] && seen && d < spec.attack.reach - EELWIFE.past && !ctx.playerDead && mayThrow()) return cast(g, e);
  keepOff(g, e, spec, EELWIFE.near, EELWIFE.far);
}
/** Her net is over somebody, and she has not hauled on it yet. */
const caught = (g: Game, e: number) => net.state === NetIs.Over && Mind.count[e] === 0 && herNet(g, e);

/** Swings it round her head. The line it will take is on the floor from now on. */
function cast(g: Game, e: number) {
  const a = spec.attack, t = EELWIFE.flight + Mind.dist[e]! * EELWIFE.flightPerMetre;
  beginAttack(e, Clip.attack, a, SkillId.NetThrow);
  const lead = g.rng.chance(0.6) ? EELWIFE.lead * (a.windup + t) : 0, x = Transform.x[e]!, z = Transform.z[e]!;
  const dx = ctx.px + ctx.pvx * lead - x, dz = ctx.pz + ctx.pvz * lead - z, l = Math.max(0.01, Math.sqrt(dx * dx + dz * dz));
  Brain.aimX[e] = dx / l; Brain.aimZ[e] = dz / l; Mind.t0[e] = Math.min(a.reach - EELWIFE.past, l); Mind.t1[e] = t; Mind.count[e] = 0;
  strike(g, e, SkillId.NetThrow, TelegraphShape.Line, x, z, Brain.aimX[e]!, Brain.aimZ[e]!, Mind.t0[e]! + EELWIFE.past, a.spread, a.windup + t, a.damage, a.push, true);
  showNet(g, e, ctx.time + a.windup, ctx.time + a.windup + t - 1e-6);
  Brain.cd0[e] = rested(g, e, a) + a.windup;
}
function throwing(g: Game, e: number) {
  const phase = attackPhase(e);
  halt(e);
  if (phase === 0) face(e, Transform.x[e]! + Brain.aimX[e]! * 4, Transform.z[e]! + Brain.aimZ[e]! * 4, 2);
  else if (phase === 1) {
    unbind(g, e);
    throwNet(g, e, Transform.x[e]! + Brain.aimX[e]! * Mind.t0[e]!, Transform.z[e]! + Brain.aimZ[e]! * Mind.t0[e]!);
  } else if (caught(g, e)) reel(e);
  else if (phase === 3) enter(e, S.Hunt);
}

/** Hauls, twice, for as long as there is somebody under it. */
function reel(e: number) {
  beginAttack(e, Clip.attack2, spec.attack2, SkillId.NetReel);
  Mind.count[e] = 1; Mind.t0[e] = 0;
}
function reeling(g: Game, e: number) {
  const phase = attackPhase(e), since = ctx.time - (Mind.hitAt[e]! - spec.attack2.windup), n = Mind.t0[e]!;
  halt(e); facePlayer(e);
  if (n < EELWIFE.at.length && since >= EELWIFE.at[n]!) {
    Mind.t0[e] = n + 1;
    if (net.state === NetIs.Over && herNet(g, e)) {
      const dx = Transform.x[e]! - her.x, dz = Transform.z[e]! - her.z, d = Math.max(0.01, Math.sqrt(dx * dx + dz * dz)), by = Math.min(EELWIFE.pull, d - EELWIFE.stop);
      if (by > 0) {
        Motion.kx[her.e] = dx / d * by * PER_METRE; Motion.kz[her.e] = dz / d * by * PER_METRE;
        const k = g.events.emit(Ev.Net, e, her.e, 3, her.x, 0, her.z, by);
        g.events.dx[k] = dx / d; g.events.dz[k] = dz / d;
      }
    }
  }
  if (phase === 3) enter(e, S.Hunt);
}

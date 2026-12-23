import { angleDelta } from '../../core/math.ts';
import { play } from '../anim.ts';
import { Anim, Brain, Model, Transform } from '../components.ts';
import { ENEMIES } from '../data/enemies.ts';
import { EELWIFE, HOLD } from '../data/weir.ts';
import type { Game } from '../game.ts';
import { netted } from '../held.ts';
import { Clip, SkillId, TelegraphShape } from '../ids.ts';
import { attackPhase, beginAttack, rested } from './attack.ts';
import { wring } from './habits.ts';
import { ctx, enter, her, Mind, S, takeToken } from './mind.ts';
import { dash, facePlayer, halt, lurch } from './move.ts';
import { strike } from './strikes.ts';
import { lured, press } from './tallowed.ts';
import { hold, holding, mayHold, touchedHer } from './weir.ts';

/** The Drowned come in like the Tallowed, without the leap. cd0: next slap, cd1: next hold, cd2: next threat. */
export function drowned(g: Game, e: number) {
  const st = Brain.state[e]!;
  if (st === S.Attack) return reaching(g, e);
  if (st === S.Hold) return clinging(g, e);

  const s = ENEMIES[Brain.kind[e]!]!, d = Mind.dist[e]!, onHer = ctx.target === her.e, smells = onHer && netted() && d < EELWIFE.smell;
  lurch(e);
  Mind.speed[e] = s.run * (0.84 + Model.seed[e]! * 0.32) * Mind.gait[e]! * (smells ? EELWIFE.haste : 1);
  // Whoever is under a net is waited for by nobody.
  if (smells) Brain.cd0[e] = Brain.cd0[e]! - ctx.dt * 1.5;
  if (lured(g, e)) return;
  if (Mind.direct[e] && !ctx.playerDead) {
    const off = Math.abs(angleDelta(Transform.rot[e]!, Math.atan2(ctx.px - Transform.x[e]!, ctx.pz - Transform.z[e]!)));
    if (onHer && d < s.attack2.reach - 0.25 && ctx.time > Brain.cd1[e]! && off < 0.3 && mayHold() && takeToken(e)) return grab(g, e);
    if (d < s.attack.reach - 0.3 && (ctx.lull || ctx.time > Brain.cd0[e]!) && off < 0.35 && takeToken(e)) return slap(g, e);
    if (onHer && off < 0.3 && wring(g, e)) return;
  }
  press(g, e);
}

function slap(g: Game, e: number) {
  const a = ENEMIES[Brain.kind[e]!]!.attack;
  beginAttack(e, Clip.attack, a, SkillId.DrownedSlap);
  strike(g, e, SkillId.DrownedSlap, TelegraphShape.Cone, Transform.x[e]!, Transform.z[e]!, Brain.aimX[e]!, Brain.aimZ[e]!, a.reach, a.spread, a.windup, a.damage, a.push, true);
  Brain.cd0[e] = rested(g, e, a) + a.windup + a.recover;
}
function grab(g: Game, e: number) {
  const a = ENEMIES[Brain.kind[e]!]!.attack2;
  beginAttack(e, Clip.attack2, a, SkillId.DrownedHold);
  strike(g, e, SkillId.DrownedHold, TelegraphShape.Cone, Transform.x[e]!, Transform.z[e]!, Brain.aimX[e]!, Brain.aimZ[e]!, a.reach, a.spread, a.windup, a.damage, a.push, true);
  Brain.cd1[e] = rested(g, e, a);
  Brain.cd0[e] = Math.max(Brain.cd0[e]!, ctx.time + a.windup + a.recover + 0.4);
}

function reaching(g: Game, e: number) {
  const phase = attackPhase(e);
  const dx = ctx.px - Transform.x[e]!, dz = ctx.pz - Transform.z[e]!;
  if (phase === 0 && Mind.skill[e] === SkillId.DrownedHold && Mind.hitAt[e]! - ctx.time < HOLD.stepFor && dx * Brain.aimX[e]! + dz * Brain.aimZ[e]! > HOLD.near + 0.15) dash(e, Brain.aimX[e]!, Brain.aimZ[e]!, HOLD.step / HOLD.stepFor);
  else halt(e, phase === 0 ? 12 : 8);
  // The arms have shut round somebody, and it was her.
  if (phase === 1 && Mind.skill[e] === SkillId.DrownedHold && touchedHer(e) && hold(g, e)) { enter(e, S.Hold, 0); return; }
  if (phase === 3) { enter(e, S.Hunt); Mind.standing[e] = 0; }
}

/** Hangs on and is dragged along. weir.ts says when it is over. */
function clinging(g: Game, e: number) {
  if (!holding(g, e)) { enter(e, S.Hunt); Mind.standing[e] = 0; Brain.cd0[e] = Math.max(Brain.cd0[e]!, ctx.time + 0.6); return; }
  Brain.timer[e] = Brain.timer[e]! + ctx.dt;
  if (Brain.timer[e]! > 0.15 && Anim.clip[e] !== Clip.stuck) play(e, Clip.stuck, 1, 0.1, true);
  const dx = her.x - Transform.x[e]!, dz = her.z - Transform.z[e]!, d = Math.sqrt(dx * dx + dz * dz);
  if (d > HOLD.near + 0.08) dash(e, dx / d, dz / d, Math.min(HOLD.drag, (d - HOLD.near) * 9)); else halt(e, 20);
  facePlayer(e, 1.6);
}

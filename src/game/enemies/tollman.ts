import { angleDelta } from '../../core/math.ts';
import { Ev } from '../../core/events.ts';
import { clipLength, play } from '../anim.ts';
import { Anim, Brain, Health, Transform } from '../components.ts';
import { ENEMIES, TOLLMAN } from '../data/enemies.ts';
import type { Game } from '../game.ts';
import { Clip, ModelId, SkillId, TelegraphShape } from '../ids.ts';
import { attackPhase, beginAttack, rested } from './attack.ts';
import { ctx, enter, Mind, S, takeToken } from './mind.ts';
import { face, faceTravel, gait, halt, heading, move, towards } from './move.ts';
import { strike } from './strikes.ts';

const spec = ENEMIES[ModelId.Tollman]!;

/** Tollman. cd0: next blow of any kind, cd1: next sweep, combo: slams since it was last stuck. */
export function tollman(g: Game, e: number, d: number) {
  if (Brain.state[e] === S.Stuck) {
    halt(e);
    Brain.timer[e] = Brain.timer[e]! - ctx.dt;
    if (Brain.timer[e]! <= 0) { Health.armor[e] = spec.armor; Brain.combo[e] = 0; Brain.cd0[e] = ctx.time + 0.5; enter(e, S.Hunt); }
    return;
  }
  if (Brain.state[e] === S.Attack) return striking(g, e);

  const togo = towards(g, e, ctx.px, ctx.pz), near = Mind.direct[e] === 1 && d < TOLLMAN.standOff;
  move(g, e, heading.x, heading.z, near ? 0 : Math.min(spec.run, 0.3 + (togo - TOLLMAN.standOff) * 2), 5, 0.35);
  if (d < 6 && Mind.direct[e]) face(e, ctx.px, ctx.pz); else faceTravel(e);
  gait(e);
  footfall(g, e);

  if (!Mind.direct[e] || ctx.playerDead || ctx.time < Brain.cd0[e]!) return;
  const off = Math.abs(angleDelta(Transform.rot[e]!, Math.atan2(ctx.px - Transform.x[e]!, ctx.pz - Transform.z[e]!)));
  // In close or at its side it sweeps; in front of it, the clapper comes down.
  if (d < spec.attack2.reach - 0.4 && ctx.time > Brain.cd1[e]! && (off > 0.6 || d < 1.9) && off < 1.6 && takeToken(e)) {
    const a = spec.attack2;
    beginAttack(e, Clip.attack2, a, SkillId.TollSweep);
    strike(g, e, SkillId.TollSweep, TelegraphShape.Cone, Transform.x[e]!, Transform.z[e]!, Brain.aimX[e]!, Brain.aimZ[e]!, a.reach, a.spread, a.windup, a.damage, a.push, true);
    Brain.cd1[e] = rested(g, a) + a.windup; Brain.cd0[e] = ctx.time + a.windup + a.recover + 0.3;
  } else if (d < TOLLMAN.slamAhead + spec.attack.reach - 0.4 && off < 0.4 && takeToken(e)) {
    const a = spec.attack;
    beginAttack(e, Clip.attack, a, SkillId.TollSlam);
    strike(g, e, SkillId.TollSlam, TelegraphShape.Circle, slamX(e), slamZ(e), Brain.aimX[e]!, Brain.aimZ[e]!, a.reach, 0, a.windup, a.damage, a.push, true);
    Brain.cd0[e] = rested(g, a) + a.windup;
  }
}
const slamX = (e: number) => Transform.x[e]! + Brain.aimX[e]! * TOLLMAN.slamAhead;
const slamZ = (e: number) => Transform.z[e]! + Brain.aimZ[e]! * TOLLMAN.slamAhead;

function striking(g: Game, e: number) {
  const phase = attackPhase(e), slam = Mind.skill[e] === SkillId.TollSlam;
  halt(e);
  if (phase === 1) {
    const k = g.events.emit(Ev.Shake, e, -1, 0, Transform.x[e], 0, Transform.z[e], slam ? 0.5 : 0.2);
    g.events.w[k] = slam ? 0.35 : 0.2;
    if (slam) {
      Brain.combo[e] = Brain.combo[e]! + 1;
      strike(g, e, SkillId.TollSlam, TelegraphShape.Ring, slamX(e), slamZ(e), 0, 0, TOLLMAN.waveOuter, spec.attack.reach, TOLLMAN.waveDelay, TOLLMAN.waveDamage, TOLLMAN.wavePush, false);
      if (Brain.combo[e]! >= TOLLMAN.slams) {
        enter(e, S.Stuck, TOLLMAN.stuck);
        Health.armor[e] = TOLLMAN.stuckArmor;
        play(e, Clip.stuck, 1, 0.15, true);
        return;
      }
    }
  }
  if (phase === 3) enter(e, S.Hunt);
}

/** Two heavy steps a stride. */
function footfall(g: Game, e: number) {
  if (Anim.clip[e] !== Clip.walk) return;
  const half = Anim.time[e]! < clipLength[ModelId.Tollman]![Clip.walk]! * 0.5 ? 0 : 1;
  if (half === Mind.count[e]) return;
  Mind.count[e] = half;
  g.events.emit(Ev.Step, e, -1, half, Transform.x[e], 0, Transform.z[e], 1);
}

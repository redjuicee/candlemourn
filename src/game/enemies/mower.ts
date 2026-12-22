import { angleDelta } from '../../core/math.ts';
import { Ev } from '../../core/events.ts';
import { play } from '../anim.ts';
import { Brain, Health, Motion, Transform } from '../components.ts';
import { fell } from '../corn.ts';
import { ENEMIES } from '../data/enemies.ts';
import { MOWER } from '../data/fielddead.ts';
import type { Game } from '../game.ts';
import { Clip, ModelId, SkillId, TelegraphShape } from '../ids.ts';
import { attackPhase, beginAttack, rested } from './attack.ts';
import { ctx, enter, Mind, S, takeToken } from './mind.ts';
import { dash, facePlayer, faceTravel, gait, halt, heading, move, towards } from './move.ts';
import { strike } from './strikes.ts';

const spec = ENEMIES[ModelId.Mower]!;
/** One, two, and the wide one. */
const SWINGS = [spec.attack, spec.attack2, MOWER.three] as const, CLIPS = [Clip.attack, Clip.attack2, Clip.reach] as const, SKILLS = [SkillId.MowerOne, SkillId.MowerTwo, SkillId.MowerThree] as const;

/** Mower. cd0: when he begins again, combo: which of the three. Once he has begun he goes on to the end, whoever is still there: that is how it is learnt. That he is weak from behind is in damage.ts. */
export function mower(g: Game, e: number) {
  const d = Mind.dist[e]!;
  if (Brain.state[e] === S.Stuck) {
    halt(e);
    Brain.timer[e] = Brain.timer[e]! - ctx.dt;
    if (Brain.timer[e]! <= 0) { Health.armor[e] = spec.armor; Brain.combo[e] = 0; Brain.cd0[e] = rested(g, e, spec.attack); enter(e, S.Hunt); }
    return;
  }
  if (Brain.state[e] === S.Attack) return reaping(g, e);

  towards(g, e, 0);
  // Like the others of his size: he stops short of her only when nothing stands between them.
  const open = Mind.direct[e] === 1, near = open && d < MOWER.standOff, slow = open ? 0.3 + (heading.left - MOWER.standOff) * 2 : spec.run;
  move(g, e, heading.x, heading.z, near ? 0 : Math.min(spec.run, slow), 5, 0.35);
  if (d < 7 && open) facePlayer(e); else faceTravel(e);
  gait(e);
  if (!open || ctx.playerDead || ctx.time < Brain.cd0[e]!) return;
  const off = Math.abs(angleDelta(Transform.rot[e]!, Math.atan2(ctx.px - Transform.x[e]!, ctx.pz - Transform.z[e]!)));
  if (d < spec.attack.reach - 0.4 && off < 0.6 && takeToken(e)) swing(g, e, 0);
}

function swing(g: Game, e: number, n: number) {
  const a = SWINGS[n]!, x = Transform.x[e]!, z = Transform.z[e]!;
  Brain.combo[e] = n;
  beginAttack(e, CLIPS[n]!, a, SKILLS[n]!);
  // He comes along with the second and the third: they are drawn from where he will stand.
  const by = n > 0 ? MOWER.step : 0, sx = x + Brain.aimX[e]! * by, sz = z + Brain.aimZ[e]! * by, go = by > 0 && g.nav.lineClear(x, z, sx, sz, Motion.radius[e]! * 0.8);
  Mind.t0[e] = go ? by : 0;
  strike(g, e, SKILLS[n]!, n === 2 ? TelegraphShape.Circle : TelegraphShape.Cone, go ? sx : x, go ? sz : z, Brain.aimX[e]!, Brain.aimZ[e]!, a.reach, a.spread, a.windup, a.damage, a.push, true);
}

function reaping(g: Game, e: number) {
  const phase = attackPhase(e), n = Brain.combo[e]!;
  if (phase === 0 && Mind.t0[e]! > 0 && Mind.hitAt[e]! - ctx.time < MOWER.stepFor) dash(e, Brain.aimX[e]!, Brain.aimZ[e]!, Mind.t0[e]! / MOWER.stepFor);
  else halt(e, phase === 0 ? 14 : 20);
  if (phase === 1) {
    const x = Transform.x[e]!, z = Transform.z[e]!, k = g.events.emit(Ev.Shake, e, -1, 0, x, 0, z, n === 2 ? 0.4 : 0.18);
    g.events.w[k] = n === 2 ? 0.3 : 0.18;
    if (n === 2) fell(g, x, z, MOWER.three.reach); else fell(g, x + Brain.aimX[e]! * 1.6, z + Brain.aimZ[e]! * 1.6, 2);
  }
  // He turns between them, not in them.
  if (phase === 2 && n < 2) facePlayer(e, 2);
  if (phase !== 3) return;
  if (n < 2) { swing(g, e, n + 1); return; }
  enter(e, S.Stuck, MOWER.stuck);
  Health.armor[e] = MOWER.stuckArmor;
  play(e, Clip.stuck, 1, 0.15, true);
}

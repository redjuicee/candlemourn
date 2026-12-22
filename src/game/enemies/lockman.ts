import { angleDelta } from '../../core/math.ts';
import { Ev } from '../../core/events.ts';
import { Brain, Health, Motion, Transform } from '../components.ts';
import { ENEMIES, type AttackSpec } from '../data/enemies.ts';
import { LOCKMAN } from '../data/weir.ts';
import type { Game } from '../game.ts';
import { hook, netted } from '../held.ts';
import { Clip, ModelId, SkillId, TelegraphShape } from '../ids.ts';
import { attackPhase, beginAttack, rested } from './attack.ts';
import { ctx, enter, her, inView, Mind, S, takeToken } from './mind.ts';
import { dash, facePlayer, faceTravel, gait, halt, heading, move, towards } from './move.ts';
import { strike } from './strikes.ts';
import { mayHook, touchedHer } from './weir.ts';

const spec = ENEMIES[ModelId.Lockman]!;

/** Lockman. cd0: next blow of any kind, cd1: next thrust, t0: metres he comes along with it. That he is weak from behind is in damage.ts. */
export function lockman(g: Game, e: number) {
  const d = Mind.dist[e]!;
  if (Brain.state[e] === S.Attack) return striking(g, e);

  towards(g, e, 0);
  // Like the Tollman: he stops short of her only when nothing stands between them.
  const open = Mind.direct[e] === 1, near = open && d < LOCKMAN.standOff, slow = open ? 0.3 + (heading.left - LOCKMAN.standOff) * 2 : spec.run;
  move(g, e, heading.x, heading.z, near ? 0 : Math.min(spec.run, slow), 5, 0.35);
  if (d < 8 && open) facePlayer(e); else faceTravel(e);
  gait(e);

  // Nobody is beaten who cannot get out of the way.
  if (!open || ctx.playerDead || ctx.time < Brain.cd0[e]! || (netted() && ctx.target === her.e)) return;
  const off = Math.abs(angleDelta(Transform.rot[e]!, Math.atan2(ctx.px - Transform.x[e]!, ctx.pz - Transform.z[e]!)));
  if (d < spec.attack.reach - 0.4 && off < 1 && takeToken(e)) {
    begin(g, e, spec.attack, Clip.attack, SkillId.HookSweep);
    Brain.cd0[e] = rested(g, e, spec.attack) + spec.attack.windup;
  } else if (d > LOCKMAN.thrustFrom && d < spec.attack2.reach - 0.5 && off < 0.12 && ctx.time > Brain.cd1[e]! && inView(e) && takeToken(e)) {
    const a = spec.attack2;
    beginAttack(e, Clip.attack2, a, SkillId.HookPull);
    Mind.t0[e] = Math.max(0, Math.min(a.reach, d + 0.4) - LOCKMAN.hook);
    strike(g, e, SkillId.HookPull, TelegraphShape.Line, Transform.x[e]!, Transform.z[e]!, Brain.aimX[e]!, Brain.aimZ[e]!, a.reach, a.spread, a.windup, a.damage, a.push, true);
    Brain.cd1[e] = rested(g, e, a) + a.windup; Brain.cd0[e] = ctx.time + a.windup + a.recover + 0.3;
  }
}
function begin(g: Game, e: number, a: AttackSpec, clip: number, skill: number) {
  beginAttack(e, clip, a, skill);
  strike(g, e, skill, TelegraphShape.Cone, Transform.x[e]!, Transform.z[e]!, Brain.aimX[e]!, Brain.aimZ[e]!, a.reach, a.spread, a.windup, a.damage, a.push, true);
}

function striking(g: Game, e: number) {
  const phase = attackPhase(e), skill = Mind.skill[e]!, left = Mind.hitAt[e]! - ctx.time;
  if (skill === SkillId.HookPull && phase === 0 && left < LOCKMAN.stride && Mind.t0[e]! > 0) dash(e, Brain.aimX[e]!, Brain.aimZ[e]!, Mind.t0[e]! / LOCKMAN.stride);
  else halt(e, phase === 0 ? 14 : 10);
  if (phase === 1) {
    const k = g.events.emit(Ev.Shake, e, -1, 0, Transform.x[e], 0, Transform.z[e], 0.22);
    g.events.w[k] = 0.2;
    if (skill === SkillId.HookPull && touchedHer(e) && mayHook()) { hook.by = g.world.ref(e); hook.until = ctx.time + LOCKMAN.fetchFor; hook.from = ctx.time; }
  }
  if (phase > 0 && hook.by !== 0 && hook.by === g.world.ref(e)) { fetch(g, e); return; }
  if (phase === 3) enter(e, S.Hunt);
}

/** She is on the hook, until she is in front of him or her step takes her off it. */
function fetch(g: Game, e: number) {
  const p = her.e, dx = Transform.x[e]! - her.x, dz = Transform.z[e]! - her.z, d = Math.max(0.01, Math.sqrt(dx * dx + dz * dz));
  const free = Health.invuln[p]! > ctx.time || ctx.playerDead, here = d <= LOCKMAN.stop + 0.1;
  if (!free && !here && ctx.time < hook.until) {
    const v = Math.min(LOCKMAN.fetch, (d - LOCKMAN.stop) / ctx.dt);
    Motion.kx[p] = dx / d * v; Motion.kz[p] = dz / d * v;
    return;
  }
  hook.by = 0; Motion.kx[p] = 0; Motion.kz[p] = 0;
  if (free || d > LOCKMAN.blow.reach + 0.6) return;
  // And then the short one. He turns to her with it, no more than he can in that time, and it is on the floor like every other.
  Transform.rot[e] = Math.atan2(-dx, -dz);
  begin(g, e, LOCKMAN.blow, Clip.attack, SkillId.HookBlow);
  Brain.cd0[e] = rested(g, e, LOCKMAN.blow) + LOCKMAN.blow.windup;
}

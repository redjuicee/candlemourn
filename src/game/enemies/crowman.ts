import { Ev } from '../../core/events.ts';
import { play } from '../anim.ts';
import { birds } from '../birds.ts';
import { Anim, Brain, Health, Model, Motion, Transform } from '../components.ts';
import { ENEMIES } from '../data/enemies.ts';
import { CROWMAN } from '../data/fielddead.ts';
import type { Game } from '../game.ts';
import { Clip, ModelId, SkillId, TelegraphShape } from '../ids.ts';
import { attackPhase, beginAttack, rested } from './attack.ts';
import { ctx, enter, her, inView, Mind, S, takeToken } from './mind.ts';
import { dash, facePlayer, faceTravel, halt, heading, move, towards } from './move.ts';
import { strike } from './strikes.ts';
import { touchedHer } from './weir.ts';

const spec = ENEMIES[ModelId.Crowman]!, FACED = Math.cos(CROWMAN.look);
const POSES = [Clip.idle, Clip.speak, Clip.circle, Clip.snuffout] as const;
const posed = (clip: number) => clip === POSES[0] || clip === POSES[1] || clip === POSES[2] || clip === POSES[3];

/** Whether she has her eyes on it: it is in the picture, nothing stands between them, and she faces it. */
export function watched(e: number): boolean {
  if (!Mind.sees[e] || ctx.playerDead || !inView(e)) return false;
  const dx = Transform.x[e]! - her.x, dz = Transform.z[e]! - her.z, d = Math.sqrt(dx * dx + dz * dz);
  return d < 0.05 || (dx * her.fx + dz * her.fz) / d > FACED;
}

/** Crowman. cd0: next blow, cd1: next birds, count: it is one of those who are about (field.ts), t0: 1 when it would like to send up the birds next. Its flame is out until it has been found out. */
export function crowman(g: Game, e: number) {
  if (Model.flame[e] === 0 && Health.hp[e]! < Health.max[e]!) Model.flame[e] = 1;
  if (Brain.state[e] === S.Attack) return striking(g, e);
  const d = Mind.dist[e]!, up = Mind.count[e] === 1;
  if (up && Mind.direct[e] && !ctx.playerDead && ctx.time > Brain.cd0[e]! && inView(e)) {
    const flock = Mind.t0[e] === 1 && ctx.time > Brain.cd1[e]! && ctx.time > birds.peace;
    if (d < CROWMAN.strike && takeToken(e)) return blow(g, e, flock);
  }
  if (!up || watched(e)) return still(e);
  towards(g, e, 0);
  if (Mind.direct[e] && d < CROWMAN.stand) { still(e); return; }
  // A start, a stop, a start.
  const go = (ctx.time * CROWMAN.beat + Model.seed[e]!) % 1 < CROWMAN.go;
  move(g, e, heading.x, heading.z, go ? spec.run : 0, 70, 0.3);
  if (Mind.direct[e]) facePlayer(e); else faceTravel(e);
  play(e, Clip.run, 1, 0.05, true);
  Anim.rate[e] = go ? spec.run / spec.runClip : 0;
}

/** Stands in one of the four poses, and has always stood there. */
function still(e: number) {
  dash(e, 0, 0, 0);
  const clip = Anim.clip[e]!;
  if (posed(clip) || (clip === Clip.hit && !Anim.done[e])) return;
  const d = Mind.dist[e]!, P = CROWMAN.poses;
  play(e, d > P[0] ? POSES[0] : d > P[1] ? POSES[1] : d > P[2] ? POSES[2] : POSES[3], 1, 0.1, true);
}

function blow(g: Game, e: number, flock: boolean) {
  const x = Transform.x[e]!, z = Transform.z[e]!;
  Model.flame[e] = 1;
  Transform.rot[e] = Math.atan2(ctx.px - x, ctx.pz - z);
  const a = flock ? spec.attack2 : spec.attack, skill = flock ? SkillId.CrowmanBirds : SkillId.CrowmanStrike;
  beginAttack(e, flock ? Clip.attack2 : Clip.attack, a, skill);
  if (flock) { strike(g, e, skill, TelegraphShape.Circle, x, z, Brain.aimX[e]!, Brain.aimZ[e]!, a.reach, 0, a.windup, a.damage, a.push, true); Brain.cd1[e] = rested(g, e, a) + a.windup; birds.peace = ctx.time + CROWMAN.birdsRest; }
  else strike(g, e, skill, TelegraphShape.Cone, x, z, Brain.aimX[e]!, Brain.aimZ[e]!, a.reach, a.spread, a.windup, a.damage, a.push, true);
  Brain.cd0[e] = (flock ? ctx.time + a.recover + 0.8 : rested(g, e, a)) + a.windup;
  Mind.t0[e] = g.rng.chance(CROWMAN.birds) ? 1 : 0;
}

function striking(g: Game, e: number) {
  const phase = attackPhase(e), flock = Mind.skill[e] === SkillId.CrowmanBirds;
  if (!flock && phase === 0 && Mind.hitAt[e]! - ctx.time < CROWMAN.hopFor && (ctx.px - Transform.x[e]!) * Brain.aimX[e]! + (ctx.pz - Transform.z[e]!) * Brain.aimZ[e]! > Motion.radius[e]! + ctx.pr + 0.3) dash(e, Brain.aimX[e]!, Brain.aimZ[e]!, CROWMAN.hop / CROWMAN.hopFor);
  else halt(e, 20);
  if (flock && phase === 1) {
    g.events.emit(Ev.Birds, e, -1, 0, Transform.x[e], 1.7, Transform.z[e], spec.attack2.reach);
    if (touchedHer(e)) {
      birds.from = ctx.time; birds.until = ctx.time + CROWMAN.darkFor;
      const k = g.events.emit(Ev.Birds, e, her.e, 1, her.x, 1.7, her.z, CROWMAN.dark);
      g.events.w[k] = CROWMAN.darkFor;
    }
  }
  if (phase === 3) enter(e, S.Hunt);
}

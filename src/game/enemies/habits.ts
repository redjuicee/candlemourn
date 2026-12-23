/** The two habits of data/habits.ts: who may, when, and how the body does it. */
import { strengthOf } from '../almanack.ts';
import { play } from '../anim.ts';
import { TAU } from '../../core/math.ts';
import { Brain, Transform } from '../components.ts';
import { HABITS } from '../data/habits.ts';
import type { Game } from '../game.ts';
import { Clip, ModelId, SkillId, TelegraphShape } from '../ids.ts';
import { beginAttack } from './attack.ts';
import { ctx, inView, Mind, takeToken } from './mind.ts';
import { strike } from './strikes.ts';

/** When the next of each may begin, whoever it is. */
const next = new Float64Array(2);
export function resetHabits() { next.fill(0); }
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

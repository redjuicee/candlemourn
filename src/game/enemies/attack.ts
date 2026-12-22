import { Anim, Brain, Model, Transform } from '../components.ts';
import type { AttackSpec } from '../data/enemies.ts';
import type { Game } from '../game.ts';
import { play } from '../anim.ts';
import { ctx, dropToken, enter, Mind, S } from './mind.ts';
import { cancelStrikes } from './strikes.ts';

/** Starts an attack clip so that its contact comes exactly at the end of the windup. */
export function beginAttack(e: number, clip: number, a: AttackSpec, skill: number) {
  play(e, clip, a.contact / a.windup, 0.08, false, true);
  Mind.hitAt[e] = ctx.time + a.windup; Mind.endAt[e] = ctx.time + a.windup + a.recover; Mind.skill[e] = skill; Mind.landed[e] = 0;
  Brain.aimX[e] = Math.sin(Transform.rot[e]!); Brain.aimZ[e] = Math.cos(Transform.rot[e]!);
  enter(e, S.Attack);
}

/** Common part of the attack state. Returns 0 while winding up, 1 on the step it lands, 2 afterwards, 3 when it is over. */
export function attackPhase(e: number): 0 | 1 | 2 | 3 {
  if (ctx.time < Mind.hitAt[e]!) return 0;
  if (!Mind.landed[e]) {
    Mind.landed[e] = 1; Anim.rate[e] = 1;
    dropToken(e);
    return 1;
  }
  return ctx.time >= Mind.endAt[e]! ? 3 : 2;
}

/** Drops whatever it was doing to somebody. */
export function interrupt(g: Game, e: number) {
  if ((Brain.state[e] === S.Attack && ctx.time < Mind.hitAt[e]!) || Brain.state[e] === S.Call) cancelStrikes(g, e);
  dropToken(e);
}

/** The body warms up as a blow comes. */
export function warm(e: number) {
  const t = (Brain.state[e] === S.Attack && ctx.time < Mind.hitAt[e]!) || Brain.state[e] === S.Call ? 1 : Mind.ember[e]!;
  Model.glow[e] = Model.glow[e]! + (t - Model.glow[e]!) * Math.min(1, ctx.dt * (t === 1 ? 5 : 8));
}

export const rested = (g: Game, e: number, a: AttackSpec) => g.time + g.rng.range(a.rest0, a.rest1) * Mind.rest[e]! / ctx.speed;

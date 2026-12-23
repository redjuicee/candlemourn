import { play } from '../anim.ts';
import { Brain, Model, Motion, Transform } from '../components.ts';
import { ENEMIES } from '../data/enemies.ts';
import { MAX_ENTITIES } from '../../core/ecs.ts';
import type { Game } from '../game.ts';
import { Clip } from '../ids.ts';
import { ctx, enter, Mind, S } from './mind.ts';
import { face, faceTravel, gait, halt, steer, wish } from './move.ts';

/**
 * One of the dead with something to do that is not her (docs/PLACES.md, small jobs): it goes somewhere and stands at it. Whoever gave
 * it the errand reads `there` and does what comes of it. A blow, or her coming too near, and it has forgotten what it was about.
 */
export const errand = {
  /** What it is about (the job's own numbers, 0 none), which of them it means, where that is, and how near is there. */
  what: new Uint8Array(MAX_ENTITIES), which: new Int16Array(MAX_ENTITIES), x: new Float32Array(MAX_ENTITIES), z: new Float32Array(MAX_ENTITIES), near: new Float32Array(MAX_ENTITIES),
  /** Whether it stands there now, and until when it is not to be asked again. */
  there: new Uint8Array(MAX_ENTITIES), not: new Float32Array(MAX_ENTITIES),
  /** Nearer than this she is more interesting, unless it is `busy`: then only a blow helps. */
  shy: new Float32Array(MAX_ENTITIES), fast: new Float32Array(MAX_ENTITIES),
};
/** How long one that was disturbed keeps to her. */
const SULKS = 3.5;

/** Whether this one could be sent: up, after her, and in no blow. */
export const idle = (g: Game, e: number) => Brain.state[e] === S.Hunt && !Brain.token[e] && g.time >= errand.not[e]!;

/** Sends one. `shy`: how near she may come before it turns on her; `fast`: times its running speed. */
export function send(e: number, what: number, which: number, x: number, z: number, near: number, shy: number, fast: number) {
  errand.what[e] = what; errand.which[e] = which; errand.x[e] = x; errand.z[e] = z; errand.near[e] = near; errand.shy[e] = shy; errand.fast[e] = fast; errand.there[e] = 0;
  Mind.standing[e] = 0; Mind.ring[e] = -1;
  enter(e, S.Errand);
}
/** Back to her, and for a while not to be asked again. */
export function giveUp(g: Game, e: number, sulks = SULKS) {
  errand.what[e] = 0; errand.there[e] = 0; errand.not[e] = g.time + sulks; Mind.sensed[e] = g.time;
  enter(e, S.Hunt);
}
/** For one that has just been made. */
export function noErrand(e: number) { errand.what[e] = errand.there[e] = 0; errand.not[e] = 0; }

/** One step of it (enemies/index.ts). */
export function runErrand(g: Game, e: number, wounded: boolean) {
  if (wounded || (!ctx.playerDead && Mind.dist[e]! < errand.shy[e]!)) { giveUp(g, e); return; }
  Mind.sensed[e] = g.time;
  const dx = errand.x[e]! - Transform.x[e]!, dz = errand.z[e]! - Transform.z[e]!, d = Math.sqrt(dx * dx + dz * dz), s = ENEMIES[Brain.kind[e]!]!;
  if (d > errand.near[e]! + (errand.there[e] ? 0.5 : 0)) {
    errand.there[e] = 0;
    // Round a trunk rather than against it.
    if (Motion.blocked[e]) { if (g.time > Mind.turnAt[e]!) Mind.side[e] = -Mind.side[e]!; Mind.turnAt[e] = g.time + 0.7; }
    const over = g.time < Mind.turnAt[e]! ? 1.1 * Mind.side[e]! : 0, l = d * Math.sqrt(1 + over * over);
    wish[0] = (dx - dz * over) / l; wish[1] = (dz + dx * over) / l; wish[2] = s.run * errand.fast[e]! * (0.9 + Model.seed[e]! * 0.2); wish[3] = 10; wish[4] = 0.15;
    steer(g, e); faceTravel(e, 1); gait(e);
    return;
  }
  errand.there[e] = 1;
  halt(e, 10); face(e, errand.x[e]!, errand.z[e]!, 0.8);
  play(e, Clip.attack, 0.5, 0.25, true);
}

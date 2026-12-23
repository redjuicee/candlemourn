/**
 * What a small job is (docs/JOBS.md). The frame around it is systems/jobs.ts: it gives her three kindnesses, then calls `enter` once and `step` sixty
 * times a second until `done` says something other than 0. A job keeps its own state in one object at the top of its file and clears it in `enter`.
 * Rules as everywhere: no allocation in step, numbers in data/jobs.ts, words in words/jobs.ts, dice from g.rng.
 */
import type { JobId } from '../data/jobs.ts';
import { JOBS } from '../data/jobs.ts';
import { Ev } from '../../core/events.ts';
import { Corpse, Fighter, Health, Transform } from '../components.ts';
import { spawnEnemy, wake } from '../enemies/index.ts';
import type { Game } from '../game.ts';
import type { AreaId } from '../ids.ts';

export interface Job {
  id: JobId; area: AreaId;
  /** It has no end but hers: when she goes out, or goes home, it is over and paid by how long it was. */
  endless?: boolean;
  /** She chooses no kindnesses first (the Long Way Home: those behind her are that). */
  plain?: boolean;
  /** It is no work at all and pays nothing: `close` writes down what came of it, once `done` says so (the Night of the Notice). */
  own?: boolean; close?(g: Game): void;
  /** Once it is over, or she has gone home early (won: false): writes its own numbers into the register and says how many pennies there were besides. */
  reckon?(g: Game, won: boolean): number;
  /** Once before the first step, while the page still loads: whatever stands there from the start (the gate, the lanterns that are out). */
  init?(g: Game): void;
  /** She has her three kindnesses, and it begins. */
  enter(g: Game): void;
  step(g: Game, dt: number): void;
  /** Fills in level.job: `goal` (index into words/jobs.ts JOB_WORDS[id].goals), `n` and `of` for its # and %, `bar` 0..1, and `danger` 0..1 for a second bar, or -1. */
  goal(g: Game): void;
  /** 0 it goes on, 1 done, -1 lost. That she has gone out the frame sees for itself. */
  done(g: Game): number;
  /** 0 to 100, once it is done: JOBS.well and JOBS.very say what is well and very well. Kept as her best. */
  score(g: Game): number;
}

/** Ev.Job, by `c`: 0 it begins (b: JobId), 1 a line to say (b: index into JOB_WORDS[id].says), 2 done (b: stubs), 3 lost, 4 here comes one of the job's `bigs` (a: who, b: which), and from 10 on whatever a job has to show or sound of its own (a, x, y, z, v, w as that job says). */
export const JobNews = { Begins: 0, Says: 1, Done: 2, Lost: 3, Who: 4, Own: 10 } as const;
export const say = (g: Game, line: number) => { g.events.emit(Ev.Job, -1, line, JobNews.Says); };

const spot = new Float32Array(2);
/** One of the dead as heavy as the round, awake after `delay` seconds. Returns the entity or -1. */
export function bring(g: Game, model: number, x: number, z: number, pack = -1, delay = 0, hp = 1, power = 1): number {
  if (!g.nav.nearestFree(x, z, 0.8, spot)) { spot[0] = x; spot[1] = z; }
  const p = g.player, k = g.run.round - 1, e = spawnEnemy(g, model, spot[0]!, spot[1]!, Math.atan2(Transform.x[p]! - spot[0]!, Transform.z[p]! - spot[1]!), pack, 'idle', JOBS.level);
  if (e < 0) return -1;
  Health.hp[e] = Health.max[e] = Health.max[e]! * JOBS.hp[k]! * hp; Fighter.power[e] = Fighter.power[e]! * JOBS.power[k]! * power;
  if (delay >= 0) wake(g, e, delay);
  return e;
}
/** Alive, and not on the way out. */
export const stands = (g: Game, e: number) => e >= 0 && g.world.isAlive(e) && !g.world.has(e, Corpse);

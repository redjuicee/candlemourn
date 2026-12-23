/** The Long Way Home (docs/LONGWAY.md). Only the ground of it so far (world/longway.ts): every gate stands open, and it is over at the top of the hill. */
import { Transform } from '../components.ts';
import { JobId } from '../data/jobs.ts';
import type { Game } from '../game.ts';
import { AreaId } from '../ids.ts';
import type { Job } from './job.ts';

export const homeJob: Job = {
  id: JobId.Home, area: AreaId.Field,
  /** The windows at the top are dark until somebody is home. */
  init(g: Game) { for (const l of g.level.arenaLamps) l.lit = false; },
  enter(g: Game) { for (let i = 0; i < g.dungeon.gates.length; i++) { g.level.gatesOpen[i] = 1; g.nav.setGate(i, true); } },
  step() {},
  goal(g: Game) { const j = g.level.job!; j.goal = 0; j.danger = -1; },
  done(g: Game) { const h = g.dungeon.road!.hill, p = g.player; return Math.hypot(Transform.x[p]! - h.x, Transform.z[p]! - h.z) < 5 ? 1 : 0; },
  score() { return 50; },
};

/**
 * The Night of the Notice (docs/NOTICE.md) as a job: only the ground to walk on, until its rules are here (game/notice/). A door opens as soon as she is near it.
 */
import { Transform } from '../components.ts';
import { JobId } from '../data/jobs.ts';
import type { Game } from '../game.ts';
import { AreaId } from '../ids.ts';
import { hall } from '../notice/hall.ts';
import type { Job } from './job.ts';

export const noticeJob: Job = {
  id: JobId.Notice, area: AreaId.Abbey, plain: true,
  init() { hall.reset(); },
  enter() {},
  step(g: Game) {
    const { gates, gatesOpen } = { gates: g.dungeon.gates, gatesOpen: g.level.gatesOpen }; // alloc-ok: until the rules are here
    for (let i = 0; i < gates.length; i++) if (!gatesOpen[i] && Math.hypot(Transform.x[g.player]! - gates[i]!.x, Transform.z[g.player]! - gates[i]!.z) < 5) { gatesOpen[i] = 1; g.nav.setGate(i, true); }
  },
  goal(g) { const j = g.level.job!; j.n = 1; j.of = 6; j.bar = 0; j.danger = -1; },
  done() { return 0; }, score() { return 0; },
};

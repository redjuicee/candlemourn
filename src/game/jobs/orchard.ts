/** A place kept for the job by its frame: twenty of the dead, and it is done. */
import { Ev, type EventReader } from '../../core/events.ts';
import { JobId } from '../data/jobs.ts';
import { AreaId, ModelId } from '../ids.ts';
import { bring, type Job } from './job.ts';

const J = { came: 0, fell: 0, at: 0 };
let news: EventReader | null = null;
export const orchard: Job = {
  id: JobId.Orchard, area: AreaId.Field,
  enter(g) { J.came = J.fell = 0; J.at = g.time; news = g.events.reader(); },
  step(g) {
    while (news!.next()) if (g.events.type[news!.i] === Ev.Death && g.events.a[news!.i] !== g.player) J.fell++;
    if (J.came < 20 && g.time >= J.at) { const a = J.came * 2.4, p = g.dungeon.job!; bring(g, ModelId.Wickhound, p.x + Math.sin(a) * (p.r - 2), p.z + Math.cos(a) * (p.r - 2)); J.came++; J.at = g.time + 0.8; }
  },
  goal(g) { const j = g.level.job!; j.goal = 0; j.n = J.fell; j.of = 20; j.bar = J.fell / 20; },
  done: () => (J.fell >= 20 ? 1 : 0),
  score: () => 100,
};

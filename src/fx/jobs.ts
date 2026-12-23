/** What a small job looks like beside what its place does anyway: one presenter for the job she is on, or none. */
import type { View } from '../engine/view.ts';
import { JobId } from '../game/data/jobs.ts';
import type { Game } from '../game/game.ts';
import type { Fx } from './index.ts';
import { OrchardFx } from './places/orchard.ts';
import { QuarryFx, TollFx } from './places/tollquarry.ts';
import { HallFx } from './places/hall.ts';
import { RoadFx } from './places/road.ts';
import { SeaGateFx } from './places/seagate.ts';
import { NoticeFx } from './nights/notice.ts';
import { WakeFx } from './places/wake.ts';

export interface JobFx { attach(g: Game): void; event(g: Game, i: number): boolean; frame(v: View, g: Game, alpha: number, warm: boolean): void }
export function forJob(fx: Fx, v: View, g: Game): JobFx | null {
  switch (g.run.job) { case JobId.Orchard: return new OrchardFx(fx, v); case JobId.Gate: return new SeaGateFx(fx, v); case JobId.Toll: return new TollFx(fx); case JobId.Quarry: return new QuarryFx(fx); case JobId.Home: return new RoadFx(fx, v); case JobId.Notice: return new NoticeFx(fx, new HallFx(fx, v, g)); case JobId.Wake: return new WakeFx(fx, v); default: return null; }
}

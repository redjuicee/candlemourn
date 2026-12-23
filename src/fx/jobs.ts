/** What a small job looks like beside what its place does anyway: one presenter for the job she is on, or none. */
import type { View } from '../engine/view.ts';
import { JobId } from '../game/data/jobs.ts';
import type { Game } from '../game/game.ts';
import type { Fx } from './index.ts';
import { OrchardFx } from './places/orchard.ts';
import { QuarryFx, TollFx } from './places/tollquarry.ts';
import { RoadFx } from './places/road.ts';
import { SeaGateFx } from './places/seagate.ts';
import { WakeFx } from './places/wake.ts';

export interface JobFx { attach(g: Game): void; event(g: Game, i: number): boolean; frame(v: View, g: Game, alpha: number, warm: boolean): void }
/** What only one night in a hundred needs comes when that night is on its way, while the page loads. */
let six: typeof import('./nights/noticeart.ts').makeNotice | null = null;
export async function fetchJob(job: number) { if (job === JobId.Notice && !six) six = (await import('./nights/noticeart.ts')).makeNotice; }
export function forJob(fx: Fx, v: View, g: Game): JobFx | null {
  switch (g.run.job) { case JobId.Orchard: return new OrchardFx(fx, v); case JobId.Gate: return new SeaGateFx(fx, v); case JobId.Toll: return new TollFx(fx); case JobId.Quarry: return new QuarryFx(fx); case JobId.Home: return new RoadFx(fx, v); case JobId.Notice: return six ? six(fx, v, g) : null; case JobId.Wake: return new WakeFx(fx, v); default: return null; }
}

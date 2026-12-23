/** What a small job looks like beside what its place does anyway: one presenter for the job she is on, or none. */
import type { View } from '../engine/view.ts';
import { JobId } from '../game/data/jobs.ts';
import type { Game } from '../game/game.ts';
import type { Fx } from './index.ts';
import { OrchardFx } from './places/orchard.ts';
import { QuarryFx, TollFx } from './places/tollquarry.ts';
import { RoadFx } from './places/road.ts';
import { SeaGateFx } from './places/seagate.ts';
import { LongwayFx } from './longway.ts';
import { WakeFx } from './places/wake.ts';

export interface JobFx { attach(g: Game): void; event(g: Game, i: number): boolean; frame(v: View, g: Game, alpha: number, warm: boolean): void }
/** The long road is two of them: its ground (posts, cart, houses), and whoever walks on it. */
class Both implements JobFx {
  private readonly a: JobFx; private readonly b: JobFx;
  constructor(a: JobFx, b: JobFx) { this.a = a; this.b = b; }
  attach(g: Game) { this.a.attach(g); this.b.attach(g); }
  event(g: Game, i: number) { return this.a.event(g, i) || this.b.event(g, i); }
  frame(v: View, g: Game, alpha: number, warm: boolean) { this.a.frame(v, g, alpha, warm); this.b.frame(v, g, alpha, warm); }
}
export function forJob(fx: Fx, v: View, g: Game): JobFx | null {
  switch (g.run.job) { case JobId.Orchard: return new OrchardFx(fx, v); case JobId.Gate: return new SeaGateFx(fx, v); case JobId.Toll: return new TollFx(fx); case JobId.Quarry: return new QuarryFx(fx); case JobId.Home: return new Both(new RoadFx(fx, v), new LongwayFx(fx, v)); case JobId.Wake: return new WakeFx(fx, v); default: return null; }
}

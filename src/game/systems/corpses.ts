import type { Query } from '../../core/ecs.ts';
import { Corpse, Model, Motion } from '../components.ts';
import { CORPSE } from '../data/enemies.ts';
import type { System } from '../game.ts';

/** Finished bodies: the flame goes out, they lie there for a while, then they are gone like wax off a warm plate. */
export function createCorpseSystem(): System {
  let q: Query;
  return {
    name: 'corpses',
    init(g) { q = g.world.query(Corpse, Model); },
    step(g, dt) {
      // When the floor is full the ones that have lain longest go first.
      let oldest = -1, t = -1;
      for (let i = 0; i < q.count; i++) {
        const e = q.ids[i]!;
        Corpse.t[e] = Corpse.t[e]! + dt;
        Motion.vx[e] = 0; Motion.vz[e] = 0;
        Model.flame[e] = Math.max(0, Model.flame[e]! - dt / CORPSE.flameOut);
        const k = (Corpse.t[e]! - Corpse.hold[e]!) / CORPSE.dissolve;
        if (k >= 0) Model.dissolve[e] = Math.min(1, k);
        else if (Corpse.t[e]! > t) { t = Corpse.t[e]!; oldest = e; }
        if (k >= 1) g.world.kill(e);
      }
      if (q.count > CORPSE.max && oldest >= 0) Corpse.hold[oldest] = Math.min(Corpse.hold[oldest]!, Corpse.t[oldest]!);
    },
  };
}
export const corpseSystem = createCorpseSystem();

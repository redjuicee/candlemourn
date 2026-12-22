import { Model } from './components.ts';
import { Find, worth } from './data/finds.ts';
import type { Game } from './game.ts';
import { ModelId } from './ids.ts';

/** The water of the Weir (docs/PLACES.md). Where it stands is `DungeonData.water`, how much of it is left `level.water`, both by zone. */
export const WATER = {
  /** Share of their speed bodies keep in it. */
  slow: 0.75,
  /** Seconds a hall takes to run dry once its lamp has caught. */
  drain: 5,
} as const;
/** The Drowned are at home in it: ModelId 21. */
const DROWNED = ModelId.Drowned;
/** Zones 0 (dry land) to 5. */
export const WATER_ZONES = 6;

/** How much water stands at (x, z): 0 none, 1 a hand deep. */
export function waterAt(g: Game, x: number, z: number): number {
  const d = g.dungeon, w = d.water;
  return w === undefined ? 0 : g.level.water[w[Math.floor(z) * d.w + Math.floor(x)] ?? 0]!;
}
/** What is left of its speed to a body of this model at (x, z). */
export const wade = (g: Game, model: number, x: number, z: number) => (model === DROWNED || (worth(g.ps, Find.dryFeet) > 0 && model === Model.id[g.player]) ? 1 : 1 - (1 - WATER.slow) * waterAt(g, x, z));

/** Lets it run out: each hall when its lamp is lit, the towpath by a third with every lamp, the wheelhouse once she comes herself. */
export function drain(g: Game, dt: number) {
  if (g.dungeon.water === undefined) return;
  const { level } = g, w = level.water;
  for (let z = 1; z < WATER_ZONES; z++) {
    const left = z <= 3 ? (level.lamps[z - 1]?.lit ? 0 : 1) : z === 4 ? 1 - level.lampsLit / 3 : level.bossPhase >= 3 || level.state === 'ended' ? 0 : 1;
    const now = w[z]!, by = dt / WATER.drain;
    w[z] = now > left ? Math.max(left, now - by) : Math.min(left, now + by);
  }
}

import { isPaved, type Paving } from './paving.ts';
import type { DungeonData } from './types.ts';

/**
 * The floor of the Pouring Hall on its way from the worker that lays it (worker.ts) to whoever draws it (engine/dungeon.ts). Laying it takes
 * a third to half a second, so the plan comes first and the floor behind it, while the page is still busy with textures and models.
 */
let seed = NaN, floor: Paving | null = null, coming: Promise<void> | null = null, came: (() => void) | null = null;

/** The plan is here, and its floor will follow. */
export function expectPaving(d: DungeonData, area: number) {
  floor = null; coming = null; seed = NaN;
  if (isPaved(d, area)) coming = new Promise((ok) => { came = ok; });
}
export function paved(of: number, p: Paving | null) { seed = of; floor = p; came?.(); came = null; }
/** Done when the floor is here, or when none is on its way. Never waits for more than a few seconds: without it the page lays its own. */
export const pavingCame = (): Promise<void> => (coming ? Promise.race([coming, new Promise<void>((ok) => { setTimeout(ok, 6000); })]) : Promise.resolve());
/** The floor of this plan, once: whoever takes it keeps it. */
export function takePaving(d: DungeonData): Paving | null { const p = seed === d.seed ? floor : null; floor = null; return p; }

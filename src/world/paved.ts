import { isPaved, type Paving } from './paving.ts';
import type { DungeonData } from './types.ts';

/**
 * The floors of the abbey on their way from the worker that lays it (worker.ts) to whoever draws it (engine/dungeon.ts). Laying them takes
 * a second or two, so the plan comes first and the floors behind it, while the page is still busy with textures and models.
 */
let seed = NaN, floor: Paving[] | null = null, coming: Promise<void> | null = null, came: (() => void) | null = null;

/** The plan is here, and its floor will follow. */
export function expectPaving(d: DungeonData, area: number) {
  floor = null; coming = null; seed = NaN;
  if (isPaved(d, area)) coming = new Promise((ok) => { came = ok; });
}
export function paved(of: number, p: Paving[] | null) { seed = of; floor = p; came?.(); came = null; }
/** Done when the floor is here, or when none is on its way. The worker always says something: nothing, if it could not lay it, and then the page does. */
export const pavingCame = (): Promise<void> => coming ?? Promise.resolve();
/** Done when somebody has been over the floors before they are taken (engine/lighter.ts). */
export async function pavingThrough(f: (p: Paving[]) => Promise<Paving[] | null>): Promise<void> { await pavingCame(); if (floor) { const p = floor; floor = null; floor = await f(p); } }
/** The floor of this plan, once: whoever takes it keeps it. */
export function takePaving(d: DungeonData): Paving[] | null { const p = seed === d.seed ? floor : null; floor = null; return p; }

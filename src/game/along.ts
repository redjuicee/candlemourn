/** Whoever comes along tonight (systems/company.ts, docs/COMPANY.md): whose body it is, for everybody who has to treat it differently. Written only there. */
import type { World } from '../core/ecs.ts';
import { COMPANY, HEARD_IDS, KNOWN, WITH_IDS } from './data/company.ts';
import type { Game } from './game.ts';

export const along = {
  world: null as World | null, /** Handle of the body, 0 for nobody. */ ref: 0, /** ClassId, or -1. */ cls: -1,
  /** Their light is out and they sit on the floor; how far they are from getting up, 0..1; and since when. */
  down: false, up: 0, since: 0,
  /** What is being said: Say in data/company.ts, which of its lines, and until when. */
  says: 0, line: 0, till: 0,
  /** The Ringer would ring her up tonight if she went out now; and has just done it (damage.ts). */ rings: false, rang: false,
};
export type Along = typeof along;
/** In the Night of the Notice there are five of them (game/notice/state.ts), by the place in which they came in. Each has the same as `along`, which is nobody then. `any`: whether anybody is in here at all. */
export const five: { any: boolean; readonly who: readonly Along[] } = { any: false, who: Array.from({ length: 5 }, () => ({ ...along })) };
/** Whose body this is: `along`, one of the five, or null. */
export function whose(world: World, e: number): Along | null {
  if (e < 0) return null;
  if (along.ref !== 0 && along.world === world && world.deref(along.ref) === e) return along;
  if (five.any) for (let i = 0; i < five.who.length; i++) { const w = five.who[i]!; if (w.ref !== 0 && w.world === world && world.deref(w.ref) === e) return w; }
  return null;
}
/** Whether this body is theirs. */
export const isAlong = (world: World, e: number) => whose(world, e) !== null;
/** Whether it is, and sits on the floor. */
export const isDown = (world: World, e: number) => { const w = whose(world, e); return w !== null && w.down; };
/** The body, or -1. */
export const alongAt = (world: World) => (along.ref !== 0 && along.world === world ? world.deref(along.ref) : -1);
/** Whether anybody at the table offers at all: two different candles have been out, and this is a night of her own. */
export function offersCompany(g: Game): boolean {
  if (g.run.leaf || g.run.job > 0) return false;
  let n = 0;
  for (let a = 0; a < g.home.candles.length; a++) if (g.home.candles[a]! > 0) n++;
  return n >= COMPANY.candles;
}
/** How many nights they have finished together, and how many of the four times that there was something to say it has been heard. */
export const nightsWith = (g: Game, cls: number) => g.home.register.counts[WITH_IDS[cls]!] ?? 0;
export const heardOf = (g: Game, cls: number) => Math.min(KNOWN.length, g.home.register.counts[HEARD_IDS[cls]!] ?? 0);
/** How well she knows them, 0 to 4: a stub for each. */
export function knows(g: Game, cls: number): number { const n = nightsWith(g, cls); let k = 0; while (k < KNOWN.length && n >= KNOWN[k]!) k++; return k; }
/** Whether there is something they would like to say, at the table. */
export const hasToSay = (g: Game, cls: number) => cls !== g.ps.cls && cls >= 0 && cls < WITH_IDS.length && heardOf(g, cls) < knows(g, cls);
/** Whether this one may be asked now. */
export const mayCome = (g: Game, cls: number) => offersCompany(g) && g.run.with < 0 && cls !== g.ps.cls && cls >= 0 && cls < COMPANY.fee.length && g.home.inside && g.level.state === 'playing' && g.ps.pennies >= COMPANY.fee[cls]!;

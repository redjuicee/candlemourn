/**
 * From the fifth night on Tobit has heard where one thing is that she has not got: somebody has seen it, at one of the places on tonight's board
 * (docs/NIGHTS.md, 7). There, and once a night, each thing that falls down may be that one. What he has heard is kept in the register's numbers, so that
 * a reload changes nothing and an old save has nothing to say about it.
 *
 *   hearSay(g)      settles it for tonight, once (systems/loot.ts)
 *   heardOf(g)      what and where, and whether she has it: for his page
 *   turnsUp(g)      asked for each thing that falls: the one he spoke of, or null
 */
import { areaOpen } from './areas.ts';
import { FERRYMANS, RUMOUR, SET_IDS, TURNS, type FindId } from './data/finds.ts';
import type { Game } from './game.ts';
import { AREA_COUNT, AreaId } from './ids.ts';
import { BELONGINGS, treasuresOf } from './keepsakes.ts';
import { owns } from './systems/loot.ts';
import { CHERISHED, type ItemBase } from './text.ts';

const NIGHT = 'seen.night', THING = 'seen.thing', WHERE = 'seen.where', HAD = 'seen.had';
/** Every thing that may be spoken of, by its number in the register. */
const THINGS: readonly ItemBase[] = [...CHERISHED, ...BELONGINGS];
/** Tonight, as a number of its own for each of the six. */
const tonight = (g: Game) => g.home.night * 8 + g.ps.cls;
/** Its own dice, so that nothing else of the night falls differently: 0 up to 1. */
function dice(n: number): number { let h = Math.imul(n ^ 0x5bd1e995, 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; return (h >>> 0) / 4294967296; }
const quiet = (g: Game) => g.home.night < RUMOUR.from || g.run.leaf !== null || g.run.job !== 0;

export function hearSay(g: Game) {
  const { counts } = g.home.register;
  if (quiet(g) || counts[NIGHT] === tonight(g)) return;
  // Each of them once, and those oftener that ask for something to be built round them: her own two, and what is missing of somebody's things.
  const { cls } = g.ps, school = areaOpen(g.home.candles, AreaId.School), pot: number[] = []; // alloc-ok: once a night
  const put = (b: ItemBase, times: number) => { const i = THINGS.indexOf(b); if (i >= 0 && !owns(g, b.id)) for (let k = 0; k < times; k++) pot.push(i); }; // alloc-ok: once a night
  for (const c of treasuresOf(cls)) put(c, TURNS.includes(c.effect as FindId) ? RUMOUR.oftener : 1); // alloc-ok: once a night
  for (const b of BELONGINGS) if (school || SET_IDS.indexOf(b.of!) !== FERRYMANS) put(b, RUMOUR.each * BELONGINGS.reduce((n, o) => n + (o.of === b.of && owns(g, o.id) ? 1 : 0), 0) ** 2); // alloc-ok: once a night
  const places = g.home.board.map((n) => n.area); // alloc-ok: once a night
  if (places.length === 0) for (let a = 0; a < AREA_COUNT; a++) if (areaOpen(g.home.candles, a)) places.push(a);
  counts[NIGHT] = tonight(g); counts[HAD] = 0;
  counts[THING] = pot.length ? pot[Math.floor(dice(tonight(g) * 31 + g.home.nightsDone) * pot.length)]! + 1 : 0;
  counts[WHERE] = places[Math.floor(dice(tonight(g) * 57 + 9) * places.length)]!;
  g.home.saveVersion++;
}
const thing = (g: Game): ItemBase | undefined => { const { counts } = g.home.register; return quiet(g) || counts[NIGHT] !== tonight(g) ? undefined : THINGS[(counts[THING] ?? 0) - 1]; };
export interface Heard { readonly thing: ItemBase; readonly area: number; readonly had: boolean }
export function heardOf(g: Game): Heard | null {
  const it = thing(g), { counts } = g.home.register;
  return it ? { thing: it, area: Math.min(AREA_COUNT - 1, counts[WHERE] ?? 0), had: counts[HAD] === 1 || owns(g, it.id) } : null;  // alloc-ok: a page, or once a night
}
export function turnsUp(g: Game): ItemBase | null {
  const { counts } = g.home.register, it = thing(g);
  if (!it || counts[HAD] === 1 || counts[WHERE] !== g.run.area || g.home.tonight.found < RUMOUR.after || (it.for !== undefined && !treasuresOf(g.ps.cls).some((c) => c === it)) || owns(g, it.id) || !g.rng.chance(RUMOUR.chance)) return null; // alloc-ok: a dozen times a night
  counts[HAD] = 1; g.home.saveVersion++;
  return it;
}

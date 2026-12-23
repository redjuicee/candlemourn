/**
 * Asked After: twelve of the dead somebody at home has asked for, three in each place (words/asked.ts has who they are; systems/asked.ts what they do).
 * Each leads nobody, has two traits of the well-remembered and one thing nobody else does (`Quirk`). Numbers only.
 */
import { ModelId } from '../ids.ts';
import { Trait } from './nights.ts';

/** comesBack: finished once, and there again on her other side. bell: whoever stands in the ring loses their light. dropped: something for each place where she stood a moment ago. walksOff: goes on to the next hall at half. net: all round her, with one gap. gate: only hurt from behind, or while knocked about. three: two more like her, and nothing hurts her much while they stand. company: only beside him is safe. swathes: every other row, then the rest. inOut: first the middle, then all round it. statues: whoever moves is hit. drawer: what touches her is a flask gone, until it is given back. */
export const Quirk = { comesBack: 0, bell: 1, dropped: 2, walksOff: 3, net: 4, gate: 5, three: 6, company: 7, swathes: 8, inOut: 9, statues: 10, drawer: 11 } as const;

export interface AskedFor { readonly id: string; readonly model: number; readonly trait: number; readonly trait2: number; readonly quirk: number; /** Times the health of one of the well-remembered of that kind, times the damage, times the size. */ readonly hp: number; readonly damage: number; readonly scale: number }
/** By place: 0 to 2 the abbey, 3 to 5 the Weir, 6 to 8 the Long Field, 9 to 11 the Ferry School. Never put in another order: the register counts by it. */
export const ASKED: readonly AskedFor[] = [
  { id: 'winnie', model: ModelId.TallowedB, trait: Trait.late, trait2: Trait.temper, quirk: Quirk.comesBack, hp: 3.4, damage: 1.1, scale: 1.12 },
  { id: 'crispin', model: ModelId.Tollman, trait: Trait.knewAll, trait2: Trait.temper, quirk: Quirk.bell, hp: 1.6, damage: 0.68, scale: 1.12 },
  { id: 'miriam', model: ModelId.Chandler, trait: Trait.twice, trait2: Trait.toldNot, quirk: Quirk.dropped, hp: 4.4, damage: 1, scale: 1.15 },
  { id: 'edwin', model: ModelId.Drowned, trait: Trait.backDoor, trait2: Trait.late, quirk: Quirk.walksOff, hp: 4, damage: 1.1, scale: 1.15 },
  { id: 'peg', model: ModelId.Eelwife, trait: Trait.twice, trait2: Trait.lookedAfter, quirk: Quirk.net, hp: 4.2, damage: 1, scale: 1.15 },
  { id: 'silas', model: ModelId.Lockman, trait: Trait.toldNot, trait2: Trait.temper, quirk: Quirk.gate, hp: 1.4, damage: 0.7, scale: 1.12 },
  { id: 'ada', model: ModelId.Gleaner, trait: Trait.lookedAfter, trait2: Trait.late, quirk: Quirk.three, hp: 5, damage: 1, scale: 1.2 },
  { id: 'gabriel', model: ModelId.Crowman, trait: Trait.toldNot, trait2: Trait.lookedAfter, quirk: Quirk.company, hp: 4.6, damage: 1, scale: 1.15 },
  { id: 'luke', model: ModelId.Mower, trait: Trait.toldNot, trait2: Trait.temper, quirk: Quirk.swathes, hp: 1.4, damage: 0.36, scale: 1.12 },
  { id: 'constance', model: ModelId.Monitor, trait: Trait.knewAll, trait2: Trait.twice, quirk: Quirk.inOut, hp: 2.2, damage: 1, scale: 1.12 },
  { id: 'toby', model: ModelId.Slate, trait: Trait.toldNot, trait2: Trait.temper, quirk: Quirk.statues, hp: 6.5, damage: 1.1, scale: 1.2 },
  { id: 'grace', model: ModelId.Slate, trait: Trait.cold, trait2: Trait.knewAll, quirk: Quirk.drawer, hp: 6.2, damage: 1.1, scale: 1.2 },
];
/** Three more, up the lane: in ASKED behind the others on the day the Round opens, and not before. Their quirks are the nearest there are; each still wants one of its own. */
export const ASKED_SNOW: readonly AskedFor[] = [
  { id: 'eunice', model: ModelId.Neighbour, trait: Trait.lookedAfter, trait2: Trait.twice, quirk: Quirk.company, hp: 6, damage: 1, scale: 1.15 },
  { id: 'jonas', model: ModelId.Lamplighter, trait: Trait.late, trait2: Trait.temper, quirk: Quirk.swathes, hp: 5.8, damage: 1, scale: 1.15 },
  { id: 'binns', model: ModelId.Coalman, trait: Trait.toldNot, trait2: Trait.lookedAfter, quirk: Quirk.gate, hp: 1.7, damage: 0.85, scale: 1.12 },
];
export const EACH = 3;

/** When one comes: with so many candles out a slip hangs on the board, and that often somebody is there whom nobody has mentioned. */
export const ASKED_WHEN = { candles: 2, unasked: 0.2, /** Metres from her when they are put there. */ near: 30, /** From the lamp of their hall. */ from: 5 } as const;
/** What there is for finding them: pennies, more for each night, years, and how likely something cherished is once she has their own thing. Out and back again, they have this share of what was taken from them. */
export const ASKED_PAY = { pennies: 90, more: 12, years: 3, treasure: 1 / 6, mends: 0.5 } as const;

/** The twelve things nobody else does. Every blow is on the floor for `warn` seconds; `every` from one to the next, `first` before the first. */
export const QUIRKS = {
  first: 2.5,
  comesBack: { after: 2.2, hp: 0.5, warn: 1.1, radius: 2.4, damage: 13, push: 6 },
  bell: { every: 9, warn: 1.4, radius: 6.5, damage: 6, /** Share of a full lantern that is left. */ leaves: 0.2 },
  dropped: { every: 7, warn: 0.95, apart: 0.3, radius: 1.5, damage: 11, /** Seconds between two places she is remembered in. */ mark: 0.7 },
  walksOff: { at: 0.5, gone: 1 },
  net: { every: 6.5, warn: 1.4, out: 3.1, radius: 1.75, damage: 18 },
  gate: { armor: 0.8, every: 6, turned: 2.6, warn: 1, radius: 5, half: 0.9, damage: 16, push: 8 },
  three: { at: [0.8, 0.4], armor: 0.75, hp: 0.22, apart: 1.8 },
  company: { every: 7, warn: 1.5, inner: 2.7, radius: 9, damage: 14 },
  swathes: { every: 8, warn: 1.1, then: 0.95, lanes: 5, wide: 2.3, long: 17, damage: 18 },
  inOut: { every: 8, warn: 1.2, then: 1.1, radius: 3.6, outer: 8, damage: 13 },
  statues: { every: 7, warn: 1.2, inner: 1.3, radius: 6.5, damage: 14 },
  drawer: { most: 2, every: 6 },
} as const;

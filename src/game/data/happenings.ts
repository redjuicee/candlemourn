/**
 * Happenings (docs/NIGHTS.md, 9): ids and numbers. Words are in game/words/happenings.ts under the same ids, the rest in systems/happenings.ts.
 * The order is kept in the register (`happened.<class>` says which of a night's are done by their place on the night's list, not by id),
 * but add at the end all the same.
 */
import { CLASS_KEYS } from '../ids.ts';

export const HAPPEN_IDS = ['boot', 'dinner', 'gong', 'change', 'breath', 'dog', 'stones', 'draught', 'letter', 'situp', 'eel', 'hiding', 'hopscotch'] as const;
export type HappenId = (typeof HAPPEN_IDS)[number];
export const Happen = Object.fromEntries(HAPPEN_IDS.map((id, i) => [id, i])) as Readonly<Record<HappenId, number>>;
/** All but the letter: these take turns, two to a night, over four nights. */
export const TURNS = 8, NIGHTS_ROUND = 4;
/** Letters there are to be found, two stories of twelve. Ida reads them out, and the register has a page for them: `counts.letters` is how many were found. */
export const LETTERS = 24;
/** By AreaId: the one that is only to be found there. A third on the list, every third night. */
export const OWN: readonly number[] = [Happen.situp!, Happen.eel!, Happen.hiding!, Happen.hopscotch!];
export const OWN_SLOT = 2, OWN_EVERY = 3;

/** By Happen: what the register counts when one is done. And by ClassId: which of tonight's are done, night * 4 + a bit for each place on the list. */
export const HAPPEN_COUNTS: readonly string[] = HAPPEN_IDS.map((id) => (id === 'letter' ? 'letters' : `happen.${id}`));
export const HAPPENED: readonly string[] = CLASS_KEYS.map((c) => `happened.${c}`);

/** By ClassId: the last night on which the place's own was done. */
export const OWN_DONE: readonly string[] = CLASS_KEYS.map((c) => `happened.own.${c}`);

/** What Ev.Happen's `b` says. */
export const Now = { Begins: 0, /** One step on. `v`: which. */ Step: 1, /** What she gets she has already, or it lies there. `v`: how many, where there is something to count. */ Done: 2, /** Over, and nobody the worse for it. */ Over: 3 } as const;
/** What a thing of a happening is up to. */
export const Is = { Away: 0, Waits: 1, Busy: 2, Done: 3 } as const;

/** The squares of the hopscotch, metres across and along from the first: one to nine, and the tenth that somebody has drawn beside it. */
export const HOPS: readonly (readonly [across: number, along: number])[] = [[0, 0], [-0.55, 1.05], [0.55, 1.05], [0, 2.1], [-0.55, 3.15], [0.55, 3.15], [0, 4.2], [-0.55, 5.25], [0.55, 5.25], [1.95, 5.25]];
/** Where square `k` is on the floor, when the first is at x, z and it goes off towards `rot`. */
export const hopX = (k: number, x: number, rot: number) => x + HOPS[k]![0] * Math.cos(rot) + HOPS[k]![1] * Math.sin(rot);
export const hopZ = (k: number, z: number, rot: number) => z - HOPS[k]![0] * Math.sin(rot) + HOPS[k]![1] * Math.cos(rot);

/** Metres, seconds, pennies. */
export const HAPPEN = {
  /** From the way anybody walks to the lamps and back; from a lamp; from each other; and how far off one is seen and written on the map. */
  aside: 5, lamp: 6, apart: 6, seen: 12,
  /** Within this of a thing, and with nobody awake within `peace`, standing still counts. */
  near: 1.5, peace: 5,
  boot: { hold: 0.8, from: 24, to: 75, /** Picked up in passing. */ pick: 1.1, /** She may have been hit by mistake: not while somebody is about. */ safe: 7 },
  dinner: { /** Free floor round its middle and round both ends, and how far off those are. */ room: 1.4, long: 1.2, hold: 1, lasts: 25, waves: [0.6, 8, 16], heads: [4, 4, 3], ring: 6.5, leave: 11, hp: 0.8, pennies: 60, cherished: 0.35 },
  gong: { hold: 0.7, lasts: 75, each: 3, more: 0.25, most: 30, least: 15 },
  change: { near: 7, hp: 5, scale: 1.18, speed: 4.7, stop: 2.4, waits: 24, back: 9, shakes: 5, spill: 9, pennies: 70, more: 8 },
  breath: { from: 8.5, to: 13, touch: 1.15, burns: 4, pennies: 40 },
  dog: { hold: 0.9, from: 22, to: 70, there: 2.4, sits: 1.6, pennies: 60 },
  stones: { apart: 2, hold: 1 },
  draught: { hold: 0.9, lasts: 30, light: 0.3, pennies: 5, glow: 0.85 },
  letter: { pick: 1, pennies: 15 },
  situp: { hold: 0.8, /** Seconds beside it, and how near that is. */ lasts: 18, by: 3.2, /** When something is said. */ says: [2, 7.5, 13], /** Who hears it and comes. */ hear: 12, pennies: 45 },
  eel: { hold: 0.8, from: 20, to: 75, /** From the water's edge. */ there: 1.6, /** Knocks she may take with him under her arm. */ knocks: 3, pennies: 55 },
  hiding: { hold: 0.8, /** Of them, and how far from her they went, as the crow flies. */ many: 3, from: 8, to: 26, found: 1.7, pennies: 55 },
  hopscotch: { hold: 0.7, /** Seconds for each square. */ each: 3.2, /** So near its middle is in it, and so near another's is in that one. */ on: 0.45, wrong: 0.3, pennies: 55 },
} as const;

/**
 * Happenings (docs/NIGHTS.md, 9): ids and numbers. Words are in game/words/happenings.ts under the same ids, the rest in systems/happenings.ts.
 * The order is kept in the register (`happened.<class>` says which of a night's are done by their place on the night's list, not by id),
 * but add at the end all the same.
 */
import { CLASS_KEYS } from '../ids.ts';

export const HAPPEN_IDS = ['boot', 'dinner', 'gong', 'change', 'breath', 'dog', 'stones', 'draught', 'letter', 'situp', 'eel', 'hiding', 'hopscotch', 'cake', 'cards', 'well', 'likeness', 'hat'] as const;
export type HappenId = (typeof HAPPEN_IDS)[number];
export const Happen = Object.fromEntries(HAPPEN_IDS.map((id, i) => [id, i])) as Readonly<Record<HappenId, number>>;
/** All but the letter: these take turns, two to a night, over four nights. */
export const TURNS = 8, NIGHTS_ROUND = 4;
/** Letters there are to be found, two stories of twelve. Ida reads them out, and the register has a page for them: `counts.letters` is how many were found. */
export const LETTERS = 24;
/** By AreaId: the one that is only to be found there. A third on the list, every third night. */
export const OWN: readonly number[] = [Happen.situp!, Happen.eel!, Happen.hiding!, Happen.hopscotch!, Happen.hat!];
export const OWN_SLOT = 2, OWN_EVERY = 3;

/** The four bigger ones (systems/scenes.ts): from the fourth night on about every second night has one of them, in whatever place, and now and then a night has two. After the place's own on the list. */
export const RARE: readonly number[] = [Happen.cake!, Happen.cards!, Happen.well!, Happen.likeness!];
export const RARE_SLOT = 3, RARE_FROM = 4, /** Nights in which each of the four comes once. */ RARE_ROUND = 8, RARE_TWO = 0.12;

/** By Happen: what the register counts when one is done. And by ClassId: which of tonight's are done, night * 4 + a bit for each place on the list. */
export const HAPPEN_COUNTS: readonly string[] = HAPPEN_IDS.map((id) => (id === 'letter' ? 'letters' : `happen.${id}`));
export const HAPPENED: readonly string[] = CLASS_KEYS.map((c) => `happened.${c}`);

/** By ClassId: the last night on which the place's own was done. */
export const OWN_DONE: readonly string[] = CLASS_KEYS.map((c) => `happened.own.${c}`);

/** By ClassId: which of tonight's bigger ones are done, written like HAPPENED. */
export const RARE_DONE: readonly string[] = CLASS_KEYS.map((c) => `happened.rare.${c}`);
/** What hangs in the Late House once somebody has drawn her: how many there are in the picture, herself among them. */
export const DRAWN = 'drawn';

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
  aside: 5, lamp: 6, apart: 6, seen: 12, /** The four bigger ones are on the map from further off, walls or not: they come seldom, and it would be a pity. */ heard: 21,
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
  /** A snowman, and a goose that has his hat on. She runs from one place to the next when somebody comes, and out of breath she lets it go. */
  hat: { hold: 0.7, /** Places she runs to, one after another, and how far apart. */ runs: 3, from: 6, to: 14, /** From the snowman to where she stands first. */ first: 5, last: 16, /** So near and she is off; so near and one has it. */ off: 4, has: 1.15, puffed: 1.5, /** Seconds of a run before she can be caught in it. */ past: 0.7, speed: 7, pennies: 55 },
  /** A cake with its candle lit: guests come one by one to put it out, out of kindness, and she turns them round by standing in their way; in between there are steps on the floor to be danced. */
  cake: { hold: 0.8, /** How wide it is, for her. */ body: 0.88, lasts: 44, /** Free floor all round. */ room: 1.5, guests: 9, first: 2.5, every: 4.4, from: 7.5, speed: 1.75, /** So near it one can blow. */ blows: 1.15, puff: 0.34, /** So near a guest she is in the way. */ turns: 1.25, /** The steps go round it at `ring`; each waits for `step` seconds. */ ring: 2.1, places: 8, on: 0.5, step: 3.2, whole: 14, leave: 13, pennies: 45, each: 3 },
  /** Three round a lamp, and a game that goes to nine. `stake` for each of three hands, of what was found tonight. */
  cards: { hold: 0.9, body: 0.85, /** Seconds to choose by standing on it, and before that to read what it says. */ choose: 1.1, read: 1.7, on: 0.8, hands: 3, stake: 10, buttons: 6, most: 5, aim: 9, leave: 9, pennies: 30 },
  /** Three questions. A right one goes in the pot, a wrong one empties it, and not knowing costs nothing. */
  well: { hold: 0.9, body: 1.05, choose: 1.1, read: 1.5, on: 0.8, listen: 1.2, drop: 1.1, each: 30, leave: 10 },
  /** Somebody who draws whoever stands still. */
  likeness: { hold: 0.9, many: 3, from: 7, to: 24, near: 1.6, still: 5, /** So long he waits for whoever is still on the way. */ patience: 9, on: 0.7, behind: 1.1, pennies: 25, each: 20 },
} as const;
/** The way across the picture, for what stands side by side, and towards whoever looks at it. */
export const ACROSS = Math.SQRT1_2;
/** Where choice `part` (1 to 3) of somebody at x, z lies: a row in front, towards the camera. */
export const choiceX = (part: number, x: number) => x + (1.75 + (part - 2) * 1.75) * ACROSS;
export const choiceZ = (part: number, z: number) => z + (1.75 - (part - 2) * 1.75) * ACROSS;
/** What may be on the map: not who hides, not what she carries, and not the squares one stands on. */
export function onMap(of: number, part: number, is: number): boolean {
  if (is !== Is.Waits && is !== Is.Busy) return false;
  if (of === Happen.cake || of === Happen.cards || of === Happen.well) return part === 0;
  if (of === Happen.likeness) return part < 2 ? true : is === Is.Waits;
  if (of === Happen.hiding && part > 0) return false;
  if (of === Happen.hat) return part === 0 || (part === 1 && is === Is.Waits);
  return is === Is.Waits || (!(of === Happen.boot && part === 1) && !((of === Happen.eel || of === Happen.hopscotch) && part === 0));
}

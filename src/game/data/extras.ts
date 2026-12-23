/**
 * The rooms that are only there on some nights (docs/ROOMS.md, "Rooms one has not seen"): two for each place, behind a doorway of a hall or
 * of the way to it, from the third night in that place on. Each is 8 by 8 metres, with one thing to look at and one thing to do.
 * No imports from the game: the generator, the system, the picture and the page all read it.
 */
export const Extra = { Infirmary: 0, Loft: 1, Eels: 2, Lock: 3, Chaff: 4, Well: 5, Maps: 6, Music: 7, Font: 8, Logs: 9 } as const;
export type Extra = (typeof Extra)[keyof typeof Extra];
export const EXTRA_COUNT = 10, PER_PLACE = 2;
/** By Extra, the name of its scene in data/vignettes_extras.ts. */
export const EXTRA_SCENES = ['infirmary', 'loft', 'eelhouse', 'lockhouse', 'chaff', 'wellhouse', 'maproom', 'music', 'font', 'woodshed'] as const;

/**
 * A night's seed says whether it has such rooms: this is added to it when she has put out so many candles there. So the plan is the same
 * wherever the seed goes (the save, a page that is opened again), and a seed without it is the plan it always was.
 */
export const ROOMY = 0x1000000;
export const EXTRA_FROM = 2;
/** By Extra: which of them are open. The others are there only when they are asked for (?rooms adds `EVERY` as well), until somebody has looked at them in the game. */
export const EXTRA_OPEN: readonly boolean[] = [true, true, false, false, true, true, false, false, true, true];
export const EVERY = 0x2000000;
/** The seed without what it says about rooms: what the rest of the plan goes by. */
export const plainSeed = (seed: number) => (seed >= ROOMY && seed < EVERY + ROOMY * 2 ? seed % ROOMY : seed);
/** The seed of a new night in a place where so many candles are out. */
export const roomySeed = (seed: number, candles: number) => (seed > 0 && seed < ROOMY && candles >= EXTRA_FROM ? seed + ROOMY : seed);
/** Which of the two of `area` a night has, as two bits. The rest of the plan has no say in it, nor it in the plan. */
export function extrasOf(seed: number, area: number): number {
  if (seed < ROOMY) return 0;
  const at = area * PER_PLACE, may = seed >= EVERY ? 3 : (EXTRA_OPEN[at] ? 1 : 0) | (EXTRA_OPEN[at + 1] ? 2 : 0);
  let h = Math.imul((seed % ROOMY) ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  const r = (h >>> 0) / 4294967296;
  return (r < 0.32 ? 1 : r < 0.64 ? 2 : r < 0.9 ? 3 : 0) & may;
}

/** Where, in the room's own metres (0, 0 is its middle, the back wall is at z -4, the doorway at z 4), she has to stand to do it. */
export const EXTRA_AT: readonly (readonly [number, number])[] = [[1, -2.7], [2.6, -2.6], [0, -2.1], [0, -2.1], [-2.0, -0.4], [0, 0.1], [0, 0], [-1, -2.2], [0, 0.1], [2.5, -2.3]];
/** The five places on the floor of the map room, by AreaId, and how near is on one. */
export const MARKS: readonly (readonly [number, number])[] = [[-2.3, 1.7], [0.9, 1.9], [2.4, -0.3], [0.2, -1.0], [-2.1, -1.5]];
export const EXTRA = {
  /** Metres from which F reaches it, and how near to it a click has to be to mean it. */ reach: 1.9, meant: 1.1,
  /** The infirmary: a gust every so many seconds while she is about, how long it is heard coming, how long it blows; half its width; what it takes of the flame, and how hard it pushes; what a warm room gives back. */
  gust: { every: 9, warn: 1.3, blows: 1.1, half: 1.0, flame: 14, push: 6.5, heals: 0.35 },
  /** The drying loft: seconds until they are down, how far they reach, in blows of hers; share of her own life, if she stands there. */
  loft: { falls: 0.55, x: 0, z: 0.2, radius: 2.5, damage: 9, stun: 2.2, hers: 0.16 },
  /** The eel house: how long everybody slides, and how slow they are afterwards. */
  eels: { sits: 2.6, slow: 0.45, for: 8, reach: 5.2 },
  /** The lock house: how fast the water comes, how hard it pushes, for how long they lie. */
  lock: { speed: 9, push: 13, damage: 2.5, stun: 1.4, half: 3.4, long: 13, hers: 6 },
  /** The threshing floor: how long it burns before it is over, how far, in blows of hers a second; what it does to her. */
  chaff: { warn: 0.5, lasts: 3.2, radius: 2.9, x: 0.6, z: 0.2, dps: 3, hers: 0.05 },
  /** The well house: what a cold bucket gives back. It is their water. */
  well: { heals: 0.45, flame: 25 },
  /** The map room: how near is there, and what the round trip is worth. */
  maps: { on: 0.75, pennies: 30, heals: 0.2 },
  /** The harmonium: how long they sit. */
  music: { sits: 7, reach: 7 },
  /** The font: how long they lie when the ice goes, and what is under it. */
  font: { sits: 3, reach: 4.6, heals: 0.4 },
  /** The woodshed: how fast the logs come, how wide, in blows of hers; share of her life. */
  logs: { speed: 7.5, half: 1.75, long: 12, damage: 6, push: 9, stun: 1.6, hers: 0.14 },
} as const;

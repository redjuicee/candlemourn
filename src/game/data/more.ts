import { SkillId } from '../ids.ts';

/**
 * What those who keep a light do for somebody who has been there often (enemies/more.ts): by AreaId two moves each. The first from her third candle with them on (`candles`: how many of
 * theirs have burned down before), the second from three pennyweights on the scale, or on a night whose two notices weigh `HEAVY_NIGHT` or more together. They take the place of a blow of the
 * round, never add to one, and there are at least `APART` seconds between one of these and the next, or whatever is meant for the second meeting (data/again.ts).
 * `on`: false takes a move out of the game. `parts`: in which parts of the fight. `first`: seconds after the part has begun; `again`: the least time from one to the next; `rest`: how long
 * they stand open after it. Damage is absolute, like the rest of theirs.
 */
export const APART = 9, THIRD = 2, HEAVY_NIGHT = 5;
const row = { on: true, first: 4, again: 27 };
export const MORE = {
  /** Osmer pours and does not look where: `count` drops, each to where you stand, and what has been poured lies there for `stays` seconds. The way back is shut, so go round and not to and fro. */
  trail: { ...row, parts: [1, 3], rest: 1.8, skill: SkillId.OsmerTrail, count: 8, every: 0.52, warn: 1.25, radius: 1.45, damage: 22, push: 2, stays: 4, dps: 6, pool: 1.2 },
  /** Osmer fills the hall, and leaves out one lamp, and then the one beside it. Where the light is, no wax lies: a square of `half` metres to either side, `in` metres from the lamp towards the middle. */
  lamps: { ...row, parts: [2, 3], first: 7, rest: 2, skill: SkillId.OsmerLamps, calls: 2, warn: 2.9, next: 2.6, half: 1.9, in: 1.5, pace: 3.2, clear: 3, hall: 12.8, damage: 26, push: 4 },
  /**
   * A boat comes down the river, and does not stop. First the way it takes, `half` metres to either side of where you stand; `behind` seconds after it the wash runs out to both walls.
   * Out of its way, and in behind it: there it is dry.
   */
  boat: { ...row, parts: [1, 2], rest: 1.2, skill: SkillId.HesterBoat, rows: 7, each: 0.13, warn: 1.5, show: 1, behind: 1.35, half: 1.75, edge: 8, floor: 13, damage: 21, push: 4 },
  /** Hester feels for him and thinks she has him: the water comes from all sides but the one spot round her, and then she lets go of whoever it was. `calls` times. */
  close: { ...row, parts: [3], rest: 1.8, skill: SkillId.HesterClose, calls: 2, near: 3.1, warn: 2.1, next: 1.9, off: 3.7, offWarn: 1.45, pace: 3.2, damage: 22, push: 7 },
  /** Harvey takes the field from the outside in, as one does: three times round, `each` seconds from one stroke to the next, and last what is left in the middle. What is cut is safe. */
  round: { ...row, parts: [1], first: 5, rest: 2.2, skill: SkillId.HarveyRound, strokes: [8, 6, 4], out: 12.7, warn: 1.5, each: 0.27, damage: 28, push: 5 },
  /** Harvey threshes: one side of him and then the other, `count` times, with you beside the line between. Over it, and back, and over it. He waits for it until you are `near`: from further off one would thresh nobody. */
  flail: { ...row, parts: [3], rest: 1.8, skill: SkillId.HarveyFlail, count: 4, warn: 1.4, every: 1.15, reach: 11, near: 7.5, beside: 1.25, damage: 24, push: 2 },
  /** Miss Allbright counts nine: three rows of three, `size` metres each, in the order one reads in. Then she sees that there is somebody else. Whoever has been counted may go. */
  nine: { ...row, parts: [1, 3], rest: 2, skill: SkillId.AllbrightNine, size: 4.1, every: 0.42, warn: 1.6, damage: 24, push: 3, tenth: 1.75, tenthWarn: 1.15 },
  /** Grandmother's footsteps. A round one under you: go. A ring round you: stand still. One after the other, never two at once. */
  statues: { ...row, parts: [3], first: 2.5, rest: 2, skill: SkillId.AllbrightStatues, count: 5, warn: 1.2, wait: 0.12, go: 1.7, still: 1.5, ring: 6.5, damage: 22, push: 3 },
  /** Neighbours who write to each other, and he takes it over himself: from gate to gate across the floor. First the six next but one (a star), then the three straight across, then the star again. Never two of them at once: nine ways cannot be read. */
  across: { ...row, parts: [1, 3], rest: 2, skill: SkillId.PerrinAcross, calls: 3, warn: 1.9, next: 1.95, half: 0.95, damage: 22, push: 4 },
  /** Perrin Lowe follows your tracks to the door: a letter on each of the last `most` of them, the oldest first, and one more for where you are. Twice. Not back the way you came. */
  tracks: { ...row, parts: [2, 3], rest: 1.8, skill: SkillId.PerrinTracks, runs: 2, most: 8, space: 1.5, half: 0.8, warn: 1.4, each: 0.17, last: 1.2, lastWarn: 1.25, lastHalf: 1.2, next: 2.9, damage: 23, push: 3 },
} as const;
export type MoreId = keyof typeof MORE;
export const MORE_IDS = Object.keys(MORE) as readonly MoreId[];
/** By AreaId: the one for the third candle, and the one for a heavy night, as places in MORE_IDS. */
export const MORE_OF: readonly (readonly [number, number])[] = [[0, 1], [2, 3], [4, 5], [6, 7], [8, 9]];

/** What some of them look and sound like when they land: one of the older blows of the same hand. The rest is fx/more.ts. */
const LIKE: Readonly<Record<number, number>> = {
  [SkillId.OsmerTrail]: SkillId.WaxLob, [SkillId.OsmerLamps]: SkillId.OsmerFloor, [SkillId.HesterBoat]: SkillId.HesterWheel, [SkillId.HesterClose]: SkillId.HesterThrust,
  [SkillId.HarveyRound]: SkillId.HarveyRow, [SkillId.HarveyFlail]: SkillId.HarveyOver, [SkillId.AllbrightNine]: SkillId.AllbrightAgain, [SkillId.AllbrightStatues]: SkillId.AllbrightPoint,
  [SkillId.PerrinAcross]: SkillId.PerrinLast, [SkillId.PerrinTracks]: SkillId.PerrinLetters,
};
export const likeOf = (skill: number): number => (skill >= SkillId.OsmerTrail && skill <= SkillId.PerrinTracks ? LIKE[skill]! : skill);

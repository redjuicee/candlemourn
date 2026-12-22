/** Every number of the three dead of the Long Field (docs/PLACES.md). The rules are those of data/enemies.ts, which takes them into ENEMIES. */
import type { AttackSpec, EnemySpec } from './enemies.ts';

/** Bent double, and quick on her feet. attack is a snatch, attack2 a clod: windup is when it leaves her hand, reach how wide it breaks. */
export const GLEANER_SPEC: EnemySpec = {
  name: 'Gleaner', hp: 48, armor: 0, radius: 0.38, mass: 1, xp: 5, poise: 14, stagger: 0.42,
  walk: 1.15, run: 2.9, walkClip: 1.2, runClip: 3.4, turn: 6, notice: -1.5, behind: 0.55,
  attack: { damage: 13.5, windup: 0.55, contact: 0.45, recover: 0.4, reach: 1.9, spread: 0.75, push: 1, rest0: 1.1, rest1: 2.2 },
  attack2: { damage: 10, windup: 0.55, contact: 0.5, recover: 0.5, reach: 0.95, spread: 0, push: 1, rest0: 6, rest1: 11 },
};
/** walk is not used: it stands, or it is on its way. attack brings both arms down, attack2 throws the coat open, and the birds go up round it. */
export const CROWMAN_SPEC: EnemySpec = {
  name: 'Crowman', hp: 50, armor: 0, radius: 0.42, mass: 1.1, xp: 11, poise: 16, stagger: 0.6,
  walk: 1.55, run: 5, walkClip: 1.55, runClip: 3.4, turn: 9, notice: 1, behind: 1,
  attack: { damage: 21, windup: 0.62, contact: 0.6, recover: 1, reach: 2.7, spread: 0.65, push: 4, rest0: 1.4, rest1: 2.4 },
  attack2: { damage: 7, windup: 0.95, contact: 0.7, recover: 0.8, reach: 3.3, spread: 0, push: 2, rest0: 9, rest1: 14 },
};
/** attack is one, attack2 is two, and MOWER.three the wide one. rest0 and rest1 of the first are the rest after all three. */
export const MOWER_SPEC: EnemySpec = {
  name: 'Mower', hp: 310, armor: 0.4, radius: 0.85, mass: 9, xp: 40, poise: 115, stagger: 0.7,
  walk: 1.1, run: 1.9, walkClip: 1.3, runClip: 2.5, turn: 2.2, notice: 0, behind: 0.5,
  attack: { damage: 26, windup: 0.85, contact: 0.6, recover: 0.3, reach: 3.2, spread: 1.2, push: 6, rest0: 1.2, rest1: 2 },
  attack2: { damage: 26, windup: 0.75, contact: 0.6, recover: 0.3, reach: 3.2, spread: 1.2, push: 6, rest0: 1.2, rest1: 2 },
};

export const GLEANER = {
  /** She throws from this near to this far, never two of them within `gap`. Flight time: at least, and more per metre. The share that is thrown to where one is going. */
  from: 3.4, to: 8.5, gap: 0.9, flight: 0.34, flightPerMetre: 0.055, lead: 0.5, gravity: 14,
  /** Lying in the corn she gets up when one is this near (times how well they see tonight), when she is struck, when a lamp calls, or when the corn is gone. */
  near: 4.6, rise: 0.75, /** From this height on it hides her. */ hides: 0.5,
  /** At most this many have something at once; how far she looks for it, how long it has to have lain there, and how near one may be to it. */
  thieves: 2, look: 8, lain: 1.4, mine: 2, reach: 0.55, fetchFor: 4,
  /** Metres a second with it in both arms, and until when: this far off, or this long. Then she puts it down. */
  haste: 4.3, gone: 20, runs: 8,
  /** Of the finished this share leave something for her: this many pennies' worth, for this long, and no more often than that in a night. It is only ever found money. */
  leaves: 0.22, worth: 4, lies: 7, most: 14, /** Seconds after one was fetched. */ again: 5,
} as const;

export const CROWMAN = {
  /** Who faces it within this angle is looking at it (radians, 70 degrees). At most this many are about at once. */
  look: 1.222, awake: 3,
  /** It strikes from this near, looked at or not; hops this far with it, in the last seconds before the arms come down; and comes no nearer than this. */
  strike: 2.9, hop: 1.1, hopFor: 0.26, stand: 1.5,
  /** Quick and jerky: so many starts a second, and the share of each that it moves. */
  beat: 2.4, go: 0.72,
  /** The pose it is found in, by how near it has come: farther than the first `idle`, then `speak`, `circle`, `snuffout`. */
  poses: [8, 5.5, 3.6],
  /** The birds: the chance of them when it could do either, and between two flights of them, whoever sends them up. */
  birds: 0.35, birdsRest: 7,
  /** What they leave of her light, and for how long. */
  dark: 0.5, darkFor: 3,
  /** Bent over with its arms down it takes this much more. */
  open: 1.4, /** Seconds into `attack` from which it is. */ bent: 0.62,
} as const;

export const MOWER = {
  standOff: 2.2,
  /** He steps into the second and the third: metres, in the last seconds before they land. */
  step: 0.8, stepFor: 0.35,
  /** Right round him, the scythe let out through his hands. */
  three: { damage: 35, windup: 1.15, contact: 1, recover: 0.72, reach: 3.7, spread: 0, push: 9, rest0: 1.2, rest1: 2 } as AttackSpec,
  /** Then the point is in the ground, for so long, and his apron does not help him. */
  stuck: 1.4, stuckArmor: 0,
  /** A blow that comes from behind him does this many times as much. `behind`: how far round it has to come from, as a cosine. */
  back: 1.6, behind: 0.35,
} as const;

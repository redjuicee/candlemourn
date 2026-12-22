/** Every number of the three dead of the Weir (docs/PLACES.md). The rules are those of data/enemies.ts, which takes them into ENEMIES. */
import type { AttackSpec, EnemySpec } from './enemies.ts';

const none: AttackSpec = { damage: 0, windup: 1, contact: 1, recover: 0, reach: 0, spread: 0, push: 0, rest0: 1, rest1: 1 };

/** Bent double, the coat full of river. Slower than the Tallowed and a little harder to put down. attack is a slap, attack2 the hold: both arms, and they stay shut. */
export const DROWNED: EnemySpec = {
  name: 'Drowned', hp: 52, armor: 0, radius: 0.4, mass: 1.2, xp: 5, poise: 16, stagger: 0.42,
  walk: 0.85, run: 2.3, walkClip: 0.9, runClip: 2.4, turn: 4.6, notice: -1.5, behind: 0.55,
  attack: { damage: 15, windup: 0.55, contact: 0.5, recover: 0.45, reach: 1.9, spread: 0.8, push: 1, rest0: 1, rest1: 2 },
  attack2: { damage: 10, windup: 0.65, contact: 0.55, recover: 0.6, reach: 2.6, spread: 0.55, push: 0, rest0: 4.5, rest1: 9 },
};
/** attack is the throw: windup is when the net leaves her hand, and it lands a moment later (EELWIFE.flight). reach and spread are the longest line and half its width. attack2 is reeling in, and hurts nobody by itself. */
export const EELWIFE_SPEC: EnemySpec = {
  name: 'Eelwife', hp: 60, armor: 0, radius: 0.44, mass: 1.3, xp: 11, poise: 18, stagger: 0.5,
  walk: 1.15, run: 3.1, walkClip: 1.1, runClip: 2.5, turn: 5, notice: 1.5, behind: 0.6,
  attack: { damage: 14, windup: 0.65, contact: 0.6, recover: 0.75, reach: 11, spread: 1.05, push: 0, rest0: 4, rest1: 6.5 },
  attack2: { ...none, windup: 0.42, contact: 0.42, recover: 0.78 },
};
/** attack is the sweep of the hook, attack2 the thrust that fetches her. */
export const LOCKMAN_SPEC: EnemySpec = {
  name: 'Lockman', hp: 300, armor: 0.35, radius: 0.85, mass: 9, xp: 40, poise: 115, stagger: 0.7,
  walk: 1.0, run: 1.65, walkClip: 1.2, runClip: 1.75, turn: 2, notice: 0, behind: 0.5,
  attack: { damage: 29, windup: 0.95, contact: 0.8, recover: 0.7, reach: 3.5, spread: 1.4, push: 8, rest0: 1, rest1: 1.8 },
  attack2: { damage: 17, windup: 0.95, contact: 0.8, recover: 1, reach: 7, spread: 0.6, push: 0, rest0: 4, rest1: 6.5 },
};

/** The arms that stay shut round her. */
export const HOLD = {
  /** At most this many at once; seconds one of them lasts, and what is left of her speed meanwhile. */
  most: 3, seconds: 1.2, slow: 0.5,
  /** Others may join in for this long after the first; when the last has let go, nobody takes hold again for `peace`. So it is over in `join + seconds`, whatever comes. */
  join: 0.5, peace: 2.5,
  /** It takes one long step into it: metres, in the last seconds before the arms shut. */
  step: 1.1, stepFor: 0.3,
  /** Farther from her than this it has lost her. How near it keeps, and how fast it comes along. */
  far: 2.8, near: 0.95, drag: 3.4,
} as const;

export const EELWIFE = {
  near: 7, far: 9.5, max: 11, backAt: 3, backFor: 1.1, backRest: 12,
  /** Seconds the net is in the air: at least, and more per metre. */
  flight: 0.26, flightPerMetre: 0.012,
  /** The line goes this far past her, and this share of the way to where she is heading. */
  past: 0.9, lead: 0.75,
  /** Seconds under the net at the most, and blows that cut it. */
  under: 1.2, blows: 2,
  /** Between the end of one net and the start of the next, whoever throws it. */
  peace: 1.8,
  /** Reeling in: metres to a pull, when they come, how near they bring her. */
  pull: 2, at: [0.42, 0.82], stop: 2.4,
  /** The Drowned within this of whoever is netted come this much faster, and do not wait for their turn. */
  smell: 9, haste: 1.4,
} as const;

export const LOCKMAN = {
  standOff: 2.7,
  /** The hook itself goes this far; for the rest of the lane he comes along, in the last `stride` seconds before it bites. */
  hook: 3.7, stride: 0.45,
  /** Nearer than this he sweeps and does not thrust. */
  thrustFrom: 3.1,
  /** What it bites is fetched to `stop` metres before him: m/s, and for how long at the most. */
  fetch: 15, fetchFor: 0.55, stop: 1.6,
  /** And then this, announced like everything else. */
  blow: { damage: 22, windup: 0.62, contact: 0.8, recover: 0.95, reach: 2.7, spread: 0.6, push: 8, rest0: 1.6, rest1: 2.4 } as AttackSpec,
  /** A blow that comes from behind him does this many times as much. `behind`: how far round it has to come from, as a cosine. */
  back: 1.6, behind: 0.35,
} as const;

/** A Drowned that lies under water, or under the boards, does not get up for the noise: only when she is this near (times how well they see tonight), when it is struck, or when a lamp calls it. */
export const UNDER = { near: 3.8, /** Seconds from the first hand to its feet. */ rise: 0.85 } as const;

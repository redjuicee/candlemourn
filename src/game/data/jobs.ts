/** The small jobs (paid on the day): which there are, where, when each opens, and what it pays. Each job's own numbers stand below, under its name. No imports but ids. */
import { AreaId } from '../ids.ts';

/** RunState.job. */
export const JobId = { None: 0, Toll: 1, Quarry: 2, Orchard: 3, Gate: 4 } as const;
export type JobId = (typeof JobId)[keyof typeof JobId];
export const JOB_COUNT = 4;
/** By JobId, for the address (?job=toll), the register and the test player. */
export const JOB_KEYS = ['', 'toll', 'quarry', 'orchard', 'gate'] as const;
/** Whose kit, dead and sounds a job borrows. */
export const JOB_AREA: readonly AreaId[] = [AreaId.Abbey, AreaId.Field, AreaId.Abbey, AreaId.Field, AreaId.Weir];
/** The light that has to have been put out before anybody asks her. */
export const JOB_AFTER: readonly AreaId[] = [AreaId.Abbey, AreaId.Abbey, AreaId.Weir, AreaId.Field, AreaId.School];

export const JOBS = {
  /** She goes in at this level, with everything on the bar. */
  level: 5,
  /** Three times one of three, before anybody comes; after so many seconds it begins with what she has. */
  picks: 3, dishes: 3, waits: 40,
  /** How many rounds there are, each open once the one before it is done. */
  rounds: 3,
  /** By round: what the dead have more of, and what it pays more. */
  hp: [1, 1.5, 2.2], power: [1, 1.25, 1.55], pay: [1, 1.6, 2.4],
  /** Pennies by stubs: gone out, done, well, very well; and years in the trade (as `earn` counts them). */
  pennies: [0, 90, 140, 200], years: [0, 45, 65, 90],
  /** Full pay once for each candle put out since the last time; else this share. */
  again: 1 / 3,
  /** Score (0 to 100) from which it was done well, and very well, by JobId. */
  well: [0, 40, 25, 60, 50], very: [0, 75, 50, 85, 80],
  /** Seconds between the end and the page for it. */
  after: 3,
} as const;

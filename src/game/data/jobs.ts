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
  hp: [1, 1.15, 1.35], power: [1, 1.08, 1.15], pay: [1, 1.6, 2.4],
  /** Pennies by stubs: gone out, done, well, very well; and years in the trade (as `earn` counts them). */
  pennies: [0, 90, 140, 200], years: [0, 45, 65, 90],
  /** Full pay once for each candle put out since the last time; else this share. */
  again: 1 / 3,
  /** Score (0 to 100) from which it was done well, and very well, by JobId. */
  well: [0, 40, 25, 60, 50], very: [0, 70, 50, 85, 80],
  /** Seconds between the end and the page for it. */
  after: 3,
} as const;

/** The Toll House (jobs/toll.ts). Roads: 0 to one hand, 1 straight across from the gate, 2 to the other. */
export const TOLL = {
  /** What the gate can take, by round; how wide it is to them. */
  gate: [1000, 1500, 2000], radius: 1.7,
  /** The last wave is over by then, and so is it all. */
  seconds: 150,
  /** Seconds from the start; by road how many on foot, how many dogs (who only want her) and how many Mowers. */
  waves: [
    { at: 0, foot: [0, 6, 0], dogs: 0, big: [0, 0, 0] },
    { at: 20, foot: [6, 0, 0], dogs: 2, big: [0, 0, 0] },
    { at: 43, foot: [5, 0, 6], dogs: 2, big: [0, 0, 0] },
    { at: 68, foot: [0, 6, 4], dogs: 2, big: [0, 1, 0] },
    { at: 94, foot: [5, 5, 5], dogs: 3, big: [0, 0, 0] },
    { at: 120, foot: [5, 4, 5], dogs: 3, big: [1, 0, 1] },
  ],
  /** More on foot in round 2 and 3; so many step out of a road at once, this far apart in time. */
  more: [1, 1.15, 1.3], perStep: 2, gap: 0.35,
  /** From round 2 on the first of every wave is well remembered. */
  led: 2,
  /** What one of them leaves: the chance of a penny, how many a Mower does, how long they lie, how near she has to pass, and the share of the gate one mends. */
  coin: { chance: 0.7, big: 5, lies: 16, near: 1.35, mends: 0.022 },
  /** The two braziers: how near and how long to light one, how long it burns, how far it is felt and what it leaves of their pace. */
  fire: { near: 2, light: 0.9, burns: 30, reach: 5.2, slow: 0.5 },
  /** Below this share somebody says so. */
  low: 0.35,
} as const;

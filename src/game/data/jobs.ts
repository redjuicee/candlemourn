/** The small jobs (paid on the day): which there are, where, when each opens, and what it pays. Each job's own numbers stand below, under its name. No imports but ids. */
import { AreaId } from '../ids.ts';

/** RunState.job. */
export const JobId = { None: 0, Toll: 1, Quarry: 2, Orchard: 3, Gate: 4, Wake: 5, Home: 6, /** The Night of the Notice (docs/NOTICE.md), which only borrows the frame of a job: it is on no page of jobs, and is not kept when the page is closed. */ Notice: 7 } as const;
export type JobId = (typeof JobId)[keyof typeof JobId];
/** Without the Notice: this is what the saves and the pages count to. */
export const JOB_COUNT = 6;
/** How many of them the page of small jobs speaks of. The sixth, the Long Way Home, is there when this is 6; until then only ?job=home goes to it. */
export const JOBS_SHOWN: number = 5;
/** By JobId, for the address (?job=toll), the register and the test player. */
export const JOB_KEYS = ['', 'toll', 'quarry', 'orchard', 'gate', 'wake', 'home', 'notice'] as const;
/** Whose kit, dead and sounds a job borrows. */
export const JOB_AREA: readonly AreaId[] = [AreaId.Abbey, AreaId.Field, AreaId.Abbey, AreaId.Field, AreaId.Weir, AreaId.Field, AreaId.Field, AreaId.Abbey];
const EVERYWHERE: readonly AreaId[] = [AreaId.Abbey, AreaId.Weir, AreaId.Field, AreaId.School, AreaId.Snow];
/** Where a job is tonight: the Long Way Home runs through any place whose light is out, by its seed. */
export function jobArea(job: number, seed: number, candles: readonly number[] = []): AreaId {
  if (job !== JobId.Home) return JOB_AREA[job]!;
  const out = EVERYWHERE.filter((a) => candles[a]! > 0), of = out.length ? out : EVERYWHERE;
  return of[(Math.imul(seed >>> 0, 2654435761) >>> 8) % of.length]!;
}
/** The light that has to have been put out before anybody asks her. */
export const JOB_AFTER: readonly number[] = [AreaId.Abbey, AreaId.Abbey, AreaId.Weir, AreaId.Field, AreaId.School, -1, -1, -1];
/** One that hangs on no light of its own is asked once so many of them are out, wherever. */
export const JOB_AFTER_ANY: readonly number[] = [0, 0, 0, 0, 0, 2, 3, 99];
/** Whether the dead of all places may turn up at a job, so that all of them have to be loaded, seen and heard: at the Wake, and on the long road anywhere but in the Round, where they are seeing each other home. */
export const fromAll = (job: number, area: number) => job === JobId.Wake || (job === JobId.Home && area !== AreaId.Snow);
/** How many rounds each has. The Wake has one, and no end but hers. */
export const JOB_ROUNDS: readonly number[] = [0, 3, 3, 3, 3, 1, 3, 1];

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
  well: [0, 40, 25, 60, 50, 420, 40, 90], very: [0, 70, 50, 85, 80, 600, 80, 150],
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
  /** By round: every so many waves one of them is remembered well enough to have a trait. 0 none. */
  led: [0, 3, 2],
  /** What one of them leaves: the chance of a penny, how many a Mower does, how long they lie, how near she has to pass, and the share of the gate one mends. */
  coin: { chance: 0.7, big: 5, lies: 16, near: 1.35, mends: 0.022 },
  /** The two braziers: how near and how long to light one, how long it burns, how far it is felt and what it leaves of their pace. */
  fire: { near: 2, light: 0.9, burns: 30, reach: 5.2, slow: 0.5 },
  /** Below this share somebody says so. */
  low: 0.35,
} as const;

/** The Quarry (jobs/quarry.ts). */
export const QUARRY = {
  /** One after another, by round: health and damage beyond JOBS.hp and JOBS.power; seconds before the first, and between two of them. */
  hp: [1.15, 1.3, 1.5], power: [0.35, 0.44, 0.53], first: 1.2, pause: 5, forms: 0.8,
  /** What one swallow less costs is given back between two of them. */
  swallows: 1,
  stone: {
    /** Blows until one goes: hers count for one, theirs for so many. How near a blow has to land. */
    holds: 3, theirs: 2, near: 1.3,
    /** It goes over away from the blow: how far, how wide, how long that takes, what it does to her (before the round), and to the dead: a share of their health, and seconds on their knees. */
    leans: 1.7, wide: 2.3, delay: 0.5, hers: 18, push: 7, share: 0.1, stun: 1.7,
    /** From the rim: the first after so many seconds of a fight, then one in so many, by round; how long it is seen coming. */
    first: 7, every: [13, 10, 7.5], falls: 1.3, drop: 0.32,
  },
} as const;

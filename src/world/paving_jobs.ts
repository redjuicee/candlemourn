import { JobId } from '../game/data/jobs.ts';
import { AreaId } from '../game/ids.ts';
import { smooth } from '../core/math.ts';
import { STEP } from './roadnet.ts';
import type { DungeonData } from './types.ts';

/**
 * How the grounds that are no common night are laid: the small jobs, the Long Way Home, the Night of the Notice. The hands are the places' own (paving.ts, paving_weir.ts,
 * paving_school.ts, paving_snow.ts, tillage.ts); what is written here is which of them comes, and what is different about the ground they find.
 */

/** Numbers as in STYLES of paving.ts. `like`: whose pattern it follows. `of`: the plan's place it lies in. */
export interface JobFloor {
  as: string; like: string; of: string; per: number; patch: number; wet: readonly [number, number]; crack: number; gone: number;
  /** How much larger than a flagstone each piece of it is. */ big?: number;
  /** How much larger than the abbey's own its cobbles are. */ sett?: number;
  /** Into how many parts it breaks, at the most. */ parts?: number;
  /** What fills the gaps was struck off the stone here: chips, in no rows. */ chips?: boolean;
  /** Eleven years before: nothing has sunk, broken or been written on, and the floor is swept. */ whole?: boolean;
}
const QUARRY: JobFloor = { as: 'quarry', like: 'quarry', of: 'well', per: 16, patch: 0.565, wet: [0.545, 0.63], crack: 0.86, gone: 2.2, big: 2.0, parts: 6, chips: true };
/** The abbey's stretch of the Long Way Home: a cart road of flags that nobody has mended, cobbled where it had to be. */
const ROAD: JobFloor = { as: 'road', like: 'road', of: 'well', per: 9, patch: 0.600, wet: [0.50, 0.63], crack: 0.20, gone: 1.6, sett: 1.75 };
const WHOLE = { patch: 2, wet: [2, 3] as const, crack: 0.02, gone: 0, whole: true };
const EVENING: readonly JobFloor[] = [
  { ...WHOLE, as: 'old_stair', like: 'stair', of: 'stair', per: 14 }, { ...WHOLE, as: 'old_pouring', like: 'pouring', of: 'pouring', per: 18 }, { ...WHOLE, as: 'old_names', like: 'names', of: 'names', per: 14 },
  { ...WHOLE, as: 'old_belfry', like: 'belfry', of: 'belfry', per: 14 }, { ...WHOLE, as: 'old_ninth', like: 'ninth', of: 'ninth', per: 14 }, { ...WHOLE, as: 'old_keeping', like: 'keeping', of: 'keeping', per: 14 },
];
/** The floors that paving.ts lays for a job, or null where another hand does, or none. */
export function jobFloors(d: DungeonData): readonly JobFloor[] | null {
  if (d.notice) return EVENING;
  if (d.job?.id === JobId.Quarry) return [QUARRY];
  return d.job?.id === JobId.Home && (d.area ?? 0) === AreaId.Abbey ? [ROAD] : null;
}
/** Whether a job's ground has setts and boards of the Weir, or the school's. */
export const jobAtTheRiver = (d: DungeonData) => d.area === AreaId.Weir && (d.job?.id === JobId.Gate || d.job?.id === JobId.Home);
export const jobAtSchool = (d: DungeonData) => d.area === AreaId.School && d.job?.id === JobId.Home;
/** Whether worker and page have to lay one at all. */
export const jobPaved = (d: DungeonData) => d.seed !== 0 && (!!d.notice || jobFloors(d) !== null || jobAtTheRiver(d) || jobAtSchool(d));
/** Whether a piece lies on the hill at the end of the Long Way Home. Only under the snow do the kit's own stay there. */
export const onTheHill = (d: DungeonData, y: number) => !!d.road && y > 0.015;
/** Which way the hill goes up, and where it begins: along x (or z), down the axis from `top`, a step every two metres (`Road.raise`). */
export function hillOf(d: DungeonData): { alongX: boolean; top: number } | null { const h = d.road?.hill; return h ? { alongX: h.w > h.d, top: (h.w > h.d ? h.x : h.z) + Math.max(h.w, h.d) / 2 } : null; }
/** How much of the way from one step to the next is slope, to either side of its edge; the rest of it is level. */
export const WORN = 0.14;
/** How high the ground lies there: the steps of the rules, worn down at their edges. */
export function hillAt(d: DungeonData): ((x: number, z: number) => number) | null {
  const q = hillOf(d); if (!q) return null;
  return (x, z) => { const t = (q.top - (q.alongX ? x : z)) / 2, k = Math.floor(t), f = t - k; if (t <= -WORN) return 0; return STEP * (Math.min(9, Math.max(0, k)) + (k >= -1 && k < 9 ? smooth(1 - WORN, 1 + WORN, f) : 0) - (k > 0 && k <= 9 ? 1 - smooth(-WORN, WORN, f) : 0)); };
}

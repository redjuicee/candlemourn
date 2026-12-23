/**
 * Another way of doing it: every skill from the right button to R has a second one (game/ways.ts, words/ways.ts, docs/CLASSES.md). Numbers and ids only.
 * How often a skill has been used and which ways have opened are numbers of the register, so they belong to a class and not to a night.
 */
import { Bar, BAR_COUNT, CLASS_KEYS } from '../ids.ts';

/** A use counts when one of the dead is this near. */
export const WAYS = { near: 10 } as const;
/** The bits of HomeState.ways that mean something: the right button, Q, W, E, R. */
export const WAY_BITS = 0b111110;
export const hasTwo = (at: number) => at >= Bar.Second && at <= Bar.R;

/** By ClassId, then by place on the bar: how many uses among the dead until the other way is hers. An evening or two each. */
export const WAY_NEEDS: readonly (readonly number[])[] = [
  [0, 120, 60, 60, 25, 10, 0, 0],
  [0, 100, 40, 35, 45, 10, 0, 0],
  [0, 110, 60, 35, 40, 10, 0, 0],
  [0, 80, 40, 35, 40, 10, 0, 0],
  [0, 40, 60, 25, 40, 10, 0, 0],
  [0, 100, 40, 40, 30, 10, 0, 0],
];
const ids = (what: string) => CLASS_KEYS.map((k) => Array.from({ length: BAR_COUNT }, (_, at) => `${what}.${k}.${at}`));
/** By ClassId and place: the number of uses in the register, and the one that says that the way has opened. */
export const WAY_USES = ids('use'), WAY_OPEN = ids('way');
/** All thirty, for the register's deeds. */
export const ALL_WAYS: readonly string[] = WAY_OPEN.flatMap((of) => of.filter((_, at) => hasTwo(at)));

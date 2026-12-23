/**
 * What can be made better at the Late House (docs/HOME.md, "Mended"): whose corner it is, what each step costs, and the one small thing it
 * gives for good. Nobody has to have any of it. Words are in words/mended.ts, the doing in game/mending.ts, the furniture in world/furnish.ts.
 *
 * Kept among the register's numbers, for all of the six together: `house.<id>` how many steps have been paid for, `house.<id>.on` 1 while the
 * last of them is being made (it stands there on the evening after), `house.<id>.new` 1 until somebody has come in and seen it.
 */
import { NpcId } from '../ids.ts';

/** The order is that of the page, and Ev.Mended's `c`: add at the end. */
export const MEND_IDS = ['kettle', 'roof', 'table', 'dresser', 'cat', 'sign', 'window', 'lamp', 'rug', 'bed', 'case', 'clock', 'pictures', 'bell', 'pot', 'garden'] as const;
export type MendId = (typeof MEND_IDS)[number];
export const MEND_COUNT = MEND_IDS.length;
/** Place of each in MEND_IDS: `stands(g, Mend.kettle)`. */
export const Mend = Object.fromEntries(MEND_IDS.map((id, i) => [id, i])) as { readonly [K in MendId]: number };

export interface MendRow { readonly who: NpcId; /** Pennies for each step. */ readonly prices: readonly number[] }
export const MENDS: Readonly<Record<MendId, MendRow>> = {
  kettle: { who: NpcId.Ida, prices: [900] },
  roof: { who: NpcId.Ida, prices: [1500] },
  table: { who: NpcId.Ida, prices: [1200, 4000] },
  dresser: { who: NpcId.Ida, prices: [4500] },
  cat: { who: NpcId.Ida, prices: [300] },
  sign: { who: NpcId.Ida, prices: [600] },
  window: { who: NpcId.Bess, prices: [1000] },
  lamp: { who: NpcId.Bess, prices: [800] },
  rug: { who: NpcId.Bess, prices: [800] },
  bed: { who: NpcId.Bess, prices: [2000, 5000] },
  case: { who: NpcId.Tobit, prices: [2500, 6500] },
  clock: { who: NpcId.Tobit, prices: [2500] },
  pictures: { who: NpcId.Tobit, prices: [3000] },
  bell: { who: NpcId.Tobit, prices: [500] },
  pot: { who: NpcId.Maud, prices: [4000, 12000] },
  garden: { who: NpcId.Maud, prices: [2000, 5000] },
};
/** By place in MEND_IDS. */
export const MEND_AT: readonly MendRow[] = MEND_IDS.map((id) => MENDS[id]);

/** Steps paid for, as the register keeps them: anything of each is counted for the deeds as well. */
export const MEND_COUNTS: readonly string[] = MEND_IDS.map((id) => `house.${id}`);

/** What each gives. Where there are two steps, the second is a number of its own. The cat gives nothing at all. */
export const GIVES = {
  /** One more dish by the first lamp of a night. */ kettle: { dishes: 1 },
  /** Health. */ roof: { health: 5 },
  /** Another stub in a sitting; and Flame. */ table: { stubs: 1, flame: 5 },
  /** What a night teaches, as a share more. */ dresser: { years: 0.03 },
  /** Pennies, as a share more. */ sign: { pennies: 0.02 },
  /** The reach of her light, as a share more. */ window: { light: 0.03 },
  /** Levels better, what Bess has out. */ lamp: { levels: 1 },
  /** Per cent quicker on her feet. */ rug: { speed: 1 },
  /** One evening in so many somebody looks in; and what they leave under the pillow. */ bed: { round: 2, pillow: 40 },
  /** So many things more on Tobit's shelf at each step, and how many levels better those are. */ case: { more: 1, levels: 1 },
  /** Pennies for a candle put out within so many seconds. */ clock: { pays: 60, within: 600 },
  /** For each picture on the wall: how much less it hurts what a keeper does, as a share. */ pictures: { less: 0.01 },
  /** Seconds longer in which nothing hurts once she is back out there. */ bell: { shield: 1.5 },
  /** Off what Maud asks for a coat of wax, by step. */ pot: { off: [0, 0.05, 0.1] as readonly number[] },
  /** Swallows of chrism; and how much more each of them mends, in points of a hundred. */ garden: { chrism: 1, heals: 5 },
} as const;

/** One more plate on the dresser for so many deeds, on top of the four there are; and as many as go on it. */
export const PLATES = { first: 4, every: 6, most: 20 } as const;
/** How the garden stands: so many nights, whoever is out, from one height to the next. */
export const GROWS = { nights: 2, heights: 3 } as const;

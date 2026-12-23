/** Every number of the Late House: pennies, trade, the dipping pot, dying and the later nights. docs/HOME.md says why, docs/ECONOMY.md what they do over five nights. */
import { ITEM_LEVEL } from './items.ts';
import { HEAVY } from './nights.ts';

/** What each night after the first adds, as a share of the first. The shares add up, they don't multiply. */
export const NIGHT = {
  /** The dead: health and damage. */
  hp: 0.38, damage: 0.46,
  /** Osmer: health and damage. His health on the first night is OSMER.hp in data/enemies.ts. */
  osmerHp: 0.28, osmerDamage: 0.28,
  /**
   * From the night after `after` on each one adds this share more to every blow, theirs and the keeper's: by then she wears a good deal more than on the first
   * two, and without it nobody who pays any attention goes out again (docs/BALANCE.md).
   */
  later: { after: 3, damage: 0.12, keeper: 0.11 },
  /** Levels added to what is found and sold. */
  items: 1,
  /** The last night that still gets harder. */
  last: 8,
  /**
   * After that her things (a coat of wax up to fifteen times on each) and her years in the trade (KNACK in data/trade.ts) go on making her
   * stronger, most of it by the fortieth night, so the dead go on too, a little with every night until `until`: whatever they were, times
   * 1 + this. Played by the test player: a keeper keeps lasting about 60 to 85 seconds, and eight pennyweights still bite on night 28.
   */
  long: { hp: 0.6, damage: 0.7, boss: 0.7, until: 40 },
} as const;
/** How many nights' worth of growth this night has: 0 on the first. */
export const growth = (night: number) => Math.max(0, Math.min(NIGHT.last, night) - 1);
/** Nights since the last of the easy ones (NIGHT.later), as long as they still get harder. */
export const pastEasy = (night: number) => Math.max(0, Math.min(NIGHT.last, night) - NIGHT.later.after);
/** How far along the long road after the last heavier night this one is, 0 to 1. */
export const longRoad = (night: number) => Math.max(0, Math.min(1, (night - NIGHT.last) / (NIGHT.long.until - NIGHT.last)));
/** A sitting makes what is found better for this many candles, and no further. */
export const DEEPEST_FINDS = 5;
/** The highest level anything can have. The shelves stop far below it. */
export const TOP_ITEM_LEVEL = ITEM_LEVEL + NIGHT.items * (NIGHT.last - 1) + DEEPEST_FINDS + HEAVY.items * HEAVY.most;

/** Years in the trade (docs/NIGHTS.md, 5): what each thing is worth. */
export const YEARS = { finished: 1, big: 6, remembered: 10, lamp: 25, candle: 100, deeper: 20, /** Times the candles a notice is heavy. */ notice: 40 } as const;

export const PENNIES = {
  /** Left by the finished, by ModelId. */
  dead: [0, 2, 2, 3, 4, 20, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 4, 20, 0, 2, 4, 20, 0, 20, 2, 4, 0, 0, 0, 2, 4, 20, 3] as readonly number[],
  chest: 25, osmer: 150,
  /** Nobody can carry more. */
  most: 999_999,
} as const;

export const TRADE = {
  /** Pennies for each point of an item's score: what she gets, and what she pays. */
  sell: 0.5, buy: 5,
  /** How many sold things wait to be bought back, at the price she was paid. */
  soldBack: 12,
  /** What stands on the shelves, by NpcId: one thing for each of these slots. Never cherished. */
  shelf: [[], [], [0, 1, 4, 5, 6], [3, 7, 2], []] as readonly (readonly number[])[],
} as const;

/** Sister Maud's pot: making a thing stronger. */
export const STRENGTHEN = {
  /** Each of the first five steps adds this share of its first numbers, and each one after them `slow`. */
  share: 0.08, well: 5, slow: 0.05, steps: 15,
  /** Pennies for step n: first * more ^ (n - 1), and after the fifth `slowMore` for each. Hoods, gloves, boots and brooches cost SLOT_SHARE of it, as they give. */
  first: 130, more: 1.6, slowMore: 1.3,
} as const;

/** Sister Maud's pot: getting another line in place of one. */
export const CHANGE = {
  /** Pennies, and how much more for each time the same thing was changed before. SLOT_SHARE of it for small things. */
  cost: 120, more: 60,
} as const;

/**
 * What going out costs. The one place to change it.
 * loose: things in the bag. 'drop': they fall in one bundle, to be fetched once; 'lose': gone; 'keep': nothing happens.
 * worn: the same for what she wears. pennies: share of them that is lost.
 */
export const DEATH: { readonly loose: 'keep' | 'drop' | 'lose'; readonly worn: 'keep' | 'drop' | 'lose'; readonly pennies: number; readonly near: number } = {
  loose: 'drop', worn: 'keep', pennies: 0,
  /** How near she must come to have her bundle back. */
  near: 1.6,
};

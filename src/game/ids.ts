/** Numeric ids shared by the simulation and the presentation. Plain constants, so Node can run the simulation in tests. */
export const ModelId = { Mourner: 0, TallowedA: 1, TallowedB: 2, Wickhound: 3, Chandler: 4, Tollman: 5, Osmer: 6 } as const;
export type ModelId = (typeof ModelId)[keyof typeof ModelId];
/** File names under public/assets/char, by ModelId. */
export const MODEL_FILES = ['mourner', 'tallowed_a', 'tallowed_b', 'wickhound', 'chandler', 'tollman', 'osmer'] as const;

/** Clip ids. The renderer maps them to the clip names in docs/ART.md; a model without one falls back to idle. */
export const CLIPS = [
  'idle', 'walk', 'run', 'hit', 'death', 'alert',
  'reap1', 'reap2', 'reap3', 'lance', 'censer', 'snuff', 'vigil', 'dawnfall', 'dash', 'drink',
  'attack', 'attack2', 'rise', 'sit', 'circle', 'stuck',
  'reach', 'snuffout', 'summon', 'frenzy', 'kneel', 'speak',
] as const;
export type ClipName = (typeof CLIPS)[number];
export const Clip = Object.fromEntries(CLIPS.map((c, i) => [c, i])) as { readonly [K in ClipName]: number };

export const SkillId = {
  None: 0,
  Reap: 1, Lance: 2, Censer: 3, Vigil: 4, Snuff: 5, Dawnfall: 6, Wickstep: 7, Chrism: 8,
  // The dead.
  TallowSwipe: 16, TallowLunge: 17, HoundLeap: 18, WaxLob: 19, WaxPuddle: 20, LadleSwipe: 21, TollSlam: 22, TollSweep: 23,
  OsmerSweep: 32, OsmerFloor: 33, OsmerReach: 34, OsmerSnuffout: 35, OsmerSummon: 36, OsmerFrenzy: 37,
} as const;
export type SkillId = (typeof SkillId)[keyof typeof SkillId];

export const Side = { Mourner: 0, Dead: 1 } as const;
export const TelegraphShape = { Circle: 0, Cone: 1, Line: 2, Ring: 3 } as const;
export const Rarity = { Plain: 0, Kept: 1, Cherished: 2 } as const;
export const Slot = { Snuffer: 0, Shroud: 1, Lantern: 2, Ring: 3 } as const;
export const UiSound = { Hover: 0, Click: 1, Open: 2, Close: 3, Equip: 4, Error: 5, Title: 6 } as const;

/** The seven places of the level, in the order of docs/LORE.md. */
export const PLACES = ['stair', 'well', 'pouring', 'belfry', 'names', 'ninth', 'keeping'] as const;
export type Place = (typeof PLACES)[number];

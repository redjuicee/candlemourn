/** Keepsake numbers: what each affix is worth, what the named effects do, and how often things drop. Words are in game/text.ts. */
import type { AffixId, EffectId } from '../text.ts';
import type { PlayerState } from '../game.ts';

export const AFFIX_IDS = ['damage', 'fire', 'health', 'armour', 'speed', 'flameMax', 'flameGain', 'light', 'critical', 'cooldown', 'chrism'] as const satisfies readonly AffixId[];
export const EFFECT_IDS = ['lanceFork', 'danceFire', 'reapWave', 'vigilTwin', 'snuffChain', 'censerPull', 'dawnEcho', 'flameOnHurt', 'lampwalk', 'houndsAfraid', 'slowWax', 'lastBreath'] as const satisfies readonly EffectId[];
/** The bit of each cherished effect in PlayerState.effects. */
export const EffectBit = Object.fromEntries(EFFECT_IDS.map((id, i) => [id, 1 << i])) as Readonly<Record<EffectId, number>>;
/** Whether the Mourner is wearing something with this effect. */
export const hasEffect = (ps: PlayerState, bit: number) => (ps.effects & bit) !== 0;

/** value = (base + perLevel * (level - 1)) * roll. weight: score per point, chosen so that a typical affix scores about 10 at level 1. */
export const AFFIX_VALUE: Readonly<Record<AffixId, { base: number; perLevel: number; weight: number }>> = {
  damage: { base: 8, perLevel: 3, weight: 1.4 },
  fire: { base: 12, perLevel: 4, weight: 0.8 },
  health: { base: 14, perLevel: 6, weight: 0.75 },
  armour: { base: 4, perLevel: 1.3, weight: 2.4 },
  speed: { base: 5, perLevel: 0.7, weight: 1.8 },
  flameMax: { base: 10, perLevel: 3, weight: 0.9 },
  flameGain: { base: 10, perLevel: 3, weight: 0.8 },
  light: { base: 10, perLevel: 2, weight: 0.7 },
  critical: { base: 3, perLevel: 0.8, weight: 3 },
  cooldown: { base: 6, perLevel: 1.4, weight: 1.5 },
  chrism: { base: 12, perLevel: 4, weight: 0.6 },
};
/** Every roll is between these. */
export const ROLL = { low: 0.85, high: 1.15 } as const;

/** What every item of a slot gives, whatever its rarity, by Slot. So no keepsake is ever useless. */
export const SLOT_STAT: readonly AffixId[] = ['damage', 'health', 'flameMax', 'critical'];
/** What a kept or cherished item of a slot can add, by Slot. */
export const SLOT_AFFIXES: readonly (readonly AffixId[])[] = [
  ['fire', 'critical', 'flameGain', 'cooldown'],
  ['armour', 'speed', 'chrism', 'cooldown'],
  ['light', 'flameGain', 'fire', 'cooldown'],
  ['damage', 'flameGain', 'health', 'speed', 'fire'],
];
/** Chance that a kept item has two affixes instead of one. */
export const SECOND_AFFIX = 0.45;
/** Score added for a named effect: more than any two affixes, because it changes how you play. */
export const EFFECT_SCORE = 30;

/** Upper limits of a stat over all four items, in per cent. */
export const STAT_CAP: Partial<Record<AffixId, number>> = { armour: 40, speed: 25, critical: 40, cooldown: 35 };

export const DROPS = {
  /** What a finished enemy adds towards the next drop, by ModelId. */
  worth: [0, 1, 1, 1.3, 2, 7, 0] as readonly number[],
  /** Worth needed for each drop in turn. The first comes with the third Tallowed; the last value repeats. */
  every: [3, 6, 9, 12, 14, 16, 18] as readonly number[],
  /** Each need is varied by this much either way. */
  jitter: 0.2,
  /** Enemies stop dropping after this many, so the bag stays readable. Chests do not count. */
  most: 12,
  /** Drops (counted over the whole run, chests included) that are cherished whatever the dice say. */
  cherishedAt: [5, 9] as readonly number[],
  /** Chances for every other drop. */
  cherished: 0.07, kept: 0.6,
  /** The first drops are never plain. */
  neverPlain: 2,
} as const;

export const PICKUP = {
  /** Walking within this distance picks it up; clicking reaches a little further. */
  walk: 1.1, click: 1.5,
  /** Something you dropped stays put until you have walked this far from it. */
  leave: 2.2,
  /** Seconds on the floor before it can be walked over, so you see it land. */
  settle: 0.45,
} as const;

/** The numbers behind the twelve cherished effects. */
export const EFFECT = {
  /** The Lance's two halves: angle in radians either side, and share of its damage. */
  lanceFork: { angle: 0.38, damage: 0.75 },
  danceFire: { life: 2 },
  reapWave: { damage: 17, speed: 15, radius: 1.15, life: 0.55, burnDps: 5, burnFor: 2 },
  vigilTwin: { apart: 1.9 },
  /** How far the next one may be, how weak, how many, and the beat between them. */
  snuffChain: { reach: 5, weak: 0.35, most: 5, every: 0.12, refund: 6 },
  censerPull: { speed: 5.5, stop: 1.5 },
  dawnEcho: { after: 0.6, damage: 0.45, radius: 7 },
  /** Flame for losing all your health; a hit gives its share. */
  flameOnHurt: { full: 110 },
  lampwalk: { over: 0.5, speed: 0.18 },
  /** Read by game/enemies: extra circling time, and the half angle in front of you that a hound will not leap from. */
  houndsAfraid: { circle: 1.8, front: 1.1 },
  slowWax: { speed: 0.72 },
  /** Health left standing, and the moment of peace after it. */
  lastBreath: { health: 0.2, invuln: 1.2 },
} as const;

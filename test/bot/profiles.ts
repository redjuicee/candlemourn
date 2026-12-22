/**
 * Three kinds of person. Times are seconds, distances metres, chances 0..1.
 * These are estimates of how people play, not measurements of anybody: compare runs with each other before trusting one number.
 */
export interface Profile {
  name: string;
  /** Time from something appearing to a hand moving: mean and spread. */
  react: number; reactSd: number;
  /** Seconds between fresh looks at the whole screen. */
  think: number;
  /** Chance of noticing a shape on the floor at all. */
  notice: number;
  /** Pointer error on the floor. */
  aim: number;
  /** Drinks below this share of health, and backs off below `retreat`. */
  healAt: number; retreat: number;
  /** Chance per look of using the skill that fits, rather than plain Reap. */
  skills: number;
  /** Flame kept back so that the lantern does not go out. */
  reserve: number;
  /** Walks out of shapes when there is time, and saves the dodge. */
  walksOut: boolean;
  /** Goes for the dangerous one first. */
  picks: boolean;
  /** Chance of walking over to a thing on the floor, a chest, or words on a wall. */
  loot: number; chest: number; read: number;
  /** Chance of putting on a better item at the next quiet moment. */
  equip: number;
  /** Seconds of looking about on entering a new place. */
  look: number;
}

export const PROFILES: Record<string, Profile> = {
  /** Not a person but a yardstick: never gets out of the way of anything. A fight this one wins asks nothing of anybody. */
  stubborn: { name: 'stubborn', react: 0.55, reactSd: 0.18, think: 0.4, notice: 0, aim: 0.7, healAt: 0.4, retreat: 0, skills: 0.35, reserve: 0, walksOut: false, picks: false, loot: 0.6, chest: 0.5, read: 0, equip: 0.4, look: 0.5 },
  careless: { name: 'careless', react: 0.55, reactSd: 0.18, think: 0.4, notice: 0.45, aim: 0.7, healAt: 0.25, retreat: 0, skills: 0.35, reserve: 0, walksOut: false, picks: false, loot: 0.6, chest: 0.5, read: 0.1, equip: 0.4, look: 0.5 },
  average: { name: 'average', react: 0.36, reactSd: 0.1, think: 0.22, notice: 0.78, aim: 0.4, healAt: 0.4, retreat: 0.2, skills: 0.65, reserve: 12, walksOut: true, picks: false, loot: 0.85, chest: 0.8, read: 0.35, equip: 0.8, look: 2 },
  good: { name: 'good', react: 0.24, reactSd: 0.05, think: 0.12, notice: 0.97, aim: 0.18, healAt: 0.5, retreat: 0.3, skills: 0.95, reserve: 22, walksOut: true, picks: true, loot: 0.95, chest: 0.95, read: 0.15, equip: 1, look: 0.8 },
};

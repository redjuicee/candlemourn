/** Every number of the Night of the Notice (docs/NOTICE.md). Metres, seconds, and damage at power 1. By ClassId where there are six. */
import { BAR_COUNT, CLASS_COUNT } from '../ids.ts';

/** Whether the notice hangs in the Late House at all, and its three deeds stand in the register. Until this is true only ?notice goes there. */
export const NOTICE_OPEN: boolean = false;

/** The six rooms in order, as in dungeon.notice.rooms. */
export const Room = { Porch: 0, Hall: 1, Names: 2, Belfry: 3, Stair: 4, Keeping: 5 } as const;
export const ROOMS = 6;
/** Those who come beside her. */
export const FIVE = 5;

/**
 * What she has, and may lose in the Keeping: a place in `notice.held`. 0 to 6 are the seven skills by their place on the bar (Bar in ids.ts; the draught, 1 on the bar,
 * stays with her). 7 the numbers under the places, 8 the small map and the large, 9 the names over heads and bars, 10 the bar itself (the skills still work).
 * 11 to 16 what each of the others could do, by ClassId (11 + cls); the one she is has nothing there.
 */
export const Held = { Numbers: 7, Map: 8, Names: 9, Bar: 10, Gift: 11 } as const;
export const SKILLS_HELD = 7, HELD_COUNT = Held.Gift + CLASS_COUNT;
export const isSkill = (held: number) => held >= 0 && held < SKILLS_HELD;
export const isGift = (held: number) => held >= Held.Gift;
void BAR_COUNT;

export const NOTICE = {
  /** The Porch: seconds until the first of the five is there, between two of them, and until the door opens after the last. */
  porch: { first: 2.5, every: 3.4, after: 3 },
  /** How far into a room she has to be for it to begin, and how long nothing happens then. */ inside: 2.2, breath: 1.2,
  /** Seconds one stands still and asks before going over to the wall, and between that and the door. */
  asks: 4.5, then: 3.5,
  /** The Pouring Hall: what he does, seconds from when she comes in (OsmerDoes); then they sit up, one and then the rest. */
  hall: { along: 1.5, takes: 5, melts: 7.5, sitsUp: 9.5, rest: 12.5, bellsStop: 38 },
  /** By room: how many come in all, how many may be up at once, how many every `every` seconds; times the usual health and damage; how many of them are big. */
  crowd: [
    { many: 0, up: 0, each: 0, every: 0, hp: 1, power: 1, big: 0 },
    { many: 44, up: 26, each: 4, every: 2.2, hp: 3.5, power: 0.38, big: 0 },
    { many: 26, up: 18, each: 4, every: 2, hp: 1.5, power: 0.6, big: 1 },
    { many: 24, up: 15, each: 4, every: 2.2, hp: 1.9, power: 0.7, big: 2 },
    { many: 14, up: 10, each: 3, every: 2.4, hp: 2.4, power: 0.8, big: 1 },
    { many: 0, up: 0, each: 0, every: 0, hp: 2.2, power: 0.86, big: 0 },
  ],
  /** Times that health again for a big one, who has plenty. */ big: 0.55,
  /** One of the five beside her, times what one along for a night does (data/company.ts): `much` of a blow, health, what is taken off each blow; up by themselves after so long. */
  five: { much: 1.5, hp: 1.2, armor: 0.45, gets: 5 },
  /** She would have gone out before the Keeping: somebody has her by the arm. Share of her health, seconds of peace. */
  up: { share: 0.5, peace: 2.2 },
  keeping: {
    /** Seconds before the first beat, then between two: the first gap, how much less each time, the least. While she keeps her lantern full they come slower, by up to this share. */
    first: 14, every: 12, less: 0.3, least: 8, slows: 0.35,
    /** Seconds before a beat in which the two are held out to her. */ offers: 6.5,
    /** Up at once: at the start, more with each beat, the most; seconds between two that come; what they gain in health and damage with each beat. */
    up: 7, more: 0.25, most: 14, gap: 1.4, hp: 0.03, power: 0.04,
    /** Beats of which every so many brings a big one. */ big: 3,
    /** The left button is not held out while she has more than so many skills; the bar itself not before so few are left. */ main: 2, bar: 4,
  },
  /** With her lantern down the eight steps: after so many seconds she is out, wherever she stands. */ down: 40, near: 1.4, dark: 2.5,
  /** Health she gets back at a door. */ door: 0.35, drinks: 3,
} as const;

/** What the five leave with her, by ClassId, for as long as she can hold on to it. */
export const GIFTS = {
  /** The Mourner's: whoever is finished bursts. */ burst: { reach: 2.7, damage: 26, push: 3 },
  /** The Ringer's: every blow rings and slows. */ rings: { reach: 2.4, damage: 7, slow: 0.45, slowFor: 1.6, every: 0.28 },
  /** The Sexton's: whoever is finished leaves a stone, and the dead go for it. */ stone: { every: 1.6, most: 3, life: 5, hp: 0.7, radius: 0.45 },
  /** The Teller's: bees go out with every skill. */ bees: { many: 4, reach: 8, damage: 13, after: 0.3 },
  /** The Bidder's: whoever comes near is asked to step back. */ back: { reach: 1.9, push: 9, every: 3.2, slow: 0.6, slowFor: 0.7 },
  /** The Sin-Eater's: this much of what hurts her is eaten. */ eaten: 1 / 3,
} as const;

/** What she kept (NOTICE_GIFTS in data/askedgifts.ts) is this much stronger for so many seconds held: once for each, as if Maud had seen to it. */
export const STRONGER = { each: 32, most: 5 } as const;

/** Kept among the register's counts: how often told to the end (all, and by class), the best Keeping in seconds (all, and by class), who was last beside her (by class: a bit for each ClassId), and what she held longest that time (by class: Held + 1). */
export const TOLD = 'notice.told', BEST = 'notice.best';
const KEYS = ['mourner', 'ringer', 'sexton', 'teller', 'bidder', 'eater'] as const;
export const TOLD_BY: readonly string[] = KEYS.map((k) => `notice.told.${k}`), BEST_BY: readonly string[] = KEYS.map((k) => `notice.best.${k}`), LAST_BY: readonly string[] = KEYS.map((k) => `notice.last.${k}`), HELD_BY: readonly string[] = KEYS.map((k) => `notice.held.${k}`);

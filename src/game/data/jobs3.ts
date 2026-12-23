/** The Wake (jobs/wake.ts): how long can she sit up? Everything that grows is by minutes. No imports but ids. */
import { ModelId } from '../ids.ts';

export const WAKE = {
  /** By score, which is seconds: stubs at four, seven and ten minutes (the last two stand in JOBS.well and JOBS.very). Pennies by stubs. */
  first: 240, pennies: [40, 90, 150, 220],
  /** Who comes from which minute on, how many shares of the crowd each has, how much of the crowd one takes up, and how much wax is in them. */
  guests: [
    { at: 0, model: ModelId.Gleaner, share: 6, heft: 1, wax: 1 },
    { at: 0.6, model: ModelId.Wickhound, share: 3, heft: 1, wax: 1 },
    { at: 1.4, model: ModelId.Crowman, share: 2, heft: 1.5, wax: 2 },
    { at: 2, model: ModelId.TallowedA, share: 4, heft: 1, wax: 1 },
    { at: 2.8, model: ModelId.Mower, share: 0.7, heft: 4, wax: 5 },
    { at: 3.3, model: ModelId.Chandler, share: 1, heft: 1.5, wax: 2 },
    { at: 4, model: ModelId.Drowned, share: 5, heft: 1, wax: 1 },
    { at: 4.8, model: ModelId.Tollman, share: 0.7, heft: 4, wax: 5 },
    { at: 5.5, model: ModelId.Eelwife, share: 1.2, heft: 1.5, wax: 2 },
    { at: 6, model: ModelId.Slate, share: 5, heft: 1, wax: 1 },
    { at: 7, model: ModelId.Lockman, share: 0.7, heft: 4, wax: 5 },
    { at: 8, model: ModelId.Monitor, share: 1, heft: 4, wax: 5 },
  ],
  /** How much of a crowd there is to be at once: from, more a minute, at the most; and never more bodies than this, or throwers and big ones. */
  crowd: { from: 6, more: 2.6, most: 44, bodies: 52, far: 3, /** One big one, and one more every so many minutes. */ bigEvery: 3.5 },
  /** Seconds between two steps out of the dark, and how many at once: at first, and less and less. */
  gap: { from: 1.1, less: 0.09, least: 0.2 },
  /** Health and damage: times a + b t + c t squared (t in minutes). They come tired, and end as nobody can stand them. */
  hp: [0.9, 0.02, 0.0125], power: [0.6, 0.03, 0.0095],
  /** Somebody well remembered every so many minutes; a handful of them from the sixth on, and one more each time. Two traits from minute `two`. */
  led: { every: 3, handful: 6, many: 3, two: 7 },
  /** A drip: how near it comes to her by itself, how fast, how long it lies; beside a lit lantern so many. */
  drip: { near: 3, took: 0.8, speed: 13, lies: 30, lit: 2 },
  /** The time only counts while the candle burns: each bit of wax is good for so many seconds, and it holds no more than so many. Whoever just walks round and round sits in the dark. */
  burns: { each: 4, holds: 45 },
  /** Wax for the first ring, and how much more for each after it. */
  ring: { first: 14, more: 9, square: 1.1 },
  /** What a ring gives besides: her hand surer by this share, a share of her health, swallows, and room to breathe: how far everybody near is on the floor, for how long. */
  gives: { harder: 0.05, health: 0.3, swallows: 1, reach: 5.5, stun: 1.2 },
  /** Asked to choose: nothing counts in the first of it, and after so long the first is taken for her. */
  choose: { deaf: 0.5, waits: 60, many: 3 },
  /** The lanterns: how near and how long to light one, how long it burns, how far it is felt. */
  lamp: { near: 2, light: 0.8, burns: 28, reach: 4.6 },
} as const;

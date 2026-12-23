/**
 * The weather of a night. Every place has its own face, which is weather 0 and is met first, and two more that come by turns: only light, air and sound, never a rule.
 * What a weather looks like is in engine/weather.ts, in the same order; whatever is not as good as the face is switched off here with `on: false`.
 */
import type { Place } from '../ids.ts';

/** What is in the air: nothing, rain, seeds of the field, bits of leaf and spray, or snow. */
export type Falls = '' | 'rain' | 'seed' | 'leaf' | 'snow';
export interface WeatherRow {
  id: string; on: boolean; /** Said once at the first stair, after what the place is called. */ word: string; falls: Falls;
  /** Sound, as shares of the usual: wind, how much of it is let through; and rain, 0 to 1. */ wind: number; cutoff: number; rain: number;
  /** Lightning, and thunder after it. */ thunder?: boolean;
}
/** By AreaId; the first of each is weather 1. */
export const WEATHERS: readonly (readonly WeatherRow[])[] = [
  [
    { id: 'thunder', on: false, word: 'Thunder.', falls: 'rain', wind: 1.15, cutoff: 1.1, rain: 0.30, thunder: true },
    { id: 'frost', on: false, word: 'Clear, and cold.', falls: '', wind: 0.6, cutoff: 1.5, rain: 0 },
  ],
  [
    { id: 'rain', on: false, word: 'Rain.', falls: 'rain', wind: 0.8, cutoff: 0.9, rain: 0.36 },
    { id: 'wind', on: false, word: 'A high wind.', falls: 'leaf', wind: 1.9, cutoff: 1.35, rain: 0 },
  ],
  [
    { id: 'clouds', on: false, word: 'Clouds going over.', falls: 'seed', wind: 0.9, cutoff: 1, rain: 0 },
    { id: 'waves', on: false, word: 'Wind in the corn.', falls: 'seed', wind: 1.7, cutoff: 1.25, rain: 0 },
  ],
  [
    { id: 'lowfog', on: false, word: 'Low fog.', falls: '', wind: 0.7, cutoff: 0.9, rain: 0 },
    { id: 'rain', on: false, word: 'Rain.', falls: 'rain', wind: 0.9, cutoff: 1, rain: 0.34 },
  ],
  [
    { id: 'thick', on: false, word: 'Thick snow.', falls: 'snow', wind: 1.9, cutoff: 1.4, rain: 0 },
    { id: 'still', on: false, word: 'Quite still.', falls: '', wind: 0.35, cutoff: 0.9, rain: 0 },
  ],
];
/** Rooms with a roof on them, where it does not rain and what falls outside is heard through boards. The abbey's vault has holes, and those are asked one by one. */
export const ROOFED: ReadonlySet<Place> = new Set<Place>(['nets', 'eels', 'infants', 'cloaks', 'longroom', 'house']);
/** Seconds between two flashes, how long one is, and how long the thunder takes to come after it: from and to. */
export const LIGHTNING = { from: 17, to: 41, lasts: 0.95, thunder: [1.1, 3.6] } as const;

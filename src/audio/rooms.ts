/** What a room does when nobody is doing anything, and how big it sounds. */
import type { Place } from '../game/ids.ts';
import { Space } from './mixer.ts';

/**
 * `near` and `far` are the two strips a place outdoors has of its own (sounds.ts, BEDS): the river at one's feet and the weir further off, or the corn and
 * the crickets. The rest are small sounds: mean seconds between two of them, 0 or missing means never.
 */
export interface Air {
  space: number; cutoff: number; wind: number; flame: number; near?: number; far?: number;
  drip: number; wood: number; chain: number; sigh: number; spit: number; bubble: number;
  lap?: number; rope?: number; hull?: number; owl?: number; rustle?: number; rook?: number; hinge?: number; tick?: number;
  stoveTick?: number; chalkFar?: number; postRope?: number; gull?: number; ferryBell?: number; under?: number;
  chimney?: number; dogFar?: number; clockFar?: number; washKnock?: number; iceSing?: number; geeseFar?: number; snowSlip?: number;
}
export const SMALL = ['drip', 'wood', 'chain', 'sigh', 'spit', 'bubble', 'lap', 'rope', 'hull', 'owl', 'rustle', 'rook', 'hinge', 'tick', 'stoveTick', 'chalkFar', 'postRope', 'gull', 'ferryBell', 'under', 'chimney', 'dogFar', 'clockFar', 'washKnock', 'iceSing', 'geeseFar', 'snowSlip'] as const;

export const ROOMS: Record<Place, Air> = {
  stair: { space: Space.Small, cutoff: 520, wind: 0.6, flame: 0.12, drip: 5, wood: 16, chain: 0, sigh: 0, spit: 5, bubble: 0 },
  well: { space: Space.Hall, cutoff: 700, wind: 0.75, flame: 0.14, drip: 1.8, wood: 20, chain: 13, sigh: 0, spit: 6, bubble: 0 },
  pouring: { space: Space.Hall, cutoff: 380, wind: 0.4, flame: 0.4, drip: 7, wood: 18, chain: 24, sigh: 0, spit: 2, bubble: 2 },
  belfry: { space: Space.Vast, cutoff: 1500, wind: 1, flame: 0.06, drip: 11, wood: 7, chain: 6, sigh: 0, spit: 14, bubble: 0 },
  names: { space: Space.Hall, cutoff: 600, wind: 0.55, flame: 0.14, drip: 8, wood: 22, chain: 0, sigh: 9, spit: 5, bubble: 0 },
  ninth: { space: Space.Small, cutoff: 260, wind: 0.45, flame: 0.08, drip: 14, wood: 0, chain: 0, sigh: 24, spit: 9, bubble: 0 },
  keeping: { space: Space.Vast, cutoff: 420, wind: 0.5, flame: 0.5, drip: 10, wood: 26, chain: 0, sigh: 0, spit: 1.6, bubble: 6 },
  house: { space: Space.Small, cutoff: 240, wind: 0.16, flame: 0.42, drip: 0, wood: 11, chain: 0, sigh: 0, spit: 1.8, bubble: 7 },
  // The Weir: water at one's feet, the weir itself somewhere behind it, wet timber, and a wind that has only the river to cross.
  landing: { space: Space.Hall, cutoff: 620, wind: 0.5, flame: 0.06, near: 0.6, far: 0.3, drip: 7, wood: 0, chain: 0, sigh: 0, spit: 9, bubble: 0, lap: 2.6, rope: 7, hull: 5, owl: 34 },
  towpath: { space: Space.Hall, cutoff: 760, wind: 0.6, flame: 0.06, near: 0.62, far: 0.42, drip: 6, wood: 0, chain: 0, sigh: 0, spit: 9, bubble: 0, lap: 3, rope: 13, hull: 12, owl: 27 },
  nets: { space: Space.Hall, cutoff: 460, wind: 0.42, flame: 0.12, near: 0.34, far: 0.26, drip: 1.7, wood: 9, chain: 0, sigh: 0, spit: 6, bubble: 0, lap: 6, rope: 4, hull: 0, owl: 60 },
  lane: { space: Space.Hall, cutoff: 420, wind: 0.45, flame: 0.08, near: 0.44, far: 0.2, drip: 1.5, wood: 13, chain: 0, sigh: 14, spit: 8, bubble: 0, lap: 3, rope: 0, hull: 9, owl: 48 },
  eels: { space: Space.Small, cutoff: 320, wind: 0.24, flame: 0.14, near: 0.5, far: 0.18, drip: 1.1, wood: 10, chain: 0, sigh: 0, spit: 6, bubble: 0, lap: 1.9, rope: 8, hull: 0 },
  race: { space: Space.Hall, cutoff: 560, wind: 0.45, flame: 0.05, near: 0.7, far: 0.66, drip: 2, wood: 0, chain: 0, sigh: 0, spit: 12, bubble: 0, lap: 5, rope: 9 },
  wheelhouse: { space: Space.Vast, cutoff: 520, wind: 0.42, flame: 0.16, near: 0.62, far: 0.62, drip: 1.6, wood: 0, chain: 0, sigh: 0, spit: 6, bubble: 0, lap: 3.4, rope: 10 },
  // The Long Field: the wind has nothing to cross but corn, and gives nothing back. Warmth, then dust, then very little.
  gap: { space: Space.Hall, cutoff: 460, wind: 0.34, flame: 0.03, near: 0.34, far: 0.3, drip: 0, wood: 0, chain: 0, sigh: 0, spit: 10, bubble: 0, rustle: 6, rook: 19, hinge: 11, tick: 15 },
  headland: { space: Space.Vast, cutoff: 560, wind: 0.42, flame: 0.03, near: 0.42, far: 0.36, drip: 0, wood: 0, chain: 0, sigh: 0, spit: 10, bubble: 0, rustle: 5, rook: 15, hinge: 17, tick: 0 },
  barn: { space: Space.Small, cutoff: 300, wind: 0.28, flame: 0.08, near: 0.12, far: 0.14, drip: 0, wood: 6, chain: 0, sigh: 0, spit: 6, bubble: 0, rook: 32, hinge: 9, tick: 4 },
  corn: { space: Space.Vast, cutoff: 700, wind: 0.36, flame: 0.03, near: 0.85, far: 0.3, drip: 0, wood: 0, chain: 0, sigh: 26, spit: 13, bubble: 0, rustle: 2.6, rook: 30 },
  stackyard: { space: Space.Hall, cutoff: 380, wind: 0.3, flame: 0.06, near: 0.22, far: 0.5, drip: 0, wood: 0, chain: 0, sigh: 0, spit: 8, bubble: 0, rustle: 8, rook: 24, hinge: 26, tick: 6 },
  lastrow: { space: Space.Hall, cutoff: 480, wind: 0.32, flame: 0.03, near: 0.6, far: 0.2, drip: 0, wood: 0, chain: 0, sigh: 22, spit: 12, bubble: 0, rustle: 4 },
  topfield: { space: Space.Vast, cutoff: 460, wind: 0.36, flame: 0.12, near: 0.3, far: 0.22, drip: 0, wood: 0, chain: 0, sigh: 0, spit: 5, bubble: 0, rustle: 9, rook: 40 },
  // The Ferry School: the river under every floor, and the fog, which has eaten the wind and most of what was behind it. Bells and gulls get through.
  stage: { space: Space.Vast, cutoff: 340, wind: 0.24, flame: 0.05, near: 0.6, far: 0.5, drip: 9, wood: 0, chain: 0, sigh: 0, spit: 10, bubble: 0, lap: 3, hull: 6, postRope: 6, gull: 24, ferryBell: 38, under: 9 },
  yard: { space: Space.Vast, cutoff: 420, wind: 0.32, flame: 0.05, near: 0.24, far: 0.6, drip: 3.4, wood: 0, chain: 0, sigh: 0, spit: 10, bubble: 0, gull: 19, ferryBell: 46, postRope: 21 },
  infants: { space: Space.Small, cutoff: 240, wind: 0.14, flame: 0.32, near: 0.2, far: 0.1, drip: 0, wood: 10, chain: 0, sigh: 0, spit: 2.4, bubble: 0, stoveTick: 2.2, chalkFar: 17, under: 7 },
  cloaks: { space: Space.Small, cutoff: 260, wind: 0.2, flame: 0.06, near: 0.24, far: 0.14, drip: 1.5, wood: 7, chain: 0, sigh: 19, spit: 9, bubble: 0, chalkFar: 26, under: 8 },
  longroom: { space: Space.Hall, cutoff: 280, wind: 0.2, flame: 0.14, near: 0.26, far: 0.16, drip: 12, wood: 6, chain: 0, sigh: 0, spit: 5, bubble: 0, stoveTick: 6, chalkFar: 8, under: 6, gull: 48 },
  causeway: { space: Space.Vast, cutoff: 380, wind: 0.32, flame: 0.03, near: 0.95, far: 0.7, drip: 5, wood: 14, chain: 0, sigh: 0, spit: 12, bubble: 0, lap: 2.2, postRope: 7, under: 3.4, ferryBell: 21 },
  lamphead: { space: Space.Vast, cutoff: 360, wind: 0.28, flame: 0.22, near: 0.7, far: 0.6, drip: 0, wood: 0, chain: 0, sigh: 0, spit: 4, bubble: 0, lap: 3.2, hull: 11, postRope: 8, under: 6, ferryBell: 44 },
  // The Round: snow takes the top off every sound and most of the wind. What is left is a chimney, a dog, somebody's clock.
  lanetop: { space: Space.Vast, cutoff: 300, wind: 0.34, flame: 0.03, near: 0.3, far: 0.6, drip: 0, wood: 0, chain: 0, sigh: 0, spit: 12, bubble: 0, chimney: 19, dogFar: 21, geeseFar: 34, snowSlip: 27 },
  green: { space: Space.Vast, cutoff: 320, wind: 0.36, flame: 0.04, near: 0.28, far: 0.62, drip: 0, wood: 0, chain: 0, sigh: 0, spit: 12, bubble: 0, chimney: 26, dogFar: 24, iceSing: 9, geeseFar: 31, snowSlip: 40 },
  smithy: { space: Space.Hall, cutoff: 260, wind: 0.2, flame: 0.3, near: 0.2, far: 0.36, drip: 6, wood: 9, chain: 11, sigh: 0, spit: 2.6, bubble: 0, chimney: 13, dogFar: 34, snowSlip: 15 },
  gardens: { space: Space.Hall, cutoff: 280, wind: 0.28, flame: 0.05, near: 0.26, far: 0.5, drip: 0, wood: 14, chain: 0, sigh: 0, spit: 9, bubble: 0, washKnock: 4.6, chimney: 24, dogFar: 17, clockFar: 31, snowSlip: 21 },
  row: { space: Space.Hall, cutoff: 240, wind: 0.18, flame: 0.12, near: 0.24, far: 0.34, drip: 0, wood: 12, chain: 0, sigh: 26, spit: 6, bubble: 0, clockFar: 9, chimney: 12, dogFar: 29, snowSlip: 14 },
  stones: { space: Space.Vast, cutoff: 340, wind: 0.3, flame: 0.03, near: 0.32, far: 0.6, drip: 2.6, wood: 0, chain: 0, sigh: 0, spit: 13, bubble: 0, iceSing: 13, geeseFar: 28, dogFar: 38 },
  lastlane: { space: Space.Vast, cutoff: 260, wind: 0.24, flame: 0.16, near: 0.34, far: 0.5, drip: 0, wood: 0, chain: 0, sigh: 0, spit: 5, bubble: 0, chimney: 15, clockFar: 23, snowSlip: 30 },
};

import { ROUNDS } from './data/perrin.ts';

/**
 * The weather over the last lane and what stands in it, as Perrin Lowe makes it (enemies/perrin.ts). Plain numbers of this module, for whoever draws or plays them: nobody else writes here.
 * What snows elsewhere in the Round is the place's own and goes on as `snowing` says.
 */
export const PRINTS = 28;
export const lane = {
  /** 1 it snows as it has all night, 0 it has stopped. */ snowing: 1,
  /** 0..1: how white it is. At 1 nobody sees three metres. */ white: 0,
  /** Which way the wind goes, as Transform.rot. */ wind: 0,
  /** The lamp in the window of the last house, 1 to 0, and where it stands; the gate before the house, which does not open. */ lamp: 1, windowX: 0, windowZ: 0, stepX: 0, stepZ: 0,
  /** How many windows down the lane have gone dark, 0 to LAST.count. */ dark: 0,
  /** The six gates, x and z by turns, and which of them light up (bits) until `till`; `from`: since when. `safe`: the one that stays dark, or -1. */
  gates: new Float32Array(ROUNDS.gates * 2), called: 0, from: 0, till: 0, safe: -1,
  /** The gates he has been to tonight, as bits: there is a light in each of them until there is only one letter left. */ been: 0,
  /** His lantern, and whether it is all one sees of him. */ lanternX: 0, lanternZ: 0,
  /** His tracks: x, z, which way, when. `next` is where the next one is written. */ prints: new Float32Array(PRINTS * 4), next: 0,
  /** The letter in his hand: 0 none, 1 his own, 2 hers. */ letter: 0,
  /** The step before the gate, that was under the snow all the time: 0 under it, 1 clear. Its front edge, and which way whoever sits on it looks. */ step: 0, seatX: 0, seatZ: 0, seatRot: 0,
};
export function clearLane() {
  lane.snowing = 1; lane.white = 0; lane.wind = 0; lane.lamp = 1; lane.dark = 0; lane.called = 0; lane.till = 0; lane.from = 0; lane.safe = -1; lane.next = 0; lane.letter = 0; lane.step = 0; lane.been = 0;
  lane.prints.fill(-99);
}

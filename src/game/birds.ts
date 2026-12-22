/** The birds that go up from a Crowman and get between her and her light (enemies/field.ts writes it, everybody else reads). `until`: sim time, `from`: since when. */
import { CROWMAN } from './data/fielddead.ts';
import type { Game } from './game.ts';

export const birds = { from: 0, until: 0, /** Nobody sends any up before this. */ peace: 0 };
export function resetBirds() { birds.from = birds.until = birds.peace = 0; }
/** Share of the reach of her lantern that is left to her. */
export const birdLight = (g: Game) => (g.time < birds.until ? CROWMAN.dark : 1);

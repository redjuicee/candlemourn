import type { Game } from '../../game/game.ts';
import { bidder, bidderWays } from './bidder.ts';
import { eater, eaterWays } from './eater.ts';
import { mourner, mournerWays } from './mourner.ts';
import { ringer, ringerWays } from './ringer.ts';
import { sexton, sextonWays } from './sexton.ts';
import { teller, tellerWays } from './teller.ts';

/** `hit(n, fire)`: a number of the data files as it would land now, with her power, and what she wears for fire. */
export type Hit = (n: number, fire?: boolean) => string;
/** What a skill does tonight in two or three short figures, for the note over its place on the bar. Runs when the pointer comes, never by the frame. */
export type Fact = (g: Game, hit: Hit) => string[];
/** By ClassId, then by place on the bar (Bar in game/ids.ts), without the Chrism. */
export const FACTS: readonly (readonly Fact[])[] = [mourner, ringer, sexton, teller, bidder, eater];
/** Of the other way of a skill, in the same places. */
export const WAY_FACTS: readonly (readonly (Fact | null)[])[] = [mournerWays, ringerWays, sextonWays, tellerWays, bidderWays, eaterWays];

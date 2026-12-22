import { soundId as id } from '../mixer.ts';
import type { KitSounds } from './kit.ts';

const swing = id('swing'), land = id('snuffLand');

/** Not made yet: the Mourner's swing and her thud. */
export const teller: KitSounds = {
  cast(m, _skill, _swing, x, z) { m.playAt(swing, x, z); },
  impact(m, _skill, x, z) { m.playAt(land, x, z, 0.5); },
};

import { SkillId } from '../../game/ids.ts';
import { soundId as id } from '../mixer.ts';
import type { KitSounds } from './kit.ts';

const lance = id('lanceBurst'), cast = id('lanceCast'), plant = id('vigilPlant'), hum = id('vigilHum'), step = id('step'), dark = id('snuffLand'), swing = id('swing'), dawn = id('dawnBurst');
/** Which of the small dawns this is: each a little higher than the one before, as a sky gets lighter. */
let at = 0, since = 0;

/** The Mourner's other ways, out of her own sounds: the same wax and fire, higher and shorter. Her first ways are in ../index.ts. */
export const mourner: KitSounds = {
  cast() { /* ../index.ts */ },
  impact(m, skill, x, z, kind) {
    const t = m.ctx.currentTime;
    switch (skill) {
      case SkillId.LanceWay: if (kind === 0) m.playAt(cast, x, z, 1, 0.74); else m.playAt(plant, x, z, 0.6, 1.5); break;
      case SkillId.CenserWay: m.playAt(lance, x, z, 0.4, 1.45); break;
      case SkillId.SnuffWay: if (kind === 0) { m.playAt(dark, x, z, 0.85, 1.3); m.duck(0.6, 0.2); } else if (kind === 1) m.playAt(swing, x, z, 0.8, 0.8); break;
      case SkillId.VigilWay: if (kind === 100) { m.playAt(plant, x, z, 0.9, 1.25); m.playAt(hum, x, z, 0.8, 1.26, t + 0.1); } else if (kind === 102) { m.playAt(step, x, z, 1, 1.3); m.playAt(plant, x, z, 0.8, 1.6); } break;
      case SkillId.DawnfallWay: at = t - since < 0.5 ? Math.min(9, at + 1) : 0; since = t; m.playAt(dawn, x, z, at === 0 ? 0.7 : 0.42, 1.18 + at * 0.05); if (at === 0) m.duck(0.35, 1); break;
    }
  },
};

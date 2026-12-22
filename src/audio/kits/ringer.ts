import { NINE_TAILORS } from '../../game/data/ringer.ts';
import { SkillId } from '../../game/ids.ts';
import { soundId as id } from '../mixer.ts';
import type { KitSounds } from './kit.ts';

const swing = id('ringerSwing'), toll = id('ringerToll'), tollLow = id('ringerTollLow'), peal = id('ringerPeal'), burst = id('ringerBurst'), hang = id('ringerHang'), bell = id('ringerBell'),
  muffle = id('ringerMuffle'), letGo = id('ringerLetGo'), rush = id('ringerRush'), slam = id('ringerSlam'), nine = id('ringerNine'), ninth = id('ringerNinth'), step = id('ringerStep');

/** The blow of the chain under way, strokes of the Nine Tailors so far, and whether the bell in its frame has been put up yet. */
let blow = 0, strokes = 0, hung = true;
/** Bursts of one Peal: when the last was, and how many in a row. The later ones are quieter and climb a little. */
let burstAt = 0, burstsNow = 0;

export const ringer: KitSounds = {
  cast(m, skill, which, x, z, lands) {
    const t = m.ctx.currentTime;
    switch (skill) {
      case SkillId.Toll: blow = which; m.playAt(swing, x, z, which === 2 ? 1.2 : 0.9, which === 2 ? 0.82 : which === 1 ? 1.07 : 1, t + Math.max(0, lands - 0.2)); break;
      case SkillId.Peal: m.playAt(swing, x, z, 0.7, 1.25, t + Math.max(0, lands - 0.2)); break;
      case SkillId.PassingBell: hung = false; break;
      case SkillId.Muffle: m.playAt(muffle, x, z); break;
      case SkillId.Sally: m.playAt(rush, x, z); break;
      case SkillId.NineTailors: strokes = 0; m.playAt(swing, x, z, 1, 0.8); m.duck(0.35, 3.6); break;
      case SkillId.Backstroke: m.playAt(step, x, z); break;
    }
  },
  impact(m, skill, x, z) {
    switch (skill) {
      case SkillId.Toll: m.playAt(blow === 2 ? tollLow : toll, x, z, blow === 2 ? 1 : 0.8, blow === 1 ? 0.89 : 1); break;
      case SkillId.Peal: m.playAt(peal, x, z); m.duck(0.6, 0.35); break;
      case SkillId.Hum: {
        const t = m.ctx.currentTime;
        burstsNow = t - burstAt < 0.25 ? burstsNow + 1 : 0; burstAt = t;
        m.playAt(burst, x, z, Math.max(0.35, 1 - burstsNow * 0.09), 1 + Math.min(burstsNow, 6) * 0.02);
        break;
      }
      case SkillId.PassingBell: if (hung) m.playAt(bell, x, z); else { hung = true; m.playAt(hang, x, z); } break;
      case SkillId.Muffle: m.playAt(letGo, x, z); m.duck(0.5, 0.4); break;
      case SkillId.Sally: m.playAt(slam, x, z); m.duck(0.5, 0.25); break;
      case SkillId.NineTailors: if (++strokes >= NINE_TAILORS.tolls) { m.playAt(ninth, x, z); m.duck(0.25, 1.4); } else m.playAt(nine, x, z, 0.6 + strokes * 0.05); break;
    }
  },
};

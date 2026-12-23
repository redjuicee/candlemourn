import { Bar, SkillId } from '../../game/ids.ts';
import { way } from '../../game/player/way.ts';
import { soundId as id } from '../mixer.ts';
import type { KitSounds } from './kit.ts';

const swing = id('bidderSwing'), knock = id('bidderKnock'), shove = id('bidderShove'), ask = id('bidderAsk'), come = id('bidderCome'), go = id('bidderGo'), fell = id('bidderFell'), nod = id('bidderNod'), heave = id('bidderHeave');
const ranks = id('bidderRanks'), horse = id('bidderHorse'), trample = id('bidderTrample'), village = id('bidderVillage'), pass = id('bidderPass');

export const bidder: KitSounds = {
  cast(m, skill, chain, x, z, lands) {
    const t = m.ctx.currentTime, late = Math.max(0, lands);
    switch (skill) {
      case SkillId.Knock: m.playAt(swing, x, z, chain === 2 ? 1.2 : 1, chain === 1 ? 1.08 : chain === 2 ? 0.86 : 1, t + Math.max(0, late - 0.12)); m.playAt(chain === 2 ? shove : knock, x, z, 1, chain === 1 ? 1.05 : 1, t + late); break;
      // The third knock falls as he comes.
      case SkillId.Ask: m.playAt(ask, x, z, 1, 1, t + Math.max(0, late - 0.28)); break;
      case SkillId.Lift: m.playAt(nod, x, z, 1, 1, t + Math.max(0, late - 0.06)); break;
      case SkillId.CloseRanks: m.playAt(ranks, x, z, 1, 1, t + Math.max(0, late - 0.12)); break;
      case SkillId.BlackHorse: m.playAt(horse, x, z, 1, way[Bar.E] ? 0.9 : 1); m.duck(0.55, 0.6); break;
      case SkillId.WholeVillage: m.playAt(village, x, z, 1, 1, t + Math.max(0, late - 0.38)); m.duck(0.35, 1.2); break;
      case SkillId.ExcuseMe: m.playAt(pass, x, z); break;
      default:
    }
  },
  impact(m, skill, x, z, kind) {
    switch (skill) {
      case SkillId.Ask: m.playAt(come, x, z); break;
      case SkillId.Guest: m.playAt(go, x, z); break;
      case SkillId.Lift: m.playAt(heave, x, z); break;
      case SkillId.BlackHorse: m.playAt(trample, x, z); break;
      // The other ways: the same voices, lower and bigger for the great one, shorter for those who come one by one.
      case SkillId.LiftWay: if (kind === 0) m.playAt(heave, x, z, 0.8, 1.18); else if (kind === 1) m.playAt(knock, x, z, 0.5, 0.7); else m.playAt(nod, x, z, 1, 0.85); break;
      case SkillId.CloseRanksWay: if (kind === 0) m.playAt(ranks, x, z, 1, 0.92); else if (kind === 1) m.playAt(shove, x, z, 0.7, 0.8); else m.playAt(go, x, z); break;
      case SkillId.BlackHorseWay: if (kind === 1) m.playAt(trample, x, z); else if (kind === 2) m.playAt(pass, x, z, 1, 0.8); break;
      case SkillId.WholeVillageWay: if (kind === 1) { m.playAt(knock, x, z, 1, 1.2); m.playAt(come, x, z, 0.7, 1.15); } break;
      case SkillId.AskWay: m.playAt(shove, x, z, 1.1, 0.72); break;
      default:
    }
  },
  fell(m, x, z) { m.playAt(fell, x, z); },
};

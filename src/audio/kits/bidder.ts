import { SkillId } from '../../game/ids.ts';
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
      case SkillId.BlackHorse: m.playAt(horse, x, z); m.duck(0.55, 0.6); break;
      case SkillId.WholeVillage: m.playAt(village, x, z, 1, 1, t + Math.max(0, late - 0.38)); m.duck(0.35, 1.2); break;
      case SkillId.ExcuseMe: m.playAt(pass, x, z); break;
      default:
    }
  },
  impact(m, skill, x, z) {
    switch (skill) {
      case SkillId.Ask: m.playAt(come, x, z); break;
      case SkillId.Guest: m.playAt(go, x, z); break;
      case SkillId.Lift: m.playAt(heave, x, z); break;
      case SkillId.BlackHorse: m.playAt(trample, x, z); break;
      default:
    }
  },
  fell(m, x, z) { m.playAt(fell, x, z); },
};

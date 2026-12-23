import { SkillId } from '../../game/ids.ts';
import { soundId as id } from '../mixer.ts';
import type { KitSounds } from './kit.ts';

const swing = id('eaterSwing'), tap = id('eaterTap'), grace = id('eaterGrace'), sin = id('eaterSin'), crust = id('eaterCrust'), breaks = id('eaterBreak'), bowl = id('eaterBowl'), drunk = id('eaterDrunk'), loaf = id('eaterLoaf'), carry = id('eaterCarry');
const lid = id('eaterLid'), kept = id('eaterKept'), back = id('eaterBack'), laid = id('eaterLaid'), dined = id('eaterDined'), leave = id('eaterLeave'), chairGoes = id('eaterChairGoes');

export const eater: KitSounds = {
  cast(m, skill, chain, x, z, lands) {
    const t = m.ctx.currentTime, late = Math.max(0, lands);
    switch (skill) {
      case SkillId.Commons: m.playAt(swing, x, z, chain === 2 ? 1.2 : 1, chain === 1 ? 1.08 : chain === 2 ? 0.84 : 1, t + Math.max(0, late - 0.12)); m.playAt(chain === 2 ? grace : tap, x, z, 1, chain === 1 ? 1.06 : 1, t + late); break;
      case SkillId.Crust: m.playAt(crust, x, z, 1, 1, t + Math.max(0, late - 0.06)); break;
      case SkillId.Table: m.playAt(laid, x, z, 1, 1, t + Math.max(0, late - 0.32)); m.duck(0.5, 0.8); break;
      case SkillId.Leave: m.playAt(leave, x, z); break;
      default:
    }
  },
  impact(m, skill, x, z, kind) {
    switch (skill) {
      case SkillId.Burden: if (kind === 0) m.playAt(sin, x, z); break;
      case SkillId.Crust: m.playAt(breaks, x, z, kind === 0 ? 1 : 0.6, kind === 0 ? 1 : 1.25); break;
      case SkillId.Second: m.playAt(kind === 0 ? bowl : drunk, x, z); break;
      case SkillId.LetLie: if (kind === 0) m.playAt(loaf, x, z); else m.playAt(carry, x, z); break;
      case SkillId.OnMyHead: m.playAt(kind === 0 ? lid : kind === 1 ? kept : back, x, z); if (kind === 2) m.duck(0.6, 0.4); break;
      case SkillId.Table: if (kind === 1) { m.playAt(dined, x, z); m.duck(0.3, 1.2); } break;
      case SkillId.Leave: if (kind === 1) m.playAt(chairGoes, x, z, 0.7); break;
      default:
    }
  },
  fell(m, x, z) { m.playAt(chairGoes, x, z); },
};

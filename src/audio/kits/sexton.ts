import { SkillId } from '../../game/ids.ts';
import { soundId as id } from '../mixer.ts';
import type { KitSounds } from './kit.ts';

const cut = id('sextonCut'), stamp = id('sextonStamp'), ash = id('sextonAsh'), open = id('sextonOpen'), rise = id('sextonStone'), burst = id('sextonBurst'), road = id('sextonRoad'),
  draw = id('sextonDraw'), shut = id('sextonShut'), fill = id('sextonFill'), under = id('sextonUnder'), up = id('sextonUp');

/** Spade in gravel, stone on stone, earth falling. */
export const sexton: KitSounds = {
  cast(m, skill, swing, x, z, lands) {
    const t = m.ctx.currentTime;
    switch (skill) {
      case SkillId.Dig: m.playAt(cut, x, z, swing === 2 ? 0.7 : 1, swing === 0 ? 1 : swing === 1 ? 1.09 : 0.86, t + Math.max(0, lands - 0.1)); if (swing === 2) m.playAt(stamp, x, z, 1, 1, t + lands); break;
      case SkillId.Spadeful: m.playAt(ash, x, z, 1, 1, t + Math.max(0, lands - 0.03)); break;
      case SkillId.FillIn: m.playAt(draw, x, z); m.duck(0.45, 0.5); break;
      case SkillId.GoUnder: m.playAt(under, x, z); break;
    }
  },
  impact(m, skill, x, z, kind) {
    switch (skill) {
      case SkillId.OpenGrave: m.playAt(open, x, z); break;
      case SkillId.Headstone: if (kind === 1) { m.playAt(burst, x, z); m.duck(0.55, 0.2); } else m.playAt(rise, x, z); break;
      case SkillId.LychWay: m.playAt(road, x, z); m.duck(0.6, 0.3); break;
      case SkillId.FillIn: if (kind === 2) { m.playAt(fill, x, z); m.duck(0.25, 1.2); } else if (kind === 1) m.playAt(shut, x, z, 0.8); else m.playAt(open, x, z, 1.2, 0.72); break;
      case SkillId.GoUnder: m.playAt(up, x, z); break;
      // The other ways, out of the same ground: a wet load, three spades at once, a stone that grates, a road that stays, and knocking from below.
      case SkillId.SpadefulWay: m.playAt(shut, x, z, 0.75, 1.25); break;
      case SkillId.OpenGraveWay: if (kind === 1) m.playAt(open, x, z, 0.9, 1.22); break;
      case SkillId.HeadstoneWay: m.playAt(road, x, z, 0.8, 1.35); m.duck(0.65, 0.25); break;
      case SkillId.LychWayWay: m.playAt(under, x, z, 0.9, 0.75); break;
      case SkillId.FillInWay: m.playAt(kind % 3 === 0 ? stamp : up, x, z, 0.9, 0.8 + (kind % 5) * 0.09); if (kind === 0) { m.playAt(burst, x, z, 0.8, 0.7); m.duck(0.4, 0.8); } break;
    }
  },
};

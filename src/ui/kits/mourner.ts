import { CENSER, DAWNFALL, LANCE, REAP, SNUFF, VIGIL, WICKSTEP } from '../../game/data/skills.ts';
import { HUD_WORDS } from '../say.ts';
import type { Fact } from './index.ts';

const f = HUD_WORDS.facts;
export const mourner: readonly Fact[] = [
  (_g, hit) => [`${hit(REAP.damage[0]!)}, ${hit(REAP.damage[1]!)}, ${hit(REAP.damage[2]!)} ${f.damage}`, `+${REAP.flame} ${f.flame}`],
  (_g, hit) => [`${hit(LANCE.damage)} ${f.damage}`, `${hit(LANCE.burnDps * LANCE.burnFor, true)} ${f.burn} ${LANCE.burnFor} s`],
  (_g, hit) => [`${hit(CENSER.damage, true)} ${f.turn}`, `${CENSER.perSecond} ${f.held}`],
  (_g, hit) => [`${hit(SNUFF.damage)} ${f.damage}`, `${f.finishes} ${Math.round(SNUFF.finish * 100)}%`],
  (_g, hit) => [`${hit(VIGIL.dps, true)} ${f.second}`, `${f.stands} ${VIGIL.life} s`],
  (g, hit) => [`${hit(DAWNFALL.damagePerFlame * Math.max(DAWNFALL.least, g.ps.flame), true)} ${f.damage}`, `${f.least} ${DAWNFALL.least} ${f.flame}`],
  (g) => [`${WICKSTEP.length} m`, `${g.ps.stepChargesMax} ${f.steps}`],
];

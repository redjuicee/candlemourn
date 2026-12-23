import { CENSER, DAWNFALL, LANCE, REAP, SNUFF, VIGIL, WICKSTEP } from '../../game/data/skills.ts';
import { BLIND, MORNINGS, PLACE, ROUND, STAKE } from '../../game/data/ways_mourner.ts';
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

/** Words that only the other ways need. */
const W = { home: 'on the way home', round: 'each time round', blow: 'for each he hits', for: 'for', swap: 'at both ends', under: 'for each of' };
/** The same for the other ways (game/ways.ts): null where there is none yet. */
export const mournerWays: readonly (Fact | null)[] = [null,
  (_g, hit) => [`${hit(STAKE.damage, true)} ${f.damage}`, `${hit(STAKE.back, true)} ${W.home}`, `${f.stands} ${STAKE.stands} s`],
  (_g, hit) => [`${hit(ROUND.damage, true)} ${W.round}`, `${W.for} ${ROUND.life} s`],
  (_g, hit) => [`${hit(BLIND.damage)} ${f.damage}`, `${hit(BLIND.blow)} ${W.blow}`, `${W.for} ${BLIND.time} s`],
  (_g, hit) => [`${hit(PLACE.dps, true)} ${f.second}`, `${hit(PLACE.damage, true)} ${W.swap}`, `${f.stands} ${PLACE.life} s`],
  (g, hit) => [`${hit(MORNINGS.damagePerFlame * Math.max(DAWNFALL.least, g.ps.flame), true)} ${W.under} ${MORNINGS.most}`, `${f.least} ${DAWNFALL.least} ${f.flame}`],
];

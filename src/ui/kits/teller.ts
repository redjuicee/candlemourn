import { CRAPE, DRIFT, HONEY, QUEEN, SKEP, SMOKE, TELL } from '../../game/data/teller.ts';
import { EffectBit, hasEffect } from '../../game/data/items.ts';
import { HUD_WORDS } from '../say.ts';
import type { Fact } from './index.ts';

const f = HUD_WORDS.facts;
/** Words that only she needs. */
const W = { harder: 'harder', slower: 'slower', lies: 'lies', most: 'at most', moves: 'moves on, up to', times: 'times', over: 'over', stay: 'bees stay' };

/** The Teller's figures by place on the bar. */
export const teller: readonly Fact[] = [
  (g, hit) => { const more = hasEffect(g.ps, EffectBit.moreBees) ? 1 : 0; const bees = (i: 0 | 1 | 2) => { const n = TELL.bees[i]! + more, d = hit(TELL.damage[i]!); return n > 1 ? `${n} x ${d}` : d; }; return [`${bees(0)}, ${bees(1)}, ${bees(2)} ${f.damage}`, `+${TELL.flame[0]} ${f.flame}`]; },
  () => [`${Math.round((SMOKE.harder - 1) * 100)}% ${W.harder}, ${SMOKE.marks} s`, `${Math.round((1 - SMOKE.slow) * 100)}% ${W.slower}`],
  (_g, hit) => [`${hit(SKEP.damage / SKEP.every, true)} ${f.second}`, `${f.stands} ${SKEP.life} s`, `${SKEP.most} ${W.most}`],
  (_g, hit) => [`${hit(HONEY.damage)} ${f.damage}`, `${Math.round((1 - HONEY.slow) * 100)}% ${W.slower}`, `${W.lies} ${HONEY.life} s`],
  (_g, hit) => [`${hit(CRAPE.dps, true)} ${f.second}, ${CRAPE.life} s`, `${W.moves} ${CRAPE.moves} ${W.times}`],
  (g, hit) => [`${hit(QUEEN.damagePerFlame * Math.max(QUEEN.least, g.ps.flame), true)} ${f.damage} ${W.over} ${QUEEN.life} s`, `${f.least} ${QUEEN.least} ${f.flame}`],
  (g) => [`${DRIFT.length} m`, `${g.ps.stepChargesMax} ${f.steps}`, `${DRIFT.stay} ${W.stay}`],
];

/** The same for the other ways (game/ways.ts): null where there is none yet. */
export const tellerWays: readonly (Fact | null)[] = [null, null, null, null, null, null];

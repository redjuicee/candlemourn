import { COURT, CRAPE, DRIFT, HONEY, PACKED, QUEEN, SHROUD, SKEP, SMEARED, SMOKE, TELL, TIED } from '../../game/data/teller.ts';
import { EffectBit, hasEffect } from '../../game/data/items.ts';
import { HUD_WORDS } from '../say.ts';
import type { Fact } from './index.ts';

const f = HUD_WORDS.facts;
/** Words that only she needs. */
const W = { harder: 'harder', slower: 'slower', lies: 'lies', most: 'at most', moves: 'moves on, up to', times: 'times', over: 'over', stay: 'bees stay',
  unseen: 'unseen, up to', first: 'harder out of it', bees: 'bees', every: 'every', reach: 'reach', less: 'less from every blow', sticks: 'whoever strikes you:', stuck: 'stuck', goes: 'of every blow goes along', each: 'each', sting: 'a sting', lasts: 'she stays', last: 'the last one' };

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
export const tellerWays: readonly (Fact | null)[] = [null,
  () => [`${W.unseen} ${SHROUD.life} s`, `${Math.round((SHROUD.first - 1) * 100)}% ${W.first}`],
  (_g, hit) => [`${PACKED.bees} ${W.bees} ${W.every} ${PACKED.every} s, ${hit(PACKED.damage, true)} ${W.each}`, `${PACKED.reach} m, ${PACKED.life} s`],
  (_g, hit) => [`${Math.round(SMEARED.less * 100)}% ${W.less}`, `${W.sticks} ${hit(SMEARED.damage)}, ${W.stuck} ${SMEARED.stuck} s`, `${SMEARED.life} s`],
  (_g, hit) => [`${Math.round(TIED.share * 100)}% ${W.goes}`, `${hit(TIED.dps, true)} ${f.second}, ${TIED.life} s`, `${W.moves} ${TIED.moves} ${W.times}`],
  (g, hit) => [`${hit(COURT.damagePerFlame * Math.max(COURT.least, g.ps.flame), true)} ${W.sting}, ${W.last} ${COURT.last} x`, `${W.lasts} ${COURT.life} s`, `${f.least} ${COURT.least} ${f.flame}`],
];

import { DIG, FILL, GRAVE, LYCH, SPADEFUL, STONE, UNDER } from '../../game/data/sexton.ts';
import { HUD_WORDS } from '../say.ts';
import type { Fact } from './index.ts';

const f = HUD_WORDS.facts;
/** The Sexton's figures by place on the bar. */
export const sexton: readonly Fact[] = [
  (_g, hit) => [`${hit(DIG.damage[0]!)}, ${hit(DIG.damage[1]!)}, ${hit(DIG.damage[2]!)} ${f.damage}`, `+${DIG.flame} ${f.flame}`],
  (_g, hit) => [`${hit(SPADEFUL.damage, true)} ${f.damage}`, `${hit(SPADEFUL.burnDps * SPADEFUL.burnFor, true)} ${f.burn} ${SPADEFUL.burnFor} s`],
  (_g, hit) => [`${hit(GRAVE.dps, true)} ${f.second}`, `${f.stands} ${GRAVE.life} s`],
  (g, hit) => [`${hit(STONE.burst.damage)} ${f.damage}`, `${Math.round(STONE.hp * (1 + STONE.hpPerLevel * (g.ps.level - 1)))} ${f.health}`, `${f.stands} ${STONE.life} s`],
  (_g, hit) => [`${hit(LYCH.damage)} ${f.damage}`, `${LYCH.length} m`],
  (g, hit) => [`${hit(FILL.damagePerFlame * Math.max(FILL.least, g.ps.flame), true)} ${f.damage}`, `${f.least} ${FILL.least} ${f.flame}`],
  (g) => [`${UNDER.length} m`, `${g.ps.stepChargesMax} ${f.steps}`],
];

/** The same for the other ways (game/ways.ts): null where there is none yet. */
export const sextonWays: readonly (Fact | null)[] = [null, null, null, null, null, null];

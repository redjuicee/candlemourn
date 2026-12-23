import { DIG, FILL, GRAVE, LYCH, SPADEFUL, STONE, UNDER } from '../../game/data/sexton.ts';
import { OLD_ROAD, PUSHES, SENT, TRENCH, WAIST } from '../../game/data/ways_sexton.ts';
import { pushesNow } from '../../game/player/kits/sexton_ways.ts';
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

/** Words that only the other ways need. */
const O = { holds: 'holds the small ones', dig: 'Dig hits them', harder: 'harder', three: 'three, side by side', end: 'where it stops', carries: 'carries them', opens: 'as it opens', quicker: 'quicker on it', push: 'pushes tonight', each: 'one more for every', ended: 'finished' };
/** The same for the other ways (game/ways.ts): null where there is none yet. */
export const sextonWays: readonly (Fact | null)[] = [null,
  (_g, hit) => [`${hit(WAIST.damage)} ${f.damage}`, `${O.holds} ${WAIST.hold} s`, `${O.dig} ${Math.round(WAIST.dig * 100)}% ${O.harder}`],
  (_g, hit) => [`${hit(TRENCH.dps, true)} ${f.second}`, O.three, `${f.stands} ${GRAVE.life} s`],
  (_g, hit) => [`${hit(SENT.damage)} ${f.damage}`, `${O.carries} ${SENT.length} m`, `${hit(STONE.burst.damage * SENT.burst)} ${f.damage} ${O.end}`],
  (_g, hit) => [`${hit(LYCH.damage * OLD_ROAD.opens)} ${f.damage} ${O.opens}`, `${hit(OLD_ROAD.dps, true)} ${f.second}, ${OLD_ROAD.life} s`, `${Math.round((OLD_ROAD.quick - 1) * 100)}% ${O.quicker}`],
  (g, hit) => [`${pushesNow(g)} ${O.push}, ${O.each} ${PUSHES.each} ${O.ended}`, `${hit(PUSHES.damagePerFlame * Math.max(PUSHES.least, g.ps.flame), true)} ${f.damage}`, `${f.least} ${PUSHES.least} ${f.flame}`],
];
